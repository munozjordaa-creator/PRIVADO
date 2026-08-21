"""Regression tests for JARVIS 0.7.4 — Windows Stabilization.

These tests encode failures found on the first live MSI run, not theoretical
ones: the NVMe reliability PowerShell pipeline failed, security posture
misidentified TPM/BitLocker, Ollama cold-start exceeded the planner budget,
and a query token could appear in the access log.
"""
from __future__ import annotations

import json
import os
import sys
import tempfile
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
ROOT = Path(__file__).resolve().parent.parent

from api.server import redact_url_tokens
from core.config import DEFAULTS
from modules.ai_brain.model_router import CloudAPIModel, LocalStubModel, ModelRouter, OllamaModel
from modules.hardware_module import HardwareModule
from modules.soc.log_source import LogEvent, ScriptedLogSource
from modules.soc_module import SOCModule
from modules.windows.security_posture import _as_bool, _bitlocker_is_off, analyse
from modules.windows_admin_module import WindowsAdminModule


MSI_DISK = {
    "FriendlyName": "WDC PC SN730 SDBPNTY-1T00-1032",
    "MediaType": "SSD", "BusType": "NVMe", "Size": 1024209543168,
    "HealthStatus": "Healthy", "OperationalStatus": "OK",
}


def test_disk_health_survives_reliability_counter_failure(monkeypatch):
    """The live MSI did exactly this: disk visible, reliability PowerShell failed."""
    import modules.hardware_module as hm

    monkeypatch.setattr(hm, "is_windows", lambda: True)

    # 0.7.5 batches the two queries into one PowerShell process, so the stub
    # returns the whole batch. Windows refuses the reliability counters (they
    # need administrator) while the basic disk query succeeds.
    def fake_batch(queries, timeout=40):
        return {"disks": MSI_DISK, "reliability": None}

    monkeypatch.setattr(hm, "run_ps_batch", fake_batch)
    result = HardwareModule().disk_health()
    assert result.ok is True, "optional SMART/reliability data must not make healthy disk check fail"
    assert result.data["disks"][0]["name"].startswith("WDC PC SN730")
    assert result.data["reliability_counters_available"] is False
    assert "no publicó" in result.message.lower()


def test_disk_health_keeps_real_temperature_when_available(monkeypatch):
    import modules.hardware_module as hm

    monkeypatch.setattr(hm, "is_windows", lambda: True)
    rel = {"DeviceId": "0", "FriendlyName": MSI_DISK["FriendlyName"],
           "Temperature": 36, "TemperatureMax": 84, "Wear": 0, "PowerOnHours": None}

    def fake_batch(queries, timeout=40):
        return {"disks": MSI_DISK, "reliability": rel}

    monkeypatch.setattr(hm, "run_ps_batch", fake_batch)
    result = HardwareModule().disk_health()
    assert result.ok
    assert result.data["disks"][0]["temperature_c"] == 36
    assert "36°C" in result.message


def test_security_posture_handles_string_booleans_and_bitlocker_enum():
    tpm = {"TpmPresent": "True", "TpmReady": "True", "TpmEnabled": "True",
           "ManufacturerVersion": "3.42.0.5\x00\x00"}
    bitlocker = [{"MountPoint": "C:", "VolumeStatus": "FullyDecrypted",
                  "EncryptionPercentage": 0, "ProtectionStatus": 0}]
    defender = {"RealTimeProtectionEnabled": True, "IsTamperProtected": True,
                "FullScanAge": 4294967295, "FullScanEndTime": None}
    firewall = [{"Name": n, "Enabled": True} for n in ("Domain", "Private", "Public")]
    p = analyse(defender, firewall, bitlocker, tpm, True, [])
    keys = {f.key: f for f in p.findings}
    assert keys["tpm"].severity == "ok"
    assert keys["bitlocker"].severity == "warning"
    assert keys["secureboot"].severity == "ok"
    assert {x.key for x in p.problems} == {"fullscan", "bitlocker"}
    assert p.score == 75


def test_unknown_tpm_is_not_misreported_as_absent():
    p = analyse({}, [], [], None, None, [])
    keys = {f.key: f for f in p.findings}
    assert "tpm_unknown" in keys
    assert keys["tpm_unknown"].severity == "info"
    assert not any(f.key == "tpm" and f.severity == "warning" for f in p.findings)


def test_windows_admin_uses_tpm_and_bitlocker_fallbacks(monkeypatch):
    mod = WindowsAdminModule()
    calls = []

    def fake_ps(key):
        calls.append(key)
        if key in ("tpm", "bitlocker"):
            raise Exception("primary unavailable")
        if key == "tpm_cim":
            return {"TpmPresent": True, "TpmReady": True, "TpmEnabled": True,
                    "ManufacturerVersion": "3.42.0.5"}
        if key == "bitlocker_cim":
            return [{"MountPoint": "C:", "ProtectionStatus": "Off",
                     "VolumeStatus": "FullyDecrypted", "EncryptionPercentage": 0}]
        return None

    # _read_with_fallback only catches PowerShellUnavailable, use that exact type.
    from modules.windows.psrunner import PowerShellUnavailable
    def fake_ps2(key):
        calls.append(key)
        if key in ("tpm", "bitlocker"):
            raise PowerShellUnavailable("primary unavailable")
        return fake_ps(key)

    monkeypatch.setattr(mod, "_ps", fake_ps2)
    bl, bl_source, _ = mod._read_bitlocker()
    tpm, tpm_source, _ = mod._read_tpm()
    assert bl_source == "bitlocker_cim" and bl[0]["ProtectionStatus"] == "Off"
    assert tpm_source == "tpm_cim" and tpm["TpmReady"] is True


def test_soc_ingest_reports_exact_counts():
    events = [LogEvent(1.0, "test", "normal event"), LogEvent(2.0, "test", "another normal event")]
    mod = SOCModule(ScriptedLogSource([events]))
    r = mod.ingest()
    assert r.ok
    assert r.data["events_processed"] == 2
    assert r.data["new_alerts"] == 0
    assert "2 eventos" in r.message


def test_cloud_enabled_false_is_a_hard_off_switch(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-should-never-be-used")
    cloud = CloudAPIModel(enabled=False)
    assert cloud.is_available() is False
    router = ModelRouter(local=LocalStubModel(), cloud=cloud)
    r = router.route("hola")
    assert r.was_local is True and r.model_used == "local-stub"


def test_ollama_warmup_uses_keep_alive(monkeypatch):
    model = OllamaModel("llama3.2", request_timeout=3, keep_alive="30m")
    monkeypatch.setattr(model, "is_available", lambda: True)
    captured = {}

    class Resp:
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def read(self): return b'{}'

    import urllib.request
    def fake_open(req, timeout):
        captured["timeout"] = timeout
        captured["payload"] = json.loads(req.data)
        return Resp()

    monkeypatch.setattr(urllib.request, "urlopen", fake_open)
    assert model.warmup(timeout=45) is True
    assert captured["timeout"] == 45
    assert captured["payload"]["prompt"] == ""
    assert captured["payload"]["keep_alive"] == "30m"


def test_access_log_redacts_query_token():
    raw = '"GET /?token=SECRETO123&x=1 HTTP/1.1" 200 -'
    safe = redact_url_tokens(raw)
    assert "SECRETO123" not in safe
    assert "token=***" in safe
    assert "x=1" in safe


def test_main_never_prints_direct_token_url():
    main = (ROOT / "main.py").read_text(encoding="utf-8")
    assert 'print(f"Con acceso directo:  {url}")' not in main
    assert "token se ha omitido" in main


def test_chat_does_not_interpret_user_or_llm_text_as_html():
    ui = (ROOT / "ui" / "index.html").read_text(encoding="utf-8")
    start = ui.index("function chatSay")
    end = ui.index("function helpText", start)
    chat = ui[start:end]
    assert "textContent = text" in chat
    assert "innerHTML" not in chat
    assert "data.message || 'Sin respuesta.'" in ui
    assert ".replace(/\\n/g, '<br>')" not in ui


def test_ui_has_no_external_google_font_request():
    ui = (ROOT / "ui" / "index.html").read_text(encoding="utf-8")
    assert "fonts.googleapis.com" not in ui
    assert "fonts.gstatic.com" not in ui


def test_autostart_uses_absolute_pythonw_and_replaces_old_link():
    bat = (ROOT / "windows" / "instalar_inicio_automatico.bat").read_text(encoding="utf-8")
    assert "sys.executable" in bat
    assert "pythonw.exe" in bat
    assert "$s.TargetPath=$env:PYTHONW" in bat
    assert "JARVIS Angel.lnk" in bat, "must clean the stale link seen on the MSI"


def test_074_defaults_match_stabilisation_policy():
    assert DEFAULTS["ai"]["cloud_enabled"] is False
    assert DEFAULTS["ai"]["ollama_warmup"] is True
    assert DEFAULTS["ai"]["planner_timeout"] >= 15
    assert DEFAULTS["windows"]["auto_start"] is True


def test_windows_route_print_fallback_parser():
    from modules.network.scanner import _parse_windows_route_print
    raw = """
===========================================================================
Rutas activas:
Destino de red        Máscara de red   Puerta de enlace   Interfaz  Métrica
          0.0.0.0          0.0.0.0      192.168.43.1   192.168.43.20     35
"""
    assert _parse_windows_route_print(raw) == "192.168.43.1"
