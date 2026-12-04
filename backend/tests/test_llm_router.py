import pytest

from app import llm_router


@pytest.mark.asyncio
async def test_llm_router_oauth_primary(monkeypatch):
    async def fake_gemini(**kwargs):
        assert kwargs["bearer_token"] == "oauth-tok-123"
        assert kwargs["model_id"] == "gemini-4-neon"
        return "Gemini 4 Neon response"

    monkeypatch.setattr(llm_router, "_call_gemini4_interactions", fake_gemini)
    res = await llm_router.generate_with_cascade(
        system_prompt="sys",
        user_prompt="usr",
        model_choice="neon",
        thinking_level="high",
        oauth_token="oauth-tok-123",
    )
    assert res.text == "Gemini 4 Neon response"
    assert res.status.provider == "gemini_oauth"
    assert res.status.fallback_triggered is False


@pytest.mark.asyncio
async def test_llm_router_cascade_to_apple_fm_then_offline(monkeypatch):
    monkeypatch.setattr(llm_router, "_get_adc_bearer_token", lambda: None)

    async def fake_apple_fm(sys_p, usr_p):
        return "Apple FoundationModels local synthesis"

    monkeypatch.setattr(llm_router, "_call_apple_foundation_models", fake_apple_fm)
    res = await llm_router.generate_with_cascade(
        system_prompt="sys",
        user_prompt="usr",
        oauth_token=None,
    )
    assert res.status.provider == "apple_foundation_models"
    assert res.status.fallback_triggered is True
    assert "Apple FoundationModels" in res.text


@pytest.mark.asyncio
async def test_llm_router_offline_synthesizer_when_apple_unavailable(monkeypatch):
    monkeypatch.setattr(llm_router, "_get_adc_bearer_token", lambda: None)

    async def fail_apple_fm(sys_p, usr_p):
        raise RuntimeError("unavailable")

    monkeypatch.setattr(llm_router, "_call_apple_foundation_models", fail_apple_fm)
    res = await llm_router.generate_with_cascade(
        system_prompt="sys",
        user_prompt="usr",
        offline_fallback_fn=lambda: "Deterministic offline fallback",
    )
    assert res.status.provider == "offline_synthesizer"
    assert res.status.fallback_triggered is True
    assert res.text == "Deterministic offline fallback"
