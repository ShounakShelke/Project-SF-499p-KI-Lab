from __future__ import annotations

import asyncio
import json
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

import google.auth
import google.auth.transport.requests
import httpx

from app.config import settings_manager
from app.schemas import LLMStatusInfo

MODEL_MAP: Dict[str, str] = {
    "hydrogen": "gemini-4-hydrogen",
    "neon": "gemini-4-neon",
    "carbon": "gemini-4-carbon",
    "argon": "gemini-4-argon",
}

VALID_THINKING_LEVELS: Dict[str, str] = {
    "low": "low",
    "medium": "medium",
    "high": "high",
    "xhigh": "xhigh",
}

SWIFT_BRIDGE_PATH = Path(__file__).resolve().parent.parent / ".bin" / "apple_fm_bridge"


@dataclass
class LLMGenerationResult:
    text: str
    status: LLMStatusInfo


def _has_local_adc_file() -> bool:
    env_cred = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    if env_cred and Path(env_cred).is_file():
        return True
    default_adc = Path.home() / ".config" / "gcloud" / "application_default_credentials.json"
    return default_adc.is_file()


def check_adc_available() -> bool:
    if not _has_local_adc_file():
        return False
    try:
        creds, _ = google.auth.default(
            scopes=["https://www.googleapis.com/auth/generative-language.retriever"]
        )
        return creds is not None
    except Exception:
        return False


def _get_adc_bearer_token() -> Optional[str]:
    if not _has_local_adc_file():
        return None
    try:
        creds, _ = google.auth.default(
            scopes=["https://www.googleapis.com/auth/generative-language.retriever"]
        )
        if creds is None:
            return None
        if not creds.valid or not creds.token:
            creds.refresh(google.auth.transport.requests.Request())
        return creds.token
    except Exception:
        return None


async def check_apple_fm_status() -> Tuple[bool, str]:
    if not SWIFT_BRIDGE_PATH.exists():
        return False, "apple_fm_bridge binary not compiled"
    try:
        proc = await asyncio.create_subprocess_exec(
            str(SWIFT_BRIDGE_PATH),
            "--status",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, _ = await asyncio.wait_for(proc.communicate(), timeout=5.0)
        data = json.loads(stdout.decode("utf-8").strip() or "{}")
        return bool(data.get("available", False)), str(data.get("reason", "unknown"))
    except Exception as exc:
        return False, f"status check error: {exc}"


async def _call_gemini4_interactions(
    *,
    bearer_token: str,
    model_id: str,
    thinking_level: str,
    system_prompt: str,
    user_prompt: str,
    timeout_seconds: float = 45.0,
) -> str:
    """Call Gemini 4 Interactions REST API using an OAuth 2.0 Bearer token (Python 3.9 compatible)."""
    effective_thinking = VALID_THINKING_LEVELS.get(thinking_level.lower(), "high")
    if model_id in ("gemini-4-carbon", "gemini-4-argon") and effective_thinking == "xhigh":
        effective_thinking = "high"

    payload: Dict[str, Any] = {
        "model": model_id,
        "input": user_prompt,
        "system_instruction": system_prompt,
        "store": False,
        "generation_config": {
            "thinking_level": effective_thinking,
            "max_output_tokens": 32768,
        },
    }
    headers = {
        "Authorization": f"Bearer {bearer_token}",
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=timeout_seconds) as client:
        resp = await client.post(
            "https://generativelanguage.googleapis.com/v1/interactions",
            headers=headers,
            json=payload,
        )
        if resp.status_code == 200:
            data = resp.json()
            text = _extract_interaction_text(data)
            if text:
                return text

        # Fallback to v1beta generateContent if Interactions API is restricted by token scope
        fallback_payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {
                "maxOutputTokens": 32768,
            },
        }
        resp2 = await client.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent",
            headers=headers,
            json=fallback_payload,
        )
        resp2.raise_for_status()
        data2 = resp2.json()
        candidates = data2.get("candidates", [])
        if candidates:
            parts = candidates[0].get("content", {}).get("parts", [])
            text = "".join(p.get("text", "") for p in parts if isinstance(p, dict))
            if text:
                return text
        raise RuntimeError(f"Empty Gemini response ({resp.status_code} / {resp2.status_code})")


def _extract_interaction_text(data: Dict[str, Any]) -> str:
    if isinstance(data.get("output_text"), str) and data["output_text"].strip():
        return data["output_text"]
    steps = data.get("steps", [])
    chunks = []
    for step in steps:
        if isinstance(step, dict) and step.get("type") == "model_output":
            for item in step.get("content", []):
                if isinstance(item, dict) and item.get("type") == "text":
                    chunks.append(item.get("text", ""))
    return "".join(chunks).strip()


async def _call_apple_foundation_models(system_prompt: str, user_prompt: str) -> str:
    if not SWIFT_BRIDGE_PATH.exists():
        raise RuntimeError("apple_fm_bridge binary missing")
    # Keep prompt within Apple's on-device ~4k token context window
    compact_prompt = user_prompt[:3200]
    payload = json.dumps({"system": system_prompt[:600], "prompt": compact_prompt}).encode("utf-8")
    proc = await asyncio.create_subprocess_exec(
        str(SWIFT_BRIDGE_PATH),
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    try:
        stdout, stderr = await asyncio.wait_for(proc.communicate(input=payload), timeout=45.0)
    except asyncio.TimeoutError as exc:
        proc.kill()
        await proc.wait()
        raise RuntimeError("Apple FoundationModels timed out after 45s") from exc
    raw = stdout.decode("utf-8").strip()
    if not raw:
        raise RuntimeError(f"Apple FoundationModels empty output: {stderr.decode('utf-8')}")
    data = json.loads(raw)
    if not data.get("ok") or not data.get("content"):
        raise RuntimeError(data.get("reason", "Apple FoundationModels unavailable"))
    return str(data["content"])


async def _call_custom_local_openai(
    base_url: str, model_name: str, system_prompt: str, user_prompt: str
) -> str:
    endpoint = base_url.rstrip("/") + "/v1/chat/completions"
    payload = {
        "model": model_name or "local-model",
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.2,
    }
    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(endpoint, json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"]


async def generate_with_cascade(
    *,
    system_prompt: str,
    user_prompt: str,
    model_choice: str = "hydrogen",
    thinking_level: str = "high",
    oauth_token: Optional[str] = None,
    force_local: bool = False,
    offline_fallback_fn: Optional[Any] = None,
) -> LLMGenerationResult:
    """
    Execute inference with deterministic auth/model cascade:
    1. Browser Google OAuth 2.0 Bearer token -> Gemini 4
    2. Local gcloud Application Default Credentials -> Gemini 4
    3. Native Apple FoundationModels on macOS Apple Silicon (or custom local URL if configured)
    4. Grounded deterministic offline synthesizer (never crashes pipeline)
    """
    model_id = MODEL_MAP.get(model_choice.lower(), "gemini-4-hydrogen")
    fallback_reasons = []
    settings = settings_manager.load()

    if not force_local:
        # Tier 1: Browser OAuth token
        if oauth_token and oauth_token.strip():
            try:
                text = await _call_gemini4_interactions(
                    bearer_token=oauth_token.strip(),
                    model_id=model_id,
                    thinking_level=thinking_level,
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                )
                return LLMGenerationResult(
                    text=text,
                    status=LLMStatusInfo(
                        provider="gemini_oauth",
                        model=model_id,
                        fallback_triggered=False,
                    ),
                )
            except Exception as exc:
                fallback_reasons.append(f"OAuth Gemini failed: {exc}")

        # Tier 2: Local gcloud ADC
        adc_token = await asyncio.to_thread(_get_adc_bearer_token)
        if adc_token:
            try:
                text = await _call_gemini4_interactions(
                    bearer_token=adc_token,
                    model_id=model_id,
                    thinking_level=thinking_level,
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                )
                return LLMGenerationResult(
                    text=text,
                    status=LLMStatusInfo(
                        provider="gemini_adc",
                        model=model_id,
                        fallback_triggered=bool(oauth_token),
                        reason="; ".join(fallback_reasons) if fallback_reasons else None,
                    ),
                )
            except Exception as exc:
                fallback_reasons.append(f"ADC Gemini failed: {exc}")
        elif not oauth_token:
            fallback_reasons.append("No OAuth token or gcloud ADC session configured")

    # Tier 3A: Apple FoundationModels (built-in Apple Silicon on-device model)
    if settings.prefer_apple_foundation_models:
        try:
            text = await _call_apple_foundation_models(system_prompt, user_prompt)
            return LLMGenerationResult(
                text=text,
                status=LLMStatusInfo(
                    provider="apple_foundation_models",
                    model="Apple SystemLanguageModel (On-Device)",
                    fallback_triggered=not force_local,
                    reason="; ".join(fallback_reasons) if fallback_reasons else "Using Apple on-device model",
                ),
            )
        except Exception as exc:
            fallback_reasons.append(f"Apple FoundationModels unavailable: {exc}")

    # Tier 3B: Optional user-configured local OpenAI-compatible URL (e.g., manual MLX server)
    if settings.custom_local_llm_url.strip():
        try:
            text = await _call_custom_local_openai(
                settings.custom_local_llm_url.strip(),
                settings.custom_local_llm_model.strip(),
                system_prompt,
                user_prompt,
            )
            return LLMGenerationResult(
                text=text,
                status=LLMStatusInfo(
                    provider="custom_local",
                    model=settings.custom_local_llm_model or "Custom Local Endpoint",
                    fallback_triggered=True,
                    reason="; ".join(fallback_reasons) if fallback_reasons else None,
                ),
            )
        except Exception as exc:
            fallback_reasons.append(f"Custom local endpoint failed: {exc}")

    # Tier 3C: Grounded offline deterministic synthesizer (guarantees zero-crash execution)
    synthesized = (
        offline_fallback_fn()
        if callable(offline_fallback_fn)
        else "Offline grounded synthesis completed from retrieved academic metadata."
    )
    os.environ.setdefault("ASTRYX_LAST_LLM_MODE", "offline_synthesizer")
    return LLMGenerationResult(
        text=synthesized,
        status=LLMStatusInfo(
            provider="offline_synthesizer",
            model="Grounded Offline Synthesizer",
            fallback_triggered=True,
            reason="; ".join(fallback_reasons) if fallback_reasons else "Offline fallback active",
        ),
    )
