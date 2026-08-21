"""
PC Control module — covers design-doc functions 36-55.

Design rule from the doc: anything destructive/irreversible (shutdown,
restart, killing a process, running raw shell) is PermissionLevel.HIGH_RISK
or CRITICAL, so the Orchestrator forces a confirmation before running it.
Cross-platform where practical (Windows/Linux/macOS via psutil + subprocess).
"""
from __future__ import annotations

import platform
import subprocess

import psutil

from modules.base import ActionResult, JarvisModule, PermissionLevel

OS_NAME = platform.system()  # "Windows", "Linux", "Darwin"


class PcControlModule(JarvisModule):
    name = "pc_control"
    version = "1.0.0"

    def register_actions(self) -> None:
        self.action("open_app", "Launch an application", PermissionLevel.LOW_RISK)(
            self.open_app
        )
        self.action(
            "kill_process", "Force-terminate a process by PID", PermissionLevel.HIGH_RISK
        )(self.kill_process)
        self.action("shutdown", "Shut down the machine", PermissionLevel.CRITICAL)(
            self.shutdown
        )
        self.action("restart", "Restart the machine", PermissionLevel.CRITICAL)(
            self.restart
        )
        self.action("lock_session", "Lock the current session", PermissionLevel.LOW_RISK)(
            self.lock_session
        )
        self.action(
            "run_shell", "Run a raw shell command", PermissionLevel.CRITICAL
        )(self.run_shell)

    def open_app(self, path_or_name: str) -> ActionResult:
        try:
            if OS_NAME == "Windows":
                subprocess.Popen(["cmd", "/c", "start", "", path_or_name], shell=False)
            elif OS_NAME == "Darwin":
                subprocess.Popen(["open", "-a", path_or_name])
            else:
                subprocess.Popen([path_or_name])
            return ActionResult(True, f"Launched {path_or_name}")
        except Exception as exc:  # noqa: BLE001
            return ActionResult(False, f"Could not launch {path_or_name}: {exc}")

    def kill_process(self, pid: int) -> ActionResult:
        try:
            psutil.Process(pid).terminate()
            return ActionResult(True, f"Terminated PID {pid}")
        except psutil.NoSuchProcess:
            return ActionResult(False, f"No such process: {pid}")
        except psutil.AccessDenied:
            return ActionResult(False, f"Access denied terminating PID {pid}")

    def shutdown(self) -> ActionResult:
        cmd = {
            "Windows": ["shutdown", "/s", "/t", "0"],
            "Darwin": ["osascript", "-e", 'tell app "System Events" to shut down'],
            "Linux": ["shutdown", "now"],
        }.get(OS_NAME)
        if not cmd:
            return ActionResult(False, f"Unsupported OS: {OS_NAME}")
        subprocess.Popen(cmd)
        return ActionResult(True, "Shutdown initiated")

    def restart(self) -> ActionResult:
        cmd = {
            "Windows": ["shutdown", "/r", "/t", "0"],
            "Darwin": ["osascript", "-e", 'tell app "System Events" to restart'],
            "Linux": ["shutdown", "-r", "now"],
        }.get(OS_NAME)
        if not cmd:
            return ActionResult(False, f"Unsupported OS: {OS_NAME}")
        subprocess.Popen(cmd)
        return ActionResult(True, "Restart initiated")

    def lock_session(self) -> ActionResult:
        cmd = {
            "Windows": ["rundll32.exe", "user32.dll,LockWorkStation"],
            "Darwin": ["pmset", "displaysleepnow"],
            "Linux": ["loginctl", "lock-session"],
        }.get(OS_NAME)
        if not cmd:
            return ActionResult(False, f"Unsupported OS: {OS_NAME}")
        subprocess.Popen(cmd)
        return ActionResult(True, "Session locked")

    def run_shell(self, command: str, timeout: int = 30) -> ActionResult:
        """CRITICAL: raw shell execution. Always confirmed + audited."""
        try:
            proc = subprocess.run(
                command, shell=True, capture_output=True, text=True, timeout=timeout
            )
            ok = proc.returncode == 0
            return ActionResult(
                ok,
                f"Exit code {proc.returncode}",
                {"stdout": proc.stdout, "stderr": proc.stderr},
            )
        except subprocess.TimeoutExpired:
            return ActionResult(False, "Command timed out")
