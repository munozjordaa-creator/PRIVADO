"""
Unified virtualization backend — covers design-doc functions 156-170,
626-675 (VirtualBox, Hyper-V, VMware, Docker), following the design doc's
own architectural note: "todos exponiendo la misma interfaz
list/start/stop/snapshot" (func 626-628 dashboards unified).

Same swap pattern as the rest of the project. Real backends shell out to
each hypervisor's official CLI (VBoxManage, docker, PowerShell Hyper-V
cmdlets) — none are installed in this sandbox (no docker daemon, no
VirtualBox, no Windows), so ScriptedVmBackend is what the tests exercise,
but it mutates real in-memory state on start/stop/snapshot/restore so the
state-machine logic is genuinely verified, not just mocked-and-ignored.
"""
from __future__ import annotations

import abc
import json
import subprocess
from dataclasses import dataclass, field
from enum import Enum


class VmState(str, Enum):
    RUNNING = "running"
    STOPPED = "stopped"
    PAUSED = "paused"
    UNKNOWN = "unknown"


@dataclass
class VmInstance:
    id: str
    name: str
    state: VmState
    backend: str
    cpu_count: int | None = None
    ram_mb: int | None = None
    snapshots: list[str] = field(default_factory=list)


class VirtualizationBackend(abc.ABC):
    name: str = "unnamed_backend"

    @abc.abstractmethod
    def list_instances(self) -> list[VmInstance]:
        raise NotImplementedError

    @abc.abstractmethod
    def start(self, instance_id: str) -> None:
        raise NotImplementedError

    @abc.abstractmethod
    def stop(self, instance_id: str) -> None:
        raise NotImplementedError

    @abc.abstractmethod
    def snapshot(self, instance_id: str, snapshot_name: str) -> None:
        raise NotImplementedError

    @abc.abstractmethod
    def restore_snapshot(self, instance_id: str, snapshot_name: str) -> None:
        raise NotImplementedError

    @abc.abstractmethod
    def delete(self, instance_id: str) -> None:
        raise NotImplementedError


# ---------------------------------------------------------------------------
# Real backends. Shell out to each hypervisor's official, documented CLI.
# Not exercised in this sandbox (nothing installed, no network to install)
# but written for direct use on your machine.
# ---------------------------------------------------------------------------
class VirtualBoxBackend(VirtualizationBackend):
    """
    VirtualBox through VBoxManage.

    The installer does NOT add VBoxManage to PATH on Windows — confirmed on
    two machines that had VirtualBox installed and working while
    `Get-Command VBoxManage` found nothing. Calling it by bare name would
    therefore report "no hypervisor" on a machine full of VMs, so the
    standard install locations are searched too.
    """

    name = "virtualbox"

    CANDIDATES = [
        "VBoxManage",                                                   # if it is on PATH
        r"C:\Program Files\Oracle\VirtualBox\VBoxManage.exe",
        r"C:\Program Files (x86)\Oracle\VirtualBox\VBoxManage.exe",
        "/usr/bin/VBoxManage",
        "/usr/local/bin/VBoxManage",
    ]

    def __init__(self, executable: str | None = None) -> None:
        self._exe = executable

    def _resolve(self) -> str:
        if self._exe:
            return self._exe
        import os
        import shutil as _shutil
        for cand in self.CANDIDATES:
            if os.path.sep in cand or (len(cand) > 2 and cand[1] == ":"):
                if os.path.isfile(cand):
                    self._exe = cand
                    return cand
            elif _shutil.which(cand):
                self._exe = cand
                return cand
        raise RuntimeError(
            "No se encontró VBoxManage. Si tienes VirtualBox instalado en otra ruta, "
            "indícala en config.json. Ruta habitual: "
            r"C:\Program Files\Oracle\VirtualBox\VBoxManage.exe")

    def _run(self, *args: str) -> str:
        out = subprocess.run([self._resolve(), *args], capture_output=True, text=True, timeout=15)
        if out.returncode != 0:
            raise RuntimeError(out.stderr.strip())
        return out.stdout

    def list_instances(self) -> list[VmInstance]:
        raw = self._run("list", "vms")
        running_raw = self._run("list", "runningvms")
        running_ids = {line.split()[-1].strip('{}') for line in running_raw.splitlines() if line}
        instances = []
        for line in raw.splitlines():
            if not line.strip():
                continue
            name, uuid = line.rsplit(" ", 1)
            uuid = uuid.strip('{}')
            state = VmState.RUNNING if uuid in running_ids else VmState.STOPPED
            instances.append(VmInstance(id=uuid, name=name.strip('"'), state=state, backend=self.name))
        return instances

    def start(self, instance_id: str) -> None:
        self._run("startvm", instance_id, "--type", "headless")

    def stop(self, instance_id: str) -> None:
        self._run("controlvm", instance_id, "poweroff")

    def snapshot(self, instance_id: str, snapshot_name: str) -> None:
        self._run("snapshot", instance_id, "take", snapshot_name)

    def restore_snapshot(self, instance_id: str, snapshot_name: str) -> None:
        self._run("snapshot", instance_id, "restore", snapshot_name)

    def delete(self, instance_id: str) -> None:
        self._run("unregistervm", instance_id, "--delete")


class DockerBackend(VirtualizationBackend):
    name = "docker"

    def _run(self, *args: str) -> str:
        out = subprocess.run(["docker", *args], capture_output=True, text=True, timeout=15)
        if out.returncode != 0:
            raise RuntimeError(out.stderr.strip())
        return out.stdout

    def list_instances(self) -> list[VmInstance]:
        raw = self._run("ps", "-a", "--format", "{{json .}}")
        instances = []
        for line in raw.splitlines():
            if not line.strip():
                continue
            data = json.loads(line)
            state = VmState.RUNNING if "Up" in data.get("Status", "") else VmState.STOPPED
            instances.append(
                VmInstance(id=data["ID"], name=data["Names"], state=state, backend=self.name)
            )
        return instances

    def start(self, instance_id: str) -> None:
        self._run("start", instance_id)

    def stop(self, instance_id: str) -> None:
        self._run("stop", instance_id)

    def snapshot(self, instance_id: str, snapshot_name: str) -> None:
        # Docker has no native snapshot; `commit` is the closest equivalent.
        self._run("commit", instance_id, snapshot_name)

    def restore_snapshot(self, instance_id: str, snapshot_name: str) -> None:
        raise NotImplementedError(
            "Docker restore = recreate container from the committed image; "
            "needs the original run config, not implemented in V6."
        )

    def delete(self, instance_id: str) -> None:
        self._run("rm", "-f", instance_id)


class HyperVBackend(VirtualizationBackend):
    """Windows only, via PowerShell Hyper-V cmdlets. Sketched, not runnable here."""

    name = "hyperv"

    def _ps(self, script: str) -> str:
        out = subprocess.run(["powershell", "-Command", script], capture_output=True, text=True, timeout=20)
        if out.returncode != 0:
            raise RuntimeError(out.stderr.strip())
        return out.stdout

    def list_instances(self) -> list[VmInstance]:
        raw = self._ps("Get-VM | Select-Object Id,Name,State | ConvertTo-Json")
        data = json.loads(raw) if raw.strip() else []
        data = data if isinstance(data, list) else [data]
        state_map = {"Running": VmState.RUNNING, "Off": VmState.STOPPED, "Paused": VmState.PAUSED}
        return [
            VmInstance(
                id=d["Id"], name=d["Name"], state=state_map.get(d["State"], VmState.UNKNOWN), backend=self.name
            )
            for d in data
        ]

    def start(self, instance_id: str) -> None:
        self._ps(f"Start-VM -Id {instance_id}")

    def stop(self, instance_id: str) -> None:
        self._ps(f"Stop-VM -Id {instance_id} -Force")

    def snapshot(self, instance_id: str, snapshot_name: str) -> None:
        self._ps(f"Checkpoint-VM -Id {instance_id} -SnapshotName '{snapshot_name}'")

    def restore_snapshot(self, instance_id: str, snapshot_name: str) -> None:
        self._ps(
            f"Get-VMSnapshot -VMId {instance_id} -Name '{snapshot_name}' | Restore-VMSnapshot -Confirm:$false"
        )

    def delete(self, instance_id: str) -> None:
        self._ps(f"Remove-VM -Id {instance_id} -Force")


# ---------------------------------------------------------------------------
# Test double — real, runnable, stateful. start()/stop()/snapshot()/delete()
# genuinely mutate in-memory VmInstance objects, so tests verify real state
# transitions rather than asserting a mock was "called with" something.
# ---------------------------------------------------------------------------
class ScriptedVmBackend(VirtualizationBackend):
    name = "scripted"

    def __init__(self, initial_instances: list[VmInstance] | None = None) -> None:
        self._instances: dict[str, VmInstance] = {
            vm.id: vm for vm in (initial_instances or [])
        }
        self._snapshot_states: dict[tuple[str, str], VmState] = {}

    def list_instances(self) -> list[VmInstance]:
        return list(self._instances.values())

    def _get(self, instance_id: str) -> VmInstance:
        if instance_id not in self._instances:
            raise KeyError(f"No such instance: {instance_id}")
        return self._instances[instance_id]

    def start(self, instance_id: str) -> None:
        self._get(instance_id).state = VmState.RUNNING

    def stop(self, instance_id: str) -> None:
        self._get(instance_id).state = VmState.STOPPED

    def snapshot(self, instance_id: str, snapshot_name: str) -> None:
        vm = self._get(instance_id)
        vm.snapshots.append(snapshot_name)
        self._snapshot_states[(instance_id, snapshot_name)] = vm.state

    def restore_snapshot(self, instance_id: str, snapshot_name: str) -> None:
        vm = self._get(instance_id)
        key = (instance_id, snapshot_name)
        if key not in self._snapshot_states:
            raise KeyError(f"No such snapshot '{snapshot_name}' on {instance_id}")
        vm.state = self._snapshot_states[key]

    def delete(self, instance_id: str) -> None:
        del self._instances[instance_id]
