"""
Cyber Range module — exposes the training lab as JARVIS actions
(design-doc functions 171-180, 841-865).

Every action here is READ_ONLY or LOW_RISK by design: the lab never touches
the real machine. It generates log lines, scores answers and keeps history.
"""
from __future__ import annotations

from memory.memory_store import MemoryStore
from modules.base import ActionResult, JarvisModule, PermissionLevel
from modules.lab.scenarios import CATALOG, list_scenarios
from modules.lab.session import RangeSession
from modules.soc.rules_engine import RulesEngine

HISTORY_KEY = "range_history"


class CyberRangeModule(JarvisModule):
    name = "cyber_range"
    version = "1.0.0"

    def __init__(self, memory: MemoryStore, rules: RulesEngine | None = None) -> None:
        self.memory = memory
        self.rules = rules or RulesEngine()
        self.session: RangeSession | None = None
        super().__init__()

    def register_actions(self) -> None:
        self.action("scenarios", "List the available training scenarios")(self.scenarios)
        self.action("start", "Start a scenario", PermissionLevel.LOW_RISK)(self.start)
        self.action("evidence", "Show the log evidence of the running scenario")(self.evidence)
        self.action("alerts", "Show which detection rules fired")(self.alerts)
        self.action("objectives", "Show the objectives still open")(self.objectives)
        self.action("answer", "Answer one objective", PermissionLevel.LOW_RISK)(self.answer)
        self.action("hint", "Ask for a hint (costs points)", PermissionLevel.LOW_RISK)(self.hint)
        self.action("finish", "Finish the exercise and get the report", PermissionLevel.LOW_RISK)(self.finish)
        self.action("history", "Past exercise results")(self.history)

    def scenarios(self) -> ActionResult:
        items = list_scenarios()
        return ActionResult(True, f"{len(items)} escenarios disponibles", items)

    def start(self, scenario: str) -> ActionResult:
        sc = CATALOG.get(scenario)
        if sc is None:
            return ActionResult(False, f"No existe el escenario '{scenario}'. "
                                       f"Disponibles: {', '.join(CATALOG)}")
        self.session = RangeSession(sc, RulesEngine())
        b = self.session.briefing()
        return ActionResult(True, f"Escenario iniciado: {b['title']} ({b['difficulty']})", b)

    def _need(self) -> ActionResult | None:
        if self.session is None:
            return ActionResult(False, "No hay ningún escenario en marcha. Usa cyber_range.start.")
        return None

    def evidence(self, limit: int = 40) -> ActionResult:
        err = self._need()
        if err: return err
        ev = self.session.evidence(limit)
        return ActionResult(True, f"{len(ev)} eventos", ev)

    def alerts(self) -> ActionResult:
        err = self._need()
        if err: return err
        al = self.session.triggered_alerts()
        return ActionResult(True, f"{len(al)} alertas generadas por el motor de reglas real", al)

    def objectives(self) -> ActionResult:
        err = self._need()
        if err: return err
        pend = [{"key": f.key, "prompt": f.prompt, "points": f.points}
                for f in self.session.scenario.findings if f.key not in self.session.solved]
        return ActionResult(True, f"{len(pend)} objetivos pendientes", pend)

    def answer(self, key: str, value: str) -> ActionResult:
        err = self._need()
        if err: return err
        r = self.session.answer(key, value)
        return ActionResult(r["ok"], r["message"], r)

    def hint(self) -> ActionResult:
        err = self._need()
        if err: return err
        r = self.session.hint()
        return ActionResult(r["ok"], r["message"], r)

    def finish(self) -> ActionResult:
        err = self._need()
        if err: return err
        res = self.session.finish()
        debrief = self.session.debrief()
        hist = self.memory.recall("lab", HISTORY_KEY, default=[]) or []
        hist.append({"scenario": res.scenario, "points": res.points, "bonus": res.bonus,
                     "total": res.total, "max": res.max_points,
                     "passed": res.passed, "seconds": res.duration_seconds})
        self.memory.remember("lab", HISTORY_KEY, hist)
        self.session = None
        verdict = "SUPERADO" if res.passed else "NO SUPERADO"
        return ActionResult(
            True,
            f"{verdict} — {res.points}/{res.max_points} puntos"
            + (f" (+{res.bonus} por rapidez)" if res.bonus else "")
            + f" en {res.duration_seconds:.0f}s ({res.hints_used} pistas, {res.wrong_attempts} fallos)",
            {"result": res.__dict__, "debrief": debrief},
        )

    def history(self) -> ActionResult:
        hist = self.memory.recall("lab", HISTORY_KEY, default=[]) or []
        if not hist:
            return ActionResult(True, "Todavía no has completado ningún ejercicio.", [])
        passed = sum(1 for h in hist if h["passed"])
        return ActionResult(True, f"{len(hist)} ejercicios completados, {passed} superados", hist)
