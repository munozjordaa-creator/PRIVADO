"""
Configuration — covers design-doc functions 195, 198 (centro de
configuración, copias de seguridad de configuración) and removes the
hard-coded module list from main.py.

Plain JSON on purpose: no extra dependency, and you can open and edit it
in Notepad without knowing Python. Missing keys fall back to the defaults
below, so an old or partial config file never stops JARVIS from starting.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

DEFAULTS: dict[str, Any] = {
    "server": {
        "host": "127.0.0.1",     # use your Tailscale IP to reach it from the phone
        "port": 8765,
        "auth_enabled": True,    # refuses to bind to a non-local host if false
        "token_path": "data/api_token",
    },
    "paths": {
        "memory": "data/memory",
        "audit_log": "data/audit_log.jsonl",
        "backups": "data/backups",
    },
    "ai": {
        "ollama_enabled": True,
        "ollama_model": "llama3.2",
        "ollama_host": "http://127.0.0.1:11434",
        "ollama_warmup": True,   # preload model at startup so first plan is not a cold start
        "ollama_warmup_timeout": 45,
        "ollama_request_timeout": 30,
        "ollama_keep_alive": "30m",
        "planner_timeout": 20,
        "cloud_enabled": False,  # explicit opt-in; false means no cloud backend is available
        "plan_in_cloud": False,  # the planner sees your whole tool catalogue;
                                 # leave false to keep that on this machine
    },
    "voice": {
        "enabled": False,        # needs SpeechRecognition + pyttsx3 + a microphone
        "wake_words": ["jarvis"],
        "language": "es-ES",
    },
    "network": {
        "cidr": "192.168.1.0/24",
    },
    "windows": {
        "auto_start": True,
        "open_ui_on_login": True,
        "ui_delay_seconds": 8,
    },
    "modules": {
        "system_monitor": True,
        "pc_control": True,
        "voice": False,
        "network_monitor": True,
        "ai_brain": True,
        "soc": True,
        "virtualization": True,
        "automation": True,
        "backup": True,
        "cyber_range": True,
        "academy": True,
        "windows_admin": True,
        "hardware": True,
    },
}


def _deep_merge(base: dict, override: dict) -> dict:
    out = dict(base)
    for k, v in (override or {}).items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = _deep_merge(out[k], v)
        else:
            out[k] = v
    return out


class Config:
    def __init__(self, data: dict[str, Any]) -> None:
        self.data = data

    @classmethod
    def load(cls, path: str = "config.json") -> "Config":
        p = Path(path)
        if not p.exists():
            return cls(dict(DEFAULTS))
        try:
            user = json.loads(p.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            raise ValueError(f"config.json tiene un error de sintaxis: {exc}") from exc
        return cls(_deep_merge(DEFAULTS, user))

    @classmethod
    def write_default(cls, path: str = "config.json") -> Path:
        p = Path(path)
        p.write_text(json.dumps(DEFAULTS, indent=2, ensure_ascii=False), encoding="utf-8")
        return p

    def get(self, *keys: str, default: Any = None) -> Any:
        node: Any = self.data
        for k in keys:
            if not isinstance(node, dict) or k not in node:
                return default
            node = node[k]
        return node

    def module_enabled(self, name: str) -> bool:
        return bool(self.get("modules", name, default=False))
