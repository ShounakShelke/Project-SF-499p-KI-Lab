export type EngineMode =
  | 'deterministic'
  | 'gemini_bridge'
  | 'agy'
  | 'gemini_oauth'
  | 'gemini_key';

export type RegisterType = 'academic' | 'medical' | 'technical' | 'editorial';
export type CodePersona = 'beginner' | 'intermediate' | 'architect';
export type DocFileType = 'txt' | 'md' | 'tex' | 'docx' | 'code' | 'zip';
export type DocStatus = 'draft' | 'reviewed' | 'final' | 'archived';

export type StudioTab =
  | 'document'
  | 'code'
  | 'zip'
  | 'citations'
  | 'inspector'
  | 'drafts';

export type RoutePage =
  | 'home'
  | 'kg-lab'
  | 'ki-studio'
  | 'code'
  | 'citations'
  | 'history'
  | 'settings';

export interface StageAuditEntry {
  stage: number;
  name: string;
  enabled: boolean;
  changedCount: number;
  durationMs: number;
  detail: string;
}

export interface TextMetrics {
  wordCount: number;
  charCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  sentenceLengthStd: number;
  burstiness: number; // std / mean
  lexicalDiversityTTR: number; // unique / total words
  perplexityProxy: number; // bigram/trigram entropy proxy
  maxNGramRepeatPct: number;
  fleschKincaidGrade: number;
  watermarksPurged: number;
  lockedTokensCount: number;
  integrityPass: boolean;
  integrityNote: string;
  humanScore: number; // 0..100 composite human-likeness index
  aiRiskScore: number; // 0..100 estimated AI/formulaic risk score (lower is better)
  aiVerdict: 'PASS' | 'REVIEW' | 'FLAGGED';
  aiSignalCount: number;
  detectedSignals: string[];
}

export interface PipelineConfig {
  enabledStages: number[]; // 1..15
  intensity: number; // 0.1..1.0
  voiceTarget: number; // 0 (passive) .. 1 (active)
  register: RegisterType;
  codePersona: CodePersona;
  lockedTerms: string[];
  customSynonyms: Record<string, string>;
}

export interface PipelineResult {
  outputText: string;
  beforeMetrics: TextMetrics;
  afterMetrics: TextMetrics;
  auditLog: StageAuditEntry[];
  lockedCount: number;
  watermarksPurged: number;
  droppedLocks: string[];
  rolledBackSegments: number;
}

export interface KIDocumentRecord {
  id: string;
  session_id?: string | null;
  title: string;
  filename: string;
  file_type: DocFileType;
  mode: EngineMode;
  register_name: RegisterType;
  status: DocStatus;
  input_text: string;
  output_text: string;
  metrics_json: {
    before?: TextMetrics;
    after?: TextMetrics;
  };
  pipeline_config_json: Partial<PipelineConfig>;
  audit_log_json: StageAuditEntry[];
  created_at: string;
  updated_at: string;
}

export interface KIRevisionRecord {
  id: string;
  document_id: string;
  version_num: number;
  label: string;
  output_text: string;
  metrics_json: {
    before?: TextMetrics;
    after?: TextMetrics;
  };
  created_at: string;
}

export interface KICitationRecord {
  id: string;
  session_id?: string | null;
  cite_key: string;
  title: string;
  authors: string;
  year?: number | null;
  venue: string;
  doi: string;
  arxiv_id: string;
  url: string;
  bibtex: string;
  apa: string;
  ieee: string;
  mla: string;
  chicago: string;
  created_at: string;
  updated_at: string;
}

export interface KIPresetRecord {
  id: string;
  name: string;
  description: string;
  enabled_stages_json: number[];
  voice_target: number;
  intensity: number;
  register_name: RegisterType;
  locked_terms_json: string[];
  custom_synonyms_json: Record<string, string>;
  is_default: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface BridgeHealth {
  ok: boolean;
  port?: number;
  fastApiReachable?: boolean;
  geminiAdc?: boolean;
  appleFm?: boolean;
  geminiCliAvailable?: boolean;
  agyAvailable?: boolean;
  agyPath?: string | null;
  paired?: boolean;
  pairingRequired?: boolean;
  error?: string;
}
