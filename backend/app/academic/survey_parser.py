from __future__ import annotations

import io
import re
from typing import List, Optional

from pypdf import PdfReader

from app.academic.open_apis import (
    _slugify_id,
    build_offline_seed_papers,
    query_open_academic_apis,
)
from app.schemas import AcademicSourcesConfig, PaperMetadata, ReferenceItem, SurveyUploadResponse

DOI_PATTERN = re.compile(r"\b(10\.\d{4,9}/[-._;()/:A-Za-z0-9]+)\b")
ARXIV_PATTERN = re.compile(r"\barXiv:\s*(\d{4}\.\d{4,5}(?:v\d+)?)\b", re.IGNORECASE)


def parse_survey_pdf_bytes(pdf_bytes: bytes, filename: str = "seed_survey.pdf") -> SurveyUploadResponse:
    """Extract title, DOIs, arXiv IDs, and reference lines from an uploaded survey PDF."""
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages_text: List[str] = []
    for page in reader.pages[:25]:
        extracted = page.extract_text() or ""
        if extracted:
            pages_text.append(extracted)
    full_text = "\n".join(pages_text)
    lines = [ln.strip() for ln in full_text.splitlines() if ln.strip()]

    title = (
        reader.metadata.title
        if reader.metadata and getattr(reader.metadata, "title", None)
        else (lines[0][:140] if lines else filename)
    )

    refs: List[ReferenceItem] = []
    seen_keys = set()

    for match in DOI_PATTERN.findall(full_text):
        doi = match.rstrip(".,;)")
        if doi not in seen_keys:
            seen_keys.add(doi)
            refs.append(
                ReferenceItem(
                    id=_slugify_id(doi),
                    title=f"Referenced DOI {doi}",
                    doi=doi,
                    url=f"https://doi.org/{doi}",
                )
            )

    for match in ARXIV_PATTERN.findall(full_text):
        arxiv_id = match.split("v")[0]
        if arxiv_id not in seen_keys:
            seen_keys.add(arxiv_id)
            refs.append(
                ReferenceItem(
                    id=_slugify_id(f"arxiv_{arxiv_id}"),
                    title=f"Referenced arXiv:{arxiv_id}",
                    arxiv_id=arxiv_id,
                    url=f"https://arxiv.org/abs/{arxiv_id}",
                )
            )

    # Also scan numbered bibliography entries after "References"
    ref_section_idx = next(
        (i for i, ln in enumerate(lines) if ln.lower() in ("references", "bibliography")),
        None,
    )
    if ref_section_idx is not None:
        for ln in lines[ref_section_idx + 1 : ref_section_idx + 40]:
            if re.match(r"^\[\d+\]\s+.{15,}", ln):
                cleaned = re.sub(r"^\[\d+\]\s+", "", ln)[:140]
                rid = _slugify_id(cleaned[:40])
                if rid not in seen_keys:
                    seen_keys.add(rid)
                    refs.append(ReferenceItem(id=rid, title=cleaned))

    return SurveyUploadResponse(
        seed_id=_slugify_id(f"seed_{filename}"),
        title=str(title),
        extracted_references=refs[:25],
        text_preview=full_text[:600],
    )


async def discover_top_surveys(
    query: str,
    sources: Optional[AcademicSourcesConfig] = None,
) -> List[PaperMetadata]:
    """Find highest-cited survey papers for the given query."""
    cfg = sources or AcademicSourcesConfig()
    candidates = await query_open_academic_apis(f"{query} survey", cfg, max_total=12)
    surveys = [p for p in candidates if p.is_survey]
    if not surveys:
        surveys = candidates[:3]
    for s in surveys:
        s.is_survey = True
    return surveys[:5] or build_offline_seed_papers(query)[:1]


def expand_seed_references(
    papers: List[PaperMetadata],
    seed_survey_id: Optional[str],
    seed_survey_title: Optional[str],
    seed_references: List[ReferenceItem],
    citation_depth: int = 1,
) -> List[PaperMetadata]:
    """Attach uploaded or selected seed survey and expand 1-hop/2-hop references cleanly."""
    result = list(papers)
    existing_ids = {p.id for p in result}

    if seed_survey_title and (not seed_survey_id or seed_survey_id not in existing_ids):
        sid = seed_survey_id or _slugify_id(seed_survey_title)
        result.insert(
            0,
            PaperMetadata(
                id=sid,
                title=seed_survey_title,
                is_survey=True,
                is_influential=True,
                venue="Seed Survey",
                source="seed_survey",
                references=seed_references,
                hop=0,
            ),
        )
        existing_ids.add(sid)

    if citation_depth >= 2:
        for p in list(result)[:5]:
            for ref in p.references[:3]:
                if ref.id not in existing_ids:
                    existing_ids.add(ref.id)
                    result.append(
                        PaperMetadata(
                            id=ref.id,
                            title=ref.title,
                            venue=ref.venue or "Cited Reference",
                            year=ref.year,
                            doi=ref.doi,
                            arxiv_id=ref.arxiv_id,
                            url=ref.url,
                            source="citation_expansion_2hop",
                            hop=2,
                        )
                    )
    return result
