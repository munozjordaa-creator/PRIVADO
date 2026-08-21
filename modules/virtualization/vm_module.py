"""
Virtualization module — covers design-doc functions 156-170, 626-650:
  - panel único para varios hipervisores (170: "Panel único para host +
    servidores + VMs")
  - arranque/parada autorizada (166)
  - snapshots (167, 640-642)
  - eliminar VMs con confirmación reforzada (631) -> CRITICAL permission

Aggregates any number of VirtualizationBackend instances behind one set of
actions, each action taking a `backend` name so the caller picks which
hypervisor to target — exactly the "todos exponiendo la misma interfaz"
design note from the source document.
"""
from __future__ import annotations

from modules.base import ActionResult, JarvisModule, PermissionLevel
from modules.virtualization.backend import VirtualizationBackend


class VirtualizationModule(JarvisModule):
    name = "virtualization"
    version = "1.0.0"

    def __init__(self, backends: dict[str, VirtualizationBackend]) -> None:
        self.backends = backends
        super().__init__()

    def register_actions(self) -> None:
        self.action("list_all", "List every VM/container across all backends")(self.list_all)
        self.action("start", "Start a VM/container", PermissionLevel.LOW_RISK)(self.start)
        self.action("stop", "Stop a VM/container", PermissionLevel.HIGH_RISK)(self.stop)
        self.action("snapshot", "Take a snapshot", PermissionLevel.LOW_RISK)(self.snapshot)
        self.action(
            "restore_snapshot", "Restore a snapshot (loses state since the snapshot)", PermissionLevel.HIGH_RISK
        )(self.restore_snapshot)
        self.action("delete", "Permanently delete a VM/container", PermissionLevel.CRITICAL)(
            self.delete
        )
        self.action("shutdown_all", "Stop every running instance across all backends", PermissionLevel.CRITICAL)(
            self.shutdown_all
        )

    def _backend(self, backend: str) -> VirtualizationBackend:
        if backend not in self.backends:
            raise KeyError(f"Unknown backend '{backend}'. Available: {list(self.backends)}")
        return self.backends[backend]

    def list_all(self) -> ActionResult:
        all_instances = []
        for name, backend in self.backends.items():
            try:
                for vm in backend.list_instances():
                    all_instances.append(
                        {
                            "id": vm.id,
                            "name": vm.name,
                            "state": vm.state.value,
                            "backend": vm.backend,
                            "snapshots": vm.snapshots,
                        }
                    )
            except Exception as exc:  # noqa: BLE001 - one dead backend shouldn't break the panel
                self.log.warning("Backend '%s' failed to list instances: %s", name, exc)
        return ActionResult(True, f"{len(all_instances)} instance(s) across {len(self.backends)} backend(s)", all_instances)

    def start(self, backend: str, instance_id: str) -> ActionResult:
        try:
            self._backend(backend).start(instance_id)
            return ActionResult(True, f"Started {instance_id} on {backend}")
        except Exception as exc:  # noqa: BLE001
            return ActionResult(False, str(exc))

    def stop(self, backend: str, instance_id: str) -> ActionResult:
        try:
            self._backend(backend).stop(instance_id)
            return ActionResult(True, f"Stopped {instance_id} on {backend}")
        except Exception as exc:  # noqa: BLE001
            return ActionResult(False, str(exc))

    def snapshot(self, backend: str, instance_id: str, snapshot_name: str) -> ActionResult:
        try:
            self._backend(backend).snapshot(instance_id, snapshot_name)
            return ActionResult(True, f"Snapshot '{snapshot_name}' taken on {instance_id}")
        except Exception as exc:  # noqa: BLE001
            return ActionResult(False, str(exc))

    def restore_snapshot(self, backend: str, instance_id: str, snapshot_name: str) -> ActionResult:
        try:
            self._backend(backend).restore_snapshot(instance_id, snapshot_name)
            return ActionResult(True, f"Restored '{snapshot_name}' on {instance_id}")
        except Exception as exc:  # noqa: BLE001
            return ActionResult(False, str(exc))

    def delete(self, backend: str, instance_id: str) -> ActionResult:
        try:
            self._backend(backend).delete(instance_id)
            return ActionResult(True, f"Deleted {instance_id} from {backend}")
        except Exception as exc:  # noqa: BLE001
            return ActionResult(False, str(exc))

    def shutdown_all(self) -> ActionResult:
        stopped = []
        for name, backend in self.backends.items():
            for vm in backend.list_instances():
                if vm.state.value == "running":
                    backend.stop(vm.id)
                    stopped.append(f"{name}:{vm.name}")
        return ActionResult(True, f"Stopped {len(stopped)} instance(s)", {"stopped": stopped})
