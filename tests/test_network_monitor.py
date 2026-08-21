"""
Real, runnable tests for the network monitor module — using ScriptedScanner
since this sandbox has no network egress. Same VoiceModule-style pattern:
these exercise the exact code path that talks to a real ARP sweep on your
machine, just with canned scan results instead of live packets.
"""
import shutil
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from memory.memory_store import MemoryStore
from modules.network.scanner import Device, ScriptedScanner
from modules.network.vendor_lookup import lookup_vendor
from modules.network_monitor import NetworkMonitorModule


def fresh_memory() -> tuple[MemoryStore, str]:
    tmp_dir = tempfile.mkdtemp(prefix="jarvis_test_mem_")
    return MemoryStore(base_dir=tmp_dir), tmp_dir


def test_vendor_lookup_known_and_unknown():
    assert lookup_vendor("B8:27:EB:11:22:33") == "Raspberry Pi Foundation"
    assert lookup_vendor("00:0C:29:AA:BB:CC") == "VMware"
    assert lookup_vendor("FF:FF:FF:00:00:00") == "Desconocido"
    print("PASS: test_vendor_lookup_known_and_unknown")


def test_first_scan_all_devices_are_new():
    memory, tmp = fresh_memory()
    try:
        devices = [Device(ip="192.168.1.10", mac="B8:27:EB:11:22:33", hostname="pi-hole")]
        scanner = ScriptedScanner([devices])
        mod = NetworkMonitorModule(scanner, memory)

        result = mod.discover_devices()

        assert result.ok
        assert len(result.data["devices"]) == 1
        assert len(result.data["new_devices"]) == 1, "First-ever scan: everything is new"
        assert result.data["new_devices"][0]["vendor"] == "Raspberry Pi Foundation"
        print("PASS: test_first_scan_all_devices_are_new")
    finally:
        shutil.rmtree(tmp)


def test_second_scan_no_new_devices_if_unchanged():
    memory, tmp = fresh_memory()
    try:
        devices = [Device(ip="192.168.1.10", mac="B8:27:EB:11:22:33")]
        scanner = ScriptedScanner([devices, devices])  # same devices twice
        mod = NetworkMonitorModule(scanner, memory)

        mod.discover_devices()
        second = mod.discover_devices()

        assert second.ok
        assert len(second.data["new_devices"]) == 0, "Nothing new the second time"
        print("PASS: test_second_scan_no_new_devices_if_unchanged")
    finally:
        shutil.rmtree(tmp)


def test_new_device_appearing_is_flagged():
    memory, tmp = fresh_memory()
    try:
        known = [Device(ip="192.168.1.10", mac="B8:27:EB:11:22:33")]
        intruder = Device(ip="192.168.1.66", mac="AC:87:A3:99:88:77")
        scanner = ScriptedScanner([known, known + [intruder]])
        mod = NetworkMonitorModule(scanner, memory)

        mod.discover_devices()  # baseline
        result = mod.discover_devices()  # intruder shows up

        assert result.ok
        assert len(result.data["new_devices"]) == 1
        assert result.data["new_devices"][0]["ip"] == "192.168.1.66"
        assert result.data["new_devices"][0]["vendor"] == "Apple"
        assert "NEW" in result.message
        print("PASS: test_new_device_appearing_is_flagged")
    finally:
        shutil.rmtree(tmp)


def test_inventory_persists_and_lists_all_known_devices():
    memory, tmp = fresh_memory()
    try:
        d1 = Device(ip="192.168.1.10", mac="B8:27:EB:11:22:33")
        d2 = Device(ip="192.168.1.20", mac="00:0C:29:AA:BB:CC")
        scanner = ScriptedScanner([[d1], [d1, d2]])
        mod = NetworkMonitorModule(scanner, memory)

        mod.discover_devices()
        mod.discover_devices()
        inv = mod.inventory()

        assert inv.ok
        assert len(inv.data) == 2, "Inventory should accumulate across scans"
        print("PASS: test_inventory_persists_and_lists_all_known_devices")
    finally:
        shutil.rmtree(tmp)


def test_forget_device_removes_from_inventory():
    memory, tmp = fresh_memory()
    try:
        d1 = Device(ip="192.168.1.10", mac="B8:27:EB:11:22:33")
        scanner = ScriptedScanner([[d1]])
        mod = NetworkMonitorModule(scanner, memory)
        mod.discover_devices()

        result = mod.forget_device("b8:27:eb:11:22:33")
        assert result.ok
        assert len(mod.inventory().data) == 0
        print("PASS: test_forget_device_removes_from_inventory")
    finally:
        shutil.rmtree(tmp)


if __name__ == "__main__":
    test_vendor_lookup_known_and_unknown()
    test_first_scan_all_devices_are_new()
    test_second_scan_no_new_devices_if_unchanged()
    test_new_device_appearing_is_flagged()
    test_inventory_persists_and_lists_all_known_devices()
    test_forget_device_removes_from_inventory()
    print("\nAll network monitor tests passed.")
