export type ModelChoice = 'hydrogen' | 'neon' | 'carbon' | 'argon';
export type ThinkingLevel = 'low' | 'medium' | 'high' | 'xhigh';

export interface ReferenceItem {
  id: string;
  title: string;
  venue?: string | null;
  year?: number | null;
  doi?: string | null;
  arxiv_id?: string | null;
  url?: string | null;
}

export interface PaperMetadata {
  id: string;
  title: string;
  authors: string[];
  year?: number | null;
  venue?: string | null;
  abstract: string;
  doi?: string | null;
  arxiv_id?: string | null;
  url?: string | null;
  pdf_url?: string | null;
  citation_count: number;
  is_survey: boolean;
  is_influential: boolean;
  source: string;
  tldr?: string | null;
  references: ReferenceItem[];
  hop: number;
}

export interface AcademicSourcesConfig {
  semantic_scholar: boolean;
  openalex: boolean;
  core: boolean;
  arxiv: boolean;
  crossref: boolean;
  acl_anthology: boolean;
  neurips: boolean;
  scienceopen: boolean;
  sciencedirect_oa: boolean;
  deep_scrape_scholar: boolean;
  deep_scrape_researchgate: boolean;
  deep_scrape_jstor: boolean;
  deep_scrape_consensus: boolean;
  scrape_delay_seconds: number;
}

export interface PromptTemplatesConfig {
  lit_review_prompt: string;
  audit_plan_prompt: string;
  google_doc_header: string;
  csv_node_columns: string[];
  csv_edge_columns: string[];
}

export interface SettingsPayload {
  google_oauth_client_id: string;
  default_model: ModelChoice;
  default_thinking_level: ThinkingLevel;
  max_citation_depth: number;
  prefer_apple_foundation_models: boolean;
  custom_local_llm_url: string;
  custom_local_llm_model: string;
  sources: AcademicSourcesConfig;
  templates: PromptTemplatesConfig;
}

export interface HealthResponse {
  status: string;
  python_version: string;
  platform_arch: string;
  adc_available: boolean;
  apple_fm_available: boolean;
  apple_fm_reason: string;
  custom_local_configured: boolean;
}

export interface TraceEntry {
  trace_id: string;
  agent: string;
  snippet: string;
}

export interface KGNodeData {
  id: string;
  label: string;
  type: 'Survey' | 'Paper' | 'Dataset' | 'Model' | 'Metric' | 'CodeRepo' | string;
  year?: number | null;
  venue?: string | null;
  citation_count?: number;
  abstract?: string;
  url?: string;
  source?: string;
  traces?: TraceEntry[];
}

export interface KGEdgeData {
  id: string;
  source: string;
  target: string;
  relation: string;
  evidence?: string;
}

export interface CytoscapeElement {
  data: KGNodeData | KGEdgeData;
}

export interface DatasetTrainingRow {
  paper_id: string;
  paper_title: string;
  dataset: string;
  split: string;
  preprocessing: string;
  architecture: string;
  hyperparameters: string;
  compute: string;
  repo_url: string;
}

export interface LLMStatusInfo {
  provider: string;
  model: string;
  fallback_triggered: boolean;
  reason?: string | null;
}

export interface ResearchRunResponse {
  run_id: string;
  query: string;
  llm_status: LLMStatusInfo;
  papers: PaperMetadata[];
  kg_cytoscape: {
    elements: CytoscapeElement[];
  };
  kg_exports: {
    nodes_csv: string;
    edges_csv: string;
    graph_json: string;
  };
  lit_review: string;
  datasets_training: DatasetTrainingRow[];
  audit_checklist: string;
  pytest_script: string;
  notebook_json: string;
  scraper_warnings: string[];
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
  cited_node_ids?: string[];
  trace_id?: string | null;
  provider?: string;
  thinking_steps?: string[];
}

export interface HistorySessionSummary {
  id: string;
  title: string;
  query: string;
  status: 'active' | 'paused' | 'completed' | string;
  model_choice: ModelChoice;
  thinking_level: ThinkingLevel;
  node_count: number;
  edge_count: number;
  paper_count: number;
  created_at: string;
  updated_at: string;
}

export interface HistorySessionDetail extends HistorySessionSummary {
  run_data: ResearchRunResponse;
  chat_history: ChatTurn[];
}

export interface PipelineStepState {
  id: string;
  num: string;
  space: string;
  title: string;
  subtitle: string;
  status: 'idle' | 'running' | 'done';
}
