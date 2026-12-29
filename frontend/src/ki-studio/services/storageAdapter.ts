// Dual CRUD Storage Adapter:
//   Primary  : Project RedAnt93 Supabase Postgres (namespaced `sf499p_*` & `ki_studio_*` tables)
//   Fallback : Local FastAPI SQLite (`/api/ki/*`) or browser localStorage when offline

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { KICitationRecord, KIDocumentRecord, KIPresetRecord, KIRevisionRecord } from '../types';
import type { HistorySessionDetail, HistorySessionSummary } from '../../types/research';

const env = (import.meta as unknown as { env?: Record<string, string> }).env || {};

export const SUPABASE_URL = env.VITE_SUPABASE_URL || 'https://qkaqdautwirzgmtsmwgt.supabase.co';
export const SUPABASE_KEY =
  env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_-uLRt3Xnc79lr-C1d659Kg__By92H2j';

const API_BASE =
  env.VITE_API_BASE_URL ||
  (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1'
    ? 'http://127.0.0.1:8000'
    : 'http://localhost:8000');

let supabaseClient: SupabaseClient | null = null;
function getSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  if (!supabaseClient) {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false },
    });
  }
  return supabaseClient;
}

export type StorageBackendLabel = 'supabase_redant93' | 'local_sqlite' | 'browser_local';

const LS_DOCS = 'ki_studio_docs_v1';
const LS_REVS = 'ki_studio_revs_v1';
const LS_CITES = 'ki_studio_cites_v1';
const LS_PRESETS = 'ki_studio_presets_v1';

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore quota errors
  }
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

// ---------- Documents CRUD ----------
export async function listKIDocuments(search = '', status = ''): Promise<{
  items: KIDocumentRecord[];
  backend: StorageBackendLabel;
}> {
  const sb = getSupabase();
  if (sb) {
    try {
      let q = sb.from('ki_studio_documents').select('*').order('updated_at', { ascending: false });
      if (status) q = q.eq('status', status);
      if (search.trim()) {
        const s = search.trim();
        q = q.or(`title.ilike.%${s}%,filename.ilike.%${s}%`);
      }
      const { data, error } = await q;
      if (!error && Array.isArray(data)) {
        return { items: data as KIDocumentRecord[], backend: 'supabase_redant93' };
      }
    } catch {
      // fall through
    }
  }

  try {
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (status) qs.set('status', status);
    const res = await fetch(`${API_BASE}/api/ki/documents?${qs.toString()}`);
    if (res.ok) {
      const json = await res.json();
      return { items: json.documents || [], backend: 'local_sqlite' };
    }
  } catch {
    // fall through
  }

  let local = readLS<KIDocumentRecord[]>(LS_DOCS, []);
  if (status) local = local.filter((d) => d.status === status);
  if (search.trim()) {
    const s = search.trim().toLowerCase();
    local = local.filter((d) => d.title.toLowerCase().includes(s) || d.filename.toLowerCase().includes(s));
  }
  return { items: local, backend: 'browser_local' };
}

export async function saveKIDocument(
  doc: Omit<KIDocumentRecord, 'id' | 'created_at' | 'updated_at'> & { id?: string },
): Promise<{ item: KIDocumentRecord; backend: StorageBackendLabel }> {
  const now = new Date().toISOString();
  const payload: KIDocumentRecord = {
    ...doc,
    id: doc.id || uid('ki'),
    created_at: now,
    updated_at: now,
  };

  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('ki_studio_documents')
        .upsert(payload, { onConflict: 'id' })
        .select()
        .single();
      if (!error && data) {
        return { item: data as KIDocumentRecord, backend: 'supabase_redant93' };
      }
    } catch {
      // fall through
    }
  }

  try {
    const res = await fetch(`${API_BASE}/api/ki/documents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) return { item: (await res.json()) as KIDocumentRecord, backend: 'local_sqlite' };
  } catch {
    // fall through
  }

  const all = readLS<KIDocumentRecord[]>(LS_DOCS, []).filter((d) => d.id !== payload.id);
  writeLS(LS_DOCS, [payload, ...all]);
  return { item: payload, backend: 'browser_local' };
}

export async function patchKIDocument(
  id: string,
  patch: Partial<Pick<KIDocumentRecord, 'title' | 'status' | 'output_text' | 'metrics_json'>>,
): Promise<boolean> {
  const updated_at = new Date().toISOString();
  const sb = getSupabase();
  if (sb) {
    try {
      const { error } = await sb.from('ki_studio_documents').update({ ...patch, updated_at }).eq('id', id);
      if (!error) return true;
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(`${API_BASE}/api/ki/documents/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) return true;
  } catch {
    // fall through
  }
  const all = readLS<KIDocumentRecord[]>(LS_DOCS, []).map((d) =>
    d.id === id ? { ...d, ...patch, updated_at } : d,
  );
  writeLS(LS_DOCS, all);
  return true;
}

export async function deleteKIDocument(id: string): Promise<boolean> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { error } = await sb.from('ki_studio_documents').delete().eq('id', id);
      if (!error) return true;
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(`${API_BASE}/api/ki/documents/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) return true;
  } catch {
    // fall through
  }
  writeLS(
    LS_DOCS,
    readLS<KIDocumentRecord[]>(LS_DOCS, []).filter((d) => d.id !== id),
  );
  return true;
}

export async function clearAllKIDocuments(): Promise<boolean> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { error } = await sb.from('ki_studio_documents').delete().neq('id', '');
      if (!error) return true;
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(`${API_BASE}/api/ki/documents`, { method: 'DELETE' });
    if (res.ok) return true;
  } catch {
    // fall through
  }
  writeLS(LS_DOCS, []);
  return true;
}

// ---------- Revisions CRUD ----------
export async function listKIRevisions(docId: string): Promise<KIRevisionRecord[]> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('ki_studio_revisions')
        .select('*')
        .eq('document_id', docId)
        .order('version_num', { ascending: false });
      if (!error && Array.isArray(data)) return data as KIRevisionRecord[];
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(`${API_BASE}/api/ki/documents/${encodeURIComponent(docId)}/revisions`);
    if (res.ok) return (await res.json()).revisions || [];
  } catch {
    // fall through
  }
  return readLS<KIRevisionRecord[]>(LS_REVS, []).filter((r) => r.document_id === docId);
}

export async function createKIRevision(
  docId: string,
  label: string,
  output_text: string,
  metrics_json: KIRevisionRecord['metrics_json'],
): Promise<KIRevisionRecord> {
  const existing = await listKIRevisions(docId);
  const nextV = existing.length > 0 ? Math.max(...existing.map((r) => r.version_num)) + 1 : 1;
  const rev: KIRevisionRecord = {
    id: uid('rev'),
    document_id: docId,
    version_num: nextV,
    label: label || `v${nextV}`,
    output_text,
    metrics_json,
    created_at: new Date().toISOString(),
  };

  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb.from('ki_studio_revisions').insert(rev).select().single();
      if (!error && data) return data as KIRevisionRecord;
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(`${API_BASE}/api/ki/documents/${encodeURIComponent(docId)}/revisions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rev),
    });
    if (res.ok) return (await res.json()) as KIRevisionRecord;
  } catch {
    // fall through
  }
  writeLS(LS_REVS, [rev, ...readLS<KIRevisionRecord[]>(LS_REVS, [])]);
  return rev;
}

// ---------- Citations CRUD ----------
export async function listKICitations(search = ''): Promise<KICitationRecord[]> {
  const sb = getSupabase();
  if (sb) {
    try {
      let q = sb.from('ki_studio_citations').select('*').order('updated_at', { ascending: false });
      if (search.trim()) {
        const s = search.trim();
        q = q.or(`title.ilike.%${s}%,authors.ilike.%${s}%,cite_key.ilike.%${s}%`);
      }
      const { data, error } = await q;
      if (!error && Array.isArray(data)) return data as KICitationRecord[];
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(`${API_BASE}/api/ki/citations?search=${encodeURIComponent(search)}`);
    if (res.ok) return (await res.json()).citations || [];
  } catch {
    // fall through
  }
  let local = readLS<KICitationRecord[]>(LS_CITES, []);
  if (search.trim()) {
    const s = search.trim().toLowerCase();
    local = local.filter((c) => c.title.toLowerCase().includes(s) || c.cite_key.toLowerCase().includes(s));
  }
  return local;
}

export async function saveKICitation(
  cit: Omit<KICitationRecord, 'id' | 'created_at' | 'updated_at'> & { id?: string },
): Promise<KICitationRecord> {
  const now = new Date().toISOString();
  const payload: KICitationRecord = {
    ...cit,
    id: cit.id || uid('cit'),
    created_at: now,
    updated_at: now,
  };
  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('ki_studio_citations')
        .upsert(payload, { onConflict: 'id' })
        .select()
        .single();
      if (!error && data) return data as KICitationRecord;
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(`${API_BASE}/api/ki/citations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) return (await res.json()) as KICitationRecord;
  } catch {
    // fall through
  }
  const rest = readLS<KICitationRecord[]>(LS_CITES, []).filter((c) => c.id !== payload.id);
  writeLS(LS_CITES, [payload, ...rest]);
  return payload;
}

export async function deleteKICitation(id: string): Promise<boolean> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { error } = await sb.from('ki_studio_citations').delete().eq('id', id);
      if (!error) return true;
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(`${API_BASE}/api/ki/citations/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) return true;
  } catch {
    // fall through
  }
  writeLS(
    LS_CITES,
    readLS<KICitationRecord[]>(LS_CITES, []).filter((c) => c.id !== id),
  );
  return true;
}

// ---------- Presets CRUD ----------
export async function listKIPresets(): Promise<KIPresetRecord[]> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('ki_studio_presets')
        .select('*')
        .order('is_default', { ascending: false })
        .order('name', { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) return data as KIPresetRecord[];
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(`${API_BASE}/api/ki/presets`);
    if (res.ok) return (await res.json()).presets || [];
  } catch {
    // fall through
  }
  return readLS<KIPresetRecord[]>(LS_PRESETS, [
    {
      id: 'preset_academic_safe',
      name: 'Academic IEEE/ACM Safe',
      description: 'Preserves equations, citations, DOIs, and scholarly cadence.',
      enabled_stages_json: [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15],
      voice_target: 0.45,
      intensity: 0.55,
      register_name: 'academic',
      locked_terms_json: [],
      custom_synonyms_json: {},
      is_default: true,
    },
  ]);
}

export async function saveKIPreset(preset: KIPresetRecord): Promise<KIPresetRecord> {
  const payload = { ...preset, id: preset.id || uid('preset'), updated_at: new Date().toISOString() };
  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('ki_studio_presets')
        .upsert(payload, { onConflict: 'id' })
        .select()
        .single();
      if (!error && data) return data as KIPresetRecord;
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(`${API_BASE}/api/ki/presets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) return (await res.json()) as KIPresetRecord;
  } catch {
    // fall through
  }
  const rest = readLS<KIPresetRecord[]>(LS_PRESETS, []).filter((p) => p.id !== payload.id);
  writeLS(LS_PRESETS, [payload, ...rest]);
  return payload;
}

export async function deleteKIPreset(id: string): Promise<boolean> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { error } = await sb.from('ki_studio_presets').delete().eq('id', id);
      if (!error) return true;
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(`${API_BASE}/api/ki/presets/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) return true;
  } catch {
    // fall through
  }
  writeLS(
    LS_PRESETS,
    readLS<KIPresetRecord[]>(LS_PRESETS, []).filter((p) => p.id !== id),
  );
  return true;
}

// ---------- Cloud Mirror for SF-499p Research Sessions (RedAnt93) ----------
export async function syncSessionToRedAnt93(detail: HistorySessionDetail): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  try {
    const { error } = await sb.from('sf499p_research_sessions').upsert(
      {
        id: detail.id,
        title: detail.title,
        query: detail.query,
        status: detail.status,
        model_choice: detail.model_choice,
        thinking_level: detail.thinking_level,
        node_count: detail.node_count,
        edge_count: detail.edge_count,
        paper_count: detail.paper_count,
        run_data_json: detail.run_data || {},
        chat_history_json: detail.chat_history || [],
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    );
    return !error;
  } catch {
    return false;
  }
}

export async function listRedAnt93Sessions(): Promise<HistorySessionSummary[]> {
  const sb = getSupabase();
  if (!sb) return [];
  try {
    const { data, error } = await sb
      .from('sf499p_research_sessions')
      .select('id,title,query,status,model_choice,thinking_level,node_count,edge_count,paper_count,created_at,updated_at')
      .order('updated_at', { ascending: false })
      .limit(20);
    if (!error && Array.isArray(data)) return data as HistorySessionSummary[];
  } catch {
    // ignore
  }
  return [];
}
