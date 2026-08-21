"""
Cyber Range session engine — covers design-doc functions 179, 855, 858-865
(cronómetro, sistema de pistas, puntuación, penalizaciones, informe final,
comparación con el procedimiento recomendado, repetición, histórico).

The session runs the scenario's synthetic events through the *real*
RulesEngine from V5, so the alerts the trainee sees are produced by the
same detection code that watches the real machine.
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field

from modules.lab.scenarios import CATALOG, Scenario
from modules.soc.rules_engine import Alert, RulesEngine


@dataclass
class SessionResult:
    scenario: str
    points: int          # objective points minus penalties, capped to max
    bonus: int           # speed bonus, reported separately
    total: int
    max_points: int
    duration_seconds: float
    hints_used: int
    wrong_attempts: int
    solved: list[str]
    missed: list[str]
    passed: bool


class RangeSession:
    HINT_PENALTY = 5
    WRONG_PENALTY = 2
    SPEED_BONUS = 10

    def __init__(self, scenario: Scenario, rules: RulesEngine | None = None) -> None:
        self.scenario = scenario
        self.rules = rules or RulesEngine()
        self.started_at = time.time()
        self.finished_at: float | None = None
        self.hints_used = 0
        self.wrong_attempts = 0
        self.solved: set[str] = set()

        t0 = self.started_at - scenario.time_target_seconds  # events sit in the recent past
        self.events = scenario.build_events(t0)
        self.alerts: list[Alert] = self.rules.evaluate(self.events)

    # ---- what the trainee can see -----------------------------------------
    def briefing(self) -> dict:
        return {
            "title": self.scenario.title,
            "difficulty": self.scenario.difficulty,
            "briefing": self.scenario.briefing,
            "objectives": [{"key": f.key, "prompt": f.prompt, "points": f.points}
                           for f in self.scenario.findings],
            "events_injected": len(self.events),
            "alerts_raised": len(self.alerts),
            "time_target_minutes": round(self.scenario.time_target_seconds / 60, 1),
        }

    def evidence(self, limit: int = 40) -> list[dict]:
        """The raw log lines, as an analyst would see them."""
        ordered = sorted(self.events, key=lambda e: e.timestamp)[:limit]
        return [{"ts": e.timestamp, "source": e.source, "message": e.message} for e in ordered]

    def triggered_alerts(self) -> list[dict]:
        return [{"rule": a.rule_name, "severity": a.severity.name,
                 "title": a.title, "mitre": a.mitre_technique} for a in self.alerts]

    # ---- interaction --------------------------------------------------------
    def answer(self, key: str, value: str) -> dict:
        finding = next((f for f in self.scenario.findings if f.key == key), None)
        if finding is None:
            return {"ok": False, "message": f"No existe el objetivo '{key}'."}
        if key in self.solved:
            return {"ok": True, "message": "Ese objetivo ya estaba resuelto."}

        norm = _normalise(value)
        hit = any(_normalise(k) in norm for k in finding.keywords)
        if hit:
            self.solved.add(key)
            return {"ok": True, "message": f"Correcto (+{finding.points} puntos).",
                    "points": finding.points, "solved": len(self.solved),
                    "remaining": len(self.scenario.findings) - len(self.solved)}
        self.wrong_attempts += 1
        return {"ok": False, "message": f"No es eso (-{self.WRONG_PENALTY} puntos). Vuelve a mirar las evidencias."}

    def hint(self) -> dict:
        if self.hints_used >= len(self.scenario.hints):
            return {"ok": False, "message": "No quedan más pistas."}
        text = self.scenario.hints[self.hints_used]
        self.hints_used += 1
        return {"ok": True, "message": f"Pista {self.hints_used} (-{self.HINT_PENALTY} puntos): {text}"}

    # ---- scoring -------------------------------------------------------------
    def score(self) -> int:
        """Objective points minus penalties, never above the scenario maximum."""
        max_points = sum(f.points for f in self.scenario.findings)
        earned = sum(f.points for f in self.scenario.findings if f.key in self.solved)
        earned -= self.hints_used * self.HINT_PENALTY
        earned -= self.wrong_attempts * self.WRONG_PENALTY
        return max(0, min(max_points, earned))

    def bonus(self) -> int:
        elapsed = (self.finished_at or time.time()) - self.started_at
        solved_all = len(self.solved) == len(self.scenario.findings)
        return self.SPEED_BONUS if solved_all and elapsed <= self.scenario.time_target_seconds else 0

    def finish(self) -> SessionResult:
        self.finished_at = time.time()
        max_points = sum(f.points for f in self.scenario.findings)
        missed = [f.key for f in self.scenario.findings if f.key not in self.solved]
        pts = self.score()
        bon = self.bonus()
        return SessionResult(
            scenario=self.scenario.key,
            points=pts,
            bonus=bon,
            total=pts + bon,
            max_points=max_points,
            duration_seconds=round(self.finished_at - self.started_at, 1),
            hints_used=self.hints_used,
            wrong_attempts=self.wrong_attempts,
            solved=sorted(self.solved),
            missed=missed,
            passed=pts >= max_points * 0.6,
        )

    def debrief(self) -> dict:
        """Func 862: compare what the trainee did against the recommended procedure."""
        res = self.finish() if self.finished_at is None else None
        return {
            "recommended_procedure": self.scenario.procedure,
            "objectives_missed": [
                {"key": f.key, "prompt": f.prompt, "expected": f.keywords[0]}
                for f in self.scenario.findings if f.key not in self.solved
            ],
        }


def _normalise(text: str) -> str:
    t = (text or "").strip().lower()
    for a, b in (("á","a"),("é","e"),("í","i"),("ó","o"),("ú","u")):
        t = t.replace(a, b)
    return t
