from __future__ import annotations

from typing import Any, Dict, List, Optional

import google.auth
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaInMemoryUpload

from app.config import settings_manager

WORKSPACE_SCOPES = [
    "https://www.googleapis.com/auth/drive.file",
    "https://www.googleapis.com/auth/documents",
    "https://www.googleapis.com/auth/spreadsheets",
]


def _resolve_credentials(oauth_token: Optional[str]) -> Credentials:
    if oauth_token and oauth_token.strip():
        return Credentials(token=oauth_token.strip())
    creds, _ = google.auth.default(scopes=WORKSPACE_SCOPES)
    if creds is None:
        raise RuntimeError(
            "Google OAuth 2.0 Bearer token or local gcloud ADC credentials are required for Workspace export."
        )
    return creds


def export_to_drive(run_data: Dict[str, Any], title: str, oauth_token: Optional[str]) -> Dict[str, Any]:
    creds = _resolve_credentials(oauth_token)
    drive = build("drive", "v3", credentials=creds)
    exports = run_data.get("kg_exports", {})
    files_spec = [
        (f"{title}_graph.json", "application/json", exports.get("graph_json", "{}")),
        (f"{title}_nodes.csv", "text/csv", exports.get("nodes_csv", "")),
        (f"{title}_edges.csv", "text/csv", exports.get("edges_csv", "")),
        (f"{title}_test_reproducibility.py", "text/x-python", run_data.get("pytest_script", "")),
    ]
    uploaded: List[Dict[str, str]] = []
    for name, mime, content in files_spec:
        media = MediaInMemoryUpload(content.encode("utf-8"), mimetype=mime)
        created = (
            drive.files()
            .create(body={"name": name}, media_body=media, fields="id,name,webViewLink")
            .execute()
        )
        uploaded.append(
            {
                "id": created.get("id", ""),
                "name": created.get("name", name),
                "url": created.get("webViewLink", ""),
            }
        )
    return {"files": uploaded}


def export_to_docs(run_data: Dict[str, Any], title: str, oauth_token: Optional[str]) -> Dict[str, str]:
    creds = _resolve_credentials(oauth_token)
    docs = build("docs", "v1", credentials=creds)
    settings = settings_manager.load()

    doc = docs.documents().create(body={"title": f"{title} - Literature Review & Audit"}).execute()
    doc_id = doc["documentId"]

    body_text = (
        f"{settings.templates.google_doc_header}\n"
        f"Topic: {run_data.get('query', title)}\n\n"
        f"=== LITERATURE REVIEW & CITATIONS ===\n{run_data.get('lit_review', '')}\n\n"
        f"=== VERIFICATION & REPRODUCIBILITY CHECKLIST ===\n{run_data.get('audit_checklist', '')}\n"
    )
    docs.documents().batchUpdate(
        documentId=doc_id,
        body={"requests": [{"insertText": {"location": {"index": 1}, "text": body_text}}]},
    ).execute()

    return {
        "document_id": doc_id,
        "doc_url": f"https://docs.google.com/document/d/{doc_id}/edit",
    }


def export_to_sheets(run_data: Dict[str, Any], title: str, oauth_token: Optional[str]) -> Dict[str, str]:
    creds = _resolve_credentials(oauth_token)
    sheets = build("sheets", "v4", credentials=creds)

    spreadsheet = (
        sheets.spreadsheets()
        .create(
            body={
                "properties": {"title": f"{title} - Datasets & KG Matrix"},
                "sheets": [
                    {"properties": {"title": "Datasets_Training"}},
                    {"properties": {"title": "KG_Nodes"}},
                ],
            }
        )
        .execute()
    )
    sheet_id = spreadsheet["spreadsheetId"]

    matrix_rows = run_data.get("datasets_training", [])
    matrix_values = [
        [
            "Paper ID",
            "Paper Title",
            "Dataset",
            "Split",
            "Preprocessing",
            "Architecture",
            "Hyperparameters",
            "Compute",
            "Repo URL",
        ]
    ]
    for r in matrix_rows:
        matrix_values.append(
            [
                r.get("paper_id", ""),
                r.get("paper_title", ""),
                r.get("dataset", ""),
                r.get("split", ""),
                r.get("preprocessing", ""),
                r.get("architecture", ""),
                r.get("hyperparameters", ""),
                r.get("compute", ""),
                r.get("repo_url", ""),
            ]
        )

    sheets.spreadsheets().values().update(
        spreadsheetId=sheet_id,
        range="Datasets_Training!A1",
        valueInputOption="RAW",
        body={"values": matrix_values},
    ).execute()

    elements = (run_data.get("kg_cytoscape") or {}).get("elements", [])
    node_values = [["ID", "Label", "Type", "Year", "Venue", "Citations"]]
    for el in elements:
        d = el.get("data", {})
        if "source" not in d:
            node_values.append(
                [
                    d.get("id", ""),
                    d.get("label", ""),
                    d.get("type", ""),
                    str(d.get("year", "") or ""),
                    d.get("venue", "") or "",
                    str(d.get("citation_count", "") or ""),
                ]
            )

    sheets.spreadsheets().values().update(
        spreadsheetId=sheet_id,
        range="KG_Nodes!A1",
        valueInputOption="RAW",
        body={"values": node_values},
    ).execute()

    return {
        "spreadsheet_id": sheet_id,
        "sheet_url": spreadsheet.get("spreadsheetUrl", f"https://docs.google.com/spreadsheets/d/{sheet_id}/edit"),
    }
