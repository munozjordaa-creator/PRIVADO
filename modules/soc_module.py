"""
SOC module — covers design-doc functions 106-107 (dashboard/consola SOC),
113 (timeline de incidentes), 129-130 (informes SOC automáticos, resumen).

Wires log_source.py + rules_engine.py + fim.py into JARVIS actions.
"""
from __future__ import annotations

from modules.base import ActionResult, JarvisModule, PermissionLevel
from modules.soc.fim import FileIntegrityMonitor
from modules.soc.log_source import LogSource
from modules.soc.rules_engine import Alert, RulesEngine, Severity


class SOCModule(JarvisModule):
    name = "soc"
    version = "1.0.0"

    def __init__(self, log_source: LogSource, rules_engine: RulesEngine | None = None) -> None:
        self.log_source = log_source
        self.rules = rules_engine or RulesEngine()
        self.fim = FileIntegrityMonitor()
        self._alerts: list[Alert] = []
        super().__init__()

    def register_actions(self) -> None:
        self.action("ingest", "Pull new log events and run detection rules")(self.ingest)
        self.action("list_alerts", "List alerts, optionally filtered by min severity")(
            self.list_alerts
        )
        self.action("timeline", "Chronological view of every alert raised")(self.timeline)
        self.action("summary", "Human-readable SOC summary")(self.summary)
        self.action("fim_watch", "Add a directory to File Integrity Monitoring", PermissionLevel.LOW_RISK)(
            self.fim_watch
        )
        self.action("fim_baseline", "Snapshot current file state as the reference", PermissionLevel.LOW_RISK)(
            self.fim_baseline
        )
        self.action("fim_check", "Compare current files against the baseline")(self.fim_check)

    def ingest(self) -> ActionResult:
        events = self.log_source.read_new_events()
        new_alerts = self.rules.evaluate(events)
        self._alerts.extend(new_alerts)

        denied = getattr(self.log_source, "access_denied", False)
        read_error = getattr(self.log_source, "last_error", None)
        source_name = getattr(self.log_source, "log_name", "")

        if not events:
            if denied:
                return ActionResult(
                    False,
                    f"No pude leer el registro de {source_name or 'eventos'}: acceso denegado. "
                    "Usa windows\\diagnostico_administrador.bat para la comprobación puntual, "
                    "o añade tu usuario a 'Lectores del registro de eventos'.",
                    {"events_read": 0, "events_processed": 0, "access_denied": True,
                     "error": read_error})
            if read_error:
                return ActionResult(
                    False,
                    f"No pude leer el registro de {source_name or 'eventos'}: {read_error}",
                    {"events_read": 0, "events_processed": 0, "access_denied": False,
                     "error": read_error})
            return ActionResult(True, "He leído 0 eventos nuevos; no hay nada que analizar.",
                                {"events_read": 0, "events_processed": 0, "new_alerts": 0, "alerts": []})

        if not new_alerts:
            return ActionResult(True,
                                f"He leído y procesado {len(events)} eventos; no hay alertas nuevas.",
                                {"events_read": len(events), "events_processed": len(events), "new_alerts": 0, "alerts": []})

        top = max(a.severity for a in new_alerts)
        return ActionResult(
            True,
            f"He leído y procesado {len(events)} eventos: {len(new_alerts)} alerta(s) nueva(s), "
            f"la más grave de nivel {top.name}. Acumuladas: {len(self._alerts)}.",
            {"events_read": len(events), "events_processed": len(events),
             "new_alerts": len(new_alerts), "total_alerts": len(self._alerts),
             "alerts": [self._alert_to_dict(a) for a in new_alerts]})

    def list_alerts(self, min_severity: str = "INFO") -> ActionResult:
        try:
            floor = Severity[min_severity.upper()]
        except KeyError:
            return ActionResult(False, f"Unknown severity '{min_severity}'")
        filtered = [a for a in self._alerts if a.severity >= floor]
        return ActionResult(True, f"{len(filtered)} alert(s)", [self._alert_to_dict(a) for a in filtered])

    def timeline(self) -> ActionResult:
        ordered = sorted(self._alerts, key=lambda a: a.ts)
        return ActionResult(True, f"{len(ordered)} events in timeline", [self._alert_to_dict(a) for a in ordered])

    def summary(self) -> ActionResult:
        if not self._alerts:
            return ActionResult(True, "Sin alertas registradas", {"total": 0})
        by_severity: dict[str, int] = {}
        for a in self._alerts:
            by_severity[a.severity.name] = by_severity.get(a.severity.name, 0) + 1
        highest = max(self._alerts, key=lambda a: a.severity)
        message = (
            f"{len(self._alerts)} alertas totales. Distribución: {by_severity}. "
            f"Más grave: '{highest.title}' ({highest.severity.name})."
        )
        return ActionResult(True, message, {"by_severity": by_severity, "total": len(self._alerts)})

    def fim_watch(self, directory: str) -> ActionResult:
        self.fim.watch(directory)
        return ActionResult(True, f"Watching {directory}")

    def fim_baseline(self) -> ActionResult:
        n = self.fim.baseline()
        return ActionResult(True, f"Baseline captured: {n} files")

    def fim_check(self) -> ActionResult:
        changes = self.fim.check()
        mass = self.fim.is_mass_change(changes)
        message = f"{len(changes)} change(s) detected"
        if mass:
            message += " — POSIBLE ACTIVIDAD MASIVA SOSPECHOSA (ransomware-like pattern)"
        return ActionResult(
            True,
            message,
            {
                "changes": [c.__dict__ for c in changes],
                "mass_change_suspected": mass,
            },
        )

    @staticmethod
    def _alert_to_dict(alert: Alert) -> dict:
        return {
            "rule": alert.rule_name,
            "severity": alert.severity.name,
            "title": alert.title,
            "description": alert.description,
            "mitre": alert.mitre_technique,
            "ts": alert.ts,
        }
