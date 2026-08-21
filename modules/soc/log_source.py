"""
Pluggable log source — covers design-doc functions 108-109, 146-150
(ingesta centralizada de logs, normalización, logs de Windows/Linux/SSH).

Same swap pattern as the rest of the project: LogSource is the contract,
JournalctlSource/WindowsEventLogSource are the real implementations for
your machine, ScriptedLogSource is a real, runnable test double that
produces canned events so the detection/correlation logic (rules_engine.py)
is fully testable without a live, noisy system log.
"""
from __future__ import annotations

import abc
import re
import subprocess
import time
from dataclasses import dataclass


@dataclass(frozen=True)
class LogEvent:
    timestamp: float
    source: str        # e.g. "sshd", "sudo", "auth", "windows-security"
    message: str
    raw: str = ""


class LogSource(abc.ABC):
    @abc.abstractmethod
    def read_new_events(self) -> list[LogEvent]:
        """Return events produced since the last call (normalized, func 109)."""
        raise NotImplementedError


# ---------------------------------------------------------------------------
# Real implementations. Not exercised in this sandbox (no systemd journal
# with real auth activity, and definitely no Windows Event Log here) but
# written against the actual, documented CLIs you'd run on your machine.
# ---------------------------------------------------------------------------
class JournalctlSource(LogSource):
    """Linux: tails `journalctl` since the last read (func 147: Syslog Linux)."""

    def __init__(self, unit: str | None = None) -> None:
        self.unit = unit
        self._last_read = time.time()

    def read_new_events(self) -> list[LogEvent]:
        cmd = ["journalctl", "--since", f"@{int(self._last_read)}", "-o", "short-iso", "--no-pager"]
        if self.unit:
            cmd += ["-u", self.unit]
        self._last_read = time.time()
        try:
            out = subprocess.run(cmd, capture_output=True, text=True, timeout=5)
        except (FileNotFoundError, subprocess.TimeoutExpired):
            return []
        events = []
        for line in out.stdout.splitlines():
            events.append(LogEvent(timestamp=time.time(), source="journald", message=line, raw=line))
        return events


class WindowsEventLogSource(LogSource):
    r"""
    Windows: reads the Security/System event logs through PowerShell
    (design-doc functions 146, 116, 576).

    Implemented against real output captured from two live Windows 11
    machines, which settled two things a spec would not have:

    * `ConvertTo-Json` drops the array wrapper when a single event comes
      back, so the result must always be coerced to a list.
    * The event text is what the rules match on, and it must be the raw
      `Message` string. Serialising the whole event object instead turns
      the embedded tabs into literal "\t" sequences and patterns such as
      "Token elevado:\s*Sí" silently stop matching — a detection that
      looks fine in code and never fires in production.
    """

    def __init__(self, log_name: str = "Security", max_events: int = 50) -> None:
        if not re.fullmatch(r"[A-Za-z0-9/_-]+", log_name):
            raise ValueError("Nombre de registro de Windows no válido")
        self.log_name = log_name
        self.max_events = max_events
        self._seen: set[tuple] = set()
        self.access_denied = False
        self.last_error: str | None = None

    def _script(self) -> str:
        return (
            "$ErrorActionPreference='Stop'; @(Get-WinEvent "
            f"-LogName {self.log_name} -MaxEvents {self.max_events} "
            "-ErrorAction Stop | Select-Object "
            "@{n='Ts';e={[int64](Get-Date $_.TimeCreated -UFormat %s)}},Id,"
            "LevelDisplayName,ProviderName,Message) | ConvertTo-Json -Depth 3 -Compress"
        )

    @staticmethod
    def parse(raw: str) -> list[LogEvent]:
        """Turn ConvertTo-Json output into LogEvents. Exposed for testing."""
        import json as _json
        raw = (raw or "").strip()
        if not raw:
            return []
        try:
            data = _json.loads(raw)
        except _json.JSONDecodeError:
            return []
        if isinstance(data, dict):      # PowerShell unwraps a single result
            data = [data]

        events = []
        for d in data:
            msg = str(d.get("Message", "")).strip()
            # Keep the numeric ID in the text so ID-based rules can match it,
            # while leaving the original message intact for wording-based rules.
            text = f'"Id": {d.get("Id")} | {msg}'
            ts = d.get("Ts")
            events.append(LogEvent(
                timestamp=float(ts) if isinstance(ts, (int, float)) else time.time(),
                source=f"windows-{d.get('ProviderName','?')}",
                message=text,
                raw=msg,
            ))
        return events

    def read_new_events(self) -> list[LogEvent]:
        self.access_denied = False
        self.last_error = None
        try:
            out = subprocess.run(
                ["powershell", "-NoProfile", "-NonInteractive", "-Command", self._script()],
                capture_output=True, text=True, timeout=30,
            )
        except FileNotFoundError:
            self.last_error = "No se encontró powershell.exe"
            return []
        except subprocess.TimeoutExpired:
            self.last_error = "PowerShell tardó más de 30s al leer el registro"
            return []

        # The Security log is readable only by administrators (or members of
        # "Event Log Readers").  -ErrorAction Stop makes a refusal observable;
        # do not infer it merely from a non-elevated token because that group is
        # deliberately allowed to read the log without being administrator.
        combined = (out.stdout or "") + (out.stderr or "")
        lowered = combined.lower()
        self.access_denied = any(marker in lowered for marker in (
            "access is denied", "access denied", "acceso denegado",
            "unauthorizedaccessexception", "privilegio no se mantiene",
        ))
        if out.returncode != 0:
            self.last_error = (out.stderr or out.stdout or "Get-WinEvent falló").strip()[:300]

        events = self.parse(out.stdout)
        # de-duplicate across polls: the same events come back every time
        fresh = []
        for e in events:
            key = (e.timestamp, e.message[:120])
            if key not in self._seen:
                self._seen.add(key)
                fresh.append(e)
        if len(self._seen) > 5000:
            self._seen.clear()
        return fresh


# ---------------------------------------------------------------------------
# Test double — real, runnable code.
# ---------------------------------------------------------------------------
class ScriptedLogSource(LogSource):
    """Returns one pre-scripted batch of events per call."""

    def __init__(self, batches: list[list[LogEvent]]) -> None:
        self._batches = list(batches)
        self._i = 0

    def read_new_events(self) -> list[LogEvent]:
        if self._i < len(self._batches):
            batch = self._batches[self._i]
        else:
            batch = []
        self._i += 1
        return batch
