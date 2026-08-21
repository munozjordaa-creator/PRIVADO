"""
Backup & Disaster Recovery module — wires BackupEngine + DisasterRecoveryPlan
into JARVIS actions.
"""
from __future__ import annotations

from modules.backup.backup_engine import BackupEngine
from modules.backup.dr_plan import DisasterRecoveryPlan
from modules.base import ActionResult, JarvisModule, PermissionLevel


class BackupModule(JarvisModule):
    name = "backup"
    version = "1.0.0"

    def __init__(self, engine: BackupEngine, dr_plan: DisasterRecoveryPlan | None = None) -> None:
        self.engine = engine
        self.dr_plan = dr_plan or DisasterRecoveryPlan()
        super().__init__()

    def register_actions(self) -> None:
        self.action("create_backup", "Create a full/incremental/differential backup", PermissionLevel.LOW_RISK)(
            self.create_backup
        )
        self.action("verify_integrity", "Verify a backup's checksum hasn't changed")(
            self.verify_integrity
        )
        self.action(
            "restore", "Restore a backup into a target directory", PermissionLevel.HIGH_RISK
        )(self.restore)
        self.action(
            "simulate_restore_drill", "Restore into a throwaway dir and verify, then discard"
        )(self.simulate_restore_drill)
        self.action("history", "List every backup ever taken")(self.history)
        self.action("dr_readiness", "Disaster recovery readiness panel")(self.dr_readiness)
        self.action("dr_checklist", "Per-service DR checklist")(self.dr_checklist)

    def create_backup(
        self, name: str, source_dirs: list[str], backup_type: str = "full", encryption_key: str | None = None
    ) -> ActionResult:
        key_bytes = encryption_key.encode() if encryption_key else None
        record = self.engine.create_backup(name, source_dirs, backup_type, key_bytes)
        if name in self.dr_plan.services:
            self.dr_plan.record_backup(name, record.timestamp)
        return ActionResult(
            True,
            f"{backup_type} backup '{record.id}' created ({record.size_bytes} bytes, {len(record.included_files)} files)",
            {"id": record.id, "checksum": record.checksum, "encrypted": record.encrypted},
        )

    def verify_integrity(self, backup_id: str) -> ActionResult:
        ok = self.engine.verify_integrity(backup_id)
        return ActionResult(ok, "Integrity OK" if ok else "Integrity check FAILED")

    def restore(self, backup_id: str, target_dir: str, encryption_key: str | None = None) -> ActionResult:
        key_bytes = encryption_key.encode() if encryption_key else None
        try:
            n = self.engine.restore(backup_id, target_dir, key_bytes)
            return ActionResult(True, f"Restored {n} file(s) into {target_dir}")
        except Exception as exc:  # noqa: BLE001
            return ActionResult(False, str(exc))

    def simulate_restore_drill(self, backup_id: str, encryption_key: str | None = None) -> ActionResult:
        key_bytes = encryption_key.encode() if encryption_key else None
        report = self.engine.simulate_restore(backup_id, key_bytes)
        record = self.engine.records.get(backup_id)
        if record and record.name in self.dr_plan.services:
            self.dr_plan.record_restore_test(record.name, passed=report["passed"])
        message = "Restore drill PASSED" if report["passed"] else f"Restore drill FAILED ({len(report['mismatches'])} issue(s))"
        return ActionResult(report["passed"], message, report)

    def history(self) -> ActionResult:
        records = self.engine.history()
        return ActionResult(
            True,
            f"{len(records)} backup(s)",
            [
                {
                    "id": r.id,
                    "name": r.name,
                    "type": r.backup_type,
                    "timestamp": r.timestamp,
                    "size_bytes": r.size_bytes,
                    "encrypted": r.encrypted,
                }
                for r in records
            ],
        )

    def dr_readiness(self) -> ActionResult:
        issues = self.dr_plan.check_readiness()
        score = self.dr_plan.readiness_score()
        message = f"Readiness score: {score:.0%}, {len(issues)} issue(s)"
        return ActionResult(
            score == 1.0,
            message,
            {"score": score, "issues": [i.__dict__ for i in issues]},
        )

    def dr_checklist(self) -> ActionResult:
        return ActionResult(True, "DR checklist", self.dr_plan.checklist())
