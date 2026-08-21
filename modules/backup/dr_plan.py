"""
Disaster Recovery plan — covers design-doc functions 821-840:
  822. Inventario de servicios críticos.
  825-826. RPO/RTO por servicio.
  828-829. Última copia válida, última prueba de restauración.
  830. Checklist DR.
  834. Panel de preparación DR.

Pure logic over timestamps supplied by BackupEngine — no filesystem
dependency of its own, so it's trivial to test with synthetic clocks.
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field


@dataclass
class CriticalService:
    name: str
    rpo_seconds: float  # max acceptable data loss window
    rto_seconds: float  # max acceptable time to restore
    last_backup_ts: float | None = None
    last_restore_test_ts: float | None = None
    last_restore_test_passed: bool | None = None


@dataclass
class ReadinessIssue:
    service: str
    issue: str
    severity: str  # "warning" | "critical"


class DisasterRecoveryPlan:
    def __init__(self, restore_test_max_age_seconds: float = 30 * 24 * 3600) -> None:
        self.services: dict[str, CriticalService] = {}
        self.restore_test_max_age_seconds = restore_test_max_age_seconds

    def register_service(self, name: str, rpo_seconds: float, rto_seconds: float) -> None:
        self.services[name] = CriticalService(name=name, rpo_seconds=rpo_seconds, rto_seconds=rto_seconds)

    def record_backup(self, service_name: str, ts: float | None = None) -> None:
        self.services[service_name].last_backup_ts = ts if ts is not None else time.time()

    def record_restore_test(self, service_name: str, passed: bool, ts: float | None = None) -> None:
        svc = self.services[service_name]
        svc.last_restore_test_ts = ts if ts is not None else time.time()
        svc.last_restore_test_passed = passed

    def check_readiness(self, now: float | None = None) -> list[ReadinessIssue]:
        now = now if now is not None else time.time()
        issues: list[ReadinessIssue] = []

        for svc in self.services.values():
            if svc.last_backup_ts is None:
                issues.append(ReadinessIssue(svc.name, "No backup on record", "critical"))
            else:
                age = now - svc.last_backup_ts
                if age > svc.rpo_seconds:
                    issues.append(
                        ReadinessIssue(
                            svc.name,
                            f"Last backup is {age/3600:.1f}h old, exceeds RPO of {svc.rpo_seconds/3600:.1f}h",
                            "critical",
                        )
                    )

            if svc.last_restore_test_ts is None:
                issues.append(ReadinessIssue(svc.name, "Never restore-tested", "warning"))
            else:
                test_age = now - svc.last_restore_test_ts
                if test_age > self.restore_test_max_age_seconds:
                    issues.append(
                        ReadinessIssue(
                            svc.name,
                            f"Restore test is {test_age/86400:.0f} days old",
                            "warning",
                        )
                    )
                if svc.last_restore_test_passed is False:
                    issues.append(ReadinessIssue(svc.name, "Last restore test FAILED", "critical"))

        return issues

    def readiness_score(self, now: float | None = None) -> float:
        """0.0-1.0: fraction of services with no critical issues."""
        if not self.services:
            return 1.0
        issues = self.check_readiness(now)
        critical_services_with_issues = {i.service for i in issues if i.severity == "critical"}
        ok_count = len(self.services) - len(critical_services_with_issues)
        return ok_count / len(self.services)

    def checklist(self) -> list[dict]:
        """func 830: DR checklist — one row per critical service."""
        return [
            {
                "service": svc.name,
                "rpo_hours": svc.rpo_seconds / 3600,
                "rto_hours": svc.rto_seconds / 3600,
                "has_backup": svc.last_backup_ts is not None,
                "restore_tested": svc.last_restore_test_ts is not None,
                "last_restore_passed": svc.last_restore_test_passed,
            }
            for svc in self.services.values()
        ]
