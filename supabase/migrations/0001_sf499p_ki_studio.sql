-- Project SF-499p (Astryx-KG Lab + KI-Studio) namespaced schema inside Project RedAnt93
-- Strictly prefixed (`sf499p_*` / `ki_studio_*`) so existing RedAnt93 tables are untouched.
-- No API keys, OAuth tokens, or secrets are stored in these tables.

CREATE TABLE IF NOT EXISTS public.sf499p_research_sessions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  query TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'archived')),
  model_choice TEXT NOT NULL DEFAULT 'hydrogen',
  thinking_level TEXT NOT NULL DEFAULT 'high',
  node_count INTEGER NOT NULL DEFAULT 0,
  edge_count INTEGER NOT NULL DEFAULT 0,
  paper_count INTEGER NOT NULL DEFAULT 0,
  run_data_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  chat_history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ki_studio_documents (
  id TEXT PRIMARY KEY,
  session_id TEXT NULL REFERENCES public.sf499p_research_sessions(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  filename TEXT NOT NULL DEFAULT 'untitled.txt',
  file_type TEXT NOT NULL DEFAULT 'txt' CHECK (file_type IN ('txt', 'md', 'tex', 'docx', 'code', 'zip')),
  mode TEXT NOT NULL DEFAULT 'deterministic' CHECK (mode IN ('deterministic', 'gemini_bridge', 'agy', 'gemini_oauth', 'gemini_key')),
  register_name TEXT NOT NULL DEFAULT 'academic',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'reviewed', 'final', 'archived')),
  input_text TEXT NOT NULL DEFAULT '',
  output_text TEXT NOT NULL DEFAULT '',
  metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  pipeline_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  audit_log_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ki_studio_revisions (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES public.ki_studio_documents(id) ON DELETE CASCADE,
  version_num INTEGER NOT NULL DEFAULT 1,
  label TEXT NOT NULL DEFAULT 'Snapshot',
  output_text TEXT NOT NULL DEFAULT '',
  metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ki_studio_citations (
  id TEXT PRIMARY KEY,
  session_id TEXT NULL REFERENCES public.sf499p_research_sessions(id) ON DELETE SET NULL,
  cite_key TEXT NOT NULL,
  title TEXT NOT NULL,
  authors TEXT NOT NULL DEFAULT '',
  year INTEGER NULL,
  venue TEXT NOT NULL DEFAULT '',
  doi TEXT NOT NULL DEFAULT '',
  arxiv_id TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  bibtex TEXT NOT NULL DEFAULT '',
  apa TEXT NOT NULL DEFAULT '',
  ieee TEXT NOT NULL DEFAULT '',
  mla TEXT NOT NULL DEFAULT '',
  chicago TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ki_studio_presets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  enabled_stages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  voice_target NUMERIC(4,2) NOT NULL DEFAULT 0.50,
  intensity NUMERIC(4,2) NOT NULL DEFAULT 0.60,
  register_name TEXT NOT NULL DEFAULT 'academic',
  locked_terms_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_synonyms_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ki_studio_settings (
  id TEXT PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  value_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for fast ordering, search, and foreign-key lookups
CREATE INDEX IF NOT EXISTS idx_sf499p_sessions_updated ON public.sf499p_research_sessions (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ki_docs_updated ON public.ki_studio_documents (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ki_docs_session ON public.ki_studio_documents (session_id);
CREATE INDEX IF NOT EXISTS idx_ki_docs_status ON public.ki_studio_documents (status);
CREATE INDEX IF NOT EXISTS idx_ki_revs_doc ON public.ki_studio_revisions (document_id, version_num DESC);
CREATE INDEX IF NOT EXISTS idx_ki_cites_updated ON public.ki_studio_citations (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ki_cites_session ON public.ki_studio_citations (session_id);
CREATE INDEX IF NOT EXISTS idx_ki_presets_name ON public.ki_studio_presets (name);

-- Row Level Security matching Project RedAnt93's existing single-owner workspace posture
ALTER TABLE public.sf499p_research_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ki_studio_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ki_studio_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ki_studio_citations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ki_studio_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ki_studio_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sf499p_workspace_access ON public.sf499p_research_sessions;
CREATE POLICY sf499p_workspace_access ON public.sf499p_research_sessions
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS ki_studio_docs_access ON public.ki_studio_documents;
CREATE POLICY ki_studio_docs_access ON public.ki_studio_documents
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS ki_studio_revs_access ON public.ki_studio_revisions;
CREATE POLICY ki_studio_revs_access ON public.ki_studio_revisions
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS ki_studio_cites_access ON public.ki_studio_citations;
CREATE POLICY ki_studio_cites_access ON public.ki_studio_citations
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS ki_studio_presets_access ON public.ki_studio_presets;
CREATE POLICY ki_studio_presets_access ON public.ki_studio_presets
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS ki_studio_settings_access ON public.ki_studio_settings;
CREATE POLICY ki_studio_settings_access ON public.ki_studio_settings
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Seed 3 default KI-Studio presets (idempotent)
INSERT INTO public.ki_studio_presets (id, name, description, enabled_stages_json, voice_target, intensity, register_name, locked_terms_json, custom_synonyms_json, is_default)
VALUES
  ('preset_academic_safe', 'Academic IEEE/ACM Safe', 'Preserves equations, citations, DOIs, and formal scholarly cadence.', '[1,2,3,4,5,6,7,9,10,11,12,13,14,15]'::jsonb, 0.45, 0.55, 'academic', '[]'::jsonb, '{}'::jsonb, true),
  ('preset_balanced_natural', 'Balanced Natural Flow', 'Smooth burstiness sculpting with PDTB discourse rotation and FIFO synonym alignment.', '[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]'::jsonb, 0.65, 0.65, 'editorial', '[]'::jsonb, '{}'::jsonb, false),
  ('preset_deep_structural', 'Deep Structural Polish', 'Maximum n-gram chain breaking and sentence variance for high-entropy prose.', '[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]'::jsonb, 0.72, 0.85, 'technical', '[]'::jsonb, '{}'::jsonb, false)
ON CONFLICT (id) DO NOTHING;
