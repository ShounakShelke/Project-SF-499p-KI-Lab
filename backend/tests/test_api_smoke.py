from fastapi.testclient import TestClient

from app.academic.open_apis import build_offline_seed_papers
from app.main import app


def test_end_to_end_smoke(monkeypatch):
    async def fake_open_apis(query, sources, max_total=14):
        return build_offline_seed_papers(query)

    monkeypatch.setattr("app.agents.pipeline.query_open_academic_apis", fake_open_apis)

    client = TestClient(app)

    # 1. Health check
    health_res = client.get("/api/health")
    assert health_res.status_code == 200
    assert health_res.json()["status"] == "ok"

    # 2. Pipeline run (local fallback when no OAuth/ADC)
    run_res = client.post(
        "/api/research/run",
        json={
            "query": "Graph-Grounded LLM Reasoning",
            "deep_scrape": False,
            "model_choice": "hydrogen",
            "thinking_level": "high",
            "force_local": True,
        },
    )
    assert run_res.status_code == 200
    data = run_res.json()
    run_id = data["run_id"]
    assert len(data["papers"]) >= 3
    assert len(data["kg_cytoscape"]["elements"]) >= 6
    assert "nodes_csv" in data["kg_exports"]
    assert "test_no_id_leakage_across_splits" in data["pytest_script"]

    # 3. Node-scoped Chat Q&A
    first_paper_id = data["papers"][0]["id"]
    chat_res = client.post(
        "/api/chat",
        json={
            "run_id": run_id,
            "node_id": first_paper_id,
            "message": "Summarize datasets and neighbors for this node.",
            "force_local": True,
        },
    )
    assert chat_res.status_code == 200
    chat_data = chat_res.json()
    assert first_paper_id in chat_data["cited_node_ids"]
    assert chat_data["trace_id"].startswith("tr_")

    # 4. CSV/JSON/Pytest/ipynb/zip bundle downloads
    for fmt in ("nodes_csv", "edges_csv", "graph_json", "py", "ipynb", "zip"):
        dl = client.get(f"/api/export/{run_id}/bundle?fmt={fmt}")
        assert dl.status_code == 200
        assert len(dl.content) > 10

    # 5. Chat stream + SQLite History CRUD
    stream_res = client.post(
        "/api/chat/stream",
        json={
            "run_id": run_id,
            "node_id": first_paper_id,
            "message": "Check streaming steps.",
            "force_local": True,
        },
    )
    assert stream_res.status_code == 200
    assert "chat_step" in stream_res.text
    assert "chat_complete" in stream_res.text

    save_res = client.post(
        "/api/history/save",
        json={
            "session_id": run_id,
            "title": "Saved Test Session",
            "query": "Graph-Grounded LLM Reasoning",
            "model_choice": "hydrogen",
            "thinking_level": "high",
            "chat_history": [],
        },
    )
    assert save_res.status_code == 200
    assert save_res.json()["title"] == "Saved Test Session"

    hist_list = client.get("/api/history")
    assert hist_list.status_code == 200
    assert any(s["id"] == run_id for s in hist_list.json()["sessions"])

    patch_res = client.patch(f"/api/history/{run_id}", json={"status": "paused"})
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "paused"

    del_res = client.delete(f"/api/history/{run_id}")
    assert del_res.status_code == 200
