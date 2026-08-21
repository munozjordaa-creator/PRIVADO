"""
Real, runnable tests for the virtualization module. ScriptedVmBackend
mutates genuine in-memory state on start/stop/snapshot/restore, so these
tests verify actual state transitions — not "was called with X".
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from core.orchestrator import Orchestrator, PermissionDenied
from modules.virtualization.backend import ScriptedVmBackend, VmInstance, VmState
from modules.virtualization.vm_module import VirtualizationModule


def make_backend() -> ScriptedVmBackend:
    return ScriptedVmBackend(
        [
            VmInstance(id="vm-1", name="soc-lab-win10", state=VmState.STOPPED, backend="scripted"),
            VmInstance(id="vm-2", name="soc-lab-kali", state=VmState.RUNNING, backend="scripted"),
        ]
    )


def test_list_all_aggregates_across_backends():
    b1 = make_backend()
    b2 = ScriptedVmBackend([VmInstance(id="c-1", name="web-app", state=VmState.RUNNING, backend="scripted")])
    mod = VirtualizationModule({"lab": b1, "prod": b2})

    result = mod.list_all()

    assert result.ok
    assert len(result.data) == 3, "Should list instances from both backends combined"
    names = {vm["name"] for vm in result.data}
    assert {"soc-lab-win10", "soc-lab-kali", "web-app"} == names
    print("PASS: test_list_all_aggregates_across_backends")


def test_start_transitions_state_to_running():
    backend = make_backend()
    mod = VirtualizationModule({"lab": backend})

    result = mod.start(backend="lab", instance_id="vm-1")

    assert result.ok
    vm = {v.id: v for v in backend.list_instances()}["vm-1"]
    assert vm.state == VmState.RUNNING, "start() must actually flip the state, not just report success"
    print("PASS: test_start_transitions_state_to_running")


def test_stop_transitions_state_to_stopped():
    backend = make_backend()
    mod = VirtualizationModule({"lab": backend})

    mod.stop(backend="lab", instance_id="vm-2")

    vm = {v.id: v for v in backend.list_instances()}["vm-2"]
    assert vm.state == VmState.STOPPED
    print("PASS: test_stop_transitions_state_to_stopped")


def test_snapshot_and_restore_roundtrip():
    backend = make_backend()
    mod = VirtualizationModule({"lab": backend})

    # vm-2 is running; snapshot it, stop it, then restore should bring it back to running
    mod.snapshot(backend="lab", instance_id="vm-2", snapshot_name="clean-state")
    mod.stop(backend="lab", instance_id="vm-2")
    vm_after_stop = {v.id: v for v in backend.list_instances()}["vm-2"]
    assert vm_after_stop.state == VmState.STOPPED

    mod.restore_snapshot(backend="lab", instance_id="vm-2", snapshot_name="clean-state")
    vm_after_restore = {v.id: v for v in backend.list_instances()}["vm-2"]
    assert vm_after_restore.state == VmState.RUNNING, "Restoring should bring back the state at snapshot time"
    assert "clean-state" in vm_after_restore.snapshots
    print("PASS: test_snapshot_and_restore_roundtrip")


def test_restore_unknown_snapshot_fails_gracefully():
    backend = make_backend()
    mod = VirtualizationModule({"lab": backend})

    result = mod.restore_snapshot(backend="lab", instance_id="vm-1", snapshot_name="does-not-exist")

    assert result.ok is False
    print("PASS: test_restore_unknown_snapshot_fails_gracefully")


def test_delete_removes_instance_from_backend():
    backend = make_backend()
    mod = VirtualizationModule({"lab": backend})

    result = mod.delete(backend="lab", instance_id="vm-1")

    assert result.ok
    remaining_ids = {v.id for v in backend.list_instances()}
    assert "vm-1" not in remaining_ids
    print("PASS: test_delete_removes_instance_from_backend")


def test_shutdown_all_stops_every_running_instance():
    b1 = make_backend()  # vm-2 is running
    b2 = ScriptedVmBackend([VmInstance(id="c-1", name="web-app", state=VmState.RUNNING, backend="scripted")])
    mod = VirtualizationModule({"lab": b1, "prod": b2})

    result = mod.shutdown_all()

    assert result.ok
    assert len(result.data["stopped"]) == 2
    all_states = [v.state for backend in (b1, b2) for v in backend.list_instances()]
    assert all(s == VmState.STOPPED for s in all_states), "Nothing should still be running"
    print("PASS: test_shutdown_all_stops_every_running_instance")


# ---- permission enforcement via Orchestrator ---------------------------------
def test_delete_is_blocked_without_confirmation():
    backend = make_backend()
    core = Orchestrator(audit_log_path="data/test_audit_log.jsonl")
    core.register_module(VirtualizationModule({"lab": backend}))
    core.confirmation_callback = lambda *_: False  # user says no

    try:
        core.run("virtualization", "delete", backend="lab", instance_id="vm-1")
        raise AssertionError("delete() is CRITICAL and must require confirmation")
    except PermissionDenied:
        remaining_ids = {v.id for v in backend.list_instances()}
        assert "vm-1" in remaining_ids, "VM must NOT be deleted when confirmation is denied"
        print("PASS: test_delete_is_blocked_without_confirmation")


def test_start_does_not_require_confirmation():
    backend = make_backend()
    core = Orchestrator(audit_log_path="data/test_audit_log.jsonl")
    core.register_module(VirtualizationModule({"lab": backend}))
    core.confirmation_callback = lambda *_: (_ for _ in ()).throw(
        AssertionError("start() is LOW_RISK, should not prompt")
    )

    result = core.run("virtualization", "start", backend="lab", instance_id="vm-1")
    assert result.ok
    print("PASS: test_start_does_not_require_confirmation")


if __name__ == "__main__":
    test_list_all_aggregates_across_backends()
    test_start_transitions_state_to_running()
    test_stop_transitions_state_to_stopped()
    test_snapshot_and_restore_roundtrip()
    test_restore_unknown_snapshot_fails_gracefully()
    test_delete_removes_instance_from_backend()
    test_shutdown_all_stops_every_running_instance()
    test_delete_is_blocked_without_confirmation()
    test_start_does_not_require_confirmation()
    print("\nAll virtualization module tests passed.")
