"""
Hardware Center and Energy — design-doc functions 951-970 and 971-985.

Calibrated against two real machines (an MSI laptop and an ASUS desktop),
which is where these came from:

* NVMe drives report Temperature and Wear but leave PowerOnHours,
  ReadErrorsTotal and WriteErrorsTotal as null. Code that assumes those
  numbers exist crashes on exactly the drives most people now have.
* `Win32_ComputerSystem.Model` is frequently a placeholder the manufacturer
  never filled in ("Please change product name", "System Product Name"),
  so it must not be shown to the user as the machine's model.
* `Win32_Battery.EstimatedRunTime` returns 71582788 (0x04444444) when the
  laptop is plugged in — a sentinel meaning "not discharging", not a real
  estimate of 136 years.
* A desktop has no battery at all, so every energy path must tolerate the
  section being absent rather than treating it as an error.
"""
from __future__ import annotations

from dataclasses import dataclass

BATTERY_NO_ESTIMATE = 71582788      # 0x04444444: charging / on AC

PLACEHOLDER_MODELS = {
    "please change product name", "system product name", "to be filled by o.e.m.",
    "default string", "not applicable", "system name",
}

# Win32_Battery.BatteryStatus
BATTERY_STATUS = {
    1: ("Descargando", "info"),
    2: ("Conectada a la corriente", "ok"),
    3: ("Cargada por completo", "ok"),
    4: ("Baja", "warning"),
    5: ("Crítica", "critical"),
    6: ("Cargando", "ok"),
    7: ("Cargando (batería alta)", "ok"),
    8: ("Cargando (batería baja)", "info"),
    9: ("Cargando (batería crítica)", "warning"),
    10: ("Sin definir", "info"),
    11: ("Parcialmente cargada", "info"),
}


def clean_model(manufacturer: str | None, model: str | None) -> str:
    """Hide the placeholder model strings OEMs leave behind."""
    manufacturer = (manufacturer or "").strip()
    model = (model or "").strip()
    if model.lower() in PLACEHOLDER_MODELS or not model:
        return manufacturer or "Equipo desconocido"
    return f"{manufacturer} {model}".strip()


def summarise_cpu(cpu: dict | None) -> str:
    if not cpu:
        return "CPU desconocida"
    name = str(cpu.get("Name", "")).strip()
    cores = cpu.get("NumberOfCores")
    threads = cpu.get("NumberOfLogicalProcessors")
    ghz = cpu.get("MaxClockSpeed")
    parts = [name]
    if cores and threads:
        parts.append(f"{cores} núcleos / {threads} hilos")
    if ghz:
        parts.append(f"{ghz/1000:.2f} GHz")
    return " · ".join(p for p in parts if p)


def summarise_memory(modules: list | None, total_bytes: int | None = None) -> dict:
    mods = modules or []
    total = sum(int(m.get("Capacity") or 0) for m in mods) or (total_bytes or 0)
    speeds = {m.get("Speed") for m in mods if m.get("Speed")}
    return {
        "total_gb": round(total / 1024**3, 1) if total else None,
        "modules": len(mods),
        "speeds_mhz": sorted(s for s in speeds if s),
        "mixed_speeds": len(speeds) > 1,
        "slots": [m.get("DeviceLocator") for m in mods],
    }


@dataclass
class DiskHealth:
    name: str
    media_type: str
    bus: str
    size_gb: float
    health: str
    temperature_c: int | None = None
    temperature_max_c: int | None = None
    wear_percent: int | None = None
    power_on_hours: int | None = None
    severity: str = "ok"
    notes: list[str] = None

    def __post_init__(self):
        if self.notes is None:
            self.notes = []


def _counter(value):
    """Normalise PowerShell counter sentinels: 0/empty max temperature is unknown."""
    if value in ("", "None", "null"):
        return None
    return value


def analyse_disks(disks: list | None, reliability: list | None) -> list[DiskHealth]:
    """Combine Get-PhysicalDisk with whatever reliability counters Windows exposes."""
    rel_by_id: dict[str, dict] = {}
    rel_by_name: dict[str, dict] = {}
    for r in (reliability or []):
        if not isinstance(r, dict):
            continue
        dev = r.get("DeviceId")
        if dev is not None:
            rel_by_id[str(dev)] = r
        name = str(r.get("FriendlyName") or "").strip().lower()
        if name:
            rel_by_name[name] = r

    out: list[DiskHealth] = []
    for i, d in enumerate(disks or []):
        if not isinstance(d, dict):
            continue
        name = str(d.get("FriendlyName", "?")).strip()
        rel = (rel_by_id.get(str(d.get("DeviceId", i)))
               or rel_by_id.get(str(i))
               or rel_by_name.get(name.lower())
               or {})
        size = float(d.get("Size") or 0) / 1024**3
        temp = _counter(rel.get("Temperature"))
        temp_max = _counter(rel.get("TemperatureMax"))
        wear = _counter(rel.get("Wear"))
        hours = _counter(rel.get("PowerOnHours"))
        # Several drivers use zero for "not supplied" on these optional fields.
        if temp_max == 0:
            temp_max = None
        dh = DiskHealth(
            name=name,
            media_type=str(d.get("MediaType", "?")),
            bus=str(d.get("BusType", "?")),
            size_gb=round(size, 1),
            health=str(d.get("HealthStatus", "?")),
            temperature_c=temp,
            temperature_max_c=temp_max,
            wear_percent=wear,
            power_on_hours=hours,
        )

        if dh.health.lower() not in ("healthy", "ok"):
            dh.severity = "critical"
            dh.notes.append(f"Windows reporta el disco como '{dh.health}'.")

        # Temperature is judged against the drive's own declared maximum when
        # it publishes one, rather than a fixed threshold that would be wrong
        # for both a spinning disk and an NVMe.
        if dh.temperature_c is not None and dh.temperature_max_c:
            ratio = dh.temperature_c / dh.temperature_max_c
            if ratio >= 0.9:
                dh.severity = "critical"
                dh.notes.append(f"Temperatura {dh.temperature_c}°C, muy cerca del máximo "
                                f"({dh.temperature_max_c}°C).")
            elif ratio >= 0.75:
                dh.severity = "warning" if dh.severity == "ok" else dh.severity
                dh.notes.append(f"Temperatura {dh.temperature_c}°C, alta para este disco.")

        if dh.wear_percent is not None and dh.wear_percent >= 80:
            dh.severity = "critical"
            dh.notes.append(f"Desgaste al {dh.wear_percent}%: prevé sustituirlo.")
        elif dh.wear_percent is not None and dh.wear_percent >= 50:
            dh.severity = "warning" if dh.severity == "ok" else dh.severity
            dh.notes.append(f"Desgaste al {dh.wear_percent}%.")

        if dh.power_on_hours is None and dh.bus.upper() == "NVME":
            dh.notes.append("Este NVMe no publica horas de encendido ni contadores de error.")

        out.append(dh)
    return out


def analyse_volumes(volumes: list | None) -> list[dict]:
    out = []
    for v in (volumes or []):
        size = float(v.get("Size") or 0)
        free = float(v.get("SizeRemaining") or 0)
        if size <= 0:
            continue
        pct_free = free / size * 100
        sev = "critical" if pct_free < 5 else "warning" if pct_free < 15 else "ok"
        out.append({
            "drive": v.get("DriveLetter"),
            "label": v.get("FileSystemLabel") or "",
            "filesystem": v.get("FileSystem") or "",
            "total_gb": round(size / 1024**3, 1),
            "free_gb": round(free / 1024**3, 1),
            "free_percent": round(pct_free, 1),
            "severity": sev,
            "health": v.get("HealthStatus"),
        })
    return out


def analyse_battery(battery: dict | None) -> dict:
    """Func 972-975. Returns present=False cleanly on a desktop."""
    if not battery:
        return {"present": False,
                "message": "Este equipo no tiene batería (sobremesa o portátil sin ella)."}

    status_code = battery.get("BatteryStatus")
    label, sev = BATTERY_STATUS.get(status_code, ("Desconocido", "info"))
    charge = battery.get("EstimatedChargeRemaining")

    runtime = battery.get("EstimatedRunTime")
    if runtime == BATTERY_NO_ESTIMATE or (isinstance(runtime, int) and runtime > 100000):
        runtime_min = None
        runtime_text = "sin estimación (conectado a la corriente)"
    elif isinstance(runtime, int):
        runtime_min = runtime
        runtime_text = f"{runtime // 60} h {runtime % 60} min restantes"
    else:
        runtime_min = None
        runtime_text = "sin estimación"

    if isinstance(charge, int):
        if charge < 10:
            sev = "critical"
        elif charge < 25 and status_code == 1:
            sev = "warning"

    return {
        "present": True,
        "name": battery.get("Name"),
        "charge_percent": charge,
        "status": label,
        "severity": sev,
        "runtime_minutes": runtime_min,
        "runtime_text": runtime_text,
        "design_voltage_mv": battery.get("DesignVoltage"),
        "message": f"Batería al {charge}% — {label.lower()}, {runtime_text}.",
    }


def hardware_summary(model: dict | None, cpu: dict | None, gpu: list | None,
                     memory: list | None, disks: list | None) -> str:
    name = clean_model((model or {}).get("Manufacturer"), (model or {}).get("Model"))
    mem = summarise_memory(memory, (model or {}).get("TotalPhysicalMemory"))
    gpus = [str(g.get("Name", "")).strip() for g in (gpu or [])]
    n_disks = len(disks or [])
    bits = [name, summarise_cpu(cpu)]
    if mem["total_gb"]:
        bits.append(f"{mem['total_gb']} GB RAM")
    if gpus:
        bits.append(gpus[0])
    if n_disks:
        bits.append(f"{n_disks} disco(s)")
    return " · ".join(bits)
