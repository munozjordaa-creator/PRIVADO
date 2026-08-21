"""
Tests for the Windows Administration Center (functions 576-600).

The fixtures are not invented: they are the real values captured from two
live Windows 11 Pro machines (a laptop and a desktop). That matters — the
PowerShell date format, Defender's "never scanned" sentinel and the
"NotConfigured" firewall default all came from that capture, and a
hand-written fixture would have quietly got each of them wrong.
"""
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from modules.windows.psrunner import as_list, normalise, parse_json_output, parse_ps_date
from modules.windows.security_posture import NEVER_SCANNED, analyse, summarise

NOW = datetime(2026, 8, 20, 22, 0, tzinfo=timezone.utc)

# --- real capture: laptop -----------------------------------------------------
LAPTOP_DEFENDER = {
    "AMServiceEnabled": True, "AntivirusEnabled": True,
    "RealTimeProtectionEnabled": True, "IsTamperProtected": True,
    "AntivirusSignatureLastUpdated": datetime(2026, 8, 20, 5, 25, 21, tzinfo=timezone.utc),
    "AntivirusSignatureVersion": "1.457.256.0",
    "FullScanAge": NEVER_SCANNED, "FullScanEndTime": None,
    "QuickScanEndTime": datetime(2026, 8, 17, 11, 15, 24, tzinfo=timezone.utc),
}
LAPTOP_FIREWALL = [
    {"Name": "Domain", "Enabled": True, "DefaultInboundAction": "NotConfigured"},
    {"Name": "Private", "Enabled": True, "DefaultInboundAction": "NotConfigured"},
    {"Name": "Public", "Enabled": True, "DefaultInboundAction": "NotConfigured"},
]
LAPTOP_BITLOCKER = [{"MountPoint": "C:", "VolumeStatus": "FullyDecrypted",
                     "EncryptionPercentage": 0, "ProtectionStatus": "Off"}]
LAPTOP_TPM = {"TpmPresent": True, "TpmReady": True, "TpmEnabled": True,
              "ManufacturerVersion": "3.42.0.5"}
LAPTOP_SECUREBOOT = True

# --- real capture: desktop ----------------------------------------------------
DESKTOP_BITLOCKER = [
    {"MountPoint": "C:", "VolumeStatus": "FullyDecrypted", "EncryptionPercentage": 0, "ProtectionStatus": "Off"},
    {"MountPoint": "D:", "VolumeStatus": "FullyDecrypted", "EncryptionPercentage": 0, "ProtectionStatus": "Off"},
]
DESKTOP_TPM = {"TpmPresent": True, "TpmReady": True, "TpmEnabled": True,
               "ManufacturerVersion": "6.31.0.6"}
DESKTOP_SECUREBOOT = False
DESKTOP_AV = ["Norton 360"]


# ---- the PowerShell date quirk ----------------------------------------------
def test_powershell_date_format_is_parsed():
    """Real capture: "/Date(1787258358375)/" — epoch millis, not ISO."""
    d = parse_ps_date("/Date(1787258358375)/")
    assert d is not None, "no se reconoció el formato de fecha real de PowerShell"
    assert d.year == 2026 and d.month == 8
    assert parse_ps_date("no es una fecha") is None
    print(f"PASS: test_powershell_date_format_is_parsed ({d.isoformat()})")


def test_nested_dates_are_normalised():
    raw = '{"TimeCreated":"/Date(1787258358375)/","Id":4624}'
    obj = parse_json_output(raw)
    assert isinstance(obj["TimeCreated"], datetime)
    assert obj["Id"] == 4624
    print("PASS: test_nested_dates_are_normalised")


def test_single_object_is_wrapped_as_list():
    """PowerShell drops the array wrapper for one item — classic crash source."""
    one = parse_json_output('{"Name":"Domain","Enabled":true}')
    assert isinstance(one, dict)
    assert len(as_list(one)) == 1
    assert len(as_list(parse_json_output('[{"a":1},{"a":2}]'))) == 2
    assert as_list(parse_json_output("")) == []
    print("PASS: test_single_object_is_wrapped_as_list")


def test_malformed_output_does_not_crash():
    assert parse_json_output("Get-Tpm : Acceso denegado") == []
    assert parse_json_output(None) == []
    print("PASS: test_malformed_output_does_not_crash")


# ---- posture analysis on the real machines -----------------------------------
def test_laptop_real_posture():
    p = analyse(LAPTOP_DEFENDER, LAPTOP_FIREWALL, LAPTOP_BITLOCKER,
                LAPTOP_TPM, LAPTOP_SECUREBOOT, [], now=NOW)
    keys = {f.key: f for f in p.findings}

    assert keys["rtp"].severity == "ok"
    assert keys["tamper"].severity == "ok"
    assert keys["secureboot"].severity == "ok", "el portátil sí tiene arranque seguro"
    assert keys["bitlocker"].severity == "warning", "C: está sin cifrar"
    assert keys["fullscan"].severity == "warning", "nunca se hizo un análisis completo"
    assert keys["firewall"].severity == "ok"
    assert 60 <= p.score <= 85, f"puntuación fuera de rango razonable: {p.score}"
    print(f"PASS: test_laptop_real_posture (score {p.score}/100, {len(p.problems)} avisos)")


def test_desktop_real_posture_is_worse_than_laptop():
    laptop = analyse(LAPTOP_DEFENDER, LAPTOP_FIREWALL, LAPTOP_BITLOCKER,
                     LAPTOP_TPM, LAPTOP_SECUREBOOT, [], now=NOW)
    desktop = analyse(LAPTOP_DEFENDER, LAPTOP_FIREWALL, DESKTOP_BITLOCKER,
                      DESKTOP_TPM, DESKTOP_SECUREBOOT, DESKTOP_AV, now=NOW)

    assert desktop.score < laptop.score, "el sobremesa tiene Secure Boot off y doble AV: debe puntuar peor"
    keys = {f.key: f for f in desktop.findings}
    assert keys["secureboot"].severity == "warning"
    assert "C:" in keys["bitlocker"].detail or "C:" in keys["bitlocker"].title
    assert "D:" in keys["bitlocker"].title, "debe listar los dos volúmenes sin cifrar"
    assert any(k.startswith("av_") for k in keys), "debe avisar del antivirus adicional"
    print(f"PASS: test_desktop_real_posture_is_worse_than_laptop "
          f"(mesa {desktop.score} < portátil {laptop.score})")


def test_never_scanned_sentinel_is_not_read_as_days():
    """4294967295 means 'never', not '11 millones de años'."""
    p = analyse(dict(LAPTOP_DEFENDER, FullScanAge=NEVER_SCANNED, FullScanEndTime=None),
                LAPTOP_FIREWALL, LAPTOP_BITLOCKER, LAPTOP_TPM, True, [], now=NOW)
    fs = {f.key: f for f in p.findings}["fullscan"]
    assert "Nunca" in fs.title
    assert "días" not in fs.title, "el centinela no debe interpretarse como una antigüedad"
    print("PASS: test_never_scanned_sentinel_is_not_read_as_days")


def test_notconfigured_inbound_is_not_a_finding():
    """Both real machines report NotConfigured; that is Windows' block default."""
    p = analyse(LAPTOP_DEFENDER, LAPTOP_FIREWALL, LAPTOP_BITLOCKER, LAPTOP_TPM, True, [], now=NOW)
    fw = {f.key: f for f in p.findings}["firewall"]
    assert fw.severity == "ok", "NotConfigured no debe tratarse como un fallo"
    print("PASS: test_notconfigured_inbound_is_not_a_finding")


def test_disabled_firewall_profile_is_critical():
    broken = [dict(p) for p in LAPTOP_FIREWALL]
    broken[2]["Enabled"] = False
    p = analyse(LAPTOP_DEFENDER, broken, LAPTOP_BITLOCKER, LAPTOP_TPM, True, [], now=NOW)
    fw = {f.key: f for f in p.findings}["firewall"]
    assert fw.severity == "critical"
    assert "Public" in fw.title
    assert "Set-NetFirewallProfile" in fw.remediation, "debe decir cómo arreglarlo"
    print("PASS: test_disabled_firewall_profile_is_critical")


def test_realtime_protection_off_is_the_worst_finding():
    p = analyse(dict(LAPTOP_DEFENDER, RealTimeProtectionEnabled=False),
                LAPTOP_FIREWALL, LAPTOP_BITLOCKER, LAPTOP_TPM, True, [], now=NOW)
    rtp = {f.key: f for f in p.findings}["rtp"]
    assert rtp.severity == "critical"
    assert p.score < 60
    print(f"PASS: test_realtime_protection_off_is_the_worst_finding (score {p.score})")


def test_stale_signatures_are_flagged():
    old = datetime(2026, 8, 1, tzinfo=timezone.utc)
    p = analyse(dict(LAPTOP_DEFENDER, AntivirusSignatureLastUpdated=old),
                LAPTOP_FIREWALL, LAPTOP_BITLOCKER, LAPTOP_TPM, True, [], now=NOW)
    sig = {f.key: f for f in p.findings}["signatures"]
    assert sig.severity == "warning" and "19 días" in sig.title
    print("PASS: test_stale_signatures_are_flagged")


def test_perfect_machine_scores_100():
    perfect_defender = dict(LAPTOP_DEFENDER, FullScanAge=3,
                            FullScanEndTime=datetime(2026, 8, 18, tzinfo=timezone.utc))
    encrypted = [{"MountPoint": "C:", "VolumeStatus": "FullyEncrypted",
                  "EncryptionPercentage": 100, "ProtectionStatus": "On"}]
    p = analyse(perfect_defender, LAPTOP_FIREWALL, encrypted, LAPTOP_TPM, True, [], now=NOW)
    assert p.score == 100, f"una máquina bien configurada debe dar 100, dio {p.score}"
    assert p.problems == []
    print("PASS: test_perfect_machine_scores_100")


def test_every_problem_carries_a_remediation():
    p = analyse(dict(LAPTOP_DEFENDER, RealTimeProtectionEnabled=False, IsTamperProtected=False),
                [dict(LAPTOP_FIREWALL[0], Enabled=False)], DESKTOP_BITLOCKER,
                DESKTOP_TPM, False, DESKTOP_AV, now=NOW)
    for f in p.problems:
        assert f.remediation, f"el hallazgo '{f.key}' no dice cómo resolverlo"
    print(f"PASS: test_every_problem_carries_a_remediation ({len(p.problems)} hallazgos)")


def test_summary_wording_matches_severity():
    bad = analyse(dict(LAPTOP_DEFENDER, RealTimeProtectionEnabled=False),
                  LAPTOP_FIREWALL, LAPTOP_BITLOCKER, LAPTOP_TPM, True, [], now=NOW)
    assert "urgente" in summarise(bad)
    good_defender = dict(LAPTOP_DEFENDER, FullScanAge=2,
                         FullScanEndTime=datetime(2026, 8, 18, tzinfo=timezone.utc))
    good = analyse(good_defender, LAPTOP_FIREWALL,
                   [{"MountPoint": "C:", "ProtectionStatus": "On"}], LAPTOP_TPM, True, [], now=NOW)
    assert "buen estado" in summarise(good)
    print("PASS: test_summary_wording_matches_severity")


if __name__ == "__main__":
    test_powershell_date_format_is_parsed()
    test_nested_dates_are_normalised()
    test_single_object_is_wrapped_as_list()
    test_malformed_output_does_not_crash()
    test_laptop_real_posture()
    test_desktop_real_posture_is_worse_than_laptop()
    test_never_scanned_sentinel_is_not_read_as_days()
    test_notconfigured_inbound_is_not_a_finding()
    test_disabled_firewall_profile_is_critical()
    test_realtime_protection_off_is_the_worst_finding()
    test_stale_signatures_are_flagged()
    test_perfect_machine_scores_100()
    test_every_problem_carries_a_remediation()
    test_summary_wording_matches_severity()
    print("\nAll Windows Admin Center tests passed.")
