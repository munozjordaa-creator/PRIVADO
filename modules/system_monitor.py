"""
System Monitor module — covers design-doc functions 56-75
(CPU, RAM, disk, processes, uptime telemetry).

Fully read-only: every action is PermissionLevel.READ_ONLY.
Requires: psutil
"""
from __future__ import annotations

import platform
import time

import psutil

from modules.base import ActionResult, JarvisModule, PermissionLevel


class SystemMonitorModule(JarvisModule):
    name = "system_monitor"
    version = "1.0.0"

    def register_actions(self) -> None:
        self.action("cpu_usage", "CPU usage %, overall and per core")(self.cpu_usage)
        self.action("ram_usage", "RAM used/available/total")(self.ram_usage)
        self.action("disk_usage", "Disk usage per mounted partition")(self.disk_usage)
        self.action("top_processes", "Top N processes by CPU/RAM")(self.top_processes)
        self.action("uptime", "System uptime")(self.uptime)
        self.action("full_snapshot", "Everything above in one call")(self.full_snapshot)

    def cpu_usage(self) -> ActionResult:
        overall = psutil.cpu_percent(interval=0.3)
        per_core = psutil.cpu_percent(interval=0.3, percpu=True)
        freq = psutil.cpu_freq()
        return ActionResult(
            True,
            f"CPU at {overall}%",
            {
                "overall_percent": overall,
                "per_core_percent": per_core,
                "freq_current_mhz": getattr(freq, "current", None),
            },
        )

    def ram_usage(self) -> ActionResult:
        vm = psutil.virtual_memory()
        return ActionResult(
            True,
            f"RAM at {vm.percent}%",
            {
                "total_gb": round(vm.total / 1e9, 2),
                "used_gb": round(vm.used / 1e9, 2),
                "available_gb": round(vm.available / 1e9, 2),
                "percent": vm.percent,
            },
        )

    def disk_usage(self) -> ActionResult:
        partitions = []
        for part in psutil.disk_partitions(all=False):
            try:
                usage = psutil.disk_usage(part.mountpoint)
            except PermissionError:
                continue
            partitions.append(
                {
                    "device": part.device,
                    "mountpoint": part.mountpoint,
                    "total_gb": round(usage.total / 1e9, 2),
                    "used_gb": round(usage.used / 1e9, 2),
                    "free_gb": round(usage.free / 1e9, 2),
                    "percent": usage.percent,
                }
            )
        return ActionResult(True, f"{len(partitions)} partitions", partitions)

    def top_processes(self, n: int = 5, by: str = "cpu") -> ActionResult:
        procs = []
        for p in psutil.process_iter(["pid", "name", "cpu_percent", "memory_percent"]):
            try:
                procs.append(p.info)
            except (psutil.NoSuchProcess, psutil.AccessDenied):
                continue
        key = "cpu_percent" if by == "cpu" else "memory_percent"
        procs.sort(key=lambda x: x.get(key) or 0, reverse=True)
        return ActionResult(True, f"Top {n} processes by {by}", procs[:n])

    def uptime(self) -> ActionResult:
        boot = psutil.boot_time()
        seconds = time.time() - boot
        return ActionResult(
            True,
            f"Up for {seconds/3600:.1f}h",
            {"boot_timestamp": boot, "uptime_seconds": seconds, "os": platform.platform()},
        )

    def full_snapshot(self) -> ActionResult:
        return ActionResult(
            True,
            "Full system snapshot",
            {
                "cpu": self.cpu_usage().data,
                "ram": self.ram_usage().data,
                "disk": self.disk_usage().data,
                "uptime": self.uptime().data,
            },
        )
