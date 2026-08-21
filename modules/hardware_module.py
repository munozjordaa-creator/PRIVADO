"""
Hardware Center, Wi-Fi Command Center and Energy — design-doc blocks 40, 50
and 51 (functions 726-750, 951-970, 971-985).

Read-only throughout: this module reports on the machine, it never changes
a power plan, a Wi-Fi profile or anything else.
"""
from __future__ import annotations

import subprocess
import time

from modules.base import ActionResult, JarvisModule
from modules.windows import hardware as hw
from modules.windows import wifi as wf
from modules.windows.psrunner import (PowerShellUnavailable, as_list, is_elevated,
                                      is_windows, run_ps, run_ps_batch)

# Batched expressions: one PowerShell process for the whole inventory instead
# of five, and one for disk health instead of two.
BATCH_INV = {
    "model": "Get-CimInstance Win32_ComputerSystem | Select-Object Manufacturer,Model,"
             "TotalPhysicalMemory,NumberOfProcessors",
    "bios": "Get-CimInstance Win32_BIOS | Select-Object Manufacturer,SMBIOSBIOSVersion,ReleaseDate",
    "cpu": "Get-CimInstance Win32_Processor | Select-Object Name,NumberOfCores,"
           "NumberOfLogicalProcessors,MaxClockSpeed,CurrentClockSpeed,LoadPercentage",
    "gpu": "Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion,"
           "CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate",
    "memory": "Get-CimInstance Win32_PhysicalMemory | Select-Object Manufacturer,Capacity,Speed,"
              "DeviceLocator,PartNumber",
    "disks": "Get-PhysicalDisk | Select-Object FriendlyName,MediaType,BusType,Size,HealthStatus,"
             "OperationalStatus",
}

BATCH_DISK = {
    "disks": "Get-PhysicalDisk | Select-Object FriendlyName,MediaType,BusType,Size,HealthStatus,"
             "OperationalStatus",
    # Needs administrator. Without it Windows returns nothing at all rather
    # than an error, which is why a healthy NVMe used to look like a drive
    # with no temperature sensor.
    "reliability": "Get-PhysicalDisk | Get-StorageReliabilityCounter -ErrorAction SilentlyContinue | "
                   "Select-Object DeviceId,Temperature,TemperatureMax,Wear,ReadErrorsTotal,"
                   "WriteErrorsTotal,PowerOnHours",
}

PS = {
    "model": "Get-CimInstance Win32_ComputerSystem | Select-Object Manufacturer,Model,"
             "TotalPhysicalMemory,NumberOfProcessors | ConvertTo-Json",
    "bios": "Get-CimInstance Win32_BIOS | Select-Object Manufacturer,SMBIOSBIOSVersion,"
            "ReleaseDate | ConvertTo-Json",
    "cpu": "Get-CimInstance Win32_Processor | Select-Object Name,NumberOfCores,"
           "NumberOfLogicalProcessors,MaxClockSpeed,CurrentClockSpeed,LoadPercentage | ConvertTo-Json",
    "gpu": "Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion,"
           "CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate | ConvertTo-Json",
    "memory": "Get-CimInstance Win32_PhysicalMemory | Select-Object Manufacturer,Capacity,Speed,"
              "DeviceLocator,PartNumber | ConvertTo-Json",
    "disks": "Get-PhysicalDisk | Select-Object FriendlyName,MediaType,BusType,Size,HealthStatus,"
             "OperationalStatus | ConvertTo-Json",
    # Reliability counters are useful but less reliable than Get-PhysicalDisk itself:
    # on some Windows 11/NVMe combinations the pipeline throws even though the
    # disk is perfectly readable.  Keep the physical-disk query independent and
    # use two counter strategies before gracefully degrading to basic health.
    "reliability": "$ErrorActionPreference='Stop'; Get-PhysicalDisk | ForEach-Object { "
                   "$d=$_; try { $r=$d | Get-StorageReliabilityCounter -ErrorAction Stop; "
                   "[pscustomobject]@{DeviceId=[string]$d.DeviceId;FriendlyName=[string]$d.FriendlyName;"
                   "Temperature=$r.Temperature;TemperatureMax=$r.TemperatureMax;Wear=$r.Wear;"
                   "ReadErrorsTotal=$r.ReadErrorsTotal;WriteErrorsTotal=$r.WriteErrorsTotal;"
                   "PowerOnHours=$r.PowerOnHours;Error=$null} } catch { "
                   "[pscustomobject]@{DeviceId=[string]$d.DeviceId;FriendlyName=[string]$d.FriendlyName;"
                   "Temperature=$null;TemperatureMax=$null;Wear=$null;ReadErrorsTotal=$null;"
                   "WriteErrorsTotal=$null;PowerOnHours=$null;Error=$_.Exception.Message} } "
                   "} | ConvertTo-Json -Depth 3 -Compress",
    "reliability_cim": "$ErrorActionPreference='Stop'; Get-CimInstance -Namespace "
                       "root/Microsoft/Windows/Storage -ClassName MSFT_StorageReliabilityCounter "
                       "-ErrorAction Stop | Select-Object DeviceId,Temperature,TemperatureMax,Wear,"
                       "ReadErrorsTotal,WriteErrorsTotal,PowerOnHours | ConvertTo-Json -Compress",
    "volumes": "Get-Volume | Where-Object DriveLetter | Select-Object DriveLetter,FileSystemLabel,"
               "FileSystem,HealthStatus,SizeRemaining,Size | ConvertTo-Json",
    "battery": "Get-CimInstance Win32_Battery | Select-Object Name,EstimatedChargeRemaining,"
               "BatteryStatus,DesignVoltage,EstimatedRunTime | ConvertTo-Json",
}


class HardwareModule(JarvisModule):
    name = "hardware"
    version = "1.0.0"

    def register_actions(self) -> None:
        self.action("inventory", "Inventario de hardware del equipo")(self.inventory)
        self.action("disk_health", "Salud, temperatura y desgaste de los discos")(self.disk_health)
        self.action("storage", "Espacio libre por volumen")(self.storage)
        self.action("battery", "Estado y salud de la batería")(self.battery)
        self.action("wifi_status", "Estado de la conexión Wi-Fi actual")(self.wifi_status)
        self.action("wifi_scan", "Redes Wi-Fi visibles y saturación de canales")(self.wifi_scan)
        self.action("wifi_diagnose", "Diagnóstico de la conexión inalámbrica")(self.wifi_diagnose)

    def _guard(self) -> ActionResult | None:
        if not is_windows():
            return ActionResult(False, "Este módulo solo funciona en Windows.")
        return None

    def _netsh(self, *args: str) -> str:
        """netsh writes in the OEM code page; decode leniently, never crash."""
        try:
            out = subprocess.run(["netsh", *args], capture_output=True, timeout=35)
        except (FileNotFoundError, subprocess.TimeoutExpired):
            return ""
        for enc in ("cp850", "cp1252", "utf-8"):
            try:
                return out.stdout.decode(enc)
            except UnicodeDecodeError:
                continue
        return out.stdout.decode("latin-1", errors="replace")

    @staticmethod
    def _merge_wifi_networks(*groups: list[wf.WifiNetwork]) -> list[wf.WifiNetwork]:
        """Merge repeated netsh snapshots by SSID/BSSID instead of trusting one cached scan."""
        merged: dict[str, wf.WifiNetwork] = {}
        for group in groups:
            for net in group:
                key = net.ssid or "(oculta)"
                dst = merged.setdefault(key, wf.WifiNetwork(key, net.auth, net.cipher, []))
                if net.auth:
                    dst.auth = net.auth
                if net.cipher:
                    dst.cipher = net.cipher
                seen = {b.get("bssid") for b in dst.bssids if b.get("bssid")}
                for b in net.bssids:
                    ident = b.get("bssid")
                    if ident and ident in seen:
                        # Keep the freshest/richest observation.
                        for old in dst.bssids:
                            if old.get("bssid") == ident:
                                old.update({k: v for k, v in b.items() if v not in (None, "")})
                                break
                    else:
                        dst.bssids.append(dict(b))
                        if ident:
                            seen.add(ident)
        return list(merged.values())

    def _wifi_network_snapshot(self) -> list[wf.WifiNetwork]:
        """Take two short snapshots when the first looks suspiciously sparse."""
        first = wf.parse_networks(self._netsh("wlan", "show", "networks", "mode=bssid"))
        if len(first) > 1:
            return first
        # Windows sometimes returns only the associated hotspot while its WLAN
        # scan cache is warming.  One retry made the MSI result stable (1 -> 7).
        time.sleep(0.8)
        second = wf.parse_networks(self._netsh("wlan", "show", "networks", "mode=bssid"))
        return self._merge_wifi_networks(first, second)

    # ---- hardware -----------------------------------------------------------
    def inventory(self) -> ActionResult:
        err = self._guard()
        if err:
            return err
        try:
            raw = run_ps_batch(BATCH_INV, timeout=40)
        except PowerShellUnavailable as exc:
            return ActionResult(False, f"No se pudo consultar el hardware: {exc}")

        def one(key):
            lst = as_list(raw.get(key))
            return lst[0] if lst else None

        model, cpu = one("model"), one("cpu")
        gpu, memory, disks = as_list(raw.get("gpu")), as_list(raw.get("memory")), as_list(raw.get("disks"))

        summary = hw.hardware_summary(model, cpu, gpu, memory, disks)
        mem = hw.summarise_memory(memory, (model or {}).get("TotalPhysicalMemory"))
        payload = {
            "summary": summary,
            "model": hw.clean_model((model or {}).get("Manufacturer"), (model or {}).get("Model")),
            "cpu": hw.summarise_cpu(cpu),
            "memory": mem,
            "gpu": [g.get("Name") for g in gpu],
            "bios": one("bios"),
            "disks": [d.get("FriendlyName") for d in disks],
        }
        if mem.get("mixed_speeds"):
            payload["warning"] = ("Los módulos de RAM no van a la misma velocidad; "
                                  "todos funcionarán al más lento.")
        return ActionResult(True, summary, payload)

    def disk_health(self) -> ActionResult:
        err = self._guard()
        if err:
            return err
        try:
            raw = run_ps_batch(BATCH_DISK, timeout=40)
        except PowerShellUnavailable as exc:
            return ActionResult(False, str(exc))

        disks = as_list(raw.get("disks"))
        rel = as_list(raw.get("reliability"))
        health = hw.analyse_disks(disks, rel)
        elevated = is_elevated()

        problems = [d for d in health if d.severity != "ok"]
        temps = [d.temperature_c for d in health if d.temperature_c is not None]

        if problems:
            msg = f"{len(problems)} de {len(health)} discos requieren atención."
        elif temps:
            msg = f"{len(health)} disco(s) en buen estado, temperatura máx {max(temps)}°C."
        else:
            # Distinguish "the drive has no sensor" from "I was not allowed to
            # read it". Saying "no temperature available" when the real reason
            # is a missing privilege sends you looking for a hardware problem
            # that does not exist.
            msg = (f"{len(health)} disco(s) en buen estado. "
                   "Windows no publicó la temperatura ni el desgaste")
            if not elevated:
                msg += (": esos contadores solo se entregan a un proceso con permisos de "
                        "administrador. Ejecuta JARVIS como administrador para verlos.")
            else:
                msg += "; este disco no los expone."

        return ActionResult(not problems, msg,
                            {"disks": [d.__dict__ for d in health],
                             "elevated": elevated,
                             "counters_available": bool(rel),
                             # nombre que usan los tests de 0.7.4
                             "reliability_counters_available": bool(rel)})

    def storage(self) -> ActionResult:
        err = self._guard()
        if err: return err
        try:
            vols = hw.analyse_volumes(as_list(run_ps(PS["volumes"])))
        except PowerShellUnavailable as exc:
            return ActionResult(False, str(exc))
        low = [v for v in vols if v["severity"] != "ok"]
        msg = (f"{len(vols)} volúmenes; sin problemas de espacio." if not low
               else "Espacio bajo en: " + ", ".join(f"{v['drive']}: ({v['free_percent']}% libre)" for v in low))
        return ActionResult(not low, msg, vols)

    # ---- energy --------------------------------------------------------------
    def battery(self) -> ActionResult:
        err = self._guard()
        if err: return err
        try:
            b = run_ps(PS["battery"])
        except PowerShellUnavailable as exc:
            return ActionResult(False, str(exc))
        info = hw.analyse_battery(b if isinstance(b, dict) else (as_list(b) or [None])[0])
        return ActionResult(True, info["message"], info)

    # ---- wi-fi ----------------------------------------------------------------
    def wifi_status(self) -> ActionResult:
        err = self._guard()
        if err: return err
        st = wf.parse_interfaces(self._netsh("wlan", "show", "interfaces"))
        if not st.connected:
            return ActionResult(False, "No hay conexión Wi-Fi activa.", st.__dict__)
        msg = (f"Conectado a {st.ssid} en {st.band} (canal {st.channel}), "
               f"señal {st.signal_label} {st.signal_percent}%, {st.rx_mbps} Mbps")
        return ActionResult(True, msg, {**st.__dict__, "approx_rssi_dbm": st.approx_rssi_dbm,
                                        "signal_label": st.signal_label})

    def wifi_scan(self) -> ActionResult:
        """
        Visible networks and channel congestion.

        Windows throttles wireless scans to roughly one per minute and serves
        a cached snapshot in between. Scanning twice and merging therefore
        does not help — the second read returns the same cache. Rather than
        pretend otherwise, JARVIS reports what the snapshot contains and says
        when the result looks like a cached or partial scan, so a count of 1
        is not mistaken for a broken parser.
        """
        err = self._guard()
        if err:
            return err

        nets = wf.parse_networks(self._netsh("wlan", "show", "networks", "mode=bssid"))
        if not nets:
            return ActionResult(False, "No se detectaron redes. ¿Está el Wi-Fi encendido?", [])

        cong = wf.channel_congestion(nets)
        advice = "; ".join(f"{band}: canal {a['recommended_channel']}"
                           for band, a in cong["advice"].items())
        msg = f"{len(nets)} red(es) visibles. Canales menos cargados — {advice}"
        partial = len(nets) <= 1
        if partial:
            msg += (". Windows limita los escaneos a uno por minuto y devuelve el último "
                    "resultado en caché, así que esta lectura puede estar incompleta; "
                    "repítela en un minuto para una foto real del entorno.")

        return ActionResult(True, msg,
                            {"networks": [{"ssid": n.ssid, "auth": n.auth,
                                           "signal": n.best_signal, "bssids": n.bssids}
                                          for n in nets],
                             "congestion": cong,
                             "possibly_cached": partial})

    def wifi_diagnose(self) -> ActionResult:
        err = self._guard()
        if err: return err
        st = wf.parse_interfaces(self._netsh("wlan", "show", "interfaces"))
        nets = self._wifi_network_snapshot()
        findings = wf.diagnose(st, nets)
        worst = "critical" if any(f["severity"] == "critical" for f in findings) else \
                "warning" if any(f["severity"] == "warning" for f in findings) else "ok"
        return ActionResult(worst == "ok", findings[0]["text"] if findings else "Sin datos",
                            {"findings": findings, "worst": worst})
