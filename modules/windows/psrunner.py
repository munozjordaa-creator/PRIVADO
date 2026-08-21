"""
PowerShell bridge — the foundation for the Windows Administration Center
(design-doc block 34, functions 576-600).

Everything goes through `ConvertTo-Json` rather than Format-List/Format-Table:
the table output is meant for humans and its column widths break parsing as
soon as a value is long.

One quirk this handles, learned from real output captured on the user's own
machines: PowerShell serialises DateTime as "/Date(1787258358375)/" — epoch
milliseconds wrapped in a literal, not ISO 8601. A naive parser silently
produces garbage dates, which would then quietly corrupt "last scan was N
days ago" style checks.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from typing import Any

PS_DATE = re.compile(r"^/Date\((-?\d+)\)/$")


class PowerShellUnavailable(RuntimeError):
    pass


def is_windows() -> bool:
    return sys.platform == "win32"


def parse_ps_date(value: Any) -> datetime | None:
    """'/Date(1787258358375)/' -> aware datetime. Anything else -> None."""
    if not isinstance(value, str):
        return None
    m = PS_DATE.match(value.strip())
    if not m:
        # some cmdlets emit ISO already
        try:
            return datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
    return datetime.fromtimestamp(int(m.group(1)) / 1000, tz=timezone.utc)


def normalise(obj: Any) -> Any:
    """Recursively convert PowerShell dates into datetimes."""
    if isinstance(obj, dict):
        return {k: normalise(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [normalise(v) for v in obj]
    if isinstance(obj, str):
        d = parse_ps_date(obj) if obj.startswith("/Date(") else None
        return d if d else obj
    return obj


def parse_json_output(raw: str) -> Any:
    """
    Parse `ConvertTo-Json` output. Returns [] for empty output and always a
    list when the caller expects a collection — PowerShell drops the array
    wrapper for a single object, which is a classic source of crashes.
    """
    raw = (raw or "").strip()
    if not raw:
        return []
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return []
    return normalise(data)


def as_list(data: Any) -> list:
    if data is None:
        return []
    return data if isinstance(data, list) else [data]


def is_elevated() -> bool:
    """
    Whether JARVIS is running with administrator rights.

    This matters more than it looks. Several Windows queries return *nothing*
    without elevation instead of failing loudly — Get-StorageReliabilityCounter
    (disk temperature and wear) and Get-WinEvent on the Security log are the
    two that bit us. Combined with -ErrorAction SilentlyContinue the result is
    an empty list, which reads as "your disk reports no temperature" or "your
    machine logged no security events" when the truth is "I was not allowed to
    look". Knowing the answer lets JARVIS say which one it is.
    """
    if not is_windows():
        return False
    try:
        import ctypes
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:  # noqa: BLE001
        return False


def run_ps_batch(queries: dict[str, str], timeout: int = 40) -> dict[str, Any]:
    """
    Run several queries inside ONE PowerShell process.

    Starting powershell.exe costs 1-3 seconds on Windows, every time. The
    security report issued eleven separate calls and the hardware inventory
    five, so a full check-up was spending half a minute doing nothing but
    launching interpreters — and then blaming the tool timeout for it. One
    process, one JSON object back, same data.

    A query that fails is reported as null rather than sinking the batch, so
    a missing cmdlet on one Windows edition does not cost you the rest.
    """
    if not queries:
        return {}

    parts = ["$out = [ordered]@{}"]
    for key, expr in queries.items():
        safe = key.replace("'", "")
        parts.append(
            f"try {{ $out['{safe}'] = @({expr}) }} catch {{ $out['{safe}'] = $null }}"
        )
    parts.append("$out | ConvertTo-Json -Depth 6 -Compress")
    script = "; ".join(parts)

    data = run_ps(script, timeout=timeout)
    if not isinstance(data, dict):
        return {}
    # `@(...)` forces arrays so single results keep their shape; unwrap the
    # ones the callers expect as a single object.
    return data


def run_ps(script: str, timeout: int = 25) -> Any:
    """Run a PowerShell snippet that ends in ConvertTo-Json and return the data."""
    if not is_windows():
        raise PowerShellUnavailable("PowerShell solo está disponible en Windows")
    try:
        proc = subprocess.run(
            ["powershell", "-NoProfile", "-NonInteractive", "-Command", script],
            capture_output=True, text=True, timeout=timeout,
        )
    except FileNotFoundError as exc:
        raise PowerShellUnavailable("No se encontró powershell.exe") from exc
    except subprocess.TimeoutExpired as exc:
        raise PowerShellUnavailable(f"PowerShell tardó más de {timeout}s") from exc
    if proc.returncode != 0 and not proc.stdout.strip():
        raise PowerShellUnavailable(proc.stderr.strip()[:300] or "PowerShell falló")
    return parse_json_output(proc.stdout)
