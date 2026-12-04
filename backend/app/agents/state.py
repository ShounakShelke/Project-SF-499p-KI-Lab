from __future__ import annotations

from typing import Any, Dict, List, Optional

from typing_extensions import TypedDict


class ResearchState(TypedDict):
    run_id: str
    query: str
    seed_survey_id: Optional[str]
    seed_survey_title: Optional[str]
    seed_references: List[Dict[str, Any]]
    deep_scrape: bool
    citation_depth: int
    model_choice: str
    thinking_level: str
    oauth_token: Optional[str]
    force_local: bool
    papers: List[Dict[str, Any]]
    scraper_warnings: List[str]
    kg_cytoscape: Dict[str, Any]
    kg_exports: Dict[str, str]
    lit_review: str
    datasets_training: List[Dict[str, Any]]
    audit_checklist: str
    pytest_script: str
    notebook_json: str
    llm_status: Dict[str, Any]
