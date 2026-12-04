from app.academic.open_apis import build_offline_seed_papers
from app.academic.survey_parser import expand_seed_references
from app.schemas import ReferenceItem


def test_expand_seed_references_1hop_and_2hop():
    papers = build_offline_seed_papers("Graph RAG")
    refs = [
        ReferenceItem(id="ref_custom_1", title="Custom Seed Citation", doi="10.1000/test1", year=2023)
    ]
    expanded = expand_seed_references(
        papers=papers,
        seed_survey_id="custom_seed",
        seed_survey_title="My Uploaded Survey PDF",
        seed_references=refs,
        citation_depth=2,
    )
    ids = {p.id for p in expanded}
    assert "custom_seed" in ids
    assert "ref_custom_1" in ids
