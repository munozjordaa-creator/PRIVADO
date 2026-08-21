"""
Tool registry — turns every registered module action into something the
brain can reason about (design-doc functions 20, 268, 501-503).

The registry is derived from the orchestrator at call time rather than
hard-coded, so a module added tomorrow is available to the brain today
without touching this file.

The permission level travels with the tool, because it decides what the
agent is allowed to do on its own: read-only tools it may run, everything
else it may only *propose*.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from core.orchestrator import Orchestrator
from modules.base import PermissionLevel


@dataclass
class Tool:
    module: str
    action: str
    description: str
    permission: PermissionLevel
    params: list[str] = field(default_factory=list)

    @property
    def name(self) -> str:
        return f"{self.module}.{self.action}"

    @property
    def read_only(self) -> bool:
        return self.permission == PermissionLevel.READ_ONLY

    @property
    def agent_may_run(self) -> bool:
        """
        What the agent is allowed to execute unattended.

        READ_ONLY observes. INTERNAL_WRITE changes JARVIS's own memory or
        inventory but never the machine — indexing a document or refreshing
        the device list. Both are safe for the user's system, so the agent
        runs them. Everything from LOW_RISK upwards touches the computer and
        is only ever proposed.
        """
        return self.permission in (PermissionLevel.READ_ONLY,
                                   PermissionLevel.INTERNAL_WRITE)

    def spec_line(self) -> str:
        p = f" (parámetros: {', '.join(self.params)})" if self.params else ""
        flag = "" if self.agent_may_run else "  [MODIFICA EL SISTEMA]"
        return f"- {self.name}: {self.description}{p}{flag}"


# Tools the agent must never see in its own catalogue. Handing the planner
# a tool that re-enters the agent invites unbounded recursion: a plan whose
# first step is "run the agent", each level spending the caller's step and
# time budget. Excluded here rather than trusted to a prompt, because a
# prompt is a request and this is a guarantee.
SELF_REFERENTIAL = {"ai_brain.agent", "ai_brain.plan"}


def build_registry(orchestrator: Orchestrator,
                   exclude: set[str] | None = None) -> dict[str, Tool]:
    """Every action of every loaded module, keyed by 'module.action'."""
    import inspect

    blocked = SELF_REFERENTIAL | (exclude or set())
    tools: dict[str, Tool] = {}
    for mod_name, module in orchestrator.modules.items():
        for action in module.list_actions():
            try:
                sig = inspect.signature(action.handler)
                params = [n for n, p in sig.parameters.items()
                          if n != "self" and p.kind not in
                          (p.VAR_POSITIONAL, p.VAR_KEYWORD)]
            except (TypeError, ValueError):
                params = []
            t = Tool(mod_name, action.name, action.description, action.permission, params)
            if t.name in blocked:
                continue
            tools[t.name] = t
    return tools


def catalog_text(tools: dict[str, Tool], read_only_only: bool = False) -> str:
    """Human/LLM-readable catalogue, used to prompt the model."""
    items = [t for t in tools.values() if not read_only_only or t.agent_may_run]
    return "\n".join(t.spec_line() for t in sorted(items, key=lambda x: x.name))
