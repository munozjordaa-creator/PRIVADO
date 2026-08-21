"""
Pluggable network scanner — covers design-doc function 76
(descubrimiento de dispositivos de tu propia red).

Same pattern as modules/voice/engines.py: an abstract interface so the
NetworkMonitorModule doesn't care whether devices come from a real ARP
sweep or a scripted test double. This sandbox has no network access
(egress disabled), so only ScriptedScanner is actually exercised here;
ArpScanner is the real implementation you run on your machine.
"""
from __future__ import annotations

import abc
import subprocess
import sys
from dataclasses import dataclass


@dataclass(frozen=True)
class Device:
    ip: str
    mac: str
    hostname: str = ""
    vendor: str = ""

    def key(self) -> str:
        return self.mac.lower()


class NetworkScanner(abc.ABC):
    @abc.abstractmethod
    def discover(self, cidr: str) -> list[Device]:
        """Return every device that answered on the given CIDR (e.g. '192.168.1.0/24')."""
        raise NotImplementedError


# ---------------------------------------------------------------------------
# Real implementation (requires: pip install scapy, and root/admin privileges
# to send raw ARP frames). NOT exercised in this sandbox — no network egress.
# ---------------------------------------------------------------------------
class ArpScanner(NetworkScanner):
    def discover(self, cidr: str) -> list[Device]:
        from scapy.all import ARP, Ether, srp  # local import: optional dependency

        arp = ARP(pdst=cidr)
        ether = Ether(dst="ff:ff:ff:ff:ff:ff")
        answered, _ = srp(ether / arp, timeout=3, verbose=False)

        devices = []
        for _, received in answered:
            hostname = _reverse_dns(received.psrc)
            devices.append(
                Device(ip=received.psrc, mac=received.hwsrc.lower(), hostname=hostname)
            )
        return devices


def _reverse_dns(ip: str) -> str:
    import socket

    try:
        return socket.gethostbyaddr(ip)[0]
    except (socket.herror, socket.gaierror, OSError):
        return ""


def _parse_windows_route_print(raw: str) -> str:
    """Fallback parser for the IPv4 default route in `route print -4`."""
    import ipaddress
    for line in (raw or "").splitlines():
        cols = line.split()
        if len(cols) >= 5 and cols[0] == "0.0.0.0" and cols[1] == "0.0.0.0":
            try:
                ipaddress.ip_address(cols[2])
                return cols[2]
            except ValueError:
                continue
    return ""


def get_default_gateway() -> str:
    """Best-effort default gateway on Windows, Linux and macOS, no Python deps."""
    if sys.platform == "win32":
        # Prefer structured PowerShell output, then fall back to route.exe.
        try:
            ps = ("Get-NetRoute -AddressFamily IPv4 -DestinationPrefix '0.0.0.0/0' "
                  "-ErrorAction SilentlyContinue | Where-Object NextHop -ne '0.0.0.0' | "
                  "Sort-Object RouteMetric,InterfaceMetric | Select-Object -First 1 "
                  "-ExpandProperty NextHop")
            out = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", ps],
                                 capture_output=True, text=True, timeout=4)
            gw = out.stdout.strip().splitlines()[0].strip() if out.stdout.strip() else ""
            if gw:
                return gw
        except Exception:  # noqa: BLE001
            pass
        try:
            out = subprocess.run(["route", "print", "-4"], capture_output=True, text=True, timeout=4)
            return _parse_windows_route_print(out.stdout)
        except Exception:  # noqa: BLE001
            return ""

    try:
        out = subprocess.run(
            ["ip", "route", "show", "default"], capture_output=True, text=True, timeout=3
        )
        tokens = out.stdout.split()
        for token, nxt in zip(tokens, tokens[1:]):
            if token == "via":
                return nxt
    except Exception:  # noqa: BLE001
        pass
    return ""


# ---------------------------------------------------------------------------
# Test double — real, runnable code for automated tests / no-network envs.
# ---------------------------------------------------------------------------
class ScriptedScanner(NetworkScanner):
    """Returns a pre-programmed sequence of results, one list per call."""

    def __init__(self, scripted_results: list[list[Device]]) -> None:
        self._results = list(scripted_results)
        self._call_count = 0

    def discover(self, cidr: str) -> list[Device]:
        if self._call_count < len(self._results):
            result = self._results[self._call_count]
        else:
            result = self._results[-1] if self._results else []
        self._call_count += 1
        return result
