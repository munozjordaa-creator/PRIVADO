"""
JARVIS Core Orchestrator.

Responsibilities (matches the "JARVIS CORE" box from the design doc):
- Load/unload modules.
- Route a natural-language-ish command to the right module/action.
- Enforce the permission model: READ_ONLY/LOW_RISK run immediately,
  HIGH_RISK/CRITICAL require confirmation via a pluggable callback.
- Enforce the operation mode (func 517-519): in ADVISOR mode nothing beyond
  read-only observation executes without explicit confirmation, regardless
  of the action's own permission level.
- Keep an audit log of every action executed.
"""
from __future__ import annotations

import json
import logging
import time
from enum import Enum
from pathlib import Path
from typing import Callable

from modules.base import ActionResult, JarvisModule, PermissionLevel

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


class OperationMode(str, Enum):
    ADVISOR = "advisor"      # func 517: propose but never auto-execute beyond read-only
    OPERATOR = "operator"    # func 518: normal permission rules apply
    AUTOMATIC = "automatic"  # func 519: like operator, but policy-limited (V7 territory)


class PermissionDenied(Exception):
    pass


class Orchestrator:
    def __init__(self, audit_log_path: str = "data/audit_log.jsonl") -> None:
        self.log = logging.getLogger("jarvis.core")
        self.modules: dict[str, JarvisModule] = {}
        self.confirmation_callback: Callable[[str, str], bool] = self._default_confirm
        self.audit_log_path = Path(audit_log_path)
        self.audit_log_path.parent.mkdir(parents=True, exist_ok=True)
        self.mode: OperationMode = OperationMode.OPERATOR

    def set_mode(self, mode: OperationMode) -> None:
        self.mode = mode
        self.log.info("Operation mode set to %s", mode.value)

    # ---- module lifecycle -------------------------------------------------
    def register_module(self, module: JarvisModule) -> None:
        if module.name in self.modules:
            raise ValueError(f"Module '{module.name}' already registered")
        self.modules[module.name] = module
        self.log.info("Registered module '%s' v%s", module.name, module.version)

    def unregister_module(self, name: str) -> None:
        self.modules.pop(name, None)
        self.log.info("Unregistered module '%s'", name)

    def list_modules(self) -> list[str]:
        return list(self.modules.keys())

    def health_report(self) -> dict[str, ActionResult]:
        return {name: mod.health_check() for name, mod in self.modules.items()}

    # ---- command execution --------------------------------------------------
    def run(self, module_name: str, action_name: str, *,
            _pre_approved: bool = False, **kwargs) -> ActionResult:
        """
        Execute module_name.action_name(**kwargs) respecting permissions.

        `_pre_approved` says "a human already authorised exactly this call".
        It is keyword-only and per-call on purpose. The previous design had
        the HTTP layer overwrite self.confirmation_callback with an
        always-yes lambda, which never got restored: after a single
        confirmed request every later CRITICAL action — from the API, the
        console or an automation workflow — was auto-approved, and with a
        threaded server two requests could clobber each other's callback.
        Approval now cannot leak past the call it belongs to.

        Callers that forward user-supplied parameters MUST strip keys
        starting with "_" first, or a crafted request could set this flag
        itself. The API layer does exactly that.
        """
        module = self.modules.get(module_name)
        if module is None:
            return ActionResult(False, f"Unknown module: {module_name}")

        action = module.get_action(action_name)
        if action is None:
            return ActionResult(False, f"Unknown action: {module_name}.{action_name}")

        needs_confirmation = action.permission in (
            PermissionLevel.HIGH_RISK,
            PermissionLevel.CRITICAL,
        )
        # Advisor mode (func 517): anything beyond pure observation must be
        # confirmed, even actions the module itself marked as low-risk.
        if self.mode == OperationMode.ADVISOR and action.permission != PermissionLevel.READ_ONLY:
            needs_confirmation = True

        if needs_confirmation and _pre_approved:
            self._audit(module_name, action_name, kwargs, "PRE_APPROVED")
            needs_confirmation = False

        if needs_confirmation:
            approved = self.confirmation_callback(
                f"{module_name}.{action_name}", action.description
            )
            if not approved:
                self._audit(module_name, action_name, kwargs, "DENIED")
                raise PermissionDenied(
                    f"User denied '{module_name}.{action_name}'"
                )

        try:
            result = action.handler(**kwargs)
        except Exception as exc:  # noqa: BLE001 - we want to log & report any failure
            self.log.exception("Action failed: %s.%s", module_name, action_name)
            result = ActionResult(False, f"Error: {exc}")

        self._audit(module_name, action_name, kwargs, "OK" if result.ok else "FAILED")
        return result

    def _default_confirm(self, action_id: str, description: str) -> bool:
        answer = input(f"[JARVIS] Confirm '{action_id}' ({description})? [y/N] ")
        return answer.strip().lower() == "y"

    # Anything whose name suggests a secret is replaced in the audit log.
    # Redacting only "password" was not enough: encryption_key, api_key and
    # token all travel as ordinary parameters, and an audit log is exactly
    # the file someone copies around when asking for help.
    SECRET_HINTS = ("password", "passwd", "token", "secret", "api_key", "apikey",
                    "key", "credential", "authorization", "auth", "pin")

    @classmethod
    def _redact(cls, value, _depth: int = 0):
        """
        Redact by key name at any depth.

        The first version only looked at top-level keys, so a secret one
        level down — {"config": {"api_key": "..."}} — was written to the log
        in clear. Plugins and integrations will nest their parameters, so
        the check has to follow the structure rather than skim its surface.
        """
        if _depth > 6:                     # guard against pathological nesting
            return "..."
        if isinstance(value, dict):
            out = {}
            for k, v in value.items():
                if any(h in str(k).lower() for h in cls.SECRET_HINTS):
                    out[k] = "***"
                else:
                    out[k] = cls._redact(v, _depth + 1)
            return out
        if isinstance(value, (list, tuple)):
            return [cls._redact(v, _depth + 1) for v in value]
        return value

    def _audit(self, module_name: str, action_name: str, params: dict, status: str) -> None:
        entry = {
            "ts": time.time(),
            "module": module_name,
            "action": action_name,
            "params": self._redact(params),
            "status": status,
        }
        with self.audit_log_path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(entry, ensure_ascii=False) + "\n")
