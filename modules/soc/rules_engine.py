"""
Detection rules engine — covers design-doc functions 110-114, 128, 338:
  - correlación de eventos (temporal + entre dispositivos)
  - clasificación de alertas y severidad
  - detección de intentos fallidos de autenticación
  - motor de reglas / reglas personalizadas

Fully deterministic, pure Python, no external dependencies — testable with
plain LogEvent lists, real or scripted.
"""
from __future__ import annotations

import re
import time
from dataclasses import dataclass, field
from enum import IntEnum

from modules.soc.log_source import LogEvent


class Severity(IntEnum):
    INFO = 0
    LOW = 1
    MEDIUM = 2
    HIGH = 3
    CRITICAL = 4


@dataclass
class Alert:
    rule_name: str
    severity: Severity
    title: str
    description: str
    source_events: list[LogEvent]
    ts: float = field(default_factory=time.time)
    mitre_technique: str | None = None


@dataclass
class DetectionRule:
    name: str
    pattern: re.Pattern
    severity: Severity
    title: str
    mitre_technique: str | None = None
    # correlation: fire only after `threshold` matches within `window_seconds`
    # from the same "actor" (extracted via extract_actor). threshold=1 means
    # "alert on every single match" (no correlation needed).
    threshold: int = 1
    window_seconds: float = 60.0
    extract_actor: "callable | None" = None


def _default_actor(event: LogEvent) -> str:
    # crude "source IP or user" extractor good enough for the built-in rules
    m = re.search(r"from (\S+)", event.message)
    return m.group(1) if m else event.source


# Built-in starter ruleset (func 128 "motor de reglas") — extend freely,
# this is meant to look like a small Sigma-rule-equivalent, not the final set.
DEFAULT_RULES: list[DetectionRule] = [
    DetectionRule(
        name="ssh_failed_auth",
        pattern=re.compile(r"Failed password.*from (\S+)", re.IGNORECASE),
        severity=Severity.LOW,
        title="Fallo de autenticación SSH",
        mitre_technique="T1110",
        threshold=1,
    ),
    DetectionRule(
        name="ssh_brute_force",
        pattern=re.compile(r"Failed password.*from (\S+)", re.IGNORECASE),
        severity=Severity.HIGH,
        title="Posible fuerza bruta SSH",
        mitre_technique="T1110.001",
        threshold=5,
        window_seconds=120,
    ),
    DetectionRule(
        name="sudo_privilege_use",
        pattern=re.compile(r"sudo:.*COMMAND=", re.IGNORECASE),
        severity=Severity.INFO,
        title="Uso de sudo",
        mitre_technique="T1548",
        threshold=1,
    ),
    DetectionRule(
        name="mass_file_encryption",
        pattern=re.compile(r"FileIntegrity:.*\.locked", re.IGNORECASE),
        severity=Severity.CRITICAL,
        title="Posible cifrado masivo de archivos",
        mitre_technique="T1486",
        threshold=10,
        window_seconds=180,
    ),
    DetectionRule(
        name="web_path_traversal",
        pattern=re.compile(r'GET\s+\S*(\.\./|etc/passwd|\.env)', re.IGNORECASE),
        severity=Severity.HIGH,
        title="Sondeo de rutas sensibles en el servidor web",
        mitre_technique="T1083",
        threshold=1,
    ),
    DetectionRule(
        name="dns_high_volume",
        pattern=re.compile(r"query\[A\]", re.IGNORECASE),
        severity=Severity.MEDIUM,
        title="Volumen anómalo de consultas DNS",
        mitre_technique="T1071.004",
        threshold=15,
        window_seconds=180,
    ),
    DetectionRule(
        name="service_account_download",
        pattern=re.compile(r"USER=root ; COMMAND=.*(curl|wget)", re.IGNORECASE),
        severity=Severity.HIGH,
        title="Descarga ejecutada por una cuenta de servicio",
        mitre_technique="T1105",
        threshold=1,
    ),
    # --- Windows Security event IDs -------------------------------------
    # Calibrated against real Event Log output captured on two Windows 11
    # machines: the IDs and Spanish message wording below are what those
    # systems actually emit, not the English strings a manual would show.
    DetectionRule(
        name="windows_failed_logon",
        pattern=re.compile(r'"Id":\s*4625|Id=4625'),
        severity=Severity.LOW,
        title="Inicio de sesión fallido en Windows",
        mitre_technique="T1110",
        threshold=1,
    ),
    DetectionRule(
        name="windows_brute_force",
        pattern=re.compile(r'"Id":\s*4625|Id=4625'),
        severity=Severity.HIGH,
        title="Posible fuerza bruta contra Windows",
        mitre_technique="T1110.001",
        threshold=5,
        window_seconds=300,
    ),
    DetectionRule(
        name="windows_special_privileges",
        pattern=re.compile(r'"Id":\s*4672|Se asignaron privilegios especiales'),
        severity=Severity.INFO,
        title="Privilegios especiales asignados a un inicio de sesión",
        mitre_technique="T1078",
        threshold=1,
    ),
    DetectionRule(
        name="windows_elevated_logon",
        pattern=re.compile(r"Token elevado:\s*S[íi]"),
        severity=Severity.LOW,
        title="Inicio de sesión con token elevado",
        mitre_technique="T1078.003",
        threshold=1,
    ),
    DetectionRule(
        name="windows_log_cleared",
        pattern=re.compile(r'"Id":\s*(1102|104)\b'),
        severity=Severity.CRITICAL,
        title="Registro de auditoría borrado",
        mitre_technique="T1070.001",
        threshold=1,
    ),
    DetectionRule(
        name="windows_service_install",
        pattern=re.compile(r'"Id":\s*7045'),
        severity=Severity.MEDIUM,
        title="Servicio nuevo instalado en el sistema",
        mitre_technique="T1543.003",
        threshold=1,
    ),
    DetectionRule(
        name="new_user_created",
        pattern=re.compile(r"new user.*name=(\S+)", re.IGNORECASE),
        severity=Severity.MEDIUM,
        title="Creación de usuario nuevo",
        mitre_technique="T1136",
        threshold=1,
    ),
]


class RulesEngine:
    def __init__(self, rules: list[DetectionRule] | None = None) -> None:
        self.rules = rules if rules is not None else list(DEFAULT_RULES)
        # per-rule, per-actor list of match timestamps, for correlation
        self._history: dict[tuple[str, str], list[float]] = {}

    def evaluate(self, events: list[LogEvent]) -> list[Alert]:
        alerts: list[Alert] = []
        for event in events:
            for rule in self.rules:
                match = rule.pattern.search(event.message)
                if not match:
                    continue
                actor = (rule.extract_actor or _default_actor)(event)
                key = (rule.name, actor)
                history = self._history.setdefault(key, [])
                history.append(event.timestamp)
                # drop entries outside the correlation window
                cutoff = event.timestamp - rule.window_seconds
                history[:] = [t for t in history if t >= cutoff]

                if len(history) >= rule.threshold:
                    alerts.append(
                        Alert(
                            rule_name=rule.name,
                            severity=rule.severity,
                            title=rule.title,
                            description=f"{rule.title} — actor: {actor} ({len(history)} evento(s) en {rule.window_seconds:.0f}s)",
                            source_events=[event],
                            mitre_technique=rule.mitre_technique,
                        )
                    )
                    if rule.threshold > 1:
                        history.clear()  # avoid re-firing every subsequent match
        return alerts
