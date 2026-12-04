from __future__ import annotations

SYSTEM_RESEARCH_ARCHITECT = (
    "You are a senior academic research synthesis and reproducibility verification agent. "
    "Ground every claim strictly in the provided retrieved papers and cite exact [PaperID] tags."
)


def build_kg_extraction_prompt(query: str, paper_summaries: str) -> str:
    return (
        f"Topic: {query}\n"
        "Extract datasets, models, evaluation metrics, and code repositories from the papers below.\n"
        "Return ONLY valid JSON array of objects with keys: "
        '{"paper_id": str, "datasets": [str], "models": [str], "metrics": [str], "repo_url": str}.\n\n'
        f"Papers:\n{paper_summaries}"
    )


def build_lit_review_prompt(custom_instruction: str, query: str, paper_summaries: str) -> str:
    return (
        f"{custom_instruction}\n\n"
        f"Research Query: {query}\n"
        "Structure with markdown headings:\n"
        "## Thematic Synthesis & Consensus\n"
        "## Methodology Evolution\n"
        "## Contradictions & Open Gaps\n"
        "## Key References\n\n"
        f"Retrieved Papers:\n{paper_summaries}"
    )


def build_dataset_matrix_prompt(query: str, paper_summaries: str) -> str:
    return (
        f"Topic: {query}\n"
        "Extract a structured JSON array of experimental configurations from the papers below.\n"
        "Each element MUST have keys: paper_id, paper_title, dataset, split, preprocessing, "
        "architecture, hyperparameters, compute, repo_url.\n"
        "Return ONLY JSON.\n\n"
        f"Papers:\n{paper_summaries}"
    )


def build_verification_prompt(custom_audit_instruction: str, query: str, matrix_json: str) -> str:
    return (
        f"{custom_audit_instruction}\n\n"
        f"Topic: {query}\n"
        f"Extracted Datasets & Training Configurations:\n{matrix_json}\n\n"
        "Produce a crisp Markdown checklist with `- [ ]` items grouped by:\n"
        "1. Dataset Integrity & Provenance\n"
        "2. Train/Val/Test Data-Leakage Prevention\n"
        "3. Model Architecture & Shape Parity\n"
        "4. Baseline & Metric Reproducibility"
    )
