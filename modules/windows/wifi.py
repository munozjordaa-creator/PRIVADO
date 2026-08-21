r"""
Wi-Fi Command Center — design-doc functions 726-750.

Parsing `netsh wlan` output is messier than it looks, and every awkward
detail below comes from real captures on a Spanish Windows 11 machine:

* netsh writes in the OEM code page (cp850 here), so once the text reaches
  Python the accented labels arrive mangled: "Descripción" shows up as
  "Descripci+¦n" and "Señal" as "Se+¦al". Matching on the full accented
  label therefore fails on exactly the machines it was written for. Every
  key below is matched on an ASCII-safe prefix instead.
* Alignment is inconsistent: most lines pad the colon into a column
  ("Nombre                   : Wi-Fi") but some do not ("Canal: 100"), so
  splitting on a fixed column position breaks.
* Signal quality is reported as a percentage ("97%"), not dBm. Converting
  it to an approximate RSSI is useful but must be labelled as approximate.
* Some labels are prefixes of others. The interface block contains both
  "cifrado Akm conectado: [ akm = 00-0f-ac:02, ... ]" and the one that
  actually matters, "Cifrado : CCMP". A plain prefix match grabs the
  technical line first, so exact matches are resolved before prefixes.
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field


def _ascii_key(text: str) -> str:
    """Normalise a label so mangled accents stop mattering."""
    t = unicodedata.normalize("NFKD", text)
    t = "".join(c for c in t if ord(c) < 128)      # drop accents / mojibake bytes
    t = re.sub(r"[^a-zA-Z0-9 ]", "", t)
    return re.sub(r"\s+", " ", t).strip().lower()


# key -> ASCII-safe prefixes that identify it
FIELDS = {
    "interface": ["nombre", "name"],
    "adapter": ["descripci", "description"],
    "mac": ["direcci", "physical address"],
    "state": ["estado", "state"],
    "ssid": ["ssid"],
    "bssid": ["ap bssid", "bssid"],
    "band": ["banda", "band"],
    "channel": ["canal", "channel"],
    "radio": ["tipo de radio", "radio type"],
    "auth": ["autenticaci", "authentication"],
    "cipher": ["cifrado", "cipher"],
    "rx_mbps": ["velocidad de recepci", "receive rate"],
    "tx_mbps": ["velocidad de transmisi", "transmit rate"],
    "signal_percent": ["seal", "sennal", "seor", "signal"],
}


@dataclass
class WifiStatus:
    connected: bool = False
    ssid: str = ""
    bssid: str = ""
    band: str = ""
    channel: int | None = None
    radio: str = ""
    auth: str = ""
    cipher: str = ""
    signal_percent: int | None = None
    rx_mbps: int | None = None
    tx_mbps: int | None = None
    adapter: str = ""
    mac: str = ""
    raw: dict = field(default_factory=dict)

    @property
    def approx_rssi_dbm(self) -> int | None:
        """
        Windows reports quality 0-100. The conventional mapping is
        rssi = quality/2 - 100, which is an approximation, not a measurement.
        """
        if self.signal_percent is None:
            return None
        return int(self.signal_percent / 2) - 100

    @property
    def signal_label(self) -> str:
        q = self.signal_percent
        if q is None:
            return "desconocida"
        if q >= 80:
            return "excelente"
        if q >= 60:
            return "buena"
        if q >= 40:
            return "regular"
        return "débil"


def parse_interfaces(raw: str) -> WifiStatus:
    """Parse `netsh wlan show interfaces`."""
    status = WifiStatus()
    if not raw or "no hay" in raw.lower() or "is not running" in raw.lower():
        return status

    pairs: list[tuple[str, str]] = []
    for line in raw.splitlines():
        if ":" not in line:
            continue
        label, _, value = line.partition(":")
        key, value = _ascii_key(label), value.strip()
        if key and value:
            pairs.append((key, value))

    values: dict[str, str] = {}
    # Pass 1: exact label matches win. "Cifrado: CCMP" must beat
    # "cifrado Akm conectado: [ ... ]" regardless of which appears first.
    for field_name, prefixes in FIELDS.items():
        for key, value in pairs:
            if key in prefixes:
                values[field_name] = value
                break
    # Pass 2: prefixes, only for fields still missing.
    for field_name, prefixes in FIELDS.items():
        if field_name in values:
            continue
        for key, value in pairs:
            if any(key.startswith(p) for p in prefixes):
                values[field_name] = value
                break

    status.raw = values
    status.adapter = values.get("adapter", "")
    status.mac = values.get("mac", "")
    status.ssid = values.get("ssid", "")
    status.bssid = values.get("bssid", "")
    status.band = values.get("band", "")
    status.radio = values.get("radio", "")
    status.auth = values.get("auth", "")
    status.cipher = values.get("cipher", "")

    state = _ascii_key(values.get("state", ""))
    status.connected = state.startswith("conectado") or state.startswith("connected")

    for src, dst in (("channel", "channel"), ("rx_mbps", "rx_mbps"), ("tx_mbps", "tx_mbps")):
        m = re.search(r"\d+", values.get(src, ""))
        if m:
            setattr(status, dst, int(m.group()))

    m = re.search(r"(\d+)\s*%", values.get("signal_percent", ""))
    if m:
        status.signal_percent = int(m.group(1))

    return status


@dataclass
class WifiNetwork:
    ssid: str
    auth: str = ""
    cipher: str = ""
    bssids: list[dict] = field(default_factory=list)

    @property
    def best_signal(self) -> int:
        return max((b.get("signal", 0) for b in self.bssids), default=0)


def parse_networks(raw: str) -> list[WifiNetwork]:
    """Parse `netsh wlan show networks mode=bssid`."""
    networks: list[WifiNetwork] = []
    current: WifiNetwork | None = None
    current_bssid: dict | None = None

    for line in (raw or "").splitlines():
        if ":" not in line:
            continue
        label, _, value = line.partition(":")
        key = _ascii_key(label)
        value = value.strip()

        if key.startswith("ssid") and not key.startswith("ssid  bssid"):
            if current:
                if current_bssid:
                    current.bssids.append(current_bssid)
                    current_bssid = None
                networks.append(current)
            current = WifiNetwork(ssid=value or "(oculta)")
        elif current is None:
            continue
        elif key.startswith("bssid"):
            if current_bssid:
                current.bssids.append(current_bssid)
            current_bssid = {"bssid": value}
        elif key.startswith("autenticaci") or key.startswith("authentication"):
            current.auth = value
        elif (key.startswith("cifrado") or key.startswith("encryption")) and not current.cipher:
            current.cipher = value
        elif current_bssid is not None:
            if key.startswith("seal") or key.startswith("signal"):
                m = re.search(r"(\d+)", value)
                if m:
                    current_bssid["signal"] = int(m.group(1))
            elif key.startswith("canal") or key.startswith("channel"):
                m = re.search(r"(\d+)", value)
                if m:
                    current_bssid["channel"] = int(m.group(1))
            elif key.startswith("tipo de radio") or key.startswith("radio type"):
                current_bssid["radio"] = value
            elif key.startswith("banda") or key.startswith("band"):
                current_bssid["band"] = value

    if current:
        if current_bssid:
            current.bssids.append(current_bssid)
        networks.append(current)
    return networks


def channel_congestion(networks: list[WifiNetwork]) -> dict:
    """
    Func 743-744: how crowded each channel is, and which one is quietest.
    Only counts channels actually seen, so the advice reflects your street
    rather than a textbook.
    """
    counts: dict[int, int] = {}
    for n in networks:
        for b in n.bssids:
            ch = b.get("channel")
            if ch:
                counts[ch] = counts.get(ch, 0) + 1

    def band_of(ch: int) -> str:
        return "2.4 GHz" if ch <= 14 else "5 GHz"

    by_band: dict[str, dict[int, int]] = {}
    for ch, c in counts.items():
        by_band.setdefault(band_of(ch), {})[ch] = c

    advice = {}
    for band, chans in by_band.items():
        if band == "2.4 GHz":
            candidates = [1, 6, 11]     # the only non-overlapping ones
        else:
            candidates = sorted(chans)
        quietest = min(candidates, key=lambda c: chans.get(c, 0))
        advice[band] = {"recommended_channel": quietest,
                        "networks_on_it": chans.get(quietest, 0)}

    return {"per_channel": dict(sorted(counts.items())), "by_band": by_band, "advice": advice}


def diagnose(status: WifiStatus, networks: list[WifiNetwork] | None = None) -> list[dict]:
    """Func 750: plain-language diagnosis of the current wireless link."""
    out: list[dict] = []
    if not status.connected:
        out.append({"severity": "warning", "text": "No hay conexión Wi-Fi activa."})
        return out

    if status.signal_percent is not None and status.signal_percent < 50:
        out.append({"severity": "warning",
                    "text": f"Señal {status.signal_label} ({status.signal_percent}%). "
                            "Acércate al punto de acceso o revisa obstáculos."})
    else:
        out.append({"severity": "ok",
                    "text": f"Señal {status.signal_label} ({status.signal_percent}%)."})

    auth = _ascii_key(status.auth)
    if "wpa3" in auth:
        out.append({"severity": "ok", "text": "Cifrado WPA3, lo más seguro disponible."})
    elif "wpa2" in auth:
        out.append({"severity": "info",
                    "text": "WPA2-Personal. Correcto hoy, pero WPA3 es preferible si tu router lo admite."})
    elif "wep" in auth or "abierta" in auth or "open" in auth:
        out.append({"severity": "critical",
                    "text": "Red abierta o con WEP: el tráfico es interceptable. Cámbiala ya."})

    if status.band and status.band.startswith("2"):
        out.append({"severity": "info",
                    "text": "Estás en 2.4 GHz: más alcance pero más lento y más saturado. "
                            "Si el router tiene 5 GHz y estás cerca, usa esa banda."})

    if networks:
        cong = channel_congestion(networks)
        mine = status.channel
        if mine and cong["per_channel"].get(mine, 0) > 3:
            band = "2.4 GHz" if mine <= 14 else "5 GHz"
            rec = cong["advice"].get(band, {}).get("recommended_channel")
            out.append({"severity": "warning",
                        "text": f"Tu canal ({mine}) lo comparten {cong['per_channel'][mine]} redes. "
                                f"El menos cargado de tu banda es el {rec}."})
    return out
