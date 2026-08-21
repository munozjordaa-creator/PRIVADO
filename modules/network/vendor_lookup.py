"""
MAC vendor lookup — covers design-doc function 80 (Fabricante).

Fully offline: matches the first 3 octets of a MAC address (the OUI) against
a small local table. This is intentionally a starter table, not the full
IEEE registry (which is ~35k entries) — swap _OUI_TABLE for a loaded CSV
from the official IEEE OUI list when you want full coverage; the lookup
function's contract doesn't change.
"""
from __future__ import annotations

_OUI_TABLE: dict[str, str] = {
    "00:1A:11": "Google",
    "3C:5A:B4": "Google",
    "AC:87:A3": "Apple",
    "F0:18:98": "Apple",
    "DC:A6:32": "Raspberry Pi Foundation",
    "B8:27:EB": "Raspberry Pi Foundation",
    "00:1B:63": "Apple",
    "00:50:56": "VMware",
    "00:0C:29": "VMware",
    "08:00:27": "VirtualBox (Oracle)",
    "00:15:5D": "Microsoft Hyper-V",
    "00:1D:D8": "Microsoft",
    "FC:FB:FB": "Cisco",
    "00:1E:C9": "Dell",
    "D4:BE:D9": "Dell",
    "94:57:A5": "Netgear",
    "C0:56:27": "TP-Link",
    "50:C7:BF": "TP-Link",
}


def lookup_vendor(mac: str) -> str:
    prefix = mac.upper().replace("-", ":")[:8]
    return _OUI_TABLE.get(prefix, "Desconocido")
