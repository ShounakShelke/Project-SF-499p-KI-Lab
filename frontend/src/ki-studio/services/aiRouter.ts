import type { DocFileType, EngineMode, PipelineConfig, PipelineResult } from '../types';
import { runDeterministicPipeline } from '../engine/deterministicPipeline';
import { restoreStructuredContent, shieldStructuredContent, verifyIntegrity } from '../engine/tokenShield';
import { scrubInvisibleUnicode } from '../engine/unicodeScrubber';
import { computeTextMetrics } from '../engine/metricsScorer';
import { getBridgeToken, getBridgeUrl, pairBridgeDirect } from './bridgeClient';

const KEY_STORAGE = 'ki_studio_direct_gemini_key';

export function getSavedDirectApiKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function saveDirectApiKey(key: string): void {
  try {
    if (key.trim()) localStorage.setItem(KEY_STORAGE, key.trim());
    else localStorage.removeItem(KEY_STORAGE);
  } catch {
    // ignore
  }
}

export interface HybridRunOptions {
  inputText: string;
  fileType: DocFileType;
  mode: EngineMode;
  config: PipelineConfig;
  oauthToken?: string | null;
  modelChoice?: string;
  thinkingLevel?: string;
}

export interface HybridRunOutput extends PipelineResult {
  providerLabel: string;
  aiApplied: boolean;
  aiNote?: string;
}

async function callDirectGemini(
  text: string,
  register: string,
  auth: { oauthToken?: string | null; apiKey?: string },
): Promise<string> {
  const sys =
    `You are KI-Studio. Refine sentence flow and natural burstiness in ${register} register. ` +
    `Preserve EVERY ⟦KI_LOCK_...⟧ placeholder, number, formula, and citation EXACTLY verbatim. Output ONLY the refined text.`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  let url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
  if (auth.apiKey) {
    url += `?key=${encodeURIComponent(auth.apiKey)}`;
  } else if (auth.oauthToken) {
    headers.Authorization = `Bearer ${auth.oauthToken}`;
  } else {
    throw new Error('No Gemini OAuth token or API key provided.');
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      system_instruction: { parts: [{ text: sys }] },
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: { temperature: 0.45 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini API HTTP ${res.status}`);
  const data = await res.json();
  const reply = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || '';
  if (!reply.trim()) throw new Error('Empty Gemini response');
  return reply.trim();
}

export async function runHybridPipeline(opts: HybridRunOptions): Promise<HybridRunOutput> {
  // Always run deterministic 15-stage pipeline first (zero hallucinations, instant baseline)
  const det = runDeterministicPipeline(opts.inputText, opts.fileType, opts.config);

  if (opts.mode === 'deterministic') {
    return {
      ...det,
      providerLabel: 'Pure Deterministic (Browser RAM)',
      aiApplied: false,
    };
  }

  // Re-shield the deterministic output before sending ONLY shielded text to Gemini / agy
  const scrub = scrubInvisibleUnicode(opts.inputText, opts.fileType === 'tex');
  const vault = shieldStructuredContent(scrub.text, opts.fileType, opts.config.lockedTerms);
  const preRefined = runDeterministicPipeline(opts.inputText, opts.fileType, {
    ...opts.config,
    enabledStages: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  });
  const shieldedPayload = preRefined.outputText;

  try {
    let aiText = '';
    let providerLabel: string = opts.mode;

    if (opts.mode === 'gemini_bridge' || opts.mode === 'agy') {
      const bridgeBase = getBridgeUrl();
      let token = getBridgeToken();
      if (!token) token = await pairBridgeDirect(bridgeBase);
      if (!token) throw new Error('Local bridge not paired. Click Connect Bridge or run `node local-bridge/server.mjs`.');
      const endpoint = opts.mode === 'agy' ? '/api/agy' : '/api/gemini';
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-KI-Bridge-Token': token,
      };
      if (opts.oauthToken) headers.Authorization = `Bearer ${opts.oauthToken}`;
      const res = await fetch(`${bridgeBase}${endpoint}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text: shieldedPayload,
          register: opts.config.register,
          persona: opts.fileType === 'code' ? opts.config.codePersona : '',
          model_choice: opts.modelChoice || 'hydrogen',
          thinking_level: opts.thinkingLevel || 'medium',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Bridge HTTP ${res.status}`);
      aiText = String(data.refined_text || '').trim();
      providerLabel = opts.mode === 'agy'
        ? 'Antigravity (agy) Terminal'
        : String(data.llm_status?.model || 'Local Gemini Bridge');
    } else if (opts.mode === 'gemini_oauth') {
      aiText = await callDirectGemini(shieldedPayload, opts.config.register, { oauthToken: opts.oauthToken });
      providerLabel = 'Gemini (Google OAuth 2.0)';
    } else if (opts.mode === 'gemini_key') {
      const key = getSavedDirectApiKey();
      aiText = await callDirectGemini(shieldedPayload, opts.config.register, { apiKey: key });
      providerLabel = 'Gemini (Direct Key)';
    }

    if (!aiText) throw new Error('AI engine returned empty text.');

    // Stage 13: Verify EVERY locked token survived AI refinement verbatim
    const check = verifyIntegrity(aiText, vault);
    if (!check.pass) {
      return {
        ...det,
        providerLabel: `${providerLabel} → Guard Rollback`,
        aiApplied: false,
        aiNote: `AI dropped ${check.droppedLocks.length} locked token(s); automatically fell back to verified deterministic output.`,
      };
    }

    const restored = restoreStructuredContent(aiText, vault);
    const afterMetrics = computeTextMetrics(restored, {
      watermarksPurged: scrub.totalPurged,
      lockedTokensCount: vault.tokens.size,
      integrityPass: true,
      integrityNote: `${providerLabel} verified: all ${vault.tokens.size} locked tokens preserved 100%.`,
    });

    return {
      ...det,
      outputText: restored,
      afterMetrics,
      providerLabel,
      aiApplied: true,
      aiNote: `Refined via ${providerLabel} with 100% locked-token verification.`,
    };
  } catch (err) {
    return {
      ...det,
      providerLabel: 'Deterministic Fallback',
      aiApplied: false,
      aiNote: `${err instanceof Error ? err.message : String(err)} — showing verified deterministic result.`,
    };
  }
}
