"""
Synthetic telemetry generators — covers design-doc functions 176, 850-854
(generador de logs sintéticos, telemetría sintética, logs Windows/Linux,
alertas IDS, IOC ficticios claramente etiquetados).

SAFETY, and this is deliberate, not incidental:

* Nothing here executes, downloads, encrypts or deletes anything. Every
  "attack" is a line of text handed to the detection engine. The ransomware
  scenario in particular produces log entries describing mass file changes;
  it never touches a real file.
* Every fake indicator comes from a reserved, non-routable range so it can
  never point at a real victim or be mistaken for live threat intel:
  IPs from 192.0.2.0/24 and 198.51.100.0/24 (RFC 5737 documentation ranges),
  domains under example.com / .invalid (RFC 2606), and hashes prefixed with
  an explicit FAKE marker.
"""
from __future__ import annotations

import random
import time

from modules.soc.log_source import LogEvent

# --- clearly-fictional indicator pools -------------------------------------
FAKE_IPS = ["192.0.2.13", "192.0.2.77", "198.51.100.42", "198.51.100.9"]
FAKE_DOMAINS = ["updates.example.com", "cdn-node.example.invalid", "login-portal.example.com"]
FAKE_USERS = ["administrador", "svc_backup", "jdoe", "root"]


def fake_hash(seed: int) -> str:
    """Obviously-fake hash: real tooling will never match this."""
    return "FAKE" + f"{seed:060d}"


def _ev(msg: str, source: str, ts: float) -> LogEvent:
    return LogEvent(timestamp=ts, source=source, message=msg, raw=msg)


# --- generators, one per scenario shape -------------------------------------
def failed_logins(count: int, ip: str, user: str, start: float, spacing: float = 3.0) -> list[LogEvent]:
    """SSH-style repeated auth failures — feeds the real ssh_brute_force rule."""
    return [
        _ev(f"Failed password for {user} from {ip} port {40000 + i} ssh2", "sshd", start + i * spacing)
        for i in range(count)
    ]


def successful_login(ip: str, user: str, ts: float) -> list[LogEvent]:
    return [_ev(f"Accepted password for {user} from {ip} port 41000 ssh2", "sshd", ts)]


def sudo_usage(user: str, command: str, ts: float) -> list[LogEvent]:
    return [_ev(f"sudo: {user} : TTY=pts/0 ; PWD=/home/{user} ; USER=root ; COMMAND={command}", "sudo", ts)]


def new_user_created(name: str, ts: float) -> list[LogEvent]:
    return [_ev(f"useradd[2211]: new user: name={name}, UID=1050, GID=1050, home=/home/{name}", "useradd", ts)]


def mass_file_activity(count: int, start: float, action: str = "modified") -> list[LogEvent]:
    """
    Ransomware-shaped telemetry. Produces log lines only — no file on the
    machine is read, written, renamed or encrypted by this function.
    """
    return [
        _ev(f"FileIntegrity: {action} C:\\Users\\lab\\Documentos\\informe_{i:03d}.docx.locked", "fim", start + i * 0.4)
        for i in range(count)
    ]


def dns_anomaly(domain: str, count: int, start: float) -> list[LogEvent]:
    return [
        _ev(f"query[A] {i:04x}.{domain} from 192.0.2.13", "dnsmasq", start + i * 2.0)
        for i in range(count)
    ]


def web_server_probe(ip: str, start: float) -> list[LogEvent]:
    paths = ["/admin", "/.env", "/wp-login.php", "/phpmyadmin", "/../../etc/passwd"]
    return [
        _ev(f'{ip} - - "GET {p} HTTP/1.1" 404 162 "-" "curl/8.0"', "nginx", start + i * 1.5)
        for i, p in enumerate(paths)
    ]


def ids_alert(signature: str, ip: str, ts: float) -> list[LogEvent]:
    return [_ev(f"[IDS] {signature} src={ip} dst=192.0.2.1 (escenario de laboratorio)", "ids", ts)]


def phishing_click(user: str, domain: str, ts: float) -> list[LogEvent]:
    return [_ev(f"proxy: user={user} allowed url=https://{domain}/login category=uncategorized", "proxy", ts)]


def background_noise(count: int, start: float) -> list[LogEvent]:
    """Benign traffic so exercises aren't trivially obvious."""
    out = []
    rnd = random.Random(1234)
    for i in range(count):
        pick = rnd.choice([
            "CRON[1122]: (root) CMD (/usr/bin/updatedb)",
            "systemd[1]: Started Daily apt download activities.",
            "kernel: [UFW ALLOW] IN=eth0 SRC=192.0.2.200 DST=192.0.2.1 PROTO=TCP DPT=443",
            "sshd: Accepted publickey for lab from 192.0.2.50 port 39000 ssh2",
        ])
        out.append(_ev(pick, "system", start + i * 1.1))
    return out
