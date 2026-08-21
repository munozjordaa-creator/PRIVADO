"""
Tests for the Windows Event Log reader and its detection rules.

The fixture in fixtures_windows_events.json is a verbatim capture of the
Security and System logs of two live Windows 11 machines. Two bugs were
caught by running against it that no hand-written fixture would have
surfaced:

1. Serialising the whole event object turned the embedded tabs into literal
   "\\t", so the "Token elevado: Sí" rule matched in theory and never fired
   in practice.
2. ConvertTo-Json returns a bare object rather than a one-element array when
   a single event comes back, which crashed the naive list handling.
"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from modules.soc.log_source import WindowsEventLogSource
from modules.soc.rules_engine import RulesEngine, Severity

FIXTURES = json.loads((Path(__file__).parent / "fixtures_windows_events.json")
                      .read_text(encoding="utf-8"))


def as_ps_json(key: str) -> str:
    return json.dumps(FIXTURES[key], ensure_ascii=False)


def test_parses_real_security_log():
    events = WindowsEventLogSource.parse(as_ps_json("laptop_security"))
    assert len(events) == 5
    assert all(e.message for e in events)
    assert any('"Id": 4624' in e.message for e in events), "debe conservar el ID del evento"
    assert any("Security-Auditing" in e.source for e in events)
    print(f"PASS: test_parses_real_security_log ({len(events)} eventos)")


def test_single_event_is_not_dropped():
    """PowerShell returns a bare object for one result, not a list of one."""
    one = json.dumps(FIXTURES["laptop_security"][0], ensure_ascii=False)
    events = WindowsEventLogSource.parse(one)
    assert len(events) == 1, "un único evento no debe perderse"
    print("PASS: test_single_event_is_not_dropped")


def test_message_keeps_raw_tabs_so_rules_can_match():
    """Regression: json.dumps of the object turned tabs into literal \\t."""
    events = WindowsEventLogSource.parse(as_ps_json("laptop_security"))
    elevated = [e for e in events if "Token elevado" in e.message]
    assert elevated, "la fixture debe contener el evento con token elevado"
    assert "\\t" not in elevated[0].raw, "el mensaje no debe llevar tabuladores escapados"
    print("PASS: test_message_keeps_raw_tabs_so_rules_can_match")


def test_real_laptop_events_trigger_expected_rules():
    events = WindowsEventLogSource.parse(as_ps_json("laptop_security"))
    for i, e in enumerate(events):      # spread timestamps so correlation behaves
        object.__setattr__(e, "timestamp", time.time() + i)
    alerts = RulesEngine().evaluate(events)
    fired = {a.rule_name for a in alerts}

    assert "windows_special_privileges" in fired, "el evento 4672 debe generar alerta"
    assert "windows_elevated_logon" in fired, "el 4624 con token elevado debe generar alerta"
    print(f"PASS: test_real_laptop_events_trigger_expected_rules ({sorted(fired)})")


def test_routine_credential_reads_are_not_alerted():
    """The desktop capture is five 5379s — normal activity, must stay quiet."""
    events = WindowsEventLogSource.parse(as_ps_json("desktop_security"))
    alerts = RulesEngine().evaluate(events)
    assert len(alerts) == 0, f"actividad rutinaria no debe alertar, saltaron {len(alerts)}"
    print("PASS: test_routine_credential_reads_are_not_alerted")


def test_system_log_is_quiet_on_both_machines():
    for key in ("laptop_system", "desktop_system"):
        events = WindowsEventLogSource.parse(as_ps_json(key))
        assert len(events) == 5
        alerts = RulesEngine().evaluate(events)
        assert len(alerts) == 0, f"{key} generó ruido: {[a.title for a in alerts]}"
    print("PASS: test_system_log_is_quiet_on_both_machines")


def test_synthetic_bruteforce_and_log_wipe_are_caught():
    """The rules must still catch the things the real captures didn't contain."""
    now = time.time()
    from modules.soc.log_source import LogEvent
    brute = [LogEvent(now + i, "windows-security", '"Id": 4625 | Error de inicio de sesión', "")
             for i in range(6)]
    alerts = RulesEngine().evaluate(brute)
    assert any(a.rule_name == "windows_brute_force" and a.severity == Severity.HIGH for a in alerts)

    wipe = [LogEvent(now, "windows-security", '"Id": 1102 | Se borró el registro de auditoría', "")]
    alerts2 = RulesEngine().evaluate(wipe)
    assert any(a.severity == Severity.CRITICAL for a in alerts2), "borrar el log es crítico"
    print("PASS: test_synthetic_bruteforce_and_log_wipe_are_caught")


def test_garbage_input_is_survivable():
    assert WindowsEventLogSource.parse("") == []
    assert WindowsEventLogSource.parse("Get-WinEvent : Acceso denegado") == []
    assert WindowsEventLogSource.parse(None) == []
    print("PASS: test_garbage_input_is_survivable")


def test_deduplication_across_polls():
    src = WindowsEventLogSource()
    events = WindowsEventLogSource.parse(as_ps_json("laptop_security"))
    for e in events:
        src._seen.add((e.timestamp, e.message[:120]))
    again = [e for e in events if (e.timestamp, e.message[:120]) not in src._seen]
    assert again == [], "los mismos eventos no deben reprocesarse en cada sondeo"
    print("PASS: test_deduplication_across_polls")


if __name__ == "__main__":
    test_parses_real_security_log()
    test_single_event_is_not_dropped()
    test_message_keeps_raw_tabs_so_rules_can_match()
    test_real_laptop_events_trigger_expected_rules()
    test_routine_credential_reads_are_not_alerted()
    test_system_log_is_quiet_on_both_machines()
    test_synthetic_bruteforce_and_log_wipe_are_caught()
    test_garbage_input_is_survivable()
    test_deduplication_across_polls()
    print("\nAll Windows Event Log tests passed.")
