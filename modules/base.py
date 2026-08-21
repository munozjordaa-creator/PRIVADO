"""
Base module for all JARVIS modules.

Every module (system monitor, pc control, network, SOC, etc.) inherits from
JarvisModule so the Core can load, start, stop and query it uniformly.
"""
from __future__ import annotations

import abc
import logging
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Callable


class PermissionLevel(str, Enum):
    """How much trust a module action requires before it runs."""
    READ_ONLY = "read_only"          # Pure observation, never touches state
    INTERNAL_WRITE = "internal_write"  # Changes JARVIS's own memory/inventory,
                                       # never the user's machine
    LOW_RISK = "low_risk"            # Reversible, low blast radius
    HIGH_RISK = "high_risk"          # Needs explicit human confirmation
    CRITICAL = "critical"            # Needs confirmation + audit log entry


@dataclass
class ActionResult:
    ok: bool
    message: str
    data: Any = None


@dataclass
class ModuleAction:
    """A single capability exposed by a module (e.g. 'get_cpu_usage')."""
    name: str
    description: str
    handler: Callable[..., ActionResult]
    permission: PermissionLevel = PermissionLevel.READ_ONLY


class JarvisModule(abc.ABC):
    """
    Contract every JARVIS module must follow.

    Implements the OBSERVE -> ANALYZE -> RECOMMEND -> APPROVE -> ACT -> VERIFY
    -> AUDIT pattern from the design doc: read-only actions run freely,
    anything HIGH_RISK/CRITICAL must go through Core.request_confirmation().
    """

    name: str = "unnamed_module"
    version: str = "0.1.0"

    def __init__(self) -> None:
        self.log = logging.getLogger(f"jarvis.module.{self.name}")
        self._actions: dict[str, ModuleAction] = {}
        self.register_actions()

    @abc.abstractmethod
    def register_actions(self) -> None:
        """Populate self._actions with everything this module can do."""
        raise NotImplementedError

    def action(
        self,
        name: str,
        description: str,
        permission: PermissionLevel = PermissionLevel.READ_ONLY,
    ):
        """Decorator to register a method as a module action."""

        def wrapper(fn: Callable[..., ActionResult]):
            self._actions[name] = ModuleAction(name, description, fn, permission)
            return fn

        return wrapper

    def list_actions(self) -> list[ModuleAction]:
        return list(self._actions.values())

    def get_action(self, name: str) -> ModuleAction | None:
        return self._actions.get(name)

    def health_check(self) -> ActionResult:
        """Default health check; modules can override for real diagnostics."""
        return ActionResult(ok=True, message=f"{self.name} is healthy")
