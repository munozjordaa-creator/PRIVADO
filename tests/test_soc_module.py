"""
Real, runnable tests for the SOC module.

rules_engine tests use ScriptedLogSource (no live noisy syslog needed).
FIM tests use REAL files on disk in a temp directory — no mocking at all,
this is the actual filesystem-hashing code running for real.
"""
import shutil
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from modules.soc.fim import FileIntegrityMonitor
from modules.soc.log_source import LogEvent, ScriptedLogSource
from modules.soc.rules_engine import RulesEngine, Severity
from modules.soc_module import SOCModule


def event(msg: str, t: float, source: str = "sshd") -> LogEvent:
    return LogEvent(timestamp=t, source=source, message=msg, raw=msg)


# ---- rules engine / correlation ----------------------------------------------
def test_single_failed_login_raises_low_severity_alert():
    now = time.time()
    events = [event("Failed password for admin from 10.0.0.5", now)]
    engine = RulesEngine()
    alerts = engine.evaluate(events)

    low_alerts = [a for a in alerts if a.rule_name == "ssh_failed_auth"]
    assert len(low_alerts) == 1
    assert low_alerts[0].severity == Severity.LOW
    print("PASS: test_single_failed_login_raises_low_severity_alert")


def test_five_failed_logins_from_same_ip_trigger_brute_force_alert():
    now = time.time()
    events = [event(f"Failed password for root from 10.0.0.9", now + i) for i in range(5)]
    engine = RulesEngine()
    alerts = engine.evaluate(events)

    brute_force = [a for a in alerts if a.rule_name == "ssh_brute_force"]
    assert len(brute_force) == 1, "5 failures within the window must trigger exactly one brute-force alert"
    assert brute_force[0].severity == Severity.HIGH
    assert "10.0.0.9" in brute_force[0].description
    print("PASS: test_five_failed_logins_from_same_ip_trigger_brute_force_alert")


def test_four_failed_logins_do_not_trigger_brute_force():
    now = time.time()
    events = [event("Failed password for root from 10.0.0.9", now + i) for i in range(4)]
    engine = RulesEngine()
    alerts = engine.evaluate(events)

    brute_force = [a for a in alerts if a.rule_name == "ssh_brute_force"]
    assert len(brute_force) == 0, "4 failures must stay below the threshold of 5"
    print("PASS: test_four_failed_logins_do_not_trigger_brute_force")


def test_failures_outside_time_window_do_not_correlate():
    now = time.time()
    # 5 failures, but spread over 10 minutes — window is 120s, so they shouldn't group
    events = [event("Failed password for root from 10.0.0.9", now + i * 150) for i in range(5)]
    engine = RulesEngine()
    alerts = engine.evaluate(events)

    brute_force = [a for a in alerts if a.rule_name == "ssh_brute_force"]
    assert len(brute_force) == 0, "Failures spread beyond the window must not correlate"
    print("PASS: test_failures_outside_time_window_do_not_correlate")


def test_different_source_ips_do_not_correlate_together():
    now = time.time()
    events = [event(f"Failed password for root from 10.0.0.{i}", now + i) for i in range(5)]
    engine = RulesEngine()
    alerts = engine.evaluate(events)

    brute_force = [a for a in alerts if a.rule_name == "ssh_brute_force"]
    assert len(brute_force) == 0, "5 different source IPs should not be treated as one brute-force actor"
    print("PASS: test_different_source_ips_do_not_correlate_together")


def test_soc_module_ingest_and_summary_via_scripted_source():
    now = time.time()
    batch = [event(f"Failed password for root from 10.0.0.9", now + i) for i in range(5)]
    source = ScriptedLogSource([batch])
    soc = SOCModule(source)

    result = soc.ingest()
    assert result.ok
    assert len(result.data["alerts"]) >= 1

    summary = soc.summary()
    assert summary.ok
    assert summary.data["total"] >= 1

    high_alerts = soc.list_alerts(min_severity="HIGH")
    assert high_alerts.ok
    assert len(high_alerts.data) >= 1
    print("PASS: test_soc_module_ingest_and_summary_via_scripted_source")


# ---- File Integrity Monitoring — REAL filesystem, no mocks ------------------
def test_fim_detects_modified_file():
    tmp = tempfile.mkdtemp(prefix="jarvis_fim_")
    try:
        target = Path(tmp) / "important.conf"
        target.write_text("original content")

        fim = FileIntegrityMonitor()
        fim.watch(tmp)
        fim.baseline()

        target.write_text("TAMPERED CONTENT")
        changes = fim.check()

        assert len(changes) == 1
        assert changes[0].change_type == "modified"
        assert changes[0].path == str(target)
        print("PASS: test_fim_detects_modified_file")
    finally:
        shutil.rmtree(tmp)


def test_fim_detects_deleted_and_created_files():
    tmp = tempfile.mkdtemp(prefix="jarvis_fim_")
    try:
        to_delete = Path(tmp) / "will_be_deleted.txt"
        to_delete.write_text("bye")

        fim = FileIntegrityMonitor()
        fim.watch(tmp)
        fim.baseline()

        to_delete.unlink()
        (Path(tmp) / "new_file.txt").write_text("surprise")
        changes = fim.check()

        types = {c.change_type for c in changes}
        assert "deleted" in types
        assert "created" in types
        print("PASS: test_fim_detects_deleted_and_created_files")
    finally:
        shutil.rmtree(tmp)


def test_fim_flags_mass_change_as_suspicious():
    tmp = tempfile.mkdtemp(prefix="jarvis_fim_")
    try:
        for i in range(10):
            (Path(tmp) / f"file_{i}.txt").write_text(f"data {i}")

        fim = FileIntegrityMonitor()
        fim.watch(tmp)
        fim.baseline()

        # simulate "ransomware-like" mass modification of most files
        for i in range(8):
            (Path(tmp) / f"file_{i}.txt").write_text("ENCRYPTED_GARBAGE")

        changes = fim.check()
        assert fim.is_mass_change(changes) is True, "8/10 files changing at once should be flagged"
        print("PASS: test_fim_flags_mass_change_as_suspicious")
    finally:
        shutil.rmtree(tmp)


def test_fim_no_changes_when_nothing_touched():
    tmp = tempfile.mkdtemp(prefix="jarvis_fim_")
    try:
        (Path(tmp) / "stable.txt").write_text("never changes")
        fim = FileIntegrityMonitor()
        fim.watch(tmp)
        fim.baseline()

        changes = fim.check()
        assert changes == []
        print("PASS: test_fim_no_changes_when_nothing_touched")
    finally:
        shutil.rmtree(tmp)


def test_soc_module_fim_actions_end_to_end():
    tmp = tempfile.mkdtemp(prefix="jarvis_fim_")
    try:
        f = Path(tmp) / "watched.txt"
        f.write_text("v1")

        soc = SOCModule(ScriptedLogSource([]))
        soc.fim_watch(tmp)
        soc.fim_baseline()

        f.write_text("v2 - modified")
        result = soc.fim_check()

        assert result.ok
        assert len(result.data["changes"]) == 1
        print("PASS: test_soc_module_fim_actions_end_to_end")
    finally:
        shutil.rmtree(tmp)


if __name__ == "__main__":
    test_single_failed_login_raises_low_severity_alert()
    test_five_failed_logins_from_same_ip_trigger_brute_force_alert()
    test_four_failed_logins_do_not_trigger_brute_force()
    test_failures_outside_time_window_do_not_correlate()
    test_different_source_ips_do_not_correlate_together()
    test_soc_module_ingest_and_summary_via_scripted_source()
    test_fim_detects_modified_file()
    test_fim_detects_deleted_and_created_files()
    test_fim_flags_mass_change_as_suspicious()
    test_fim_no_changes_when_nothing_touched()
    test_soc_module_fim_actions_end_to_end()
    print("\nAll SOC module tests passed.")
