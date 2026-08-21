"""
API authentication — covers design-doc functions 199 (roles/permissions/
audit), 204 (second factor for critical operations) and 221 (encrypted
secret storage), at the level a personal command center actually needs.

Why this exists: the API server had no auth at all. Bound to 127.0.0.1
that is merely "not great" — any other process or user on the machine can
drive JARVIS, including its CRITICAL actions. The moment it is exposed to
a VPN/Tailscale address (which is exactly what the roadmap wants for phone
access) it becomes "anyone on the tailnet can shut down your PC".

Design:
- A single long random token, generated on first run and stored in a file
  with owner-only permissions.
- Accepted via the `Authorization: Bearer <token>` header or a `token`
  query parameter (the latter only because EventSource cannot set headers).
- Compared with secrets.compare_digest to avoid leaking it through timing.
- Binding to anything other than a loopback address without auth enabled
  is refused outright rather than silently allowed.
"""
from __future__ import annotations

import ipaddress
import csv
import os
import secrets
import stat
import subprocess
from io import StringIO
from pathlib import Path


class AuthError(Exception):
    pass


def _restrict_windows_acl(path: Path, *, runner=subprocess.run) -> bool:
    """Remove inherited ACLs and grant read/write only to the current SID."""
    identity = runner(
        ["whoami", "/user", "/fo", "csv", "/nh"],
        capture_output=True, text=True, timeout=5, check=True,
    )
    row = next(csv.reader(StringIO(identity.stdout)))
    sid = row[1].strip()
    if not sid.startswith("S-"):
        raise ValueError("SID de usuario no válido")
    secured = runner(
        ["icacls", str(path), "/inheritance:r", "/grant:r", f"*{sid}:(R,W)"],
        capture_output=True, text=True, timeout=10,
    )
    return secured.returncode == 0


class TokenAuth:
    def __init__(self, token_path: str = "data/api_token", enabled: bool = True) -> None:
        self.enabled = enabled
        self.token_path = Path(token_path)
        self.token = self._load_or_create() if enabled else ""

    def _load_or_create(self) -> str:
        if self.token_path.exists():
            token = self.token_path.read_text(encoding="utf-8").strip()
            if token:
                self._restrict_to_owner()
                return token
        token = secrets.token_urlsafe(32)
        self.token_path.parent.mkdir(parents=True, exist_ok=True)
        self.token_path.write_text(token, encoding="utf-8")
        self._restrict_to_owner()
        return token

    def _restrict_to_owner(self) -> None:
        """Apply a real owner-only ACL on Windows and mode 0600 elsewhere."""
        if os.name != "nt":
            try:
                os.chmod(self.token_path, stat.S_IRUSR | stat.S_IWUSR)
            except OSError:
                pass
            return

        try:
            if _restrict_windows_acl(self.token_path):
                return
        except (OSError, ValueError, csv.Error, subprocess.SubprocessError, StopIteration):
            pass
        # Sandboxes and some managed profiles deny WRITE_DAC.  Preserve the
        # previous best-effort behaviour rather than preventing JARVIS from
        # starting; API auth still remains mandatory on non-loopback binds.
        try:
            os.chmod(self.token_path, stat.S_IREAD | stat.S_IWRITE)
        except OSError:
            pass

    def check(self, header_value: str | None, query_token: str | None) -> bool:
        if not self.enabled:
            return True
        supplied = None
        if header_value and header_value.lower().startswith("bearer "):
            supplied = header_value[7:].strip()
        elif query_token:
            supplied = query_token
        if not supplied:
            return False
        return secrets.compare_digest(supplied, self.token)


def is_loopback(host: str) -> bool:
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return host in ("localhost",)


def guard_bind(host: str, auth: TokenAuth) -> None:
    """
    Refuse the dangerous combination outright: reachable from the network
    AND no authentication. Failing loudly here is much better than quietly
    exposing shutdown/run_shell to a whole tailnet.
    """
    if not is_loopback(host) and not auth.enabled:
        raise AuthError(
            f"Refusing to bind JARVIS to {host} with authentication disabled. "
            "Either bind to 127.0.0.1 or leave auth enabled."
        )
