"""
Tests for the Hardware Center, Wi-Fi Command Center and Energy modules.

Fixtures are verbatim captures from two real machines: an MSI laptop with
Wi-Fi 6 and one NVMe drive, and an ASUS desktop with no battery, no
wireless connection and two drives. That pairing is deliberate — the
desktop is what catches the "field is simply absent" bugs that a
single-machine fixture never would.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from modules.windows import hardware as hw
from modules.windows import wifi as wf

FX = json.loads((Path(__file__).parent / "fixtures_hardware.json").read_text(encoding="utf-8"))
LAPTOP, DESKTOP = FX["laptop"], FX["desktop"]


def as_list(v):
    if v is None:
        return []
    return v if isinstance(v, list) else [v]


# ---- Wi-Fi parsing -----------------------------------------------------------
def test_wifi_parses_despite_mangled_encoding():
    """Real netsh output arrives with "Descripci+¦n" instead of "Descripción"."""
    st = wf.parse_interfaces(LAPTOP["wifi_interfaces"])
    assert st.connected is True
    assert st.ssid == "DIGIFIBRA-PLUS-D339"
    assert st.band.startswith("5")
    assert st.channel == 100
    assert st.signal_percent == 97
    assert st.rx_mbps == 1201 and st.tx_mbps == 1201
    assert "AX200" in st.adapter, "el adaptador debe leerse pese a los acentos rotos"
    print(f"PASS: test_wifi_parses_despite_mangled_encoding "
          f"({st.ssid}, {st.band}, {st.signal_percent}%)")


def test_wifi_unaligned_channel_line_is_parsed():
    """Most lines pad the colon into a column; "Canal: 100" does not."""
    st = wf.parse_interfaces(LAPTOP["wifi_interfaces"])
    assert st.channel == 100, "la línea sin alinear del canal debe leerse igual"
    print("PASS: test_wifi_unaligned_channel_line_is_parsed")


def test_wifi_security_is_read():
    st = wf.parse_interfaces(LAPTOP["wifi_interfaces"])
    assert "WPA2" in st.auth
    assert st.cipher == "CCMP"
    print(f"PASS: test_wifi_security_is_read ({st.auth} / {st.cipher})")


def test_signal_percent_maps_to_a_label_and_approximate_rssi():
    st = wf.parse_interfaces(LAPTOP["wifi_interfaces"])
    assert st.signal_label == "excelente"
    assert st.approx_rssi_dbm == -52, "97% -> aprox -52 dBm"
    weak = wf.WifiStatus(signal_percent=30)
    assert weak.signal_label == "débil"
    print("PASS: test_signal_percent_maps_to_a_label_and_approximate_rssi")


def test_desktop_without_wifi_returns_disconnected_not_error():
    st = wf.parse_interfaces(DESKTOP["wifi_interfaces"])
    assert st.connected is False, "sin Wi-Fi debe devolver desconectado, no reventar"
    assert st.ssid == ""
    print("PASS: test_desktop_without_wifi_returns_disconnected_not_error")


def test_wifi_diagnosis_flags_wpa2_and_gives_advice():
    st = wf.parse_interfaces(LAPTOP["wifi_interfaces"])
    findings = wf.diagnose(st, [])
    texts = " ".join(f["text"] for f in findings)
    assert "excelente" in texts
    assert "WPA3" in texts, "con WPA2 debe sugerir WPA3"
    assert not any(f["severity"] == "critical" for f in findings)
    print("PASS: test_wifi_diagnosis_flags_wpa2_and_gives_advice")


def test_open_network_is_critical():
    st = wf.WifiStatus(connected=True, ssid="WifiGratis", auth="Abierta", signal_percent=80)
    findings = wf.diagnose(st, [])
    assert any(f["severity"] == "critical" for f in findings), "una red abierta es crítica"
    print("PASS: test_open_network_is_critical")


def test_channel_congestion_recommends_a_free_channel():
    nets = [
        wf.WifiNetwork("A", bssids=[{"channel": 6, "signal": 70}]),
        wf.WifiNetwork("B", bssids=[{"channel": 6, "signal": 60}]),
        wf.WifiNetwork("C", bssids=[{"channel": 6, "signal": 50}]),
        wf.WifiNetwork("D", bssids=[{"channel": 1, "signal": 40}]),
    ]
    cong = wf.channel_congestion(nets)
    assert cong["per_channel"][6] == 3
    assert cong["advice"]["2.4 GHz"]["recommended_channel"] == 11, \
        "debe recomendar el canal no solapado más libre"
    print("PASS: test_channel_congestion_recommends_a_free_channel")


# ---- hardware ----------------------------------------------------------------
def test_placeholder_model_is_hidden():
    """Both machines ship a placeholder the OEM never filled in."""
    assert hw.clean_model("Micro-Star International Co., Ltd.",
                          "Please change product name") == "Micro-Star International Co., Ltd."
    assert hw.clean_model("ASUS", "System Product Name") == "ASUS"
    assert hw.clean_model("Dell", "XPS 15") == "Dell XPS 15"
    print("PASS: test_placeholder_model_is_hidden")


def test_real_cpu_summaries():
    laptop = hw.summarise_cpu(LAPTOP["cpu"])
    desktop = hw.summarise_cpu(DESKTOP["cpu"])
    assert "Ryzen 7 4800H" in laptop and "8 núcleos / 16 hilos" in laptop
    assert "Ryzen 5 7600X" in desktop and "6 núcleos / 12 hilos" in desktop
    print(f"PASS: test_real_cpu_summaries ({laptop[:40]}…)")


def test_memory_totals_match_the_machines():
    lap = hw.summarise_memory(as_list(LAPTOP["memory"]), LAPTOP["model"]["TotalPhysicalMemory"])
    desk = hw.summarise_memory(as_list(DESKTOP["memory"]), DESKTOP["model"]["TotalPhysicalMemory"])
    assert 15 <= lap["total_gb"] <= 17, f"el portátil tiene 16 GB, se calculó {lap['total_gb']}"
    assert 31 <= desk["total_gb"] <= 33, f"el sobremesa tiene 32 GB, se calculó {desk['total_gb']}"
    print(f"PASS: test_memory_totals_match_the_machines ({lap['total_gb']} / {desk['total_gb']} GB)")


def test_nvme_null_counters_do_not_crash():
    """The real NVMe reports Temperature but null PowerOnHours and error counts."""
    disks = hw.analyse_disks(as_list(LAPTOP["disks"]), as_list(LAPTOP["reliability"]))
    assert len(disks) == 1
    d = disks[0]
    assert d.temperature_c == 36 and d.temperature_max_c == 84
    assert d.power_on_hours is None
    assert d.severity == "ok"
    assert any("no publica" in n for n in d.notes), "debe explicar que faltan contadores"
    print(f"PASS: test_nvme_null_counters_do_not_crash ({d.name}, {d.temperature_c}°C)")


def test_disk_temperature_is_judged_against_its_own_maximum():
    hot = [{"FriendlyName": "SSD", "MediaType": "SSD", "BusType": "NVMe",
            "Size": 512 * 1024**3, "HealthStatus": "Healthy"}]
    rel = [{"DeviceId": "0", "Temperature": 80, "TemperatureMax": 84, "Wear": 0}]
    d = hw.analyse_disks(hot, rel)[0]
    assert d.severity == "critical", "80 de 84 °C debe ser crítico"

    rel_ok = [{"DeviceId": "0", "Temperature": 40, "TemperatureMax": 84, "Wear": 0}]
    assert hw.analyse_disks(hot, rel_ok)[0].severity == "ok"
    print("PASS: test_disk_temperature_is_judged_against_its_own_maximum")


def test_worn_disk_is_flagged():
    disks = [{"FriendlyName": "SSD viejo", "MediaType": "SSD", "BusType": "NVMe",
              "Size": 256 * 1024**3, "HealthStatus": "Healthy"}]
    rel = [{"DeviceId": "0", "Temperature": 35, "TemperatureMax": 84, "Wear": 85}]
    d = hw.analyse_disks(disks, rel)[0]
    assert d.severity == "critical" and "Desgaste" in " ".join(d.notes)
    print("PASS: test_worn_disk_is_flagged")


def test_desktop_two_disks_are_both_read():
    disks = hw.analyse_disks(as_list(DESKTOP["disks"]), as_list(DESKTOP["reliability"]))
    assert len(disks) == 2, "el sobremesa tiene dos discos"
    print(f"PASS: test_desktop_two_disks_are_both_read ({[d.name[:20] for d in disks]})")


def test_low_free_space_is_flagged():
    vols = hw.analyse_volumes([
        {"DriveLetter": "C", "Size": 1000 * 1024**3, "SizeRemaining": 20 * 1024**3,
         "FileSystem": "NTFS", "HealthStatus": "Healthy"},
        {"DriveLetter": "D", "Size": 1000 * 1024**3, "SizeRemaining": 600 * 1024**3,
         "FileSystem": "NTFS", "HealthStatus": "Healthy"},
    ])
    assert vols[0]["severity"] == "critical" and vols[1]["severity"] == "ok"
    print("PASS: test_low_free_space_is_flagged")


# ---- battery / energy ---------------------------------------------------------
def test_real_laptop_battery():
    b = hw.analyse_battery(LAPTOP["battery"])
    assert b["present"] is True
    assert b["charge_percent"] == 92
    assert b["status"] == "Conectada a la corriente"
    assert b["runtime_minutes"] is None, "enchufado no da estimación real"
    assert "corriente" in b["runtime_text"]
    print(f"PASS: test_real_laptop_battery ({b['message']})")


def test_runtime_sentinel_is_not_shown_as_a_number():
    """71582788 means 'not discharging', not 136 years of autonomy."""
    b = hw.analyse_battery({"Name": "X", "EstimatedChargeRemaining": 100,
                            "BatteryStatus": 2, "EstimatedRunTime": hw.BATTERY_NO_ESTIMATE})
    assert b["runtime_minutes"] is None
    assert "71582788" not in b["message"]
    print("PASS: test_runtime_sentinel_is_not_shown_as_a_number")


def test_desktop_without_battery_is_handled_cleanly():
    b = hw.analyse_battery(DESKTOP["battery"])
    assert b["present"] is False
    assert "no tiene batería" in b["message"]
    print("PASS: test_desktop_without_battery_is_handled_cleanly")


def test_discharging_battery_severity():
    low = hw.analyse_battery({"Name": "B", "EstimatedChargeRemaining": 8,
                              "BatteryStatus": 1, "EstimatedRunTime": 25})
    assert low["severity"] == "critical"
    assert "0 h 25 min" in low["runtime_text"]

    mid = hw.analyse_battery({"Name": "B", "EstimatedChargeRemaining": 20,
                              "BatteryStatus": 1, "EstimatedRunTime": 90})
    assert mid["severity"] == "warning" and "1 h 30 min" in mid["runtime_text"]
    print("PASS: test_discharging_battery_severity")


def test_hardware_summary_reads_naturally():
    s = hw.hardware_summary(LAPTOP["model"], LAPTOP["cpu"], as_list(LAPTOP["gpu"]),
                            as_list(LAPTOP["memory"]), as_list(LAPTOP["disks"]))
    assert "Micro-Star" in s and "Ryzen" in s and "GB RAM" in s
    assert "Please change" not in s, "el modelo de relleno no debe aparecer"
    print(f"PASS: test_hardware_summary_reads_naturally\n        → {s}")


if __name__ == "__main__":
    test_wifi_parses_despite_mangled_encoding()
    test_wifi_unaligned_channel_line_is_parsed()
    test_wifi_security_is_read()
    test_signal_percent_maps_to_a_label_and_approximate_rssi()
    test_desktop_without_wifi_returns_disconnected_not_error()
    test_wifi_diagnosis_flags_wpa2_and_gives_advice()
    test_open_network_is_critical()
    test_channel_congestion_recommends_a_free_channel()
    test_placeholder_model_is_hidden()
    test_real_cpu_summaries()
    test_memory_totals_match_the_machines()
    test_nvme_null_counters_do_not_crash()
    test_disk_temperature_is_judged_against_its_own_maximum()
    test_worn_disk_is_flagged()
    test_desktop_two_disks_are_both_read()
    test_low_free_space_is_flagged()
    test_real_laptop_battery()
    test_runtime_sentinel_is_not_shown_as_a_number()
    test_desktop_without_battery_is_handled_cleanly()
    test_discharging_battery_severity()
    test_hardware_summary_reads_naturally()
    print("\nAll hardware / Wi-Fi / energy tests passed.")
