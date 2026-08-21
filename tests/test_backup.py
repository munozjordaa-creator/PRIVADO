"""
Real, runnable tests for backup + DR — genuine files on disk, genuine tar
archives, genuine Fernet encryption/decryption. No mocking anywhere.
"""
import shutil
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from cryptography.fernet import Fernet

from modules.backup.backup_engine import BackupEngine
from modules.backup.dr_plan import DisasterRecoveryPlan
from modules.backup_module import BackupModule


def workspace():
    src = tempfile.mkdtemp(prefix="jarvis_backup_src_")
    dst = tempfile.mkdtemp(prefix="jarvis_backup_dst_")
    return src, dst


def cleanup(*dirs):
    for d in dirs:
        shutil.rmtree(d, ignore_errors=True)


# ---- full backup + restore ----------------------------------------------------
def test_full_backup_and_restore_roundtrip():
    src, dst = workspace()
    try:
        (Path(src) / "a.txt").write_text("hello world")
        (Path(src) / "b.txt").write_text("second file")

        engine = BackupEngine(backup_dir=tempfile.mkdtemp())
        record = engine.create_backup("test", [src], backup_type="full")

        assert record.size_bytes > 0
        assert len(record.included_files) == 2

        n = engine.restore(record.id, dst)
        assert n == 2
        restored_a = Path(dst) / src.lstrip("/") / "a.txt"
        assert restored_a.exists()
        assert restored_a.read_text() == "hello world"
        print("PASS: test_full_backup_and_restore_roundtrip")
    finally:
        cleanup(src, dst)


# ---- incremental backup only includes changed files (func 423) -----------------
def test_incremental_backup_only_includes_changed_files():
    src, dst = workspace()
    try:
        f1 = Path(src) / "unchanged.txt"
        f2 = Path(src) / "will_change.txt"
        f1.write_text("stays the same")
        f2.write_text("v1")

        engine = BackupEngine(backup_dir=tempfile.mkdtemp())
        full = engine.create_backup("test", [src], backup_type="full")
        assert len(full.included_files) == 2

        f2.write_text("v2 - modified")
        incremental = engine.create_backup("test", [src], backup_type="incremental")

        assert len(incremental.included_files) == 1, "Only the changed file should be in the incremental backup"
        assert str(f2) in incremental.included_files
        assert str(f1) not in incremental.included_files
        print("PASS: test_incremental_backup_only_includes_changed_files")
    finally:
        cleanup(src, dst)


def test_differential_backup_diffs_against_last_full_not_last_incremental():
    src, dst = workspace()
    try:
        f1 = Path(src) / "f1.txt"
        f2 = Path(src) / "f2.txt"
        f1.write_text("v1")
        f2.write_text("v1")

        engine = BackupEngine(backup_dir=tempfile.mkdtemp())
        engine.create_backup("test", [src], backup_type="full")

        f1.write_text("f1-v2")
        engine.create_backup("test", [src], backup_type="incremental")  # baseline shifts to here

        f2.write_text("f2-v2")
        # differential should compare against the FULL backup, so it should
        # include BOTH f1 and f2 (both changed since the full), not just f2
        diff = engine.create_backup("test", [src], backup_type="differential")

        assert str(f1) in diff.included_files
        assert str(f2) in diff.included_files
        print("PASS: test_differential_backup_diffs_against_last_full_not_last_incremental")
    finally:
        cleanup(src, dst)


# ---- integrity verification (func 426) -----------------------------------------
def test_integrity_check_passes_for_untouched_backup():
    src, dst = workspace()
    try:
        (Path(src) / "a.txt").write_text("data")
        engine = BackupEngine(backup_dir=tempfile.mkdtemp())
        record = engine.create_backup("test", [src])

        assert engine.verify_integrity(record.id) is True
        print("PASS: test_integrity_check_passes_for_untouched_backup")
    finally:
        cleanup(src, dst)


def test_integrity_check_fails_if_archive_is_tampered():
    src, dst = workspace()
    try:
        (Path(src) / "a.txt").write_text("data")
        engine = BackupEngine(backup_dir=tempfile.mkdtemp())
        record = engine.create_backup("test", [src])

        with open(record.archive_path, "ab") as f:
            f.write(b"CORRUPTION")

        assert engine.verify_integrity(record.id) is False
        print("PASS: test_integrity_check_fails_if_archive_is_tampered")
    finally:
        cleanup(src, dst)


# ---- encryption (func 425) — real Fernet encrypt/decrypt -----------------------
def test_encrypted_backup_restores_with_correct_key():
    src, dst = workspace()
    try:
        (Path(src) / "secret.txt").write_text("top secret contents")
        key = Fernet.generate_key()

        engine = BackupEngine(backup_dir=tempfile.mkdtemp())
        record = engine.create_backup("secure", [src], encryption_key=key)

        assert record.encrypted is True
        assert record.archive_path.endswith(".enc")

        n = engine.restore(record.id, dst, encryption_key=key)
        assert n == 1
        restored = Path(dst) / src.lstrip("/") / "secret.txt"
        assert restored.read_text() == "top secret contents"
        print("PASS: test_encrypted_backup_restores_with_correct_key")
    finally:
        cleanup(src, dst)


def test_encrypted_backup_rejects_wrong_key():
    src, dst = workspace()
    try:
        (Path(src) / "secret.txt").write_text("top secret")
        real_key = Fernet.generate_key()
        wrong_key = Fernet.generate_key()

        engine = BackupEngine(backup_dir=tempfile.mkdtemp())
        record = engine.create_backup("secure", [src], encryption_key=real_key)

        try:
            engine.restore(record.id, dst, encryption_key=wrong_key)
            raise AssertionError("Restoring with the wrong key must fail")
        except ValueError:
            print("PASS: test_encrypted_backup_rejects_wrong_key")
    finally:
        cleanup(src, dst)


# ---- restore drill (func 433) ---------------------------------------------------
def test_simulate_restore_drill_passes_for_healthy_backup():
    src, dst = workspace()
    try:
        (Path(src) / "a.txt").write_text("healthy data")
        engine = BackupEngine(backup_dir=tempfile.mkdtemp())
        record = engine.create_backup("test", [src])

        report = engine.simulate_restore(record.id)

        assert report["passed"] is True
        assert report["restored_files"] == 1
        assert report["mismatches"] == []
        print("PASS: test_simulate_restore_drill_passes_for_healthy_backup")
    finally:
        cleanup(src, dst)


def test_retention_deletes_oldest_backups():
    src, dst = workspace()
    try:
        (Path(src) / "a.txt").write_text("data")
        engine = BackupEngine(backup_dir=tempfile.mkdtemp(), retention_count=2)

        ids = []
        for i in range(4):
            r = engine.create_backup(f"test{i}", [src])
            ids.append(r.id)
            time.sleep(0.01)

        assert len(engine.records) == 2, "Only the 2 most recent backups should survive"
        assert ids[-1] in engine.records and ids[-2] in engine.records
        assert ids[0] not in engine.records
        print("PASS: test_retention_deletes_oldest_backups")
    finally:
        cleanup(src, dst)


# ---- DR plan: RPO/RTO readiness -------------------------------------------------
def test_dr_plan_flags_missing_backup_as_critical():
    plan = DisasterRecoveryPlan()
    plan.register_service("database", rpo_seconds=3600, rto_seconds=1800)

    issues = plan.check_readiness()

    assert any(i.service == "database" and i.severity == "critical" for i in issues)
    assert plan.readiness_score() == 0.0
    print("PASS: test_dr_plan_flags_missing_backup_as_critical")


def test_dr_plan_flags_stale_backup_beyond_rpo():
    plan = DisasterRecoveryPlan()
    plan.register_service("database", rpo_seconds=3600, rto_seconds=1800)
    now = time.time()
    plan.record_backup("database", ts=now - 7200)

    issues = plan.check_readiness(now=now)

    assert any("RPO" in i.issue for i in issues)
    print("PASS: test_dr_plan_flags_stale_backup_beyond_rpo")


def test_dr_plan_healthy_when_backup_within_rpo_and_tested():
    plan = DisasterRecoveryPlan()
    plan.register_service("database", rpo_seconds=3600, rto_seconds=1800)
    now = time.time()
    plan.record_backup("database", ts=now - 60)
    plan.record_restore_test("database", passed=True, ts=now - 60)

    score = plan.readiness_score(now=now)
    assert score == 1.0
    print("PASS: test_dr_plan_healthy_when_backup_within_rpo_and_tested")


def test_dr_plan_flags_failed_restore_test_as_critical():
    plan = DisasterRecoveryPlan()
    plan.register_service("database", rpo_seconds=3600, rto_seconds=1800)
    now = time.time()
    plan.record_backup("database", ts=now - 60)
    plan.record_restore_test("database", passed=False, ts=now - 60)

    issues = plan.check_readiness(now=now)
    assert any(i.severity == "critical" and "FAILED" in i.issue for i in issues)
    print("PASS: test_dr_plan_flags_failed_restore_test_as_critical")


# ---- module wiring end-to-end ----------------------------------------------------
def test_backup_module_end_to_end_via_actions():
    src, dst = workspace()
    try:
        (Path(src) / "config.yml").write_text("service: jarvis")
        engine = BackupEngine(backup_dir=tempfile.mkdtemp())
        dr = DisasterRecoveryPlan()
        dr.register_service("jarvis_config", rpo_seconds=86400, rto_seconds=3600)
        module = BackupModule(engine, dr)

        create_result = module.create_backup(name="jarvis_config", source_dirs=[src])
        assert create_result.ok
        backup_id = create_result.data["id"]

        verify_result = module.verify_integrity(backup_id=backup_id)
        assert verify_result.ok

        drill_result = module.simulate_restore_drill(backup_id=backup_id)
        assert drill_result.ok

        readiness = module.dr_readiness()
        assert readiness.ok, "Service just got a fresh backup + passing drill, should be ready"
        print("PASS: test_backup_module_end_to_end_via_actions")
    finally:
        cleanup(src, dst)


def test_backups_in_same_millisecond_do_not_overwrite_each_other():
    """
    Regression test. IDs used to be name+milliseconds, so two backups created
    inside the same millisecond collided: the second overwrote the first in
    the records dict, silently losing a backup and corrupting the baseline
    used by differential backups.
    """
    src, dst = workspace()
    try:
        (Path(src) / "a.txt").write_text("data")
        engine = BackupEngine(backup_dir=tempfile.mkdtemp(), retention_count=50)

        ids = [engine.create_backup("same", [src]).id for _ in range(25)]

        assert len(set(ids)) == 25, "Every backup must get a unique id"
        assert len(engine.records) == 25, "No backup may be silently overwritten"
        print("PASS: test_backups_in_same_millisecond_do_not_overwrite_each_other")
    finally:
        cleanup(src, dst)


if __name__ == "__main__":
    test_full_backup_and_restore_roundtrip()
    test_incremental_backup_only_includes_changed_files()
    test_differential_backup_diffs_against_last_full_not_last_incremental()
    test_integrity_check_passes_for_untouched_backup()
    test_integrity_check_fails_if_archive_is_tampered()
    test_encrypted_backup_restores_with_correct_key()
    test_encrypted_backup_rejects_wrong_key()
    test_simulate_restore_drill_passes_for_healthy_backup()
    test_retention_deletes_oldest_backups()
    test_dr_plan_flags_missing_backup_as_critical()
    test_dr_plan_flags_stale_backup_beyond_rpo()
    test_dr_plan_healthy_when_backup_within_rpo_and_tested()
    test_dr_plan_flags_failed_restore_test_as_critical()
    test_backup_module_end_to_end_via_actions()
    test_backups_in_same_millisecond_do_not_overwrite_each_other()
    print("\nAll backup/DR tests passed.")
