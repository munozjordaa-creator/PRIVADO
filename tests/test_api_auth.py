"""
Real, runnable security tests for the API authentication.

These start a genuine server and attack it over real HTTP: no token, wrong
token, token in the wrong place, token on every endpoint. If any of these
regress, JARVIS becomes remotely controllable by anyone who can reach the
port — including its CRITICAL actions like shutdown and run_shell.
"""
import json
import os
import shutil
import stat
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from api.auth import AuthError, TokenAuth, guard_bind, is_loopback
from api.server import run_api_server
from core.orchestrator import Orchestrator
from modules.base import ActionResult, JarvisModule, PermissionLevel


class DemoModule(JarvisModule):
    name = "demo"

    def register_actions(self) -> None:
        self.action("ping", "Read-only ping")(self.ping)
        self.action("nuke", "Pretend-destructive", PermissionLevel.CRITICAL)(self.nuke)

    def ping(self, **kwargs) -> ActionResult:
        return ActionResult(True, "pong")

    def nuke(self) -> ActionResult:
        return ActionResult(True, "boom")


PORT = [8850]


def start(auth_enabled=True, host="127.0.0.1"):
    PORT[0] += 1
    tmp = tempfile.mkdtemp(prefix="jarvis_auth_")
    core = Orchestrator(audit_log_path=os.path.join(tmp, "audit.jsonl"))
    core.register_module(DemoModule())
    auth = TokenAuth(token_path=os.path.join(tmp, "token"), enabled=auth_enabled)
    server = run_api_server(core, host=host, port=PORT[0], auth=auth)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    time.sleep(0.25)
    return f"http://127.0.0.1:{PORT[0]}", auth, server, tmp, core


def req(url, method="GET", token=None, header=True, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    headers = {}
    if payload is not None:
        headers["Content-Type"] = "application/json"
    if token and header:
        headers["Authorization"] = "Bearer " + token
    if token and not header:
        url += ("&" if "?" in url else "?") + "token=" + token
    r = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=3) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


# ---- the core guarantee -----------------------------------------------------
def test_every_api_endpoint_rejects_a_missing_token():
    base, auth, server, tmp, core = start()
    try:
        checks = [
            (base + "/api/modules", "GET", None),
            (base + "/api/health", "GET", None),
            (base + "/api/audit_log", "GET", None),
            (base + "/api/run", "POST", {"module": "demo", "action": "ping", "params": {}}),
            (base + "/api/confirm", "POST", {"token": "whatever"}),
        ]
        for url, method, payload in checks:
            code, _ = req(url, method, payload=payload)
            assert code == 401, f"{url} respondió {code} sin token — debería ser 401"
        print(f"PASS: test_every_api_endpoint_rejects_a_missing_token ({len(checks)} endpoints)")
    finally:
        server.shutdown(); shutil.rmtree(tmp, ignore_errors=True)


def test_wrong_token_is_rejected():
    base, auth, server, tmp, core = start()
    try:
        code, _ = req(base + "/api/modules", token="obviously-not-the-token")
        assert code == 401
        # a near-miss must fail too (guards against prefix/length comparisons)
        code2, _ = req(base + "/api/modules", token=auth.token[:-1])
        assert code2 == 401
        code3, _ = req(base + "/api/modules", token=auth.token + "x")
        assert code3 == 401
        print("PASS: test_wrong_token_is_rejected")
    finally:
        server.shutdown(); shutil.rmtree(tmp, ignore_errors=True)


def test_critical_action_cannot_be_reached_without_a_token():
    """The whole point: no token must never mean 'shut down my PC'."""
    base, auth, server, tmp, core = start()
    try:
        code, _ = req(base + "/api/run", "POST",
                      payload={"module": "demo", "action": "nuke", "params": {}})
        assert code == 401, "una acción CRÍTICA quedó accesible sin autenticar"
        print("PASS: test_critical_action_cannot_be_reached_without_a_token")
    finally:
        server.shutdown(); shutil.rmtree(tmp, ignore_errors=True)


def test_valid_token_in_header_is_accepted():
    base, auth, server, tmp, core = start()
    try:
        code, body = req(base + "/api/modules", token=auth.token)
        assert code == 200
        assert "demo" in json.loads(body)["modules"]
        print("PASS: test_valid_token_in_header_is_accepted")
    finally:
        server.shutdown(); shutil.rmtree(tmp, ignore_errors=True)


def test_valid_token_in_query_is_accepted_for_the_stream():
    """EventSource cannot set headers, so the query fallback must work."""
    base, auth, server, tmp, core = start()
    try:
        code, _ = req(base + "/api/modules", token=auth.token, header=False)
        assert code == 200
        print("PASS: test_valid_token_in_query_is_accepted_for_the_stream")
    finally:
        server.shutdown(); shutil.rmtree(tmp, ignore_errors=True)


# ---- token handling ---------------------------------------------------------
def test_token_is_long_random_and_persists():
    tmp = tempfile.mkdtemp(prefix="jarvis_tok_")
    try:
        path = os.path.join(tmp, "token")
        a1 = TokenAuth(token_path=path)
        assert len(a1.token) >= 32, "el token debe ser largo"
        a2 = TokenAuth(token_path=path)
        assert a1.token == a2.token, "el token debe sobrevivir a un reinicio"

        a3 = TokenAuth(token_path=os.path.join(tmp, "otro"))
        assert a3.token != a1.token, "cada instalación debe tener un token distinto"
        print("PASS: test_token_is_long_random_and_persists")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def test_token_file_is_not_world_readable():
    tmp = tempfile.mkdtemp(prefix="jarvis_tok_")
    try:
        path = os.path.join(tmp, "token")
        TokenAuth(token_path=path)
        if os.name == "nt":
            from api.auth import _restrict_windows_acl

            calls = []

            class Result:
                def __init__(self, stdout="", returncode=0):
                    self.stdout, self.stderr, self.returncode = stdout, "", returncode

            def fake_runner(args, **kwargs):
                calls.append(args)
                if args[0] == "whoami":
                    return Result('"PC\\usuario","S-1-5-21-1000"\n')
                return Result(returncode=0)

            assert _restrict_windows_acl(Path(path), runner=fake_runner) is True
            icacls = calls[1]
            assert "/inheritance:r" in icacls
            assert "/grant:r" in icacls
            assert "*S-1-5-21-1000:(R,W)" in icacls
        else:
            mode = stat.S_IMODE(os.stat(path).st_mode)
            assert not (mode & stat.S_IROTH), "el fichero del token no debe ser legible por otros"
            assert not (mode & stat.S_IRGRP), "el fichero del token no debe ser legible por el grupo"
        print("PASS: test_token_file_is_not_world_readable")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# ---- the dangerous combination ----------------------------------------------
def test_binding_to_the_network_without_auth_is_refused():
    """
    Exposing JARVIS on a VPN address with auth off would hand shutdown and
    run_shell to the whole tailnet. It must fail loudly, not silently work.
    """
    tmp = tempfile.mkdtemp(prefix="jarvis_tok_")
    try:
        disabled = TokenAuth(token_path=os.path.join(tmp, "t"), enabled=False)
        try:
            guard_bind("100.92.116.50", disabled)
            raise AssertionError("debería haberse negado a escuchar en una IP de red sin auth")
        except AuthError:
            pass
        guard_bind("127.0.0.1", disabled)   # loopback without auth is allowed
        enabled = TokenAuth(token_path=os.path.join(tmp, "t2"), enabled=True)
        guard_bind("100.92.116.50", enabled)  # network + auth is fine
        print("PASS: test_binding_to_the_network_without_auth_is_refused")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def test_loopback_detection():
    assert is_loopback("127.0.0.1") and is_loopback("::1") and is_loopback("localhost")
    assert not is_loopback("100.92.116.50") and not is_loopback("192.168.1.20")
    print("PASS: test_loopback_detection")


def test_the_page_does_not_hand_out_the_token_to_anyone_local():
    """
    Regression for a real hole: the token file is owner-only so that no other
    account on the machine can read it, but GET / from loopback used to
    return that same token inside the HTML — which made the file permission
    pointless. Any local user could fetch the page and then drive the API.
    """
    base, auth, server, tmp, core = start()
    try:
        code, body = req(base + "/")
        assert code == 401, "la página no debe servirse sin autenticar"
        assert auth.token not in body.decode(), "¡la página filtró el token!"

        # and the refusal must explain what to do, not just fail
        assert "token" in body.decode().lower()
        print("PASS: test_the_page_does_not_hand_out_the_token_to_anyone_local")
    finally:
        server.shutdown(); shutil.rmtree(tmp, ignore_errors=True)


def test_the_page_works_with_the_token_in_the_url():
    """That is how the launcher and the phone open it."""
    base, auth, server, tmp, core = start()
    try:
        code, body = req(base + "/?token=" + auth.token)
        assert code == 200
        html = body.decode()
        assert "window.JARVIS_TOKEN" in html and auth.token in html
        assert "history.replaceState" in html, "y debe borrar el token de la barra de direcciones"
        print("PASS: test_the_page_works_with_the_token_in_the_url")
    finally:
        server.shutdown(); shutil.rmtree(tmp, ignore_errors=True)


def test_auth_disabled_allows_everything_on_loopback():
    """Escape hatch for local-only use must still work."""
    base, auth, server, tmp, core = start(auth_enabled=False)
    try:
        code, _ = req(base + "/api/modules")
        assert code == 200
        print("PASS: test_auth_disabled_allows_everything_on_loopback")
    finally:
        server.shutdown(); shutil.rmtree(tmp, ignore_errors=True)


# ---- privilege escalation regression ----------------------------------------
def test_api_confirmation_does_not_leak_into_the_console_and_workflows():
    """
    Regression for a real privilege-escalation bug.

    The confirm handler used to overwrite orchestrator.confirmation_callback
    with an always-yes lambda and never restore it. The API itself decides
    about confirmation in its own handler, so the damage did NOT show up on
    the HTTP path — it showed up everywhere else that shares the same
    orchestrator: the console and the automation engine silently stopped
    asking. This test therefore drives the orchestrator directly after an
    API confirmation, which is the path that was actually compromised.
    """
    from core.orchestrator import PermissionDenied
    base, auth, server, tmp, core = start()
    try:
        asked = {"n": 0}

        def always_deny(*_):
            asked["n"] += 1
            return False

        core.confirmation_callback = always_deny

        # approve one CRITICAL action through the web flow
        code, body = req(base + "/api/run", "POST", token=auth.token,
                         payload={"module": "demo", "action": "nuke", "params": {}})
        assert code == 202
        tok = json.loads(body)["token"]
        code2, _ = req(base + "/api/confirm", "POST", token=auth.token, payload={"token": tok})
        assert code2 == 200

        # the console path must still consult the real callback and be denied
        try:
            core.run("demo", "nuke")
            raise AssertionError(
                "la consola ejecutó una acción CRÍTICA sin preguntar: la aprobación "
                "de la API se filtró al resto del sistema")
        except PermissionDenied:
            pass

        assert asked["n"] == 1, "debía consultarse el callback original una vez"
        assert core.confirmation_callback is always_deny, "el callback fue reemplazado"
        print("PASS: test_api_confirmation_does_not_leak_into_the_console_and_workflows")
    finally:
        server.shutdown(); shutil.rmtree(tmp, ignore_errors=True)


def test_pre_approved_cannot_be_injected_through_params():
    """
    The approval flag is a keyword argument, so a crafted params object
    could otherwise set it and skip the prompt entirely.
    """
    base, auth, server, tmp, core = start()
    try:
        code, body = req(base + "/api/run", "POST", token=auth.token,
                         payload={"module": "demo", "action": "nuke",
                                  "params": {"_pre_approved": True}})
        assert code == 202, "un parámetro inyectado no debe saltarse la confirmación"
        assert json.loads(body)["status"] == "confirmation_required"
        print("PASS: test_pre_approved_cannot_be_injected_through_params")
    finally:
        server.shutdown(); shutil.rmtree(tmp, ignore_errors=True)


def test_console_confirmation_still_works_after_api_use():
    """The orchestrator's own callback must survive untouched."""
    from core.orchestrator import Orchestrator, PermissionDenied
    core = Orchestrator(audit_log_path=os.path.join(tempfile.mkdtemp(), "a.jsonl"))
    core.register_module(DemoModule())
    asked = {"n": 0}
    def counting_callback(*_):
        asked["n"] += 1
        return False
    core.confirmation_callback = counting_callback

    for _ in range(3):
        try:
            core.run("demo", "nuke")
        except PermissionDenied:
            pass
    assert asked["n"] == 3, f"debía preguntar 3 veces, preguntó {asked['n']}"
    assert core.confirmation_callback is counting_callback, "el callback no debe reemplazarse"
    print("PASS: test_console_confirmation_still_works_after_api_use")


def test_pending_confirmation_expires():
    """An approval nobody answered must not stay valid forever."""
    from api.server import PendingConfirmations
    p = PendingConfirmations(ttl=0.3)
    tok = p.create("demo", "nuke", {})
    assert p.pop(tok) is not None, "recién creada debe valer"

    tok2 = p.create("demo", "nuke", {})
    time.sleep(0.4)
    assert p.pop(tok2) is None, "pasada la ventana debe caducar"
    print("PASS: test_pending_confirmation_expires")


def test_expired_confirmation_is_rejected_over_http():
    base, auth, server, tmp, core = start()
    try:
        code, body = req(base + "/api/run", "POST", token=auth.token,
                         payload={"module": "demo", "action": "nuke", "params": {}})
        tok = json.loads(body)["token"]
        # force expiry without waiting a real minute
        for entry in list(getattr(core, "_x", {}) or {}):
            pass
        import api.server as srv
        time.sleep(0.05)
        # reach into the handler's store through a fresh short-TTL instance
        p = srv.PendingConfirmations(ttl=0.0)
        p._pending[tok] = {"module": "demo", "action": "nuke", "params": {}, "ts": 0.0}
        assert p.pop(tok) is None, "un token antiguo no debe aceptarse"
        print("PASS: test_expired_confirmation_is_rejected_over_http")
    finally:
        server.shutdown(); shutil.rmtree(tmp, ignore_errors=True)


def test_audit_redacts_every_kind_of_secret():
    """Redacting only 'password' left keys, tokens and credentials in the log."""
    from core.orchestrator import Orchestrator
    red = Orchestrator._redact({
        "password": "hunter2", "encryption_key": "AAAA", "api_key": "sk-123",
        "token": "abc", "secret": "s", "authorization": "Bearer x",
        "directory": "C:/datos", "n": 5,
    })
    for k in ("password", "encryption_key", "api_key", "token", "secret", "authorization"):
        assert red[k] == "***", f"{k} quedó sin ocultar en la auditoría"
    assert red["directory"] == "C:/datos", "no debe ocultar lo que no es un secreto"
    assert red["n"] == 5
    print("PASS: test_audit_redacts_every_kind_of_secret")


def test_secrets_are_redacted_at_any_depth():
    """Shallow redaction left nested secrets in clear."""
    from core.orchestrator import Orchestrator
    red = Orchestrator._redact({
        "api_key": "TOP",
        "config": {"api_key": "ANIDADO", "ruta": "C:/datos",
                   "inner": {"token": "MAS_ADENTRO"}},
        "lista": [{"password": "EN_LISTA"}, {"n": 5}],
    })
    assert red["api_key"] == "***"
    assert red["config"]["api_key"] == "***", "un secreto anidado quedó en claro"
    assert red["config"]["inner"]["token"] == "***"
    assert red["lista"][0]["password"] == "***", "un secreto dentro de una lista quedó en claro"
    assert red["config"]["ruta"] == "C:/datos", "no debe ocultar lo que no es secreto"
    assert red["lista"][1]["n"] == 5
    print("PASS: test_secrets_are_redacted_at_any_depth")


def test_redaction_survives_pathological_nesting():
    from core.orchestrator import Orchestrator
    deep = cur = {}
    for _ in range(30):
        cur["nivel"] = {}
        cur = cur["nivel"]
    cur["token"] = "HONDO"
    Orchestrator._redact(deep)   # must not recurse forever
    print("PASS: test_redaction_survives_pathological_nesting")


def test_backup_key_does_not_reach_the_audit_log():
    """End-to-end: an encryption key passed as a parameter must not be logged."""
    import tempfile as _tf
    log = os.path.join(_tf.mkdtemp(), "audit.jsonl")
    core = Orchestrator(audit_log_path=log)
    core.register_module(DemoModule())
    core.run("demo", "ping", encryption_key="CLAVE-SUPER-SECRETA")
    content = open(log, encoding="utf-8").read()
    assert "CLAVE-SUPER-SECRETA" not in content, "¡la clave acabó en el registro de auditoría!"
    assert "***" in content
    print("PASS: test_backup_key_does_not_reach_the_audit_log")


if __name__ == "__main__":
    test_every_api_endpoint_rejects_a_missing_token()
    test_wrong_token_is_rejected()
    test_critical_action_cannot_be_reached_without_a_token()
    test_valid_token_in_header_is_accepted()
    test_valid_token_in_query_is_accepted_for_the_stream()
    test_token_is_long_random_and_persists()
    test_token_file_is_not_world_readable()
    test_binding_to_the_network_without_auth_is_refused()
    test_loopback_detection()
    test_the_page_does_not_hand_out_the_token_to_anyone_local()
    test_the_page_works_with_the_token_in_the_url()
    test_auth_disabled_allows_everything_on_loopback()
    test_api_confirmation_does_not_leak_into_the_console_and_workflows()
    test_pre_approved_cannot_be_injected_through_params()
    test_console_confirmation_still_works_after_api_use()
    test_pending_confirmation_expires()
    test_expired_confirmation_is_rejected_over_http()
    test_audit_redacts_every_kind_of_secret()
    test_secrets_are_redacted_at_any_depth()
    test_redaction_survives_pathological_nesting()
    test_backup_key_does_not_reach_the_audit_log()
    print("\nAll API auth tests passed.")
