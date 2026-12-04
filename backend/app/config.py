from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Optional

from app.schemas import SettingsPayload


def _default_settings_path() -> Path:
    custom = os.environ.get("ASTRYX_SETTINGS_PATH")
    if custom:
        return Path(custom)
    return Path.home() / ".astryx-kg" / "settings.json"


class SettingsManager:
    """Thread-safe/process-local settings persistence without storing secrets."""

    def __init__(self, path: Optional[Path] = None) -> None:
        self._path = path or _default_settings_path()
        self._cached: Optional[SettingsPayload] = None

    def load(self) -> SettingsPayload:
        if self._cached is not None:
            return self._cached
        if self._path.exists():
            try:
                raw = json.loads(self._path.read_text(encoding="utf-8"))
                self._cached = SettingsPayload(**raw)
                return self._cached
            except Exception:
                pass
        self._cached = SettingsPayload()
        return self._cached

    def save(self, payload: SettingsPayload) -> SettingsPayload:
        self._cached = payload
        try:
            self._path.parent.mkdir(parents=True, exist_ok=True)
            self._path.write_text(
                json.dumps(payload.model_dump(), indent=2),
                encoding="utf-8",
            )
        except Exception:
            # Keep in-memory settings even if disk write is restricted
            pass
        return self._cached


settings_manager = SettingsManager()
