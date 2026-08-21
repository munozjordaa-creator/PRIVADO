"""
Real, runnable tests for the local API server — starts a genuine
ThreadingHTTPServer on a background thread and hits it with real HTTP
requests via urllib (stdlib only, no `requests` needed). No mocking.
"""
import json
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import os, tempfile
from api.auth import TokenAuth
from api.server import run_api_server
from core.orchestrator import Orchestrator
from modules.base import ActionResult, JarvisModule, PermissionLevel


class DemoModule(JarvisModule):
    name = "demo"

    def register_actions(self) -> None:
        self.action("ping", "Read-only ping", PermissionLevel.READ_ONLY)(self.ping)
        self.action("dangerous", "Needs confirmation", PermissionLevel.CRITICAL)(self.dangerous)

    def ping(self) -> ActionResult:
        return ActionResult(True, "pong")

    def dangerous(self) -> ActionResult:
        return ActionResult(True, "boom (but safely)")


TOKEN = {"value": ""}


def start_server(port: int) -> tuple[Orchestrator, threading.Thread]:
    core = Orchestrator(audit_log_path="data/test_api_audit_log.jsonl")
    core.register_module(DemoModule())
    auth = TokenAuth(token_path=os.path.join(tempfile.mkdtemp(), "token"))
    TOKEN["value"] = auth.token
    server = run_api_server(core, port=port, auth=auth)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    time.sleep(0.2)  # let the socket actually start listening
    return core, thread, server


def http_get(url: str) -> tuple[int, dict]:
    req = urllib.request.Request(url, headers={"Authorization": "Bearer " + TOKEN["value"]})
    try:
        with urllib.request.urlopen(req, timeout=3) as resp:
            return resp.status, json.loads(resp.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())


def http_post(url: str, payload: dict) -> tuple[int, dict]:
    data = json.dumps(payload).encode()
    req = urllib.request.Request(
        url, data=data,
        headers={"Content-Type": "application/json",
                 "Authorization": "Bearer " + TOKEN["value"]},
        method="POST")
    try:
        with urllib.request.urlopen(req, timeout=3) as resp:
            return resp.status, json.loads(resp.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())


PORT = 8766
BASE = f"http://127.0.0.1:{PORT}"


def test_modules_endpoint_lists_registered_actions():
    core, thread, server = start_server(PORT)
    try:
        status, data = http_get(f"{BASE}/api/modules")
        assert status == 200
        assert "demo" in data["modules"]
        action_names = {a["name"] for a in data["modules"]["demo"]}
        assert {"ping", "dangerous"} == action_names
        print("PASS: test_modules_endpoint_lists_registered_actions")
    finally:
        server.shutdown()


def test_read_only_action_executes_immediately():
    core, thread, server = start_server(PORT + 1)
    global BASE
    base = f"http://127.0.0.1:{PORT + 1}"
    try:
        status, data = http_post(f"{base}/api/run", {"module": "demo", "action": "ping", "params": {}})
        assert status == 200
        assert data["ok"] is True
        assert data["message"] == "pong"
        print("PASS: test_read_only_action_executes_immediately")
    finally:
        server.shutdown()


def test_critical_action_requires_confirmation_round_trip():
    port = PORT + 2
    base = f"http://127.0.0.1:{port}"
    core, thread, server = start_server(port)
    try:
        status, data = http_post(f"{base}/api/run", {"module": "demo", "action": "dangerous", "params": {}})
        assert status == 202
        assert data["status"] == "confirmation_required"
        assert "token" in data

        # not yet executed
        status2, health = http_get(f"{base}/api/health")
        assert status2 == 200

        confirm_status, confirm_data = http_post(f"{base}/api/confirm", {"token": data["token"]})
        assert confirm_status == 200
        assert confirm_data["ok"] is True
        assert confirm_data["message"] == "boom (but safely)"
        print("PASS: test_critical_action_requires_confirmation_round_trip")
    finally:
        server.shutdown()


def test_unknown_confirmation_token_is_rejected():
    port = PORT + 3
    base = f"http://127.0.0.1:{port}"
    core, thread, server = start_server(port)
    try:
        status, data = http_post(f"{base}/api/confirm", {"token": "does-not-exist"})
        assert status == 404
        print("PASS: test_unknown_confirmation_token_is_rejected")
    finally:
        server.shutdown()


def test_audit_log_reflects_executed_actions():
    port = PORT + 4
    base = f"http://127.0.0.1:{port}"
    core, thread, server = start_server(port)
    try:
        http_post(f"{base}/api/run", {"module": "demo", "action": "ping", "params": {}})
        status, entries = http_get(f"{base}/api/audit_log?tail=10")
        assert status == 200
        assert any(e["module"] == "demo" and e["action"] == "ping" for e in entries)
        print("PASS: test_audit_log_reflects_executed_actions")
    finally:
        server.shutdown()


def test_unknown_module_returns_404():
    port = PORT + 5
    base = f"http://127.0.0.1:{port}"
    core, thread, server = start_server(port)
    try:
        status, data = http_post(f"{base}/api/run", {"module": "nope", "action": "x", "params": {}})
        assert status == 404
        print("PASS: test_unknown_module_returns_404")
    finally:
        server.shutdown()


if __name__ == "__main__":
    test_modules_endpoint_lists_registered_actions()
    test_read_only_action_executes_immediately()
    test_critical_action_requires_confirmation_round_trip()
    test_unknown_confirmation_token_is_rejected()
    test_audit_log_reflects_executed_actions()
    test_unknown_module_returns_404()
    print("\nAll API server tests passed.")
