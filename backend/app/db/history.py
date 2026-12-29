from __future__ import annotations

import json
import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


def _default_db_path() -> Path:
    custom = os.environ.get("ASTRYX_DB_PATH")
    if custom:
        return Path(custom)
    return Path(__file__).resolve().parent.parent.parent / "data" / "history.db"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class HistoryStore:
    """SQLite-backed store for research sessions, KG snapshots, chat history, and KI-Studio CRUD."""

    def __init__(self, db_path: Optional[Path] = None) -> None:
        self.db_path = db_path or _default_db_path()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS sessions (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    query TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'active',
                    model_choice TEXT NOT NULL DEFAULT 'hydrogen',
                    thinking_level TEXT NOT NULL DEFAULT 'high',
                    node_count INTEGER NOT NULL DEFAULT 0,
                    edge_count INTEGER NOT NULL DEFAULT 0,
                    paper_count INTEGER NOT NULL DEFAULT 0,
                    run_data_json TEXT NOT NULL,
                    chat_history_json TEXT NOT NULL DEFAULT '[]',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS ki_studio_documents (
                    id TEXT PRIMARY KEY,
                    session_id TEXT,
                    title TEXT NOT NULL,
                    filename TEXT NOT NULL DEFAULT 'untitled.txt',
                    file_type TEXT NOT NULL DEFAULT 'txt',
                    mode TEXT NOT NULL DEFAULT 'deterministic',
                    register_name TEXT NOT NULL DEFAULT 'academic',
                    status TEXT NOT NULL DEFAULT 'draft',
                    input_text TEXT NOT NULL DEFAULT '',
                    output_text TEXT NOT NULL DEFAULT '',
                    metrics_json TEXT NOT NULL DEFAULT '{}',
                    pipeline_config_json TEXT NOT NULL DEFAULT '{}',
                    audit_log_json TEXT NOT NULL DEFAULT '[]',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS ki_studio_revisions (
                    id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL,
                    version_num INTEGER NOT NULL DEFAULT 1,
                    label TEXT NOT NULL DEFAULT 'Snapshot',
                    output_text TEXT NOT NULL DEFAULT '',
                    metrics_json TEXT NOT NULL DEFAULT '{}',
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (document_id) REFERENCES ki_studio_documents(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS ki_studio_citations (
                    id TEXT PRIMARY KEY,
                    session_id TEXT,
                    cite_key TEXT NOT NULL,
                    title TEXT NOT NULL,
                    authors TEXT NOT NULL DEFAULT '',
                    year INTEGER,
                    venue TEXT NOT NULL DEFAULT '',
                    doi TEXT NOT NULL DEFAULT '',
                    arxiv_id TEXT NOT NULL DEFAULT '',
                    url TEXT NOT NULL DEFAULT '',
                    bibtex TEXT NOT NULL DEFAULT '',
                    apa TEXT NOT NULL DEFAULT '',
                    ieee TEXT NOT NULL DEFAULT '',
                    mla TEXT NOT NULL DEFAULT '',
                    chicago TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS ki_studio_presets (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    description TEXT NOT NULL DEFAULT '',
                    enabled_stages_json TEXT NOT NULL DEFAULT '[]',
                    voice_target REAL NOT NULL DEFAULT 0.5,
                    intensity REAL NOT NULL DEFAULT 0.6,
                    register_name TEXT NOT NULL DEFAULT 'academic',
                    locked_terms_json TEXT NOT NULL DEFAULT '[]',
                    custom_synonyms_json TEXT NOT NULL DEFAULT '{}',
                    is_default INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                """
            )
            # Seed default presets once
            now = _now_iso()
            defaults = [
                (
                    "preset_academic_safe",
                    "Academic IEEE/ACM Safe",
                    "Preserves equations, citations, DOIs, and formal scholarly cadence.",
                    json.dumps([1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15]),
                    0.45,
                    0.55,
                    "academic",
                    "[]",
                    "{}",
                    1,
                    now,
                    now,
                ),
                (
                    "preset_balanced_natural",
                    "Balanced Natural Flow",
                    "Smooth burstiness sculpting with PDTB discourse rotation and FIFO synonym alignment.",
                    json.dumps([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]),
                    0.65,
                    0.65,
                    "editorial",
                    "[]",
                    "{}",
                    0,
                    now,
                    now,
                ),
                (
                    "preset_deep_structural",
                    "Deep Structural Polish",
                    "Maximum n-gram chain breaking and sentence variance for high-entropy prose.",
                    json.dumps([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]),
                    0.72,
                    0.85,
                    "technical",
                    "[]",
                    "{}",
                    0,
                    now,
                    now,
                ),
            ]
            conn.executemany(
                """
                INSERT OR IGNORE INTO ki_studio_presets (
                    id, name, description, enabled_stages_json, voice_target, intensity,
                    register_name, locked_terms_json, custom_synonyms_json, is_default,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                defaults,
            )
            conn.commit()

    # ---------- Research Sessions CRUD ----------
    def save_session(
        self,
        *,
        session_id: str,
        title: str,
        query: str,
        status: str,
        model_choice: str,
        thinking_level: str,
        run_data: Dict[str, Any],
        chat_history: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        now = _now_iso()
        elements = (run_data.get("kg_cytoscape") or {}).get("elements", [])
        node_count = sum(1 for el in elements if "source" not in (el.get("data") or {}))
        edge_count = sum(1 for el in elements if "source" in (el.get("data") or {}))
        paper_count = len(run_data.get("papers", []))

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO sessions (
                    id, title, query, status, model_choice, thinking_level,
                    node_count, edge_count, paper_count, run_data_json,
                    chat_history_json, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    title=excluded.title,
                    status=excluded.status,
                    node_count=excluded.node_count,
                    edge_count=excluded.edge_count,
                    paper_count=excluded.paper_count,
                    run_data_json=excluded.run_data_json,
                    updated_at=excluded.updated_at
                """,
                (
                    session_id,
                    title,
                    query,
                    status,
                    model_choice,
                    thinking_level,
                    node_count,
                    edge_count,
                    paper_count,
                    json.dumps(run_data, default=str),
                    json.dumps(chat_history or [], default=str),
                    now,
                    now,
                ),
            )
            conn.commit()
        return self.get_session(session_id) or {}

    def list_sessions(self) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT id, title, query, status, model_choice, thinking_level,
                       node_count, edge_count, paper_count, created_at, updated_at
                FROM sessions
                ORDER BY updated_at DESC
                """
            ).fetchall()
        return [dict(r) for r in rows]

    def get_session(self, session_id: str) -> Optional[Dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM sessions WHERE id = ?", (session_id,)).fetchone()
        if not row:
            return None
        d = dict(row)
        d["run_data"] = json.loads(d.pop("run_data_json", "{}"))
        d["chat_history"] = json.loads(d.pop("chat_history_json", "[]"))
        return d

    def update_session(
        self,
        session_id: str,
        *,
        title: Optional[str] = None,
        status: Optional[str] = None,
        chat_history: Optional[List[Dict[str, Any]]] = None,
    ) -> Optional[Dict[str, Any]]:
        existing = self.get_session(session_id)
        if not existing:
            return None
        now = _now_iso()
        new_title = title if title is not None else existing["title"]
        new_status = status if status is not None else existing["status"]
        new_chat = chat_history if chat_history is not None else existing["chat_history"]
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE sessions
                SET title = ?, status = ?, chat_history_json = ?, updated_at = ?
                WHERE id = ?
                """,
                (new_title, new_status, json.dumps(new_chat, default=str), now, session_id),
            )
            conn.commit()
        return self.get_session(session_id)

    def delete_session(self, session_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
            conn.commit()
            return cur.rowcount > 0

    def clear_all(self) -> int:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM sessions")
            conn.commit()
            return cur.rowcount

    # ---------- KI-Studio Documents CRUD ----------
    def _unpack_doc(self, row: sqlite3.Row) -> Dict[str, Any]:
        d = dict(row)
        d["metrics_json"] = json.loads(d.get("metrics_json") or "{}")
        d["pipeline_config_json"] = json.loads(d.get("pipeline_config_json") or "{}")
        d["audit_log_json"] = json.loads(d.get("audit_log_json") or "[]")
        return d

    def list_ki_documents(self, search: str = "", status: str = "") -> List[Dict[str, Any]]:
        sql = "SELECT * FROM ki_studio_documents WHERE 1=1"
        params: List[Any] = []
        if status:
            sql += " AND status = ?"
            params.append(status)
        if search:
            sql += " AND (LOWER(title) LIKE ? OR LOWER(filename) LIKE ? OR LOWER(input_text) LIKE ?)"
            q = f"%{search.lower()}%"
            params.extend([q, q, q])
        sql += " ORDER BY updated_at DESC"
        with self._connect() as conn:
            rows = conn.execute(sql, params).fetchall()
        return [self._unpack_doc(r) for r in rows]

    def get_ki_document(self, doc_id: str) -> Optional[Dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM ki_studio_documents WHERE id = ?", (doc_id,)).fetchone()
        return self._unpack_doc(row) if row else None

    def upsert_ki_document(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        doc_id = str(payload.get("id") or f"ki_{uuid.uuid4().hex[:10]}")
        now = _now_iso()
        existing = self.get_ki_document(doc_id)
        created_at = existing["created_at"] if existing else now
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO ki_studio_documents (
                    id, session_id, title, filename, file_type, mode, register_name, status,
                    input_text, output_text, metrics_json, pipeline_config_json, audit_log_json,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    session_id=excluded.session_id,
                    title=excluded.title,
                    filename=excluded.filename,
                    file_type=excluded.file_type,
                    mode=excluded.mode,
                    register_name=excluded.register_name,
                    status=excluded.status,
                    input_text=excluded.input_text,
                    output_text=excluded.output_text,
                    metrics_json=excluded.metrics_json,
                    pipeline_config_json=excluded.pipeline_config_json,
                    audit_log_json=excluded.audit_log_json,
                    updated_at=excluded.updated_at
                """,
                (
                    doc_id,
                    payload.get("session_id"),
                    str(payload.get("title") or "Untitled Draft"),
                    str(payload.get("filename") or "untitled.txt"),
                    str(payload.get("file_type") or "txt"),
                    str(payload.get("mode") or "deterministic"),
                    str(payload.get("register_name") or "academic"),
                    str(payload.get("status") or "draft"),
                    str(payload.get("input_text") or ""),
                    str(payload.get("output_text") or ""),
                    json.dumps(payload.get("metrics_json") or {}),
                    json.dumps(payload.get("pipeline_config_json") or {}),
                    json.dumps(payload.get("audit_log_json") or []),
                    created_at,
                    now,
                ),
            )
            conn.commit()
        return self.get_ki_document(doc_id) or {}

    def update_ki_document(self, doc_id: str, patch: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        existing = self.get_ki_document(doc_id)
        if not existing:
            return None
        merged = {**existing, **patch, "id": doc_id}
        return self.upsert_ki_document(merged)

    def delete_ki_document(self, doc_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM ki_studio_documents WHERE id = ?", (doc_id,))
            conn.commit()
            return cur.rowcount > 0

    def clear_ki_documents(self) -> int:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM ki_studio_documents")
            conn.commit()
            return cur.rowcount

    # ---------- KI-Studio Revisions CRUD ----------
    def list_ki_revisions(self, document_id: str) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM ki_studio_revisions WHERE document_id = ? ORDER BY version_num DESC",
                (document_id,),
            ).fetchall()
        out = []
        for r in rows:
            d = dict(r)
            d["metrics_json"] = json.loads(d.get("metrics_json") or "{}")
            out.append(d)
        return out

    def add_ki_revision(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        doc_id = str(payload["document_id"])
        rev_id = str(payload.get("id") or f"rev_{uuid.uuid4().hex[:10]}")
        now = _now_iso()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT COALESCE(MAX(version_num), 0) AS max_v FROM ki_studio_revisions WHERE document_id = ?",
                (doc_id,),
            ).fetchone()
            next_v = int(row["max_v"]) + 1 if row else 1
            conn.execute(
                """
                INSERT INTO ki_studio_revisions (id, document_id, version_num, label, output_text, metrics_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    rev_id,
                    doc_id,
                    next_v,
                    str(payload.get("label") or f"v{next_v}"),
                    str(payload.get("output_text") or ""),
                    json.dumps(payload.get("metrics_json") or {}),
                    now,
                ),
            )
            conn.commit()
            saved = conn.execute("SELECT * FROM ki_studio_revisions WHERE id = ?", (rev_id,)).fetchone()
        d = dict(saved)
        d["metrics_json"] = json.loads(d.get("metrics_json") or "{}")
        return d

    def delete_ki_revision(self, rev_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM ki_studio_revisions WHERE id = ?", (rev_id,))
            conn.commit()
            return cur.rowcount > 0

    # ---------- KI-Studio Citations CRUD ----------
    def list_ki_citations(self, search: str = "") -> List[Dict[str, Any]]:
        sql = "SELECT * FROM ki_studio_citations"
        params: List[Any] = []
        if search:
            sql += " WHERE LOWER(title) LIKE ? OR LOWER(authors) LIKE ? OR LOWER(cite_key) LIKE ? OR LOWER(doi) LIKE ?"
            q = f"%{search.lower()}%"
            params.extend([q, q, q, q])
        sql += " ORDER BY updated_at DESC"
        with self._connect() as conn:
            rows = conn.execute(sql, params).fetchall()
        return [dict(r) for r in rows]

    def upsert_ki_citation(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        cit_id = str(payload.get("id") or f"cit_{uuid.uuid4().hex[:10]}")
        now = _now_iso()
        with self._connect() as conn:
            existing = conn.execute("SELECT created_at FROM ki_studio_citations WHERE id = ?", (cit_id,)).fetchone()
            created_at = existing["created_at"] if existing else now
            conn.execute(
                """
                INSERT INTO ki_studio_citations (
                    id, session_id, cite_key, title, authors, year, venue, doi, arxiv_id, url,
                    bibtex, apa, ieee, mla, chicago, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    session_id=excluded.session_id,
                    cite_key=excluded.cite_key,
                    title=excluded.title,
                    authors=excluded.authors,
                    year=excluded.year,
                    venue=excluded.venue,
                    doi=excluded.doi,
                    arxiv_id=excluded.arxiv_id,
                    url=excluded.url,
                    bibtex=excluded.bibtex,
                    apa=excluded.apa,
                    ieee=excluded.ieee,
                    mla=excluded.mla,
                    chicago=excluded.chicago,
                    updated_at=excluded.updated_at
                """,
                (
                    cit_id,
                    payload.get("session_id"),
                    str(payload.get("cite_key") or cit_id),
                    str(payload.get("title") or "Untitled Reference"),
                    str(payload.get("authors") or ""),
                    payload.get("year"),
                    str(payload.get("venue") or ""),
                    str(payload.get("doi") or ""),
                    str(payload.get("arxiv_id") or ""),
                    str(payload.get("url") or ""),
                    str(payload.get("bibtex") or ""),
                    str(payload.get("apa") or ""),
                    str(payload.get("ieee") or ""),
                    str(payload.get("mla") or ""),
                    str(payload.get("chicago") or ""),
                    created_at,
                    now,
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM ki_studio_citations WHERE id = ?", (cit_id,)).fetchone()
        return dict(row) if row else {}

    def delete_ki_citation(self, cit_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM ki_studio_citations WHERE id = ?", (cit_id,))
            conn.commit()
            return cur.rowcount > 0

    # ---------- KI-Studio Presets CRUD ----------
    def _unpack_preset(self, row: sqlite3.Row) -> Dict[str, Any]:
        d = dict(row)
        d["enabled_stages_json"] = json.loads(d.get("enabled_stages_json") or "[]")
        d["locked_terms_json"] = json.loads(d.get("locked_terms_json") or "[]")
        d["custom_synonyms_json"] = json.loads(d.get("custom_synonyms_json") or "{}")
        d["is_default"] = bool(d.get("is_default"))
        return d

    def list_ki_presets(self) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM ki_studio_presets ORDER BY is_default DESC, name ASC").fetchall()
        return [self._unpack_preset(r) for r in rows]

    def upsert_ki_preset(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        pid = str(payload.get("id") or f"preset_{uuid.uuid4().hex[:8]}")
        now = _now_iso()
        with self._connect() as conn:
            existing = conn.execute("SELECT created_at FROM ki_studio_presets WHERE id = ?", (pid,)).fetchone()
            created_at = existing["created_at"] if existing else now
            conn.execute(
                """
                INSERT INTO ki_studio_presets (
                    id, name, description, enabled_stages_json, voice_target, intensity,
                    register_name, locked_terms_json, custom_synonyms_json, is_default,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    name=excluded.name,
                    description=excluded.description,
                    enabled_stages_json=excluded.enabled_stages_json,
                    voice_target=excluded.voice_target,
                    intensity=excluded.intensity,
                    register_name=excluded.register_name,
                    locked_terms_json=excluded.locked_terms_json,
                    custom_synonyms_json=excluded.custom_synonyms_json,
                    is_default=excluded.is_default,
                    updated_at=excluded.updated_at
                """,
                (
                    pid,
                    str(payload.get("name") or "Custom Preset"),
                    str(payload.get("description") or ""),
                    json.dumps(payload.get("enabled_stages_json") or []),
                    float(payload.get("voice_target", 0.5)),
                    float(payload.get("intensity", 0.6)),
                    str(payload.get("register_name") or "academic"),
                    json.dumps(payload.get("locked_terms_json") or []),
                    json.dumps(payload.get("custom_synonyms_json") or {}),
                    1 if payload.get("is_default") else 0,
                    created_at,
                    now,
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM ki_studio_presets WHERE id = ?", (pid,)).fetchone()
        return self._unpack_preset(row) if row else {}

    def delete_ki_preset(self, pid: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM ki_studio_presets WHERE id = ?", (pid,))
            conn.commit()
            return cur.rowcount > 0


history_store = HistoryStore()
