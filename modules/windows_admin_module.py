"""
Windows Administration Center module — design-doc functions 576-600.

Read-only by design: every action here inspects, none of them changes a
setting.  0.7.6 hardens the Windows integration against the exact failure
patterns seen on the MSI laptop: enum values that serialise differently,
TPM cmdlets that occasionally return no useful data, and one optional
security source failing without taking the whole posture report down.
"""
from __future__ import annotations

from modules.base import ActionResult, JarvisModule
from modules.windows.psrunner import (PowerShellUnavailable, as_list, is_elevated,
                                      is_windows, run_ps, run_ps_batch)
from modules.windows.security_posture import analyse, summarise

# Expressions without their own ConvertTo-Json, so they can be batched into a
# single PowerShell process.  Primary and CIM/WMI fallbacks are collected in
# the same process: a missing administrative privilege may hide one provider
# without erasing the evidence returned by another.
ENCRYPTION_BATCH = {
    "bitlocker": "Get-BitLockerVolume -ErrorAction Stop | ForEach-Object { "
                 "[pscustomobject]@{MountPoint=[string]$_.MountPoint;"
                 "VolumeStatus=[string]$_.VolumeStatus;"
                 "EncryptionPercentage=[int]$_.EncryptionPercentage;"
                 "ProtectionStatus=[string]$_.ProtectionStatus} }",
    "bitlocker_cim": "Get-CimInstance -Namespace root/CIMV2/Security/MicrosoftVolumeEncryption "
                     "-ClassName Win32_EncryptableVolume -ErrorAction Stop | ForEach-Object { "
                     "$p=Invoke-CimMethod -InputObject $_ -MethodName GetProtectionStatus "
                     "-ErrorAction Stop; $c=Invoke-CimMethod -InputObject $_ "
                     "-MethodName GetConversionStatus -ErrorAction Stop; "
                     "$vs=switch([int]$c.ConversionStatus){0{'FullyDecrypted'}1{'FullyEncrypted'}"
                     "2{'EncryptionInProgress'}3{'DecryptionInProgress'}default{'Unknown'}}; "
                     "[pscustomobject]@{MountPoint=[string]$_.DriveLetter;VolumeStatus=$vs;"
                     "EncryptionPercentage=[int]$c.EncryptionPercentage;"
                     "ProtectionStatus=$(if([int]$p.ProtectionStatus -eq 1){'On'}else{'Off'})} }",
    "tpm": "$t=Get-Tpm -ErrorAction Stop; [pscustomobject]@{"
           "TpmPresent=[bool]$t.TpmPresent;TpmReady=[bool]$t.TpmReady;"
           "TpmEnabled=[bool]$t.TpmEnabled;ManufacturerVersion=[string]$t.ManufacturerVersion}",
    "tpm_cim": "$t=Get-CimInstance -Namespace root/CIMV2/Security/MicrosoftTpm "
               "-ClassName Win32_Tpm -ErrorAction Stop | Select-Object -First 1; "
               "if($null -ne $t){[pscustomobject]@{TpmPresent=$true;"
               "TpmReady=[bool]($t.IsEnabled_InitialValue -and $t.IsActivated_InitialValue);"
               "TpmEnabled=[bool]$t.IsEnabled_InitialValue;"
               "ManufacturerVersion=[string]$t.ManufacturerVersion}}",
    "secureboot": "[bool](Confirm-SecureBootUEFI -ErrorAction Stop)",
}

BATCH = {
    "defender": "Get-MpComputerStatus | Select-Object AMServiceEnabled,AntivirusEnabled,"
                "RealTimeProtectionEnabled,IsTamperProtected,AntivirusSignatureLastUpdated,"
                "AntivirusSignatureVersion,FullScanAge,FullScanEndTime,QuickScanEndTime",
    "firewall": "Get-NetFirewallProfile | Select-Object Name,Enabled,DefaultInboundAction,"
                "DefaultOutboundAction",
    **ENCRYPTION_BATCH,
    "av_products": "Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct "
                   "-ErrorAction SilentlyContinue | Select-Object displayName",
}

PS = {
    "defender": "Get-MpComputerStatus | Select-Object AMServiceEnabled,AntivirusEnabled,"
                "RealTimeProtectionEnabled,IsTamperProtected,AntivirusSignatureLastUpdated,"
                "AntivirusSignatureVersion,FullScanAge,FullScanEndTime,QuickScanEndTime,"
                "BehaviorMonitorEnabled,NISEnabled | ConvertTo-Json -Compress",
    "firewall": "Get-NetFirewallProfile | Select-Object Name,Enabled,DefaultInboundAction,"
                "DefaultOutboundAction,LogBlocked | ConvertTo-Json -Compress",
    # Cast enum-like fields to strings explicitly.  PowerShell/Storage module
    # versions do not all serialise ProtectionStatus the same way.
    "bitlocker": "$ErrorActionPreference='Stop'; Get-BitLockerVolume | ForEach-Object { "
                 "[pscustomobject]@{MountPoint=[string]$_.MountPoint;"
                 "VolumeStatus=[string]$_.VolumeStatus;"
                 "EncryptionPercentage=[int]$_.EncryptionPercentage;"
                 "ProtectionStatus=[string]$_.ProtectionStatus} } | ConvertTo-Json -Compress",
    "bitlocker_cim": "$ErrorActionPreference='Stop'; "
                     "Get-CimInstance -Namespace root/CIMV2/Security/MicrosoftVolumeEncryption "
                     "-ClassName Win32_EncryptableVolume | ForEach-Object { "
                     "$p=Invoke-CimMethod -InputObject $_ -MethodName GetProtectionStatus; "
                     "$c=Invoke-CimMethod -InputObject $_ -MethodName GetConversionStatus; "
                     "$vs=switch([int]$c.ConversionStatus){0{'FullyDecrypted'}1{'FullyEncrypted'}"
                     "2{'EncryptionInProgress'}3{'DecryptionInProgress'}default{'Unknown'}}; "
                     "[pscustomobject]@{MountPoint=[string]$_.DriveLetter;VolumeStatus=$vs;"
                     "EncryptionPercentage=[int]$c.EncryptionPercentage;"
                     "ProtectionStatus=$(if([int]$p.ProtectionStatus -eq 1){'On'}else{'Off'})} "
                     "} | ConvertTo-Json -Compress",
    # Explicit bool casts plus a WMI fallback prevent an unavailable Get-Tpm
    # call being misreported as "TPM absent".
    "tpm": "$ErrorActionPreference='Stop'; $t=Get-Tpm; "
           "[pscustomobject]@{TpmPresent=[bool]$t.TpmPresent;TpmReady=[bool]$t.TpmReady;"
           "TpmEnabled=[bool]$t.TpmEnabled;ManufacturerVersion=[string]$t.ManufacturerVersion} "
           "| ConvertTo-Json -Compress",
    "tpm_cim": "$ErrorActionPreference='Stop'; $t=Get-CimInstance -Namespace "
               "root/CIMV2/Security/MicrosoftTpm -ClassName Win32_Tpm -ErrorAction Stop "
               "| Select-Object -First 1; if($null -eq $t){'null'} else { "
               "[pscustomobject]@{TpmPresent=$true;"
               "TpmReady=[bool]($t.IsEnabled_InitialValue -and $t.IsActivated_InitialValue);"
               "TpmEnabled=[bool]$t.IsEnabled_InitialValue;"
               "ManufacturerVersion=[string]$t.ManufacturerVersion} | ConvertTo-Json -Compress }",
    "secureboot": "try { [bool](Confirm-SecureBootUEFI) | ConvertTo-Json -Compress } catch { 'null' }",
    "updates": "Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 15 "
               "HotFixID,Description,InstalledOn | ConvertTo-Json -Compress",
    "av_products": "Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct "
                   "-ErrorAction SilentlyContinue | Select-Object displayName | ConvertTo-Json -Compress",
    "defender_threats": "Get-MpThreatDetection -ErrorAction SilentlyContinue | "
                        "Select-Object -First 20 ThreatID,InitialDetectionTime,ThreatStatusID | ConvertTo-Json -Compress",
    "startup": "Get-CimInstance Win32_StartupCommand | Select-Object Name,Command,Location | ConvertTo-Json -Compress",
    "services": "Get-Service | Where-Object Status -eq 'Running' | "
                "Select-Object Name,DisplayName,StartType | ConvertTo-Json -Compress",
}


class WindowsAdminModule(JarvisModule):
    name = "windows_admin"
    version = "1.2.0"

    def register_actions(self) -> None:
        self.action("defender_status", "Estado de Windows Defender")(self.defender_status)
        self.action("firewall_status", "Estado de los perfiles de firewall")(self.firewall_status)
        self.action("encryption_status", "Estado de BitLocker, TPM y arranque seguro")(self.encryption_status)
        self.action("updates", "Últimas actualizaciones instaladas")(self.updates)
        self.action("threats", "Detecciones registradas por Defender")(self.threats)
        self.action("startup_apps", "Programas que arrancan con Windows")(self.startup_apps)
        self.action("security_posture", "Informe de seguridad con puntuación y recomendaciones")(self.security_posture)

    def _ps(self, key: str):
        return run_ps(PS[key])

    def _guard(self) -> ActionResult | None:
        if not is_windows():
            return ActionResult(False, "Este módulo solo funciona en Windows.")
        return None

    def _read_with_fallback(self, primary: str, fallback: str, expect_list: bool = False):
        """Return (data, source, error_notes), never turn an unknown datum into a false finding."""
        notes: list[str] = []
        for key in (primary, fallback):
            try:
                data = self._ps(key)
            except PowerShellUnavailable as exc:
                notes.append(f"{key}: {exc}")
                continue
            if expect_list:
                rows = as_list(data)
                if rows:
                    return rows, key, notes
            elif isinstance(data, dict) and data:
                return data, key, notes
            elif isinstance(data, bool):
                return data, key, notes
            notes.append(f"{key}: sin datos")
        return ([] if expect_list else None), None, notes

    def _read_bitlocker(self):
        return self._read_with_fallback("bitlocker", "bitlocker_cim", expect_list=True)

    def _read_tpm(self):
        """Cross-check a negative/ambiguous Get-Tpm result with Win32_Tpm.

        The MSI capture proves a TPM is present and ready.  A transient empty
        or negative primary result must not become a false security finding
        when the lower-level provider can still confirm the device.
        """
        notes: list[str] = []
        primary = None
        try:
            value = self._ps("tpm")
            if isinstance(value, dict) and value:
                primary = value
                if value.get("TpmPresent") is True and value.get("TpmReady") is True:
                    return value, "tpm", notes
            else:
                notes.append("tpm: sin datos")
        except PowerShellUnavailable as exc:
            notes.append(f"tpm: {exc}")

        try:
            fallback = self._ps("tpm_cim")
            if isinstance(fallback, dict) and fallback:
                if fallback.get("TpmPresent") is True or primary is None:
                    return fallback, "tpm_cim", notes
        except PowerShellUnavailable as exc:
            notes.append(f"tpm_cim: {exc}")

        return primary, "tpm" if primary else None, notes

    @staticmethod
    def _encryption_from_batch(raw: dict) -> dict:
        """Select trustworthy primary/fallback values from one batch result."""
        primary_bl = as_list(raw.get("bitlocker"))
        fallback_bl = as_list(raw.get("bitlocker_cim"))
        bitlocker = primary_bl or fallback_bl
        bitlocker_source = "bitlocker" if primary_bl else "bitlocker_cim" if fallback_bl else None

        def one(key: str):
            rows = as_list(raw.get(key))
            return rows[0] if rows else None

        primary_tpm = one("tpm")
        fallback_tpm = one("tpm_cim")
        if (isinstance(primary_tpm, dict)
                and primary_tpm.get("TpmPresent") is True
                and primary_tpm.get("TpmReady") is True):
            tpm, tpm_source = primary_tpm, "tpm"
        elif isinstance(fallback_tpm, dict) and (
                fallback_tpm.get("TpmPresent") is True or primary_tpm is None):
            tpm, tpm_source = fallback_tpm, "tpm_cim"
        else:
            tpm = primary_tpm if isinstance(primary_tpm, dict) else None
            tpm_source = "tpm" if tpm is not None else None

        secure_boot = one("secureboot")
        if not isinstance(secure_boot, bool):
            secure_boot = None

        unavailable = []
        if not bitlocker:
            unavailable.append("BitLocker")
        if tpm is None:
            unavailable.append("TPM")
        if secure_boot is None:
            unavailable.append("Secure Boot")

        return {
            "bitlocker": bitlocker,
            "tpm": tpm,
            "secureboot": secure_boot,
            "sources": {
                "bitlocker": bitlocker_source,
                "tpm": tpm_source,
                "secureboot": "secureboot" if secure_boot is not None else None,
            },
            "unavailable": unavailable,
        }

    def defender_status(self) -> ActionResult:
        err = self._guard()
        if err: return err
        try:
            d = self._ps("defender")
        except PowerShellUnavailable as exc:
            return ActionResult(False, f"No se pudo consultar Defender: {exc}")
        if not isinstance(d, dict) or not d:
            return ActionResult(False, "Defender no devolvió datos (¿lo sustituye otro antivirus?)")
        rt = "activa" if d.get("RealTimeProtectionEnabled") else "DESACTIVADA"
        return ActionResult(True, f"Defender: protección en tiempo real {rt}, "
                                  f"firmas {d.get('AntivirusSignatureVersion','?')}", d)

    def firewall_status(self) -> ActionResult:
        err = self._guard()
        if err: return err
        try:
            profiles = as_list(self._ps("firewall"))
        except PowerShellUnavailable as exc:
            return ActionResult(False, str(exc))
        off = [p.get("Name", "?") for p in profiles if isinstance(p, dict) and not p.get("Enabled")]
        msg = (f"Firewall activo en los {len(profiles)} perfiles" if not off
               else f"ATENCIÓN: perfiles desactivados: {', '.join(off)}")
        return ActionResult(not off, msg, profiles)

    def encryption_status(self) -> ActionResult:
        err = self._guard()
        if err: return err
        try:
            raw = run_ps_batch(ENCRYPTION_BATCH, timeout=40)
        except PowerShellUnavailable as exc:
            return ActionResult(False, f"No pude consultar el cifrado de Windows: {exc}")

        status = self._encryption_from_batch(raw)
        bitlocker = status["bitlocker"]
        tpm = status["tpm"]
        secure_boot = status["secureboot"]
        unavailable = status["unavailable"]
        elevated = is_elevated()

        # Reuse the posture analyser's tolerant enum handling by computing a
        # tiny posture and reading the bitlocker finding rather than duplicating
        # PowerShell enum assumptions here.
        tiny = analyse({}, [], bitlocker, tpm,
                       secure_boot if isinstance(secure_boot, bool) else None, [])
        bl_finding = next((f for f in tiny.findings if f.key == "bitlocker"), None)
        clear_text = bl_finding.title if bl_finding and bl_finding.severity == "warning" else "ninguno"
        if bitlocker:
            bl_text = (f"{len(bitlocker)} volumen(es); sin cifrar: "
                       f"{clear_text.replace('Discos sin cifrar: ', '')}")
        else:
            bl_text = "BitLocker: sin datos"

        if isinstance(tpm, dict):
            if tpm.get("TpmPresent") is True:
                tpm_text = "TPM: presente" + (" y preparado" if tpm.get("TpmReady") is True else ", no preparado")
            else:
                tpm_text = "TPM: no presente"
        else:
            tpm_text = "TPM: sin datos"

        sb_text = "sí" if secure_boot is True else "no" if secure_boot is False else "sin datos"
        msg = f"{bl_text}. {tpm_text}. Arranque seguro: {sb_text}."
        if unavailable:
            msg += " Lectura incompleta: " + ", ".join(unavailable) + "."
            if not elevated:
                msg += " Usa windows\\diagnostico_administrador.bat para una comprobación elevada de alcance mínimo."

        return ActionResult(not unavailable, msg, {
            "bitlocker": bitlocker,
            "tpm": tpm,
            "secureboot": secure_boot,
            "sources": status["sources"],
            "complete": not unavailable,
            "unavailable": unavailable,
            "elevated": elevated,
            "needs_admin_diagnostic": bool(unavailable and not elevated),
        })

    def updates(self) -> ActionResult:
        err = self._guard()
        if err: return err
        try:
            ups = as_list(self._ps("updates"))
        except PowerShellUnavailable as exc:
            return ActionResult(False, str(exc))
        if not ups:
            return ActionResult(True, "No hay actualizaciones registradas.", [])
        last = ups[0]
        when = last.get("InstalledOn")
        when_txt = when.strftime("%d/%m/%Y") if hasattr(when, "strftime") else str(when)
        return ActionResult(True, f"{len(ups)} actualizaciones; la última {last.get('HotFixID')} el {when_txt}", ups)

    def threats(self) -> ActionResult:
        err = self._guard()
        if err: return err
        try:
            t = as_list(self._ps("defender_threats"))
        except PowerShellUnavailable as exc:
            return ActionResult(False, str(exc))
        return ActionResult(True, "Sin detecciones registradas." if not t
                            else f"{len(t)} detección(es) registradas por Defender.", t)

    def startup_apps(self) -> ActionResult:
        err = self._guard()
        if err: return err
        try:
            apps = as_list(self._ps("startup"))
        except PowerShellUnavailable as exc:
            return ActionResult(False, str(exc))
        return ActionResult(True, f"{len(apps)} programas arrancan con Windows", apps)

    def security_posture(self) -> ActionResult:
        """
        Full Windows security report in ONE PowerShell process.

        This used to issue eleven separate calls. Each spawn costs 1-3 s on
        Windows, so the report alone could take half a minute and then get
        cut off by its own timeout — the queries were never the slow part,
        launching the interpreter eleven times was.
        """
        err = self._guard()
        if err:
            return err

        diagnostics: list[str] = []
        try:
            raw = run_ps_batch(BATCH, timeout=40)
        except PowerShellUnavailable as exc:
            return ActionResult(False, f"No se pudo consultar Windows: {exc}")

        def one(key):
            lst = as_list(raw.get(key))
            return lst[0] if lst else None

        defender = one("defender") or {}
        firewall = as_list(raw.get("firewall"))
        encryption = self._encryption_from_batch(raw)
        bitlocker = encryption["bitlocker"]
        tpm = encryption["tpm"]
        secure_boot = encryption["secureboot"]
        av = [a.get("displayName", "") for a in as_list(raw.get("av_products"))
              if "defender" not in str(a.get("displayName", "")).lower()]

        elevated = is_elevated()
        # Say which readings were refused rather than reporting them as absent.
        for item in encryption["unavailable"]:
            diagnostics.append(
                f"No pude leer {item}." +
                (" Usa el diagnóstico administrativo de alcance mínimo."
                 if not elevated else " El proveedor no devolvió datos aun con elevación."))

        posture = analyse(defender, firewall, bitlocker, tpm, secure_boot, av)
        message = summarise(posture)
        if diagnostics:
            message += " (" + " ".join(diagnostics) + ")"

        return ActionResult(
            posture.score >= 70,
            message,
            {
                "score": posture.score,
                "elevated": elevated,
                "diagnostics": diagnostics,
                "findings": [f.__dict__ for f in posture.findings],
                "problems": [f.__dict__ for f in posture.problems],
            },
        )
