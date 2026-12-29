from fastapi.testclient import TestClient

from app.main import app


def test_ki_studio_full_crud():
    client = TestClient(app)

    # Documents CRUD
    created = client.post(
        "/api/ki/documents",
        json={
            "title": "Pytest Draft",
            "filename": "main-2.tex",
            "file_type": "tex",
            "mode": "deterministic",
            "register_name": "academic",
            "status": "draft",
            "input_text": "Original \\cite{vaswani2017} text.",
            "output_text": "Refined \\cite{vaswani2017} text.",
            "metrics_json": {"after": {"humanScore": 74}},
        },
    )
    assert created.status_code == 200
    doc_id = created.json()["id"]

    listed = client.get("/api/ki/documents?search=Pytest")
    assert listed.status_code == 200
    assert any(d["id"] == doc_id for d in listed.json()["documents"])

    patched = client.patch(f"/api/ki/documents/{doc_id}", json={"title": "Renamed Draft", "status": "final"})
    assert patched.status_code == 200
    assert patched.json()["title"] == "Renamed Draft"
    assert patched.json()["status"] == "final"

    # Revisions CRUD
    rev = client.post(
        f"/api/ki/documents/{doc_id}/revisions",
        json={"label": "v1 snap", "output_text": "Snapshot text", "metrics_json": {}},
    )
    assert rev.status_code == 200
    rev_id = rev.json()["id"]
    revs = client.get(f"/api/ki/documents/{doc_id}/revisions")
    assert revs.status_code == 200
    assert any(r["id"] == rev_id for r in revs.json()["revisions"])
    assert client.delete(f"/api/ki/revisions/{rev_id}").status_code == 200
    assert client.delete(f"/api/ki/documents/{doc_id}").status_code == 200

    # Citations CRUD
    cit = client.post(
        "/api/ki/citations",
        json={
            "cite_key": "pytest2026_test",
            "title": "Test Citation",
            "authors": "S. Shelke",
            "year": 2026,
            "venue": "IEEE",
        },
    )
    assert cit.status_code == 200
    cit_id = cit.json()["id"]
    assert any(c["id"] == cit_id for c in client.get("/api/ki/citations").json()["citations"])
    assert client.delete(f"/api/ki/citations/{cit_id}").status_code == 200

    # Presets CRUD
    pr = client.post(
        "/api/ki/presets",
        json={
            "name": "Pytest Preset",
            "description": "Temp test",
            "enabled_stages_json": [1, 2, 3, 15],
            "voice_target": 0.7,
            "intensity": 0.6,
            "register_name": "academic",
        },
    )
    assert pr.status_code == 200
    pr_id = pr.json()["id"]
    assert any(p["id"] == pr_id for p in client.get("/api/ki/presets").json()["presets"])
    assert client.delete(f"/api/ki/presets/{pr_id}").status_code == 200
