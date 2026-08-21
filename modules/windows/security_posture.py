"""
Windows security posture — design-doc functions 578-600 (Windows Update,
firewall, BitLocker, Secure Boot, TPM, Defender, hardening report, local
security score).

The checks and their weights were calibrated against real output captured
from two live Windows 11 Pro machines, which is why they handle things a
textbook version would miss:

* `FullScanAge` comes back as 4294967295 (uint32 max) when a full scan has
  never run — not 0, not null. Treating it as "a number of days" would say
  the machine was last scanned 11 million years ago instead of "never".
* `DefaultInboundAction` is usually "NotConfigured" rather than "Block";
  that is Windows falling back to its default of blocking, so it is not a
  finding on its own — only a disabled profile is.
* Both machines reported Defender enabled *and* a third-party AV present.
  Two real-time engines on one box is worth flagging, not celebrating.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone

NEVER_SCANNED = 4294967295  # uint32 max: Defender's "never" sentinel


def _as_bool(value) -> bool | None:
    """Coerce PowerShell bool/string/int output without treating 'False' as truthy."""
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    if isinstance(value, str):
        v = value.strip().lower()
        if v in ("true", "1", "yes", "si", "sí", "on", "enabled", "ready"):
            return True
        if v in ("false", "0", "no", "off", "disabled", "not ready"):
            return False
    return None


def _bitlocker_is_off(volume: dict) -> bool:
    """Handle enum strings, numeric enum values and explicit encryption percent."""
    raw = volume.get("ProtectionStatus")
    if isinstance(raw, str):
        v = raw.strip().lower()
        if v in ("off", "0", "false", "protectionoff"):
            return True
        if v in ("on", "1", "true", "protectionon"):
            return False
    if isinstance(raw, (int, float)):
        return int(raw) == 0
    # If the cmdlet omitted ProtectionStatus but explicitly says the volume is
    # fully decrypted, that is still enough to report it as unprotected.
    status = str(volume.get("VolumeStatus") or "").strip().lower()
    pct = volume.get("EncryptionPercentage")
    return status in ("fullydecrypted", "fully decrypted") or pct == 0


@dataclass
class Finding:
    key: str
    title: str
    severity: str          # "critical" | "warning" | "info" | "ok"
    detail: str
    remediation: str = ""
    weight: int = 0        # points subtracted from the posture score


@dataclass
class Posture:
    score: int
    findings: list[Finding] = field(default_factory=list)

    @property
    def problems(self) -> list[Finding]:
        return [f for f in self.findings if f.severity in ("critical", "warning")]


def _age_days(value, now: datetime | None = None) -> float | None:
    if not isinstance(value, datetime):
        return None
    now = now or datetime.now(timezone.utc)
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return (now - value).total_seconds() / 86400


def analyse(
    defender: dict | None,
    firewall: list | None,
    bitlocker: list | None,
    tpm: dict | None,
    secure_boot: bool | None,
    third_party_av: list[str] | None = None,
    now: datetime | None = None,
) -> Posture:
    f: list[Finding] = []
    score = 100
    d = defender or {}

    # --- Defender -----------------------------------------------------------
    if d:
        if not d.get("RealTimeProtectionEnabled", False):
            f.append(Finding("rtp", "Protección en tiempo real desactivada", "critical",
                             "Defender no está vigilando en tiempo real.",
                             "Actívala en Seguridad de Windows → Protección antivirus.", 30))
        else:
            f.append(Finding("rtp", "Protección en tiempo real activa", "ok", "Defender vigila en tiempo real."))

        if d.get("IsTamperProtected", False):
            f.append(Finding("tamper", "Protección contra manipulaciones activa", "ok",
                             "Ningún programa puede desactivar Defender por su cuenta."))
        else:
            f.append(Finding("tamper", "Protección contra manipulaciones desactivada", "warning",
                             "Un malware podría apagar Defender.",
                             "Actívala en Seguridad de Windows → Protección antivirus.", 10))

        full_age = d.get("FullScanAge")
        if full_age == NEVER_SCANNED or d.get("FullScanEndTime") in (None, "", []):
            f.append(Finding("fullscan", "Nunca se ha hecho un análisis completo", "warning",
                             "Solo se han ejecutado análisis rápidos, que no revisan todo el disco.",
                             "Ejecuta: Start-MpScan -ScanType FullScan", 10))
        elif isinstance(full_age, (int, float)) and full_age > 30:
            f.append(Finding("fullscan", f"Último análisis completo hace {int(full_age)} días", "warning",
                             "Conviene uno al menos cada mes.", "Start-MpScan -ScanType FullScan", 5))
        else:
            f.append(Finding("fullscan", "Análisis completo reciente", "ok", ""))

        sig_age = _age_days(d.get("AntivirusSignatureLastUpdated"), now)
        if sig_age is not None and sig_age > 3:
            f.append(Finding("signatures", f"Firmas antivirus de hace {int(sig_age)} días", "warning",
                             "Defender no reconocerá amenazas recientes.",
                             "Ejecuta: Update-MpSignature", 10))
        elif sig_age is not None:
            f.append(Finding("signatures", "Firmas antivirus al día", "ok", ""))
    else:
        f.append(Finding("defender", "No se pudo leer el estado de Defender", "warning",
                         "Puede que otro antivirus lo haya sustituido.", "", 5))

    # --- third-party AV coexistence ----------------------------------------
    for av in (third_party_av or []):
        f.append(Finding(f"av_{av.lower()}", f"Antivirus adicional detectado: {av}", "warning",
                         "Dos motores en tiempo real sobre el mismo equipo pueden estorbarse, "
                         "consumir recursos y generar falsos positivos cruzados.",
                         f"Decide cuál quieres como principal y desinstala el otro.", 8))

    # --- firewall ------------------------------------------------------------
    disabled = [p.get("Name", "?") for p in (firewall or []) if not p.get("Enabled", False)]
    if disabled:
        f.append(Finding("firewall", f"Perfiles de firewall desactivados: {', '.join(disabled)}", "critical",
                         "El equipo acepta conexiones sin filtrar en esos perfiles.",
                         "Set-NetFirewallProfile -Profile " + ",".join(disabled) + " -Enabled True", 25))
    elif firewall:
        f.append(Finding("firewall", f"Firewall activo en los {len(firewall)} perfiles", "ok", ""))

    # --- disk encryption -----------------------------------------------------
    unencrypted = [v.get("MountPoint", "?") for v in (bitlocker or [])
                   if isinstance(v, dict) and _bitlocker_is_off(v)]
    if unencrypted:
        tpm_ready = _as_bool((tpm or {}).get("TpmReady")) is True if isinstance(tpm, dict) else False
        extra = (" El equipo tiene TPM listo, así que puedes activarlo sin complicaciones."
                 if tpm_ready else "")
        f.append(Finding("bitlocker", f"Discos sin cifrar: {', '.join(unencrypted)}", "warning",
                         "Si alguien se lleva el equipo o el disco, puede leerlo todo." + extra,
                         "Activa BitLocker desde Panel de control → Cifrado de unidad BitLocker.", 15))
    elif bitlocker:
        f.append(Finding("bitlocker", "Todos los volúmenes cifrados", "ok", ""))

    # --- TPM / Secure Boot ---------------------------------------------------
    if isinstance(tpm, dict) and tpm:
        present = _as_bool(tpm.get("TpmPresent"))
        ready = _as_bool(tpm.get("TpmReady"))
        enabled = _as_bool(tpm.get("TpmEnabled"))
        if present is True and ready is True:
            version = str(tpm.get("ManufacturerVersion") or "?").replace("\x00", "").strip() or "?"
            f.append(Finding("tpm", f"TPM disponible ({version})", "ok", ""))
        elif present is False:
            f.append(Finding("tpm", "TPM no presente", "warning",
                             "Limita el cifrado de disco y algunas protecciones de Windows.", "", 8))
        elif ready is False or enabled is False:
            f.append(Finding("tpm", "TPM presente pero no preparado", "warning",
                             "Windows detecta el TPM pero no está listo para todas las protecciones.", "", 8))
        else:
            f.append(Finding("tpm_unknown", "No se pudo determinar el estado del TPM", "info",
                             "La consulta no devolvió valores concluyentes; no se penaliza la puntuación."))
    else:
        f.append(Finding("tpm_unknown", "No se pudo consultar el TPM", "info",
                         "El estado queda como desconocido; no se asume que el TPM esté ausente."))

    sb = _as_bool(secure_boot)
    if sb is False:
        f.append(Finding("secureboot", "Arranque seguro desactivado", "warning",
                         "El equipo puede arrancar cargadores no firmados; es la vía de los bootkits.",
                         "Actívalo en la BIOS/UEFI. Requiere que el disco esté en modo GPT/UEFI.", 12))
    elif sb is True:
        f.append(Finding("secureboot", "Arranque seguro activo", "ok", ""))
    else:
        f.append(Finding("secureboot_unknown", "No se pudo consultar Arranque seguro", "info",
                         "No se penaliza la puntuación cuando el dato no está disponible."))

    score -= sum(x.weight for x in f)
    return Posture(score=max(0, min(100, score)), findings=f)


def summarise(p: Posture) -> str:
    crit = sum(1 for x in p.findings if x.severity == "critical")
    warn = sum(1 for x in p.findings if x.severity == "warning")
    if crit:
        verdict = "necesita atención urgente"
    elif warn > 2:
        verdict = "mejorable"
    elif warn:
        verdict = "aceptable"
    else:
        verdict = "en buen estado"
    return (f"Puntuación de seguridad: {p.score}/100 — {verdict}. "
            f"{crit} problema(s) crítico(s), {warn} aviso(s).")
