from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


def _default_db_path() -> Path:
    custom = os.environ.get("ASTRYX_DB_PATH")
    if custom:
        return Path(custom)
    return Path(__file__).resolve().parent.parent.parent / "data" / "history.db"


class HistoryStore:
    """SQLite-backed store for research sessions, KG snapshots, and chat history."""

    def __init__(self, db_path: Optional[Path] = None) -> None:
        self.db_path = db_path or _default_db_path()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.execute(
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
                )
                """
            )
            conn.commit()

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
        now = datetime.now(timezone.utc).isoformat()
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
        now = datetime.now(timezone.utc).isoformat()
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


history_store = HistoryStore()
