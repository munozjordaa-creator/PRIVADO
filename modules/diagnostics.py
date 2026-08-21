"""Bounded, read-only diagnostics for installation and MSI validation.

The administrative path deliberately exposes no generic command runner and
does not start the API, agent, browser or automation modules.  Elevation is
used only by the two checks in ``WINDOWS_ADMIN_ALLOWLIST``.
"""
from __future__ import annotations

import time
from typing import Any

from core.config import Config


WINDOWS_ADMIN_ALLOWLIST = (
    "windows_admin.encryption_status",
    "windows_eventlog.security_read",
)


def collect_windows_admin_diagnostics(*, admin_module=None, log_source=None) -> dict[str, Any]:
    from modules.windows.psrunner import is_elevated, is_windows

    if not is_windows():
        return {
            "ok": False,
            "elevated": False,
            "error": "Este diagnóstico solo funciona en Windows.",
            "allowlist": list(WINDOWS_ADMIN_ALLOWLIST),
        }
    if not is_elevated():
        return {
            "ok": False,
            "elevated": False,
            "error": "El diagnóstico necesita elevación UAC; no eleva el proceso principal de JARVIS.",
            "allowlist": list(WINDOWS_ADMIN_ALLOWLIST),
        }

    if admin_module is None:
        from modules.windows_admin_module import WindowsAdminModule
        admin_module = WindowsAdminModule()
    if log_source is None:
        from modules.soc.log_source import WindowsEventLogSource
        log_source = WindowsEventLogSource(log_name="Security", max_events=50)

    encryption = admin_module.encryption_status()
    events = log_source.read_new_events()
    log_error = getattr(log_source, "last_error", None)
    access_denied = bool(getattr(log_source, "access_denied", False))
    soc_ok = not access_denied and not log_error

    return {
        "ok": bool(encryption.ok and soc_ok),
        "elevated": True,
        "allowlist": list(WINDOWS_ADMIN_ALLOWLIST),
        "encryption": {
            "ok": encryption.ok,
            "message": encryption.message,
            "data": encryption.data,
        },
        "soc": {
            "ok": soc_ok,
            "events_read": len(events),
            "access_denied": access_denied,
            "error": log_error,
        },
    }


def collect_ollama_diagnostics(cfg: Config, *, model=None, clock=time.monotonic) -> dict[str, Any]:
    """Probe the configured local model without starting the rest of JARVIS."""
    if model is None:
        from modules.ai_brain.model_router import OllamaModel
        model = OllamaModel(
            cfg.get("ai", "ollama_model"),
            cfg.get("ai", "ollama_host"),
            request_timeout=cfg.get("ai", "ollama_request_timeout", default=30),
            keep_alive=cfg.get("ai", "ollama_keep_alive", default="30m"),
        )

    if not model.is_available():
        return {
            "ok": False,
            "model": model.name,
            "error": "Ollama no está disponible o el modelo configurado no está descargado.",
        }

    start = clock()
    warmed = model.warmup(timeout=float(cfg.get("ai", "ollama_warmup_timeout", default=45)))
    warmup_seconds = round(clock() - start, 3)
    if not warmed:
        return {
            "ok": False,
            "model": model.name,
            "warmup_seconds": warmup_seconds,
            "error": "Ollama respondió, pero no pudo precalentar el modelo.",
        }

    start = clock()
    try:
        reply = model.generate("Responde únicamente con JARVIS_OK")
    except Exception as exc:  # noqa: BLE001 - diagnostic must report backend failures
        return {
            "ok": False,
            "model": model.name,
            "warmup_seconds": warmup_seconds,
            "error": f"La generación local falló: {exc}",
        }
    generation_seconds = round(clock() - start, 3)

    return {
        "ok": bool(reply.strip()),
        "model": model.name,
        "warmup_seconds": warmup_seconds,
        "generation_seconds": generation_seconds,
        "response": reply[:200],
    }
