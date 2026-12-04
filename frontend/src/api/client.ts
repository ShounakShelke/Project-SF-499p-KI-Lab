import type {
  ChatTurn,
  HealthResponse,
  HistorySessionDetail,
  HistorySessionSummary,
  ModelChoice,
  PaperMetadata,
  ReferenceItem,
  ResearchRunResponse,
  SettingsPayload,
  ThinkingLevel,
} from '../types/research';

const defaultApiBase =
  typeof window !== 'undefined' && window.location.hostname
    ? `${window.location.protocol}//${window.location.hostname}:8000`
    : 'http://127.0.0.1:8000';

const API_BASE =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL ||
  defaultApiBase;

function authHeaders(oauthToken?: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (oauthToken) {
    headers.Authorization = `Bearer ${oauthToken}`;
  }
  return headers;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) throw new Error(`Health check failed (${res.status})`);
  return res.json();
}

export async function fetchSettings(): Promise<SettingsPayload> {
  const res = await fetch(`${API_BASE}/api/settings`);
  if (!res.ok) throw new Error(`Failed to load settings (${res.status})`);
  return res.json();
}

export async function saveSettings(payload: SettingsPayload): Promise<SettingsPayload> {
  const res = await fetch(`${API_BASE}/api/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to save settings (${res.status})`);
  return res.json();
}

export async function discoverSurveys(query: string): Promise<PaperMetadata[]> {
  const res = await fetch(`${API_BASE}/api/survey/discover`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error(`Survey discovery failed (${res.status})`);
  const data = await res.json();
  return data.surveys || [];
}

export async function uploadSeedSurvey(file: File): Promise<{
  seed_id: string;
  title: string;
  extracted_references: ReferenceItem[];
  text_preview: string;
}> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE}/api/survey/upload`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(`Survey PDF parse failed (${res.status})`);
  return res.json();
}

export interface RunPipelineParams {
  query: string;
  seed_survey_id?: string | null;
  seed_survey_title?: string | null;
  seed_references?: ReferenceItem[];
  deep_scrape: boolean;
  citation_depth: number;
  model_choice: ModelChoice;
  thinking_level: ThinkingLevel;
  force_local?: boolean;
  oauth_token?: string | null;
}

export async function streamResearchPipeline(
  params: RunPipelineParams,
  handlers: {
    onEvent: (eventName: string, payload: Record<string, unknown>) => void;
    onComplete: (result: ResearchRunResponse) => void;
    onError: (msg: string) => void;
  },
): Promise<void> {
  const { oauth_token, ...body } = params;
  const res = await fetch(`${API_BASE}/api/research/stream`, {
    method: 'POST',
    headers: authHeaders(oauth_token),
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) {
    throw new Error(`Pipeline request failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let currentEvent = 'message';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (line.startsWith('event:')) {
        currentEvent = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        const raw = line.slice(5).trim();
        if (!raw) continue;
        try {
          const parsed = JSON.parse(raw);
          if (currentEvent === 'run_complete') {
            handlers.onComplete(parsed as ResearchRunResponse);
          } else if (currentEvent === 'error') {
            handlers.onError(String(parsed.message || 'Pipeline error'));
          } else {
            handlers.onEvent(currentEvent, parsed);
          }
        } catch {
          // Ignore incomplete keep-alive chunks
        }
      }
    }
  }
}

export async function sendChatMessage(params: {
  run_id?: string | null;
  message: string;
  node_id?: string | null;
  history: ChatTurn[];
  model_choice: ModelChoice;
  thinking_level: ThinkingLevel;
  oauth_token?: string | null;
}) {
  const { oauth_token, ...body } = params;
  const res = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: authHeaders(oauth_token),
    body: JSON.stringify({
      ...body,
      history: body.history.map((h) => ({ role: h.role, content: h.content })),
    }),
  });
  if (!res.ok) throw new Error(`Chat failed (${res.status})`);
  return res.json();
}

export async function streamChatMessage(
  params: {
    run_id?: string | null;
    message: string;
    node_id?: string | null;
    history: ChatTurn[];
    model_choice: ModelChoice;
    thinking_level: ThinkingLevel;
    oauth_token?: string | null;
  },
  handlers: {
    onStep: (step: string) => void;
    onComplete: (resp: {
      reply: string;
      cited_node_ids: string[];
      trace_id?: string | null;
      llm_status: { model: string; provider: string };
    }) => void;
    onError: (msg: string) => void;
  },
): Promise<void> {
  const { oauth_token, ...body } = params;
  const res = await fetch(`${API_BASE}/api/chat/stream`, {
    method: 'POST',
    headers: authHeaders(oauth_token),
    body: JSON.stringify({
      ...body,
      history: body.history.map((h) => ({ role: h.role, content: h.content })),
    }),
  });
  if (!res.ok || !res.body) {
    throw new Error(`Chat stream failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let currentEvent = 'message';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (line.startsWith('event:')) {
        currentEvent = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        const raw = line.slice(5).trim();
        if (!raw) continue;
        try {
          const parsed = JSON.parse(raw);
          if (currentEvent === 'chat_step' && parsed.step) {
            handlers.onStep(String(parsed.step));
          } else if (currentEvent === 'chat_complete') {
            handlers.onComplete(parsed);
          } else if (currentEvent === 'error') {
            handlers.onError(String(parsed.message || 'Chat stream error'));
          }
        } catch {
          // Ignore partial chunks
        }
      }
    }
  }
}

export async function fetchHistory(): Promise<HistorySessionSummary[]> {
  const res = await fetch(`${API_BASE}/api/history`);
  if (!res.ok) throw new Error(`Failed to fetch history (${res.status})`);
  const data = await res.json();
  return data.sessions || [];
}

export async function saveSessionToHistory(payload: {
  session_id: string;
  title: string;
  query: string;
  model_choice: ModelChoice;
  thinking_level: ThinkingLevel;
  chat_history: ChatTurn[];
  run_data?: ResearchRunResponse;
}): Promise<HistorySessionDetail> {
  const res = await fetch(`${API_BASE}/api/history/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to save session (${res.status})`);
  return res.json();
}

export async function loadHistorySession(sessionId: string): Promise<HistorySessionDetail> {
  const res = await fetch(`${API_BASE}/api/history/${encodeURIComponent(sessionId)}`);
  if (!res.ok) throw new Error(`Failed to load session (${res.status})`);
  return res.json();
}

export async function updateHistorySession(
  sessionId: string,
  patch: { title?: string; status?: string },
): Promise<HistorySessionDetail> {
  const res = await fetch(`${API_BASE}/api/history/${encodeURIComponent(sessionId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(`Failed to update session (${res.status})`);
  return res.json();
}

export async function deleteHistorySession(sessionId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/history/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`Failed to delete session (${res.status})`);
}

export async function clearAllHistory(): Promise<void> {
  const res = await fetch(`${API_BASE}/api/history`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`Failed to clear history (${res.status})`);
}

export function getBundleDownloadUrl(
  runId: string,
  fmt: 'nodes_csv' | 'edges_csv' | 'graph_json' | 'py' | 'ipynb' | 'zip',
): string {
  return `${API_BASE}/api/export/${encodeURIComponent(runId)}/bundle?fmt=${fmt}`;
}

export async function exportWorkspaceTarget(
  target: 'drive' | 'docs' | 'sheets',
  runId: string,
  title: string,
  oauthToken?: string | null,
) {
  const res = await fetch(`${API_BASE}/api/export/${target}`, {
    method: 'POST',
    headers: authHeaders(oauthToken),
    body: JSON.stringify({ run_id: runId, title }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || `Google ${target} export failed`);
  return data;
}
