from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

ModelChoice = Literal["hydrogen", "neon", "carbon", "argon"]
ThinkingLevel = Literal["low", "medium", "high", "xhigh"]


class ReferenceItem(BaseModel):
    id: str
    title: str
    venue: Optional[str] = None
    year: Optional[int] = None
    doi: Optional[str] = None
    arxiv_id: Optional[str] = None
    url: Optional[str] = None


class PaperMetadata(BaseModel):
    id: str
    title: str
    authors: List[str] = Field(default_factory=list)
    year: Optional[int] = None
    venue: Optional[str] = None
    abstract: str = ""
    doi: Optional[str] = None
    arxiv_id: Optional[str] = None
    url: Optional[str] = None
    pdf_url: Optional[str] = None
    citation_count: int = 0
    is_survey: bool = False
    is_influential: bool = False
    source: str = "semantic_scholar"
    tldr: Optional[str] = None
    references: List[ReferenceItem] = Field(default_factory=list)
    hop: int = 0


class AcademicSourcesConfig(BaseModel):
    semantic_scholar: bool = True
    openalex: bool = True
    core: bool = True
    arxiv: bool = True
    crossref: bool = True
    acl_anthology: bool = True
    neurips: bool = True
    scienceopen: bool = True
    sciencedirect_oa: bool = True
    deep_scrape_scholar: bool = True
    deep_scrape_researchgate: bool = True
    deep_scrape_jstor: bool = True
    deep_scrape_consensus: bool = True
    scrape_delay_seconds: float = 2.0


class PromptTemplatesConfig(BaseModel):
    lit_review_prompt: str = (
        "Synthesize an academic literature review grouped by methodology themes. "
        "Highlight consensus, evolutionary progression, and explicit contradictions across studies. "
        "Cite every factual claim inline using [PaperID]."
    )
    audit_plan_prompt: str = (
        "Generate a rigorous reproducibility & data-leakage audit checklist covering dataset integrity, "
        "train/val/test split isolation, preprocessing leakage, random seeds, and baseline parity."
    )
    google_doc_header: str = "ASTRYX KG RESEARCH · LITERATURE REVIEW & AUDIT DOSSIER"
    csv_node_columns: List[str] = Field(
        default_factory=lambda: ["id", "label", "type", "year", "venue", "citation_count", "url"]
    )
    csv_edge_columns: List[str] = Field(
        default_factory=lambda: ["id", "source", "target", "relation", "evidence"]
    )


class SettingsPayload(BaseModel):
    google_oauth_client_id: str = ""
    default_model: ModelChoice = "hydrogen"
    default_thinking_level: ThinkingLevel = "high"
    max_citation_depth: int = Field(default=1, ge=1, le=2)
    prefer_apple_foundation_models: bool = True
    custom_local_llm_url: str = ""
    custom_local_llm_model: str = ""
    sources: AcademicSourcesConfig = Field(default_factory=AcademicSourcesConfig)
    templates: PromptTemplatesConfig = Field(default_factory=PromptTemplatesConfig)


class HealthResponse(BaseModel):
    status: str
    python_version: str
    platform_arch: str
    adc_available: bool
    apple_fm_available: bool
    apple_fm_reason: str
    custom_local_configured: bool


class SurveyDiscoverRequest(BaseModel):
    query: str = Field(..., min_length=2)


class SurveyDiscoverResponse(BaseModel):
    surveys: List[PaperMetadata]


class SurveyUploadResponse(BaseModel):
    seed_id: str
    title: str
    extracted_references: List[ReferenceItem]
    text_preview: str


class PipelineRequest(BaseModel):
    query: str = Field(..., min_length=2)
    seed_survey_id: Optional[str] = None
    seed_survey_title: Optional[str] = None
    seed_references: List[ReferenceItem] = Field(default_factory=list)
    deep_scrape: bool = False
    citation_depth: int = Field(default=1, ge=1, le=2)
    model_choice: ModelChoice = "hydrogen"
    thinking_level: ThinkingLevel = "high"
    force_local: bool = False


class DatasetTrainingRow(BaseModel):
    paper_id: str
    paper_title: str = ""
    dataset: str
    split: str = "train / val / test (unspecified)"
    preprocessing: str = "Standard normalization / tokenization"
    architecture: str = "Transformer / GNN"
    hyperparameters: str = "lr=1e-4, batch=32, epochs=10"
    compute: str = "1x A100 / Apple Silicon MPS"
    repo_url: str = ""


class LLMStatusInfo(BaseModel):
    provider: str  # gemini_oauth | gemini_adc | apple_foundation_models | custom_local | offline_synthesizer
    model: str
    fallback_triggered: bool = False
    reason: Optional[str] = None


class ResearchRunResponse(BaseModel):
    run_id: str
    query: str
    llm_status: LLMStatusInfo
    papers: List[PaperMetadata]
    kg_cytoscape: Dict[str, Any]
    kg_exports: Dict[str, str]
    lit_review: str
    datasets_training: List[DatasetTrainingRow]
    audit_checklist: str
    pytest_script: str
    notebook_json: str
    scraper_warnings: List[str] = Field(default_factory=list)


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    run_id: Optional[str] = None
    message: str = Field(..., min_length=1)
    node_id: Optional[str] = None
    history: List[ChatTurn] = Field(default_factory=list)
    model_choice: ModelChoice = "hydrogen"
    thinking_level: ThinkingLevel = "medium"
    force_local: bool = False


class ChatResponse(BaseModel):
    reply: str
    cited_node_ids: List[str] = Field(default_factory=list)
    trace_id: Optional[str] = None
    llm_status: LLMStatusInfo


class WorkspaceExportRequest(BaseModel):
    run_id: str
    title: str = "Astryx Research Synthesis"
