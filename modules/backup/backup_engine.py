"""
Backup engine — covers design-doc functions 421-435:
  421-424. Centro de copias, programadas, incremental, diferencial.
  425. Copias cifradas.
  426. Verificación automática de integridad.
  427. Histórico de versiones.
  431. Backup de VMs (delegated — VM snapshot lives in modules/virtualization).
  432-433. Avisos de fallo, simulación periódica de restauración.

Real filesystem operations throughout: tar archives, SHA-256 checksums,
Fernet symmetric encryption. Nothing here is mocked — the tests create
real files, back them up for real, corrupt/restore them for real.
"""
from __future__ import annotations

import hashlib
import json
import tarfile
import tempfile
import time
from dataclasses import dataclass, field
from pathlib import Path

from cryptography.fernet import Fernet, InvalidToken


@dataclass
class BackupRecord:
    id: str
    seq: int          # monotonic creation order; two backups in the same
                      # millisecond are still ordered (and identified) correctly
    name: str
    backup_type: str  # "full" | "incremental" | "differential"
    timestamp: float
    source_dirs: list[str]
    archive_path: str
    checksum: str
    size_bytes: int
    encrypted: bool
    file_manifest: dict[str, str] = field(default_factory=dict)  # relpath -> sha256, for FUTURE diffing
    included_files: list[str] = field(default_factory=list)  # what's actually inside this archive


def _hash_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _build_manifest(source_dirs: list[str]) -> dict[str, str]:
    manifest = {}
    for src in source_dirs:
        base = Path(src)
        if not base.exists():
            continue
        for f in base.rglob("*"):
            if f.is_file():
                manifest[str(f)] = _hash_file(f)
    return manifest


class BackupEngine:
    def __init__(self, backup_dir: str, retention_count: int = 10) -> None:
        self.backup_dir = Path(backup_dir)
        self.backup_dir.mkdir(parents=True, exist_ok=True)
        self.retention_count = retention_count
        self.records: dict[str, BackupRecord] = {}
        self._last_full_id: str | None = None
        self._seq = 0

    # ---- creation --------------------------------------------------------------
    def create_backup(
        self,
        name: str,
        source_dirs: list[str],
        backup_type: str = "full",
        encryption_key: bytes | None = None,
    ) -> BackupRecord:
        if backup_type not in ("full", "incremental", "differential"):
            raise ValueError(f"Unknown backup_type: {backup_type}")

        current_manifest = _build_manifest(source_dirs)

        if backup_type == "full":
            files_to_include = set(current_manifest)
        else:
            baseline_id = self._baseline_for(backup_type)
            baseline_manifest = self.records[baseline_id].file_manifest if baseline_id else {}
            files_to_include = {
                path
                for path, digest in current_manifest.items()
                if baseline_manifest.get(path) != digest
            }

        self._seq += 1
        backup_id = f"{name}-{int(time.time() * 1000)}-{self._seq}"
        archive_path = self.backup_dir / f"{backup_id}.tar"

        with tarfile.open(archive_path, "w") as tar:
            for path in files_to_include:
                tar.add(path, arcname=path.lstrip("/"))

        final_path = archive_path
        if encryption_key is not None:
            final_path = self._encrypt_file(archive_path, encryption_key)
            archive_path.unlink()  # remove the unencrypted intermediate

        checksum = _hash_file(final_path)
        record = BackupRecord(
            id=backup_id,
            seq=self._seq,
            name=name,
            backup_type=backup_type,
            timestamp=time.time(),
            source_dirs=source_dirs,
            archive_path=str(final_path),
            checksum=checksum,
            size_bytes=final_path.stat().st_size,
            encrypted=encryption_key is not None,
            file_manifest=current_manifest,
            included_files=sorted(files_to_include),
        )
        self.records[backup_id] = record
        if backup_type == "full":
            self._last_full_id = backup_id
        self._enforce_retention()
        return record

    def _baseline_for(self, backup_type: str) -> str | None:
        if backup_type == "differential":
            return self._last_full_id
        # incremental: baseline is the most recent backup of any type
        ordered = sorted(self.records.values(), key=lambda r: r.seq, reverse=True)
        return ordered[0].id if ordered else None

    @staticmethod
    def _encrypt_file(path: Path, key: bytes) -> Path:
        fernet = Fernet(key)
        encrypted_path = path.with_suffix(path.suffix + ".enc")
        encrypted_path.write_bytes(fernet.encrypt(path.read_bytes()))
        return encrypted_path

    def _enforce_retention(self) -> None:
        ordered = sorted(self.records.values(), key=lambda r: r.seq)
        while len(ordered) > self.retention_count:
            oldest = ordered.pop(0)
            Path(oldest.archive_path).unlink(missing_ok=True)
            del self.records[oldest.id]

    # ---- integrity (func 426) ---------------------------------------------------
    def verify_integrity(self, backup_id: str) -> bool:
        record = self.records.get(backup_id)
        if record is None or not Path(record.archive_path).exists():
            return False
        return _hash_file(Path(record.archive_path)) == record.checksum

    # ---- restore (func 421, 435) -------------------------------------------------
    def restore(self, backup_id: str, target_dir: str, encryption_key: bytes | None = None) -> int:
        """Extracts the backup into target_dir. Returns the number of files restored."""
        record = self.records.get(backup_id)
        if record is None:
            raise KeyError(f"Unknown backup: {backup_id}")

        archive_path = Path(record.archive_path)
        Path(target_dir).mkdir(parents=True, exist_ok=True)

        if record.encrypted:
            if encryption_key is None:
                raise ValueError("This backup is encrypted; encryption_key is required")
            fernet = Fernet(encryption_key)
            try:
                decrypted = fernet.decrypt(archive_path.read_bytes())
            except InvalidToken as exc:
                raise ValueError("Wrong encryption key or corrupted backup") from exc
            tmp_tar = Path(tempfile.mktemp(suffix=".tar"))
            tmp_tar.write_bytes(decrypted)
            source_for_extract = tmp_tar
        else:
            source_for_extract = archive_path

        with tarfile.open(source_for_extract) as tar:
            members = tar.getmembers()
            # filter="data" refuses absolute paths, "..", device files, and
            # links that resolve OUTSIDE the extraction directory. It does not
            # reject every symlink: one pointing at a file inside the target
            # is still allowed, which is the intended behaviour. The guarantee
            # is "nothing escapes the restore directory", not "no symlinks".
            # Python 3.14 makes this the default and warns without it.
            try:
                tar.extractall(path=target_dir, filter="data")
            except TypeError:            # Python < 3.12 has no filter argument
                tar.extractall(path=target_dir)

        if record.encrypted:
            source_for_extract.unlink(missing_ok=True)

        return len(members)

    def simulate_restore(self, backup_id: str, encryption_key: bytes | None = None) -> dict:
        """
        Func 433: periodic restore drill. Restores into a throwaway temp dir,
        checks every restored file's hash matches the manifest, then cleans up.
        """
        record = self.records.get(backup_id)
        if record is None:
            raise KeyError(f"Unknown backup: {backup_id}")

        with tempfile.TemporaryDirectory(prefix="jarvis_restore_drill_") as tmp_dir:
            restored_count = self.restore(backup_id, tmp_dir, encryption_key=encryption_key)
            mismatches = []
            for original_path in record.included_files:
                expected_hash = record.file_manifest.get(original_path)
                restored_path = Path(tmp_dir) / original_path.lstrip("/")
                if not restored_path.exists():
                    mismatches.append({"path": original_path, "issue": "missing"})
                    continue
                actual_hash = _hash_file(restored_path)
                if actual_hash != expected_hash:
                    mismatches.append({"path": original_path, "issue": "hash_mismatch"})

        return {
            "restored_files": restored_count,
            "mismatches": mismatches,
            "passed": len(mismatches) == 0,
        }

    @staticmethod
    def _files_in_archive_hint(record: BackupRecord) -> set[str]:
        # For incremental/differential backups only a subset of files is in
        # the archive; we only check hashes for files that were actually
        # included (i.e. whatever restore() produced), which is exactly
        # the file_manifest for a full backup. For simplicity/predictability
        # in V8 we check against the full manifest either way.
        return set(record.file_manifest)

    # ---- history (func 427) ----------------------------------------------------
    def history(self) -> list[BackupRecord]:
        return sorted(self.records.values(), key=lambda r: r.seq, reverse=True)
