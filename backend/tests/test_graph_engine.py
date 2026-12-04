import json

from app.kg.graph_engine import ResearchKnowledgeGraph


def test_graph_engine_entities_relations_and_traces():
    kg = ResearchKnowledgeGraph()
    kg.add_entity("survey_1", "KG Survey 2025", "Survey", {"year": 2025, "venue": "NeurIPS"})
    kg.add_entity("paper_1", "Modular KG Alignment", "Paper", {"year": 2024, "venue": "ACL"})
    kg.add_entity("ds_1", "HotpotQA", "Dataset", {})
    kg.add_entity("model_1", "DeBERTa-v3", "Model", {})

    e1 = kg.add_relation("survey_1", "paper_1", "SURVEYS", "Core section 3")
    e2 = kg.add_relation("paper_1", "ds_1", "EVALUATED_ON", "Table 2")
    e3 = kg.add_relation("paper_1", "model_1", "IMPLEMENTS", "Section 4")
    assert e1 and e2 and e3

    trace_id = kg.attach_trace(["paper_1", "ds_1"], "Lit_Review_Agent", "Evaluated on HotpotQA [paper_1].")
    assert trace_id.startswith("tr_")

    cyto = kg.to_cytoscape()
    assert len(cyto["elements"]) == 7  # 4 nodes + 3 edges

    exports = kg.export_artifacts()
    assert "survey_1" in exports["nodes_csv"]
    assert "EVALUATED_ON" in exports["edges_csv"]
    graph_data = json.loads(exports["graph_json"])
    assert len(graph_data["nodes"]) == 4

    sub = kg.get_node_subgraph_context("paper_1")
    assert sub["node"]["id"] == "paper_1"
    assert len(sub["neighbors"]) == 3
    assert len(sub["edges"]) == 3
