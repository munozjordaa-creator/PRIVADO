"""
Persistent memory for JARVIS (functions 8-11, 236-250 of the design doc).

V1 uses a simple JSON file per "namespace" (project). This is intentionally
simple so it is easy to swap later for SQLite or a vector DB without
changing the public API.
"""
from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any


class MemoryStore:
    def __init__(self, base_dir: str = "data/memory") -> None:
        self.base_dir = Path(base_dir)
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _file(self, namespace: str) -> Path:
        safe = "".join(c for c in namespace if c.isalnum() or c in "-_") or "default"
        return self.base_dir / f"{safe}.json"

    def _load(self, namespace: str) -> dict[str, Any]:
        f = self._file(namespace)
        if not f.exists():
            return {}
        return json.loads(f.read_text(encoding="utf-8"))

    def _save(self, namespace: str, data: dict[str, Any]) -> None:
        self._file(namespace).write_text(
            json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
        )

    def remember(self, namespace: str, key: str, value: Any) -> None:
        data = self._load(namespace)
        data[key] = {"value": value, "ts": time.time()}
        self._save(namespace, data)

    def recall(self, namespace: str, key: str, default: Any = None) -> Any:
        data = self._load(namespace)
        entry = data.get(key)
        return entry["value"] if entry else default

    def forget(self, namespace: str, key: str) -> bool:
        data = self._load(namespace)
        if key in data:
            del data[key]
            self._save(namespace, data)
            return True
        return False

    def search(self, namespace: str, query: str) -> list[tuple[str, Any]]:
        """Naive substring search; swap for embeddings later (func 246, 900)."""
        data = self._load(namespace)
        q = query.lower()
        return [
            (k, v["value"]) for k, v in data.items() if q in k.lower() or q in str(v["value"]).lower()
        ]

    def export_namespace(self, namespace: str) -> dict[str, Any]:
        return self._load(namespace)
