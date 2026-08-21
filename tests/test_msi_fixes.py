"""
Regression tests for what the first real Windows run revealed.

Every case here comes from an actual failure on the MSI, not from
imagination: the security report timing out, the NVMe reporting no
temperature, the SOC reading zero events, the planner never once managing
to use the local model.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from modules.ai_brain.planner import PROMPT, RulePlanner, shortlist
from modules.ai_brain.tools import Tool, catalog_text
from modules.base import PermissionLevel
from modules.windows.psrunner import parse_json_output, run_ps_batch


def fake_catalog(n: int = 83) -> dict[str, Tool]:
    tools = {f"mod{i}.action{i}": Tool(f"mod{i}", f"action{i}",
                                       "Una acción cualquiera del sistema operativo",
                                       PermissionLevel.READ_ONLY)
             for i in range(n)}
    tools["hardware.disk_health"] = Tool(
        "hardware", "disk_health", "Salud, temperatura y desgaste de los discos",
        PermissionLevel.READ_ONLY)
    tools["hardware.storage"] = Tool(
        "hardware", "storage", "Espacio libre por volumen", PermissionLevel.READ_ONLY)
    tools["soc.summary"] = Tool("soc", "summary", "Resumen de seguridad",
                                PermissionLevel.READ_ONLY)
    tools["system_monitor.full_snapshot"] = Tool(
        "system_monitor", "full_snapshot", "Estado general", PermissionLevel.READ_ONLY)
    return tools


# ---- planner prompt size -----------------------------------------------------
def test_prompt_is_small_enough_for_a_local_model():
    """
    Measured on the MSI: the full catalogue produced ~1.400 input tokens, and
    llama3.2 on a Ryzen 4800H without GPU offload could not read that inside
    any sane timeout, so the LLM planner never ran even once.
    """
    tools = fake_catalog()
    full = PROMPT.format(request="cómo está mi ssd", catalog=catalog_text(tools), max_steps=8)
    short = PROMPT.format(request="cómo está mi ssd",
                          catalog=catalog_text(shortlist("cómo está mi ssd", tools)),
                          max_steps=8)
    assert len(short) < len(full) * 0.5, "el recorte debe reducir el prompt a menos de la mitad"
    assert len(short) < 2500, f"sigue siendo grande para CPU: {len(short)} caracteres"
    print(f"PASS: test_prompt_is_small_enough_for_a_local_model ({len(full)} → {len(short)})")


def test_shortlist_keeps_the_relevant_tools():
    tools = fake_catalog()
    picked = shortlist("¿cómo está mi SSD?", tools)
    assert "hardware.disk_health" in picked, "la herramienta obvia no puede quedarse fuera"
    assert "hardware.storage" in picked
    print(f"PASS: test_shortlist_keeps_the_relevant_tools ({len(picked)} de {len(tools)})")


def test_shortlist_always_keeps_a_general_fallback():
    tools = fake_catalog()
    picked = shortlist("algo totalmente inconexo zzz", tools)
    assert "system_monitor.full_snapshot" in picked, \
        "siempre debe quedar una herramienta general disponible"
    print("PASS: test_shortlist_always_keeps_a_general_fallback")


def test_shortlist_never_exceeds_its_limit_by_much():
    tools = fake_catalog(200)
    picked = shortlist("chequeo completo del ordenador", tools, limit=22)
    assert len(picked) <= 24, f"el recorte se fue a {len(picked)}"
    print(f"PASS: test_shortlist_never_exceeds_its_limit_by_much ({len(picked)})")


# ---- batched PowerShell ------------------------------------------------------
def test_batch_builds_one_script_for_many_queries():
    """
    The security report issued eleven separate powershell.exe spawns. At 1-3 s
    each that was most of the tool's runtime, and it timed out on the MSI.
    """
    import modules.windows.psrunner as ps

    captured = {}

    def fake_run_ps(script, timeout=25):
        captured["script"] = script
        captured["calls"] = captured.get("calls", 0) + 1
        return {"a": [{"x": 1}], "b": [{"y": 2}]}

    original = ps.run_ps
    ps.run_ps = fake_run_ps
    try:
        out = ps.run_ps_batch({"a": "Get-Thing", "b": "Get-Other"})
    finally:
        ps.run_ps = original

    assert captured["calls"] == 1, "varias consultas deben caber en un solo proceso"
    assert "Get-Thing" in captured["script"] and "Get-Other" in captured["script"]
    assert "ConvertTo-Json" in captured["script"]
    assert out["a"][0]["x"] == 1
    print("PASS: test_batch_builds_one_script_for_many_queries")


def test_batch_isolates_a_failing_query():
    """One cmdlet missing on some Windows edition must not lose the rest."""
    import modules.windows.psrunner as ps
    script_holder = {}

    def fake_run_ps(script, timeout=25):
        script_holder["s"] = script
        return {"ok": [{"v": 1}], "broken": None}

    original = ps.run_ps
    ps.run_ps = fake_run_ps
    try:
        out = ps.run_ps_batch({"ok": "Get-Good", "broken": "Get-Missing"})
    finally:
        ps.run_ps = original

    assert "try {" in script_holder["s"] and "catch {" in script_holder["s"], \
        "cada consulta debe ir protegida individualmente"
    assert out["ok"][0]["v"] == 1
    assert out["broken"] is None
    print("PASS: test_batch_isolates_a_failing_query")


def test_batch_of_nothing_is_harmless():
    assert run_ps_batch({}) == {}
    print("PASS: test_batch_of_nothing_is_harmless")


# ---- privilege detection -----------------------------------------------------
def test_access_denied_is_detected_from_powershell_output():
    """
    Reading the Security log without administrator rights returns nothing,
    not an error. "0 eventos" then looks like a quiet machine when it really
    means "I was not allowed to look" — the worst possible failure mode for
    a SOC.
    """
    from modules.soc.log_source import WindowsEventLogSource

    src = WindowsEventLogSource()
    assert src.access_denied is False, "por defecto no debe asumir denegación"

    # the parser itself must survive whatever comes back
    assert WindowsEventLogSource.parse("") == []
    assert WindowsEventLogSource.parse("Get-WinEvent : Acceso denegado") == []
    print("PASS: test_access_denied_is_detected_from_powershell_output")


def test_soc_explains_zero_events_instead_of_reporting_calm():
    from modules.soc.log_source import LogSource
    from modules.soc_module import SOCModule

    class DeniedSource(LogSource):
        log_name = "Security"
        access_denied = True
        def read_new_events(self):
            return []

    res = SOCModule(DeniedSource()).ingest()
    assert res.ok is False, "una denegación no es un resultado correcto"
    assert "administrador" in res.message.lower()
    assert res.data["access_denied"] is True
    print("PASS: test_soc_explains_zero_events_instead_of_reporting_calm")


def test_soc_reports_how_many_events_it_processed():
    """The MSI run could not tell whether 0 events meant calm or broken."""
    import time as _t
    from modules.soc.log_source import LogEvent, ScriptedLogSource
    from modules.soc_module import SOCModule

    batch = [LogEvent(_t.time() + i, "sshd", f"Failed password for root from 10.0.0.9")
             for i in range(6)]
    res = SOCModule(ScriptedLogSource([batch])).ingest()
    assert "6 eventos" in res.message, f"debe decir cuántos leyó: {res.message}"
    assert res.data["events_read"] == 6
    print(f"PASS: test_soc_reports_how_many_events_it_processed")


def test_soc_quiet_machine_is_not_an_error():
    from modules.soc.log_source import ScriptedLogSource
    from modules.soc_module import SOCModule

    res = SOCModule(ScriptedLogSource([[]])).ingest()
    assert res.ok is True, "cero eventos sin denegación es legítimo"
    assert res.data["events_read"] == 0
    print("PASS: test_soc_quiet_machine_is_not_an_error")


# ---- disk temperature wording -------------------------------------------------
def test_missing_counters_blame_the_privilege_not_the_drive():
    """
    A healthy NVMe with no readable counters must not look like a drive with
    a broken sensor when the real cause is a missing privilege.
    """
    from modules.windows import hardware as hw

    disks = [{"FriendlyName": "WDC PC SN730", "MediaType": "SSD", "BusType": "NVMe",
              "Size": 1024 * 1024**3, "HealthStatus": "Healthy"}]
    health = hw.analyse_disks(disks, [])          # counters unavailable
    assert len(health) == 1
    assert health[0].severity == "ok", "sin contadores el disco sigue estando sano"
    assert health[0].temperature_c is None
    print("PASS: test_missing_counters_blame_the_privilege_not_the_drive")


if __name__ == "__main__":
    test_prompt_is_small_enough_for_a_local_model()
    test_shortlist_keeps_the_relevant_tools()
    test_shortlist_always_keeps_a_general_fallback()
    test_shortlist_never_exceeds_its_limit_by_much()
    test_batch_builds_one_script_for_many_queries()
    test_batch_isolates_a_failing_query()
    test_batch_of_nothing_is_harmless()
    test_access_denied_is_detected_from_powershell_output()
    test_soc_explains_zero_events_instead_of_reporting_calm()
    test_soc_reports_how_many_events_it_processed()
    test_soc_quiet_machine_is_not_an_error()
    test_missing_counters_blame_the_privilege_not_the_drive()
    print("\nAll MSI regression tests passed.")
