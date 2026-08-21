"""
JARVIS local API server — covers design-doc functions 189-200 (backend for
the desktop app) and 194 (real-time graphics, via Server-Sent Events).

Deliberately stdlib-only (http.server): no FastAPI/uvicorn available in
this sandbox and no network to install them, but this is also a genuine
architectural choice — a personal, local-only command center doesn't need
an ASGI stack to serve JSON to a page on localhost.

Endpoints:
  GET  /api/modules              -> every module + its actions + permissions
  GET  /api/health                -> module health_report()
  POST /api/run                   -> {module, action, params} -> ActionResult
                                      (HIGH_RISK/CRITICAL returns a
                                      confirmation_required response instead
                                      of executing — see /api/confirm)
  POST /api/confirm               -> {token} -> executes a pending action
  GET  /api/audit_log?tail=50     -> last N audit log lines
  GET  /api/stream                -> Server-Sent Events: pushes
                                      system_monitor.full_snapshot every
                                      `interval` seconds (func 194)

Two-step confirmation instead of a blocking input() prompt: this matches
the OBSERVE -> ... -> APPROVE -> ACT design principle from the source
document, just expressed as an HTTP round-trip instead of a terminal
prompt, since a web UI can't block on stdin.
"""
from __future__ import annotations

import json
import re
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from api.auth import TokenAuth, guard_bind, is_loopback
from core.orchestrator import Orchestrator, PermissionDenied
from modules.base import PermissionLevel


_TOKEN_IN_URL = re.compile(r"([?&]token=)[^&\s]+", re.IGNORECASE)


def redact_url_tokens(value: str) -> str:
    """Never let bearer-equivalent query tokens reach console/access logs."""
    return _TOKEN_IN_URL.sub(r"\1***", str(value))


def _sanitise_params(params) -> dict:
    """
    Drop anything starting with "_" from caller-supplied parameters.

    Without this, a request could send {"params": {"_pre_approved": true}}
    and bypass the confirmation prompt entirely, because those keys are
    forwarded to Orchestrator.run as keyword arguments.
    """
    if not isinstance(params, dict):
        return {}
    return {k: v for k, v in params.items() if not str(k).startswith("_")}


class PendingConfirmations:
    """
    Pending approvals expire. Without a TTL, a confirmation nobody answered
    stays valid indefinitely: open the tab, walk away, and days later that
    token still authorises a CRITICAL action. Sixty seconds is enough for a
    human to read a dialog and decide.
    """

    TTL_SECONDS = 60.0

    def __init__(self, ttl: float | None = None) -> None:
        self._lock = threading.Lock()
        self._pending: dict[str, dict] = {}
        self.ttl = ttl if ttl is not None else self.TTL_SECONDS

    def create(self, module: str, action: str, params: dict) -> str:
        token = secrets.token_urlsafe(16)
        with self._lock:
            self._pending[token] = {"module": module, "action": action, "params": params, "ts": time.time()}
        return token

    def pop(self, token: str) -> dict | None:
        now = time.time()
        with self._lock:
            # sweep anything stale before answering, so abandoned approvals
            # cannot pile up
            for k in [k for k, v in self._pending.items() if now - v["ts"] > self.ttl]:
                del self._pending[k]
            entry = self._pending.pop(token, None)
        if entry and now - entry["ts"] > self.ttl:
            return None
        return entry


def build_handler(orchestrator: Orchestrator, static_dir: Path, auth: TokenAuth) -> type[BaseHTTPRequestHandler]:
    pending = PendingConfirmations()

    class Handler(BaseHTTPRequestHandler):
        server_version = "JarvisAPI/1.0"

        def log_message(self, fmt: str, *args) -> None:  # quieter + secret-safe logs
            safe_fmt = redact_url_tokens(fmt)
            safe_args = tuple(redact_url_tokens(a) if isinstance(a, str) else a for a in args)
            orchestrator.log.info("api: " + safe_fmt, *safe_args)

        def _send_json(self, status: int, payload) -> None:
            body = json.dumps(payload, default=str).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(body)

        def _read_json_body(self) -> dict:
            length = int(self.headers.get("Content-Length", 0))
            if length == 0:
                return {}
            return json.loads(self.rfile.read(length))

        # ---- auth -----------------------------------------------------------
        def _authorised(self, parsed) -> bool:
            query = parse_qs(parsed.query)
            return auth.check(self.headers.get("Authorization"),
                              (query.get("token") or [None])[0])

        def _deny_page(self) -> None:
            """A human opened the UI without a token: explain, don't just 401."""
            msg = (
                "<!doctype html><meta charset='utf-8'>"
                "<title>JARVIS — acceso</title>"
                "<style>body{background:#070b12;color:#dce7f2;font-family:ui-monospace,"
                "monospace;display:flex;align-items:center;justify-content:center;"
                "height:100vh;margin:0}div{max-width:44ch;line-height:1.7}"
                "b{color:#4fd8e4}code{color:#e0a63c}</style>"
                "<div><b>Falta el token de acceso.</b><br><br>"
                "Abre JARVIS con el lanzador (<code>JARVIS.bat</code>), que ya lo añade.<br><br>"
                "Para entrar desde otro dispositivo, ejecuta "
                "<code>windows\\mostrar_token.bat</code> y abre "
                "<code>http://este-equipo:8765/?token=EL_TOKEN</code>.</div>"
            ).encode("utf-8")
            self.send_response(401)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(msg)))
            self.end_headers()
            self.wfile.write(msg)

        def _deny(self) -> None:
            body = json.dumps({"error": "unauthorised"}).encode()
            self.send_response(401)
            self.send_header("WWW-Authenticate", 'Bearer realm="jarvis"')
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _client_is_local(self) -> bool:
            return is_loopback(self.client_address[0])

        # ---- routing -------------------------------------------------------
        def do_GET(self) -> None:  # noqa: N802 (stdlib naming convention)
            parsed = urlparse(self.path)
            if parsed.path.startswith("/api/") and not self._authorised(parsed):
                return self._deny()
            if parsed.path == "/api/modules":
                return self._handle_modules()
            if parsed.path == "/api/health":
                return self._handle_health()
            if parsed.path == "/api/audit_log":
                return self._handle_audit_log(parse_qs(parsed.query))
            if parsed.path == "/api/stream":
                return self._handle_stream(parse_qs(parsed.query))
            if parsed.path in ("/", "/index.html"):
                return self._serve_static("index.html")
            return self._send_json(404, {"error": "not found"})

        def do_POST(self) -> None:  # noqa: N802
            parsed = urlparse(self.path)
            if parsed.path.startswith("/api/") and not self._authorised(parsed):
                return self._deny()
            if parsed.path == "/api/run":
                return self._handle_run()
            if parsed.path == "/api/confirm":
                return self._handle_confirm()
            return self._send_json(404, {"error": "not found"})

        def do_OPTIONS(self) -> None:  # noqa: N802 - CORS preflight
            self.send_response(204)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.end_headers()

        # ---- handlers --------------------------------------------------------
        def _handle_modules(self) -> None:
            data = {}
            for name, module in orchestrator.modules.items():
                data[name] = [
                    {"name": a.name, "description": a.description, "permission": a.permission.value}
                    for a in module.list_actions()
                ]
            self._send_json(200, {"mode": orchestrator.mode.value, "modules": data})

        def _handle_health(self) -> None:
            report = orchestrator.health_report()
            self._send_json(200, {k: {"ok": v.ok, "message": v.message} for k, v in report.items()})

        def _handle_audit_log(self, query: dict) -> None:
            n = int(query.get("tail", ["50"])[0])
            lines = []
            if orchestrator.audit_log_path.exists():
                with orchestrator.audit_log_path.open() as f:
                    lines = f.readlines()[-n:]
            entries = [json.loads(line) for line in lines if line.strip()]
            self._send_json(200, entries)

        def _handle_run(self) -> None:
            body = self._read_json_body()
            module_name, action_name = body.get("module"), body.get("action")
            params = _sanitise_params(body.get("params", {}))

            module = orchestrator.modules.get(module_name)
            if module is None:
                return self._send_json(404, {"error": f"Unknown module: {module_name}"})
            action = module.get_action(action_name)
            if action is None:
                return self._send_json(404, {"error": f"Unknown action: {action_name}"})

            needs_confirmation = action.permission in (PermissionLevel.HIGH_RISK, PermissionLevel.CRITICAL)
            if orchestrator.mode.value == "advisor" and action.permission != PermissionLevel.READ_ONLY:
                needs_confirmation = True

            if needs_confirmation:
                token = pending.create(module_name, action_name, params)
                return self._send_json(
                    202,
                    {
                        "status": "confirmation_required",
                        "token": token,
                        "description": action.description,
                        "permission": action.permission.value,
                    },
                )

            result = orchestrator.run(module_name, action_name, **params)
            self._send_json(200, {"ok": result.ok, "message": result.message, "data": result.data})

        def _handle_confirm(self) -> None:
            body = self._read_json_body()
            entry = pending.pop(body.get("token", ""))
            if entry is None:
                return self._send_json(404, {
                    "error": "Confirmación desconocida o caducada. Vuelve a pedir la acción.",
                })

            try:
                # The pending entry was created by this server and its params
                # were already sanitised, so the approval applies to this one
                # call only and cannot leak into any later action.
                result = orchestrator.run(entry["module"], entry["action"],
                                          _pre_approved=True, **entry["params"])
                self._send_json(200, {"ok": result.ok, "message": result.message, "data": result.data})
            except PermissionDenied as exc:
                self._send_json(403, {"error": str(exc)})

        def _handle_stream(self, query: dict) -> None:
            interval = float(query.get("interval", ["2"])[0])
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            try:
                while True:
                    if "system_monitor" in orchestrator.modules:
                        result = orchestrator.run("system_monitor", "full_snapshot")
                        payload = json.dumps(result.data)
                        self.wfile.write(f"data: {payload}\n\n".encode("utf-8"))
                        self.wfile.flush()
                    time.sleep(interval)
            except (BrokenPipeError, ConnectionResetError):
                pass  # client disconnected

        def _serve_static(self, filename: str) -> None:
            file_path = static_dir / filename
            if not file_path.exists():
                return self._send_json(404, {"error": "UI not found"})

            # The page carries the token, so serving it is equivalent to
            # handing the token out: it must be authenticated like any API
            # call.
            #
            # This used to trust loopback instead, which quietly undid the
            # file permissions. The token file is owner-only so that no other
            # account on the machine can read it — and then a plain
            # GET http://127.0.0.1:8765/ from any local account returned that
            # same token inside the HTML. A locked drawer with the key taped
            # to the door.
            #
            # The launcher now opens the browser with ?token=..., and the page
            # scrubs it from the address bar once loaded.
            parsed = urlparse(self.path)
            if not self._authorised(parsed):
                return self._deny_page()

            html = file_path.read_text(encoding="utf-8")
            injected = f'<script>window.JARVIS_TOKEN={json.dumps(auth.token)};</script>'
            html = html.replace("<head>", "<head>\n" + injected, 1)
            body = html.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            # The first navigation may contain ?token=...; never allow a
            # referrer or cache to retain the token-bearing document.
            self.send_header("Cache-Control", "no-store")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("X-Frame-Options", "DENY")
            self.end_headers()
            self.wfile.write(body)

    return Handler


def run_api_server(
    orchestrator: Orchestrator,
    host: str = "127.0.0.1",
    port: int = 8765,
    auth: TokenAuth | None = None,
) -> ThreadingHTTPServer:
    auth = auth if auth is not None else TokenAuth()
    guard_bind(host, auth)   # refuses network-reachable + no auth
    static_dir = Path(__file__).resolve().parent.parent / "ui"
    handler_cls = build_handler(orchestrator, static_dir, auth)
    server = ThreadingHTTPServer((host, port), handler_cls)
    orchestrator.log.info("JARVIS API listening on http://%s:%s (auth %s)",
                          host, port, "activa" if auth.enabled else "DESACTIVADA")
    return server
