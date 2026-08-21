"""Regression tests for the final Windows stabilization round in 0.7.6."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
ROOT = Path(__file__).resolve().parent.parent

from core.config import Config, DEFAULTS
from modules.base import ActionResult


def test_release_version_is_consistent():
    import main

    assert main.VERSION == "0.7.6-alpha"
    assert "0.7.6 Alpha" in (ROOT / "README.md").read_text(encoding="utf-8")
    assert "0.7.6α" in (ROOT / "ui" / "index.html").read_text(encoding="utf-8")
    assert "0.7.6" in (ROOT / "INSTALAR.md").read_text(encoding="utf-8")


def test_startup_defaults_open_ui_after_delay():
    windows = DEFAULTS["windows"]
    assert windows["auto_start"] is True
    assert windows["open_ui_on_login"] is True
    assert windows["ui_delay_seconds"] == 8


def test_startup_shortcut_uses_integrated_startup_mode():
    bat = (ROOT / "windows" / "instalar_inicio_automatico.bat").read_text(encoding="utf-8")
    vbs = (ROOT / "windows" / "JARVIS_silencioso.vbs").read_text(encoding="utf-8")
    assert "--startup" in bat and "--no-browser" not in bat
    assert "--startup" in vbs and "--no-browser" not in vbs


def test_delayed_browser_open_does_not_block_server_startup():
    from main import schedule_browser_open

    opened = []

    class FakeTimer:
        def __init__(self, delay, callback):
            self.delay, self.callback = delay, callback
            self.daemon = False
            self.started = False

        def start(self):
            self.started = True

    timer = schedule_browser_open("http://127.0.0.1:8765/", 8,
                                  opener=opened.append, timer_factory=FakeTimer)
    assert timer.delay == 8 and timer.started and timer.daemon
    assert opened == [], "programar la UI no debe bloquear ni abrirla antes del plazo"
    timer.callback()
    assert opened == ["http://127.0.0.1:8765/"]


def test_manual_browser_open_is_immediate():
    from main import schedule_browser_open

    opened = []
    assert schedule_browser_open("http://local/", 0, opener=opened.append) is None
    assert opened == ["http://local/"]


def test_encryption_status_reads_every_provider_in_one_batch(monkeypatch):
    import modules.windows_admin_module as wam

    captured = {}

    def fake_batch(queries, timeout=40):
        captured["queries"] = queries
        captured["timeout"] = timeout
        return {
            "bitlocker": [{"MountPoint": "C:", "VolumeStatus": "FullyDecrypted",
                           "EncryptionPercentage": 0, "ProtectionStatus": "Off"}],
            "bitlocker_cim": None,
            "tpm": [{"TpmPresent": True, "TpmReady": True, "TpmEnabled": True}],
            "tpm_cim": None,
            "secureboot": [True],
        }

    monkeypatch.setattr(wam, "is_windows", lambda: True)
    monkeypatch.setattr(wam, "is_elevated", lambda: False)
    monkeypatch.setattr(wam, "run_ps_batch", fake_batch)
    result = wam.WindowsAdminModule().encryption_status()

    assert result.ok and result.data["complete"] is True
    assert set(captured["queries"]) == set(wam.ENCRYPTION_BATCH)
    assert result.data["bitlocker"][0]["MountPoint"] == "C:"
    assert result.data["secureboot"] is True
    assert result.data["sources"]["tpm"] == "tpm"


def test_incomplete_encryption_read_is_never_reported_as_success(monkeypatch):
    import modules.windows_admin_module as wam

    monkeypatch.setattr(wam, "is_windows", lambda: True)
    monkeypatch.setattr(wam, "is_elevated", lambda: False)
    monkeypatch.setattr(wam, "run_ps_batch", lambda queries, timeout=40: {})
    result = wam.WindowsAdminModule().encryption_status()

    assert result.ok is False
    assert result.data["needs_admin_diagnostic"] is True
    assert result.data["unavailable"] == ["BitLocker", "TPM", "Secure Boot"]
    assert "diagnostico_administrador.bat" in result.message


def test_event_log_command_surfaces_access_errors():
    from modules.soc.log_source import WindowsEventLogSource

    script = WindowsEventLogSource()._script()
    assert "-ErrorAction Stop" in script
    assert "SilentlyContinue" not in script


def test_event_log_access_denied_is_observed(monkeypatch):
    import modules.soc.log_source as logs

    class Result:
        returncode = 1
        stdout = ""
        stderr = "Get-WinEvent : Acceso denegado"

    monkeypatch.setattr(logs.subprocess, "run", lambda *args, **kwargs: Result())
    source = logs.WindowsEventLogSource()
    assert source.read_new_events() == []
    assert source.access_denied is True
    assert "denegado" in source.last_error.lower()


def test_empty_security_log_is_not_assumed_denied_from_token_level():
    from modules.soc.log_source import LogSource
    from modules.soc_module import SOCModule

    class EmptyReadableSource(LogSource):
        log_name = "Security"
        access_denied = False
        last_error = None

        def read_new_events(self):
            return []

    result = SOCModule(EmptyReadableSource()).ingest()
    assert result.ok is True and result.data["events_read"] == 0


def test_admin_diagnostic_refuses_to_run_without_elevation(monkeypatch):
    import modules.windows.psrunner as ps
    from modules.diagnostics import collect_windows_admin_diagnostics

    monkeypatch.setattr(ps, "is_windows", lambda: True)
    monkeypatch.setattr(ps, "is_elevated", lambda: False)
    result = collect_windows_admin_diagnostics(admin_module=object(), log_source=object())

    assert result["ok"] is False and result["elevated"] is False
    assert "no eleva el proceso principal" in result["error"]


def test_admin_diagnostic_has_a_closed_read_only_allowlist(monkeypatch):
    import modules.windows.psrunner as ps
    from modules.diagnostics import WINDOWS_ADMIN_ALLOWLIST, collect_windows_admin_diagnostics
    from modules.soc.log_source import LogEvent

    class Admin:
        def encryption_status(self):
            return ActionResult(True, "C: sin BitLocker; TPM preparado; Secure Boot activo", {"complete": True})

    class Logs:
        access_denied = False
        last_error = None

        def read_new_events(self):
            return [LogEvent(1, "windows-security", "evento")]

    monkeypatch.setattr(ps, "is_windows", lambda: True)
    monkeypatch.setattr(ps, "is_elevated", lambda: True)
    result = collect_windows_admin_diagnostics(admin_module=Admin(), log_source=Logs())

    assert result["ok"] is True and result["soc"]["events_read"] == 1
    assert tuple(result["allowlist"]) == WINDOWS_ADMIN_ALLOWLIST
    assert WINDOWS_ADMIN_ALLOWLIST == (
        "windows_admin.encryption_status",
        "windows_eventlog.security_read",
    )


def test_ollama_diagnostic_measures_warmup_and_generation():
    from modules.diagnostics import collect_ollama_diagnostics

    class Model:
        name = "ollama:test"

        def is_available(self): return True
        def warmup(self, timeout): return timeout == 45
        def generate(self, prompt): return "JARVIS_OK"

    times = iter([0.0, 1.2, 2.0, 2.6])
    result = collect_ollama_diagnostics(Config(DEFAULTS), model=Model(), clock=lambda: next(times))
    assert result["ok"] is True
    assert result["warmup_seconds"] == 1.2
    assert result["generation_seconds"] == 0.6


def test_ollama_unavailable_is_reported_explicitly():
    from modules.diagnostics import collect_ollama_diagnostics

    class Model:
        name = "ollama:missing"
        def is_available(self): return False

    result = collect_ollama_diagnostics(Config(DEFAULTS), model=Model())
    assert result["ok"] is False
    assert "no está disponible" in result["error"]


def test_dev_requirements_include_the_test_runner():
    dev = (ROOT / "requirements-dev.txt").read_text(encoding="utf-8")
    assert "pytest" in dev.lower()
