"""
Network Monitor module — covers design-doc functions 76-95 and 291 (NOC):
  - device discovery on the local network
  - automatic inventory with IP/MAC/vendor/hostname
  - historical device tracking
  - alerting when a new/unknown device appears

Persists its inventory through the same MemoryStore used by V1, under the
"network" namespace — no new storage system introduced.
"""
from __future__ import annotations

import time

from memory.memory_store import MemoryStore
from modules.base import ActionResult, JarvisModule, PermissionLevel
from modules.network.scanner import Device, NetworkScanner, get_default_gateway
from modules.network.vendor_lookup import lookup_vendor

INVENTORY_KEY = "known_devices"


class NetworkMonitorModule(JarvisModule):
    name = "network_monitor"
    version = "1.0.0"

    def __init__(self, scanner: NetworkScanner, memory: MemoryStore, default_cidr: str = "192.168.1.0/24") -> None:
        self.scanner = scanner
        self.memory = memory
        self.default_cidr = default_cidr
        super().__init__()

    def register_actions(self) -> None:
        # Not read-only on two counts, and calling it "passive" was wrong:
        # it broadcasts ARP requests to every host in the range (an active
        # sweep, even if a harmless one) and it updates the stored inventory.
        # INTERNAL_WRITE covers the second; the first argues for a future
        # ACTIVE_PROBE level once JARVIS has more tools that put packets on
        # the wire. Not adding that level for a single action today, but the
        # comment should not pretend the scan is silent.
        self.action("discover_devices", "Scan the local network for devices",
                    PermissionLevel.INTERNAL_WRITE)(self.discover_devices)
        self.action("inventory", "List every device ever seen, with last-seen time")(
            self.inventory
        )
        self.action("gateway", "Report the default gateway")(self.gateway)
        self.action(
            "forget_device", "Remove a device from the known inventory", PermissionLevel.LOW_RISK
        )(self.forget_device)

    def discover_devices(self, cidr: str | None = None) -> ActionResult:
        cidr = cidr or self.default_cidr
        devices = self.scanner.discover(cidr)

        known = self.memory.recall("network", INVENTORY_KEY, default={})
        new_devices: list[Device] = []
        now = time.time()

        for dev in devices:
            enriched = Device(
                ip=dev.ip,
                mac=dev.mac,
                hostname=dev.hostname,
                vendor=dev.vendor or lookup_vendor(dev.mac),
            )
            key = enriched.key()
            if key not in known:
                new_devices.append(enriched)
            known[key] = {
                "ip": enriched.ip,
                "mac": enriched.mac,
                "hostname": enriched.hostname,
                "vendor": enriched.vendor,
                "first_seen": known.get(key, {}).get("first_seen", now),
                "last_seen": now,
            }

        self.memory.remember("network", INVENTORY_KEY, known)

        message = f"{len(devices)} devices online"
        if new_devices:
            message += f" — {len(new_devices)} NEW: " + ", ".join(
                f"{d.ip} ({d.vendor})" for d in new_devices
            )

        return ActionResult(
            True,
            message,
            {
                "devices": [d.__dict__ for d in devices],
                "new_devices": [d.__dict__ for d in new_devices],
            },
        )

    def inventory(self) -> ActionResult:
        known = self.memory.recall("network", INVENTORY_KEY, default={})
        devices = sorted(known.values(), key=lambda d: d["last_seen"], reverse=True)
        return ActionResult(True, f"{len(devices)} known devices", devices)

    def gateway(self) -> ActionResult:
        gw = get_default_gateway()
        return ActionResult(bool(gw), gw or "Could not determine gateway", {"gateway": gw})

    def forget_device(self, mac: str) -> ActionResult:
        known = self.memory.recall("network", INVENTORY_KEY, default={})
        key = mac.lower()
        if key in known:
            del known[key]
            self.memory.remember("network", INVENTORY_KEY, known)
            return ActionResult(True, f"Forgot device {mac}")
        return ActionResult(False, f"Device {mac} not in inventory")
