import React, { useState } from 'react';
import * as stylex from '@stylexjs/stylex';
import { CheckCircle2, LogOut, Save, ShieldCheck } from 'lucide-react';
import { colors } from '../theme/tokens.stylex';
import type { HealthResponse, ModelChoice, SettingsPayload, ThinkingLevel } from '../types/research';

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: () => void };
        };
      };
    };
  }
}

const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/generative-language.retriever',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/spreadsheets',
].join(' ');

const styles = stylex.create({
  card: {
    backgroundColor: colors.bgCard,
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '18px',
    padding: '24px',
  },
  eyebrow: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '11px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginBottom: '6px',
  },
  title: {
    margin: '0 0 16px 0',
    fontSize: '22px',
    fontWeight: 700,
    color: colors.textPrimary,
  },
  tabsRow: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
    marginBottom: '22px',
  },
  pillBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    borderRadius: '999px',
    padding: '7px 14px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
    backgroundColor: colors.bgCard,
    color: colors.textPrimary,
    fontFamily: 'inherit',
  },
  pillActive: {
    backgroundColor: colors.accentPillActive,
    color: colors.accentPillText,
  },
  panel: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    fontSize: '13.5px',
    color: colors.textPrimary,
  },
  callout: {
    padding: '14px',
    borderRadius: '12px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgCardSageSoft,
  },
  input: {
    width: '100%',
    maxWidth: '640px',
    padding: '10px 12px',
    borderRadius: '10px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgInput,
    color: colors.textPrimary,
    fontSize: '13px',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
  },
  textarea: {
    width: '100%',
    minHeight: '88px',
    padding: '10px 12px',
    borderRadius: '10px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgInput,
    color: colors.textPrimary,
    fontSize: '12.5px',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
  },
  checkGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '10px',
  },
  checkItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 12px',
    borderRadius: '10px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: colors.borderCrisp,
    backgroundColor: colors.bgCardOchreSoft,
    fontSize: '12.5px',
    cursor: 'pointer',
  },
});

interface SettingsPageProps {
  settings: SettingsPayload;
  health: HealthResponse | null;
  oauthToken: string | null;
  onSetOAuthToken: (token: string | null) => void;
  onSaveSettings: (updated: SettingsPayload) => Promise<void>;
  onBackToWorkspace: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  health,
  oauthToken,
  onSetOAuthToken,
  onSaveSettings,
  onBackToWorkspace,
}) => {
  const [tab, setTab] = useState<1 | 2 | 3 | 4>(1);
  const [draft, setDraft] = useState<SettingsPayload>(settings);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [oauthMsg, setOauthMsg] = useState<string | null>(null);

  const handleSave = async () => {
    await onSaveSettings(draft);
    setSavedMsg('Settings saved cleanly.');
    setTimeout(() => setSavedMsg(null), 2500);
  };

  const handleGoogleSignIn = () => {
    const clientId = draft.google_oauth_client_id.trim();
    if (!clientId) {
      setOauthMsg('Enter your Google OAuth 2.0 Web Client ID first.');
      return;
    }
    const tokenClient = window.google?.accounts?.oauth2?.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_SCOPES,
      callback: (resp) => {
        if (resp.access_token) {
          onSetOAuthToken(resp.access_token);
          setOauthMsg('Signed in with Google OAuth 2.0 (Gemini + Drive + Docs + Sheets active).');
        } else {
          setOauthMsg(`OAuth error: ${resp.error || 'cancelled'}`);
        }
      },
    });
    if (!tokenClient) {
      setOauthMsg('Google Identity Services script still loading or offline. Local Apple fallback remains active.');
      return;
    }
    tokenClient.requestAccessToken();
  };

  return (
    <section {...stylex.props(styles.card)}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <div {...stylex.props(styles.eyebrow)}>CONFIGURATION &amp; INTEGRATIONS</div>
          <h2 {...stylex.props(styles.title)}>Workspace Settings</h2>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="button" {...stylex.props(styles.pillBtn)} onClick={onBackToWorkspace}>
            ← Back to Studio
          </button>
          <button type="button" {...stylex.props(styles.pillBtn, styles.pillActive)} onClick={handleSave}>
            <Save size={14} /> Save Settings
          </button>
        </div>
      </div>

      {savedMsg && <p style={{ fontSize: '12.5px', fontWeight: 600 }}>{savedMsg}</p>}

      <div {...stylex.props(styles.tabsRow)}>
        {[
          [1, '1. Google OAuth & Scopes'],
          [2, '2. Model & Apple Fallback'],
          [3, '3. Academic Sources & Scrapers'],
          [4, '4. Prompt & Export Templates'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id as 1 | 2 | 3 | 4)}
            {...stylex.props(styles.pillBtn, tab === id && styles.pillActive)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 1 && (
        <div {...stylex.props(styles.panel)}>
          <div {...stylex.props(styles.callout)}>
            <strong>No Gemini API Key Required:</strong> Sign in with a Google OAuth 2.0 Web Client ID (with{' '}
            <code>http://localhost:5173</code> in Authorized JavaScript Origins) for Gemini 4 + Drive + Docs + Sheets.
            If unconfigured, the backend cascades automatically to local <code>gcloud</code> ADC or Apple On-Device
            FoundationModels.
          </div>

          <label>
            <div {...stylex.props(styles.eyebrow)}>GOOGLE OAUTH 2.0 CLIENT ID</div>
            <input
              value={draft.google_oauth_client_id}
              onChange={(e) => setDraft({ ...draft, google_oauth_client_id: e.target.value })}
              placeholder="xxxxxxxxxxxx-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.apps.googleusercontent.com"
              {...stylex.props(styles.input)}
            />
          </label>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" {...stylex.props(styles.pillBtn, styles.pillActive)} onClick={handleGoogleSignIn}>
              <ShieldCheck size={14} /> Sign in with Google
            </button>
            {oauthToken && (
              <button type="button" {...stylex.props(styles.pillBtn)} onClick={() => onSetOAuthToken(null)}>
                <LogOut size={14} /> Disconnect OAuth
              </button>
            )}
            <span style={{ fontSize: '12px', fontFamily: 'ui-monospace, monospace' }}>
              ADC Status: {health?.adc_available ? 'Detected' : 'Not configured'}
            </span>
          </div>

          {oauthMsg && <p style={{ margin: 0, fontSize: '12.5px' }}>{oauthMsg}</p>}
        </div>
      )}

      {tab === 2 && (
        <div {...stylex.props(styles.panel)}>
          <div {...stylex.props(styles.callout)}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
              <CheckCircle2 size={16} /> Native Apple On-Device Model (`FoundationModels.framework`)
            </div>
            <div style={{ marginTop: '6px', fontSize: '12.5px' }}>
              Runtime: Python {health?.python_version || '3.9.6'} ({health?.platform_arch || 'arm64'}) · Apple FM Status:{' '}
              <strong>{health?.apple_fm_available ? 'Available' : health?.apple_fm_reason || 'Checked on run'}</strong>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
            <label>
              <div {...stylex.props(styles.eyebrow)}>DEFAULT GEMINI 4 MODEL</div>
              <select
                value={draft.default_model}
                onChange={(e) => setDraft({ ...draft, default_model: e.target.value as ModelChoice })}
                {...stylex.props(styles.input)}
              >
                <option value="hydrogen">gemini-4-hydrogen (Balanced Daily Driver)</option>
                <option value="neon">gemini-4-neon (Frontier Intelligence · Paid)</option>
                <option value="carbon">gemini-4-carbon (Max Reasoning)</option>
                <option value="argon">gemini-4-argon (Fast Interactive)</option>
              </select>
            </label>

            <label>
              <div {...stylex.props(styles.eyebrow)}>DEFAULT THINKING LEVEL</div>
              <select
                value={draft.default_thinking_level}
                onChange={(e) => setDraft({ ...draft, default_thinking_level: e.target.value as ThinkingLevel })}
                {...stylex.props(styles.input)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="xhigh">XHigh (Hydrogen/Neon)</option>
              </select>
            </label>

            <label>
              <div {...stylex.props(styles.eyebrow)}>MAX CITATION DEPTH</div>
              <select
                value={draft.max_citation_depth}
                onChange={(e) => setDraft({ ...draft, max_citation_depth: Number(e.target.value) })}
                {...stylex.props(styles.input)}
              >
                <option value={1}>1-Hop Seed &amp; Direct Citations</option>
                <option value={2}>2-Hop Prior &amp; Derivative Expansion</option>
              </select>
            </label>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={draft.prefer_apple_foundation_models}
              onChange={(e) => setDraft({ ...draft, prefer_apple_foundation_models: e.target.checked })}
            />
            Prefer native Apple On-Device FoundationModels (`SystemLanguageModel.default`) when offline or unauthenticated
          </label>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <label style={{ flex: '1 1 260px' }}>
              <div {...stylex.props(styles.eyebrow)}>OPTIONAL CUSTOM OPENAI-COMPATIBLE LOCAL URL</div>
              <input
                value={draft.custom_local_llm_url}
                onChange={(e) => setDraft({ ...draft, custom_local_llm_url: e.target.value })}
                placeholder="Optional (leave blank to use built-in Apple model)"
                {...stylex.props(styles.input)}
              />
            </label>
            <label style={{ flex: '1 1 200px' }}>
              <div {...stylex.props(styles.eyebrow)}>OPTIONAL CUSTOM MODEL NAME</div>
              <input
                value={draft.custom_local_llm_model}
                onChange={(e) => setDraft({ ...draft, custom_local_llm_model: e.target.value })}
                placeholder="Optional"
                {...stylex.props(styles.input)}
              />
            </label>
          </div>
        </div>
      )}

      {tab === 3 && (
        <div {...stylex.props(styles.panel)}>
          <div {...stylex.props(styles.eyebrow)}>OPEN ACADEMIC APIS</div>
          <div {...stylex.props(styles.checkGrid)}>
            {(
              [
                ['semantic_scholar', 'Semantic Scholar'],
                ['openalex', 'OpenAlex'],
                ['core', 'CORE Open Access'],
                ['arxiv', 'arXiv Preprints'],
                ['crossref', 'Crossref DOIs'],
                ['acl_anthology', 'ACL Anthology'],
                ['neurips', 'NeurIPS Proceedings'],
                ['scienceopen', 'ScienceOpen'],
                ['sciencedirect_oa', 'ScienceDirect Open Access'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} {...stylex.props(styles.checkItem)}>
                <input
                  type="checkbox"
                  checked={draft.sources[key]}
                  onChange={(e) =>
                    setDraft({ ...draft, sources: { ...draft.sources, [key]: e.target.checked } })
                  }
                />
                {label}
              </label>
            ))}
          </div>

          <div {...stylex.props(styles.eyebrow)}>ON-DEMAND PLAYWRIGHT DEEP SCRAPER TARGETS</div>
          <div {...stylex.props(styles.checkGrid)}>
            {(
              [
                ['deep_scrape_scholar', 'Google Scholar'],
                ['deep_scrape_researchgate', 'ResearchGate'],
                ['deep_scrape_jstor', 'JSTOR'],
                ['deep_scrape_consensus', 'Consensus'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} {...stylex.props(styles.checkItem)}>
                <input
                  type="checkbox"
                  checked={draft.sources[key]}
                  onChange={(e) =>
                    setDraft({ ...draft, sources: { ...draft.sources, [key]: e.target.checked } })
                  }
                />
                {label}
              </label>
            ))}
          </div>

          <label>
            <div {...stylex.props(styles.eyebrow)}>POLITE SCRAPE DELAY (SECONDS)</div>
            <input
              type="number"
              min={1}
              max={15}
              step={0.5}
              value={draft.sources.scrape_delay_seconds}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  sources: { ...draft.sources, scrape_delay_seconds: Number(e.target.value) || 2.0 },
                })
              }
              {...stylex.props(styles.input)}
            />
          </label>
        </div>
      )}

      {tab === 4 && (
        <div {...stylex.props(styles.panel)}>
          <label>
            <div {...stylex.props(styles.eyebrow)}>LITERATURE REVIEW AGENT PROMPT</div>
            <textarea
              value={draft.templates.lit_review_prompt}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  templates: { ...draft.templates, lit_review_prompt: e.target.value },
                })
              }
              {...stylex.props(styles.textarea)}
            />
          </label>

          <label>
            <div {...stylex.props(styles.eyebrow)}>AUDIT &amp; VERIFICATION PLAN PROMPT</div>
            <textarea
              value={draft.templates.audit_plan_prompt}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  templates: { ...draft.templates, audit_plan_prompt: e.target.value },
                })
              }
              {...stylex.props(styles.textarea)}
            />
          </label>

          <label>
            <div {...stylex.props(styles.eyebrow)}>GOOGLE DOCS HEADER FORMAT</div>
            <input
              value={draft.templates.google_doc_header}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  templates: { ...draft.templates, google_doc_header: e.target.value },
                })
              }
              {...stylex.props(styles.input)}
            />
          </label>

          <label>
            <div {...stylex.props(styles.eyebrow)}>NODES.CSV COLUMN ORDER (COMMA SEPARATED)</div>
            <input
              value={draft.templates.csv_node_columns.join(', ')}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  templates: {
                    ...draft.templates,
                    csv_node_columns: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  },
                })
              }
              {...stylex.props(styles.input)}
            />
          </label>
        </div>
      )}
    </section>
  );
};
