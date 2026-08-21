"""
File Integrity Monitoring — covers design-doc functions 122, 362-365
(FIM, detección de cifrado/borrado masivo sospechoso).

Unlike log_source.py and scanner.py, this needs NO test double: hashing
files and detecting changes is pure filesystem work, fully real and
exercisable in any sandbox with a disk.
"""
from __future__ import annotations

import hashlib
import time
from dataclasses import dataclass, field
from pathlib import Path


@dataclass
class FileState:
    path: str
    sha256: str
    size: int
    mtime: float


@dataclass
class FimChange:
    path: str
    change_type: str  # "modified" | "deleted" | "created"
    old_hash: str | None = None
    new_hash: str | None = None


def _hash_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


class FileIntegrityMonitor:
    def __init__(self) -> None:
        self._watched_dirs: list[Path] = []
        self._baseline: dict[str, FileState] = {}

    def watch(self, directory: str) -> None:
        self._watched_dirs.append(Path(directory))

    def _scan_current(self) -> dict[str, FileState]:
        current: dict[str, FileState] = {}
        for d in self._watched_dirs:
            if not d.exists():
                continue
            for f in d.rglob("*"):
                if f.is_file():
                    try:
                        stat = f.stat()
                        current[str(f)] = FileState(
                            path=str(f),
                            sha256=_hash_file(f),
                            size=stat.st_size,
                            mtime=stat.st_mtime,
                        )
                    except (FileNotFoundError, PermissionError):
                        continue
        return current

    def baseline(self) -> int:
        """Snapshot the current state as the reference point. Returns file count."""
        self._baseline = self._scan_current()
        return len(self._baseline)

    def check(self) -> list[FimChange]:
        """Compare current filesystem state to the last baseline() call."""
        current = self._scan_current()
        changes: list[FimChange] = []

        for path, old_state in self._baseline.items():
            new_state = current.get(path)
            if new_state is None:
                changes.append(FimChange(path=path, change_type="deleted", old_hash=old_state.sha256))
            elif new_state.sha256 != old_state.sha256:
                changes.append(
                    FimChange(
                        path=path,
                        change_type="modified",
                        old_hash=old_state.sha256,
                        new_hash=new_state.sha256,
                    )
                )

        for path, new_state in current.items():
            if path not in self._baseline:
                changes.append(FimChange(path=path, change_type="created", new_hash=new_state.sha256))

        return changes

    def is_mass_change(self, changes: list[FimChange], threshold_ratio: float = 0.3) -> bool:
        """
        Rough heuristic for func 364 (cifrado masivo sospechoso) / 365
        (borrado masivo): a large fraction of the watched set changing at
        once is suspicious even before you know *why*.
        """
        if not self._baseline:
            return False
        return len(changes) / max(len(self._baseline), 1) >= threshold_ratio
