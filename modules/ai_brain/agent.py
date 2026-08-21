"""
Agent — plan, execute, correlate (design-doc functions 20, 268-270,
501-507, 512, 515, 517-523, 725).

The safety rule that shapes everything here:

    The agent may RUN read-only tools. It may only PROPOSE anything else.

No exception, no "unless the user seems to want it", no model-controlled
override. A planner is a text generator; letting one decide by itself to
call `pc_control.shutdown` or `virtualization.delete` is how an assistant
becomes the incident it was meant to detect. State-changing tools come back
as proposals and go through the ordinary confirmation flow, so a human
still authorises every one of them.

Budgets exist for the same reason. There are three, because one is not
enough: a step limit, a per-tool timeout and a global deadline. Checking
the clock only *between* tools — which is what this used to do — does
nothing when a single tool blocks: an Ollama call can sit for two minutes
and the "60 second" budget never gets a chance to fire. Each tool now runs
on its own thread and is abandoned when its time is up.

Abandoned, not killed: Python cannot safely kill a thread mid-syscall. The
worker is left as a daemon and JARVIS stops waiting for it, so the run
finishes on time even if the underlying call is still stuck somewhere.
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field

from core.orchestrator import Orchestrator, PermissionDenied
from modules.ai_brain.planner import Plan, RulePlanner, Step
from modules.ai_brain.tools import Tool, build_registry
from modules.base import PermissionLevel


@dataclass
class StepResult:
    tool: str
    ok: bool
    message: str
    data: object = None
    seconds: float = 0.0
    skipped_reason: str = ""


@dataclass
class AgentRun:
    request: str
    plan: Plan
    results: list[StepResult] = field(default_factory=list)
    proposals: list[dict] = field(default_factory=list)
    answer: str = ""
    seconds: float = 0.0

    @property
    def executed(self) -> list[StepResult]:
        return [r for r in self.results if not r.skipped_reason]


class Agent:
    MAX_STEPS = 10
    MAX_SECONDS = 60.0
    TOOL_TIMEOUT = 20.0
    PLANNER_TIMEOUT = 15.0

    def __init__(self, orchestrator: Orchestrator, planner=None,
                 max_steps: int | None = None, max_seconds: float | None = None,
                 tool_timeout: float | None = None,
                 planner_timeout: float | None = None) -> None:
        self.orchestrator = orchestrator
        self.planner = planner or RulePlanner()
        self.max_steps = max_steps or self.MAX_STEPS
        self.max_seconds = max_seconds or self.MAX_SECONDS
        self.tool_timeout = tool_timeout or self.TOOL_TIMEOUT
        self.planner_timeout = planner_timeout or self.PLANNER_TIMEOUT

    def _plan_with_timeout(self, request: str, tools: dict, budget: float):
        """
        Planning gets its own deadline.

        The tool timeout did nothing for the planner itself: the clock
        started, then `planner.plan()` was called with no limit at all. A
        slow or wedged model held the whole run for as long as its HTTP
        timeout allowed — up to two minutes with Ollama — while the "60
        second" budget waited its turn. On timeout we drop to the rule
        planner, which is instantaneous and always available.
        """
        import threading
        box: dict = {}

        def worker():
            try:
                box["plan"] = self.planner.plan(request, tools)
            except Exception as exc:  # noqa: BLE001
                box["error"] = exc

        th = threading.Thread(target=worker, daemon=True)
        th.start()
        th.join(timeout=budget)

        if th.is_alive() or "error" in box:
            reason = ("el planificador tardó demasiado" if th.is_alive()
                      else f"el planificador falló ({type(box['error']).__name__})")
            fallback = RulePlanner().plan(request, tools)
            fallback.notes.append(f"{reason.capitalize()}; he planificado por reglas.")
            return fallback
        return box["plan"]

    def _call_with_timeout(self, tool, params: dict, budget: float):
        """Run one tool, giving up after `budget` seconds. Returns (result, error)."""
        import threading
        box: dict = {}

        def worker():
            try:
                box["result"] = self.orchestrator.run(tool.module, tool.action, **params)
            except Exception as exc:  # noqa: BLE001
                box["error"] = exc

        th = threading.Thread(target=worker, daemon=True)
        th.start()
        th.join(timeout=budget)
        if th.is_alive():
            return None, TimeoutError(f"la herramienta superó {budget:.0f}s")
        return box.get("result"), box.get("error")

    # ---- main loop -----------------------------------------------------------
    def run(self, request: str) -> AgentRun:
        started = time.time()
        tools = build_registry(self.orchestrator)
        plan = self._plan_with_timeout(
            request, tools, min(self.planner_timeout, self.max_seconds))
        run = AgentRun(request=request, plan=plan)

        for step in plan.steps[:self.max_steps]:
            if time.time() - started > self.max_seconds:
                run.results.append(StepResult(step.tool, False, "",
                                              skipped_reason="se agotó el tiempo del análisis"))
                continue

            tool = tools.get(step.tool)
            if tool is None:
                run.results.append(StepResult(step.tool, False, "",
                                              skipped_reason="la herramienta no existe"))
                continue

            # THE safety gate: the agent runs what only observes JARVIS or the
            # system (READ_ONLY) and what only changes JARVIS's own state
            # (INTERNAL_WRITE). Anything that touches the user's machine is
            # proposed, never executed on the agent's own initiative.
            if not tool.agent_may_run:
                run.proposals.append({
                    "tool": tool.name,
                    "description": tool.description,
                    "permission": tool.permission.value,
                    "params": step.params,
                    "why": step.reason,
                })
                run.results.append(StepResult(
                    step.tool, False, "",
                    skipped_reason="modifica el sistema: requiere tu autorización"))
                continue

            t0 = time.time()
            remaining = self.max_seconds - (t0 - started)
            budget = max(0.1, min(self.tool_timeout, remaining))
            res, err = self._call_with_timeout(tool, step.params, budget)
            elapsed = round(time.time() - t0, 2)

            if isinstance(err, TimeoutError):
                run.results.append(StepResult(step.tool, False, str(err), None, elapsed,
                                              skipped_reason=f"tardó más de {budget:.0f}s"))
            elif isinstance(err, PermissionDenied):
                run.results.append(StepResult(step.tool, False, str(err), None, elapsed,
                                              skipped_reason="no autorizado"))
            elif isinstance(err, TypeError):
                run.results.append(StepResult(step.tool, False, f"parámetros inválidos: {err}",
                                              None, elapsed, skipped_reason="parámetros inválidos"))
            elif err is not None:
                run.results.append(StepResult(step.tool, False, f"error: {err}", None, elapsed,
                                              skipped_reason="error de la herramienta"))
            elif res is not None:
                run.results.append(StepResult(step.tool, res.ok, res.message, res.data, elapsed))

        run.seconds = round(time.time() - started, 2)
        run.answer = synthesise(run)
        return run


# --- correlation / natural language -------------------------------------------
def _find(run: AgentRun, tool: str) -> StepResult | None:
    for r in run.executed:
        if r.tool == tool and r.ok:
            return r
    return None


def synthesise(run: AgentRun) -> str:
    """
    Turn raw tool output into something worth reading (func 515, 725).

    Written as explicit correlation rather than "paste every message",
    because the point of the agent is to say what the numbers *mean*.
    """
    parts: list[str] = []
    problems: list[str] = []

    snap = _find(run, "system_monitor.full_snapshot")
    if snap and isinstance(snap.data, dict):
        cpu = (snap.data.get("cpu") or {}).get("overall_percent")
        ram = snap.data.get("ram") or {}
        bits = []
        if cpu is not None:
            bits.append(f"CPU al {cpu:.0f} %")
            if cpu > 85:
                problems.append(f"la CPU está al {cpu:.0f} %")
        if ram.get("percent") is not None:
            bits.append(f"memoria al {ram['percent']:.0f} % ({ram.get('used_gb')} de {ram.get('total_gb')} GB)")
            if ram["percent"] > 90:
                problems.append("la memoria está casi llena")
        if bits:
            parts.append(" y ".join(bits) + ".")

    inv = _find(run, "hardware.inventory")
    if inv and isinstance(inv.data, dict) and inv.data.get("summary"):
        parts.insert(0, inv.data["summary"] + ".")

    disks = _find(run, "hardware.disk_health")
    if disks:
        disk_rows = (disks.data.get("disks", []) if isinstance(disks.data, dict)
                     else disks.data if isinstance(disks.data, list) else [])
        for d in disk_rows:
            desc = d.get("name", "disco")
            temp = d.get("temperature_c")
            wear = d.get("wear_percent")
            frag = f"El {desc}"
            extra = []
            if temp is not None:
                extra.append(f"{temp} °C")
            if wear is not None:
                extra.append(f"{wear} % de desgaste")
            frag += (" está a " + " y ".join(extra)) if extra else " responde correctamente"
            parts.append(frag + ".")
            if d.get("severity") != "ok":
                problems.append(f"el disco {desc} necesita atención")

    storage = _find(run, "hardware.storage")
    if storage and isinstance(storage.data, list):
        for v in storage.data:
            if v.get("severity") != "ok":
                problems.append(f"queda poco espacio en {v['drive']}: ({v['free_percent']} %)")
        worst = min((v for v in storage.data if v.get("free_gb") is not None),
                    key=lambda v: v["free_percent"], default=None)
        if worst:
            parts.append(f"Tienes {worst['free_gb']} GB libres en {worst['drive']}:.")

    bat = _find(run, "hardware.battery")
    if bat and isinstance(bat.data, dict) and bat.data.get("present"):
        parts.append(bat.data["message"])
        if bat.data.get("severity") in ("warning", "critical"):
            problems.append("la batería está baja")

    posture = _find(run, "windows_admin.security_posture")
    if posture and isinstance(posture.data, dict):
        score = posture.data.get("score")
        probs = posture.data.get("problems") or []
        parts.append(f"La postura de seguridad de Windows puntúa {score}/100.")
        for p in probs[:3]:
            problems.append(p.get("title", "").lower())

    soc = _find(run, "soc.summary")
    if soc:
        parts.append(soc.message)

    wifi = _find(run, "hardware.wifi_diagnose")
    if wifi and isinstance(wifi.data, dict):
        for f in (wifi.data.get("findings") or []):
            if f.get("severity") in ("warning", "critical"):
                problems.append(f["text"].rstrip("."))
            elif f.get("severity") == "ok":
                parts.append(f["text"])

    net = _find(run, "network_monitor.inventory")
    if net and isinstance(net.data, list) and net.data:
        parts.append(f"En la red tienes {len(net.data)} dispositivos conocidos.")

    vms = _find(run, "virtualization.list_all")
    if vms and isinstance(vms.data, list):
        running = [v for v in vms.data if v.get("state") == "running"]
        parts.append(f"{len(vms.data)} máquinas virtuales, {len(running)} en ejecución.")

    # anything the correlator does not know about still gets reported
    known = {"system_monitor.full_snapshot", "hardware.inventory", "hardware.disk_health",
             "hardware.storage", "hardware.battery", "windows_admin.security_posture",
             "soc.summary", "hardware.wifi_diagnose", "network_monitor.inventory",
             "virtualization.list_all"}
    for r in run.executed:
        if r.ok and r.tool not in known and r.message:
            parts.append(r.message)

    # A tool can fail two ways: the agent skipped it, or it ran and returned
    # ok=False (the orchestrator catches exceptions and reports them that
    # way rather than propagating). Both must reach the user; silently
    # dropping the second kind is how an assistant ends up sounding
    # confident about a check it never actually completed.
    failures = [r for r in run.results
                if (r.skipped_reason and r.skipped_reason
                    != "modifica el sistema: requiere tu autorización")
                or (not r.skipped_reason and not r.ok)]

    # A request that resolves purely to state-changing tools has nothing to
    # report, but plenty to offer. Lead with the offer instead of an
    # unhelpful "no data".
    if not parts and run.proposals:
        offers = "; ".join(f"{p['tool']} ({p['description']})" for p in run.proposals)
        return ("Puedo hacerlo, pero eso modifica el sistema, así que necesito que lo "
                f"autorices: {offers}.\n\nConfírmame y lo lanzo.")

    if not parts and not failures:
        return "No he podido recopilar datos con las herramientas disponibles."

    verdict = ("Todo parece en orden." if not problems
               else "Hay " + ("un punto" if len(problems) == 1 else f"{len(problems)} puntos") +
                    " que conviene mirar: " + "; ".join(problems[:5]) + ".")

    text = " ".join(parts)
    out = f"{verdict}\n\n{text}"

    if run.proposals:
        titles = ", ".join(p["tool"] for p in run.proposals)
        out += (f"\n\nHay acciones que podrían ayudar pero modifican el sistema, "
                f"así que no las ejecuto por mi cuenta: {titles}. Dime si quieres que las lance.")

    if failures:
        out += "\n\nNo pude completar: " + "; ".join(
            f"{f.tool} ({f.skipped_reason or f.message})" for f in failures[:4]) + "."

    for note in run.plan.notes:
        out += f"\n\n{note}"

    return out
