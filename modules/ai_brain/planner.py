"""
Planner — decides which tools answer a request (design-doc functions
501-504, 12).

Two planners, deliberately:

* `LLMPlanner` asks the model to choose from the real catalogue and return
  JSON. Anything it invents is discarded: a model that hallucinates
  "system.format_disk" must not be able to conjure a tool into existence.
* `RulePlanner` needs no model at all. It exists because a local-first
  assistant that becomes useless when Ollama is not installed is not
  local-first, and because it makes the agent's behaviour deterministic
  and testable.

The LLM planner falls back to the rule planner on any failure — no model,
timeout, malformed JSON, or a plan consisting only of invented tools.
"""
from __future__ import annotations

import json
import re
import unicodedata
from dataclasses import dataclass, field

from modules.ai_brain.model_router import AIModel
from modules.ai_brain.tools import Tool, catalog_text


def shortlist(request: str, tools: dict[str, Tool], limit: int = 22) -> dict[str, Tool]:
    """
    Send the model the tools that could plausibly matter, not all 83.

    Measured on the real machine: the full catalogue produced a 5.555-character
    prompt (~1.400 tokens). llama3.2 on a Ryzen 4800H with no GPU offload needs
    tens of seconds just to read that, so the planner timed out on every single
    request and silently fell back to rules — the local model was never getting
    a chance. Scoring by word overlap first cuts the prompt by roughly two
    thirds; the rule planner's intent keywords double as a relevance signal.
    """
    text = _norm(request)
    words = {w for w in re.split(r"\W+", text) if len(w) > 3}

    # tools named by an intent whose keywords match the request
    boosted: set[str] = set()
    for _intent, keywords, tool_names in INTENTS:
        if any(k in text for k in keywords):
            boosted.update(tool_names)

    def score(name: str, tool: Tool) -> int:
        hay = _norm(name + " " + tool.description)
        s = sum(1 for w in words if w in hay)
        if name in boosted:
            s += 10
        if tool.module in text:
            s += 3
        return s

    ranked = sorted(tools.items(), key=lambda kv: score(*kv), reverse=True)
    picked = {k: v for k, v in ranked[:limit]}

    # a couple of general-purpose tools always stay available
    for essential in ("system_monitor.full_snapshot", "hardware.inventory"):
        if essential in tools:
            picked.setdefault(essential, tools[essential])
    return picked


@dataclass
class Step:
    tool: str
    params: dict = field(default_factory=dict)
    reason: str = ""


@dataclass
class Plan:
    goal: str
    steps: list[Step]
    planner: str = "rules"
    notes: list[str] = field(default_factory=list)


def _norm(text: str) -> str:
    t = unicodedata.normalize("NFKD", (text or "").lower())
    return "".join(c for c in t if not unicodedata.combining(c))


# --- rule-based intents -------------------------------------------------------
# Each intent lists the tools that answer it, in the order a person would
# actually look at them. Missing tools are skipped silently, so a JARVIS with
# fewer modules loaded still produces a sensible (shorter) plan.
INTENTS: list[tuple[str, list[str], list[str]]] = [
    # (name, keywords, tools)
    ("chequeo_completo",
     ["chequeo", "revisa todo", "revision completa", "diagnostico completo",
      "como esta el ordenador", "como esta el pc", "estado general", "analiza el equipo",
      "revisame el pc", "todo bien"],
     ["system_monitor.full_snapshot", "hardware.inventory", "hardware.disk_health",
      "hardware.storage", "hardware.battery", "hardware.wifi_diagnose",
      "windows_admin.security_posture", "soc.summary", "network_monitor.inventory"]),

    ("discos",
     ["ssd", "disco", "discos", "nvme", "almacenamiento", "espacio", "smart", "hdd"],
     ["hardware.disk_health", "hardware.storage"]),

    ("seguridad",
     ["seguridad", "defender", "antivirus", "firewall", "bitlocker", "cifrado",
      "protegido", "vulnerable", "hardening", "postura"],
     ["windows_admin.security_posture", "windows_admin.defender_status",
      "windows_admin.firewall_status", "soc.summary"]),

    ("wifi",
     ["wifi", "wi-fi", "inalambrica", "senal", "cobertura", "router", "canal",
      "conexion lenta", "internet lento"],
     ["hardware.wifi_status", "hardware.wifi_diagnose", "hardware.wifi_scan"]),

    ("red",
     ["red", "dispositivos", "equipos conectados", "ip", "lan", "quien esta conectado"],
     ["network_monitor.inventory", "hardware.wifi_status"]),

    ("rendimiento",
     ["lento", "rendimiento", "cpu", "memoria", "ram", "procesos", "consume",
      "va lento", "se atasca"],
     ["system_monitor.full_snapshot", "system_monitor.top_processes"]),

    ("hardware",
     ["hardware", "componentes", "que tengo", "especificaciones", "specs",
      "grafica", "gpu", "procesador", "placa"],
     ["hardware.inventory", "hardware.disk_health"]),

    ("bateria",
     ["bateria", "autonomia", "carga", "enchufado", "energia"],
     ["hardware.battery"]),

    ("maquinas",
     ["maquina virtual", "maquinas virtuales", "vm", "vms", "virtualbox",
      "hyper-v", "docker", "contenedor", "laboratorio"],
     ["virtualization.list_all"]),

    ("copias",
     ["copia", "copias", "backup", "respaldo", "recuperacion", "restaurar"],
     ["backup.history", "backup.dr_readiness"]),

    ("alertas",
     ["alerta", "alertas", "incidente", "soc", "ataque", "sospechoso", "log"],
     ["soc.summary", "soc.timeline"]),

    # Intents that resolve to state-changing tools. They are included on
    # purpose: the agent turns them into proposals instead of running them,
    # so asking "apaga el equipo" gets an offer to do it rather than either
    # silence or an unannounced shutdown.
    ("apagar", ["apaga", "apagar", "apagalo"], ["pc_control.shutdown"]),
    ("reiniciar", ["reinicia", "reiniciar", "reinicialo"], ["pc_control.restart"]),
    ("bloquear", ["bloquea", "bloquear", "bloquea la sesion", "bloquea el pc"],
     ["pc_control.lock_session"]),
    ("snapshot", ["snapshot", "instantanea", "punto de restauracion"],
     ["virtualization.list_all"]),

    ("actualizaciones",
     ["actualizacion", "actualizaciones", "parche", "update", "windows update"],
     ["windows_admin.updates"]),
]


class RulePlanner:
    """Deterministic keyword planner. No model, no network, no surprises."""

    name = "rules"

    def plan(self, request: str, tools: dict[str, Tool]) -> Plan:
        text = _norm(request)
        best: tuple[int, str, list[str]] | None = None

        for intent, keywords, tool_names in INTENTS:
            score = sum(len(k) for k in keywords if k in text)
            if score and (best is None or score > best[0]):
                best = (score, intent, tool_names)

        if best is None:
            # Nothing matched: fall back to the cheapest useful overview.
            names = [n for n in ("system_monitor.full_snapshot",) if n in tools]
            return Plan(goal=request, steps=[Step(n, reason="visión general") for n in names],
                        planner=self.name,
                        notes=["No he reconocido la intención; te doy una visión general."])

        _, intent, tool_names = best
        steps = [Step(n, reason=intent) for n in tool_names if n in tools]
        missing = [n for n in tool_names if n not in tools]
        notes = []
        if missing:
            notes.append(f"No están disponibles en este equipo: {', '.join(missing)}.")
        return Plan(goal=request, steps=steps, planner=self.name, notes=notes)


PROMPT = """Eres el planificador de JARVIS, un asistente de administración de sistemas.

El usuario pide: "{request}"

Herramientas disponibles (SOLO puedes usar estas, con su nombre exacto):
{catalog}

Elige entre 1 y {max_steps} herramientas que respondan a la petición, en el orden
más útil. Responde ÚNICAMENTE con un array JSON, sin texto alrededor ni ```:

[{{"tool": "modulo.accion", "params": {{}}, "reason": "por qué"}}]

Reglas:
- Usa solo nombres que aparezcan literalmente en la lista.
- Si no hace falta ninguna herramienta, devuelve [].
- No inventes parámetros: si no estás seguro, deja params vacío."""


class LLMPlanner:
    """Model-driven planner with hard validation of whatever comes back."""

    name = "llm"

    def __init__(self, model: AIModel, fallback: RulePlanner | None = None,
                 max_steps: int = 8) -> None:
        self.model = model
        self.fallback = fallback or RulePlanner()
        self.max_steps = max_steps

    def plan(self, request: str, tools: dict[str, Tool]) -> Plan:
        if not self.model.is_available():
            p = self.fallback.plan(request, tools)
            p.notes.append("Sin modelo de IA disponible: he usado el planificador por reglas.")
            return p

        # Only the plausibly-relevant tools reach the prompt; see shortlist().
        relevant = shortlist(request, tools)
        prompt = PROMPT.format(request=request, catalog=catalog_text(relevant),
                               max_steps=self.max_steps)
        try:
            raw = self.model.generate(prompt)
        except Exception as exc:  # noqa: BLE001 - any model failure degrades, never crashes
            p = self.fallback.plan(request, tools)
            p.notes.append(f"El modelo falló ({type(exc).__name__}); he planificado por reglas.")
            return p

        steps, rejected = self._parse(raw, tools)
        if not steps:
            p = self.fallback.plan(request, tools)
            p.notes.append("El modelo no propuso herramientas válidas; he planificado por reglas.")
            if rejected:
                p.notes.append(f"Descartadas por no existir: {', '.join(rejected)}.")
            return p

        notes = []
        if rejected:
            notes.append(f"He descartado herramientas inventadas por el modelo: {', '.join(rejected)}.")
        return Plan(goal=request, steps=steps[:self.max_steps], planner=self.name, notes=notes)

    @staticmethod
    def _parse(raw: str, tools: dict[str, Tool]) -> tuple[list[Step], list[str]]:
        """Extract the JSON array even if the model wrapped it in prose."""
        text = (raw or "").strip()
        text = re.sub(r"^```(?:json)?|```$", "", text, flags=re.M).strip()
        m = re.search(r"\[.*\]", text, re.S)
        if not m:
            return [], []
        try:
            data = json.loads(m.group())
        except json.JSONDecodeError:
            return [], []
        if not isinstance(data, list):
            return [], []

        steps, rejected = [], []
        for item in data:
            if not isinstance(item, dict):
                continue
            name = str(item.get("tool", "")).strip()
            if name not in tools:
                if name:
                    rejected.append(name)
                continue
            params = item.get("params") or {}
            if not isinstance(params, dict):
                params = {}
            # never let a planned step smuggle in the approval flag
            params = {k: v for k, v in params.items() if not str(k).startswith("_")}
            steps.append(Step(name, params, str(item.get("reason", ""))[:200]))
        return steps, rejected
