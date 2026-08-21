"""
Pluggable AI model interface + local/cloud router — covers design-doc
functions 12-15:
  12. Selección automática del modelo de IA según la tarea.
  13. IA mediante API.
  14. Modelos de IA locales para tareas privadas/offline.
  15. Enrutamiento automático entre IA local y nube.

Same interface-swap pattern as voice/network: AIModel is the contract,
CloudAPIModel is the real implementation (calls the Anthropic API — not
exercised in this sandbox, no network egress), LocalStubModel stands in
for a locally-run LLM (e.g. via ollama/llama.cpp) so the routing logic is
fully testable offline today.
"""
from __future__ import annotations

import abc
import os
import re
from dataclasses import dataclass


@dataclass
class ModelResponse:
    text: str
    model_used: str
    was_local: bool


class AIModel(abc.ABC):
    name: str = "unnamed_model"

    @abc.abstractmethod
    def is_available(self) -> bool:
        """Whether this backend can currently be reached (net up, keys set...)."""
        raise NotImplementedError

    @abc.abstractmethod
    def generate(self, prompt: str) -> str:
        raise NotImplementedError


# ---------------------------------------------------------------------------
# Real cloud backend. Requires ANTHROPIC_API_KEY and network egress — neither
# is available in this sandbox, so this class is written for production use
# on your machine but not exercised by the tests here.
# ---------------------------------------------------------------------------
class CloudAPIModel(AIModel):
    name = "claude-sonnet-4-6"

    def __init__(self, api_key: str | None = None, enabled: bool = True) -> None:
        self.enabled = bool(enabled)
        self.api_key = (api_key or os.environ.get("ANTHROPIC_API_KEY")) if self.enabled else None

    def is_available(self) -> bool:
        return self.enabled and bool(self.api_key)

    def generate(self, prompt: str) -> str:
        if not self.enabled:
            raise RuntimeError("Cloud AI is disabled by configuration")
        if not self.api_key:
            raise RuntimeError("No ANTHROPIC_API_KEY configured for CloudAPIModel")
        import requests  # local import: optional dependency

        resp = requests.post(
            "https://api.anthropic.com/v1/messages",
            headers={
                "x-api-key": self.api_key,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
            json={
                "model": self.name,
                "max_tokens": 1024,
                "messages": [{"role": "user", "content": prompt}],
            },
            timeout=30,
        )
        resp.raise_for_status()
        data = resp.json()
        return "".join(block.get("text", "") for block in data.get("content", []))


class OllamaModel(AIModel):
    """
    Real local LLM through Ollama (https://ollama.com) — covers design-doc
    functions 526-531, 535 (modelos locales, inferencia GPU/CPU, modo 100 %
    offline). Nothing leaves the machine.

    Setup on your PC:
        1. Install Ollama
        2. `ollama pull llama3.2`   (or any model your VRAM fits)
        3. JARVIS finds it automatically on 127.0.0.1:11434

    Not exercised in this sandbox: there is no Ollama daemon and no network
    to reach one, so is_available() correctly reports False here and the
    router falls back. On your machine it becomes the primary brain.
    """

    def __init__(self, model: str = "llama3.2", host: str = "http://127.0.0.1:11434",
                 request_timeout: float = 30.0, keep_alive: str = "30m") -> None:
        self.name = f"ollama:{model}"
        self.model = model
        self.host = host.rstrip("/")
        self.request_timeout = float(request_timeout)
        self.keep_alive = keep_alive
        self._warmed = False

    def is_available(self) -> bool:
        import json as _json
        import urllib.error
        import urllib.request
        try:
            with urllib.request.urlopen(self.host + "/api/tags", timeout=1.5) as r:
                tags = _json.loads(r.read())
            names = [m.get("name", "") for m in tags.get("models", [])]
            # accept "llama3.2" matching "llama3.2:latest"
            return any(n == self.model or n.startswith(self.model + ":") for n in names)
        except Exception:
            return False

    def warmup(self, timeout: float = 45.0) -> bool:
        """Load the configured model into Ollama before the first user request.

        Ollama accepts an empty prompt as a load/keep-alive request.  This
        separates the slow cold start from the agent's normal planning budget.
        Failure is harmless: the planner still falls back to rules.
        """
        import json as _json
        import urllib.request
        if not self.is_available():
            return False
        payload = _json.dumps({
            "model": self.model,
            "prompt": "",
            "stream": False,
            "keep_alive": self.keep_alive,
        }).encode()
        req = urllib.request.Request(
            self.host + "/api/generate", data=payload,
            headers={"Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=float(timeout)) as r:
                _json.loads(r.read() or b"{}")
            self._warmed = True
            return True
        except Exception:
            self._warmed = False
            return False

    def generate(self, prompt: str) -> str:
        import json as _json
        import urllib.request
        payload = _json.dumps({
            "model": self.model,
            "prompt": prompt,
            "stream": False,
            "keep_alive": self.keep_alive,
            "system": "Eres JARVIS, un asistente técnico para administración de "
                      "sistemas y seguridad. Responde en español, breve y concreto.",
        }).encode()
        req = urllib.request.Request(
            self.host + "/api/generate", data=payload,
            headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=self.request_timeout) as r:
            self._warmed = True
            return _json.loads(r.read()).get("response", "").strip()


# ---------------------------------------------------------------------------
# Local backend stand-in. Real deployments would swap this for a wrapper
# around ollama/llama.cpp; the offline, rule-based logic below exists so
# routing/privacy behavior is testable without a GPU or a downloaded model.
# ---------------------------------------------------------------------------
class LocalStubModel(AIModel):
    name = "local-stub"

    def is_available(self) -> bool:
        return True  # local backend is "always up" once wired to a real LLM

    def generate(self, prompt: str) -> str:
        lowered = prompt.lower()
        if re.search(r"\bcpu\b|\bram\b|\bdisco\b", lowered):
            return "Puedo consultar eso con system_monitor; usa esa acción para datos exactos."
        if "hola" in lowered:
            return "Hola, soy JARVIS (procesado localmente)."
        return f"[procesado localmente, sin enviar nada a la nube]: {prompt[:120]}"


class ModelRouter:
    """
    Chooses between local and cloud models per-request (func 15).

    Rules, in priority order:
      1. force_local=True                     -> always local
      2. privacy_sensitive=True                -> always local (func 548:
         "Prohibición configurable de enviar determinados datos a la nube")
      3. cloud model unavailable (no key/net)  -> fall back to local
      4. otherwise                             -> cloud

    `local` may itself be a chain: if a real Ollama model is running we use
    it, otherwise we degrade to the rule-based stub rather than failing.
    """

    def __init__(self, local: AIModel, cloud: AIModel, local_fallback: AIModel | None = None) -> None:
        self.local = local
        self.cloud = cloud
        self.local_fallback = local_fallback

    def _pick_local(self) -> AIModel:
        if self.local.is_available():
            return self.local
        return self.local_fallback or self.local

    def route(
        self, prompt: str, force_local: bool = False, privacy_sensitive: bool = False
    ) -> ModelResponse:
        use_local = force_local or privacy_sensitive or not self.cloud.is_available()
        model = self._pick_local() if use_local else self.cloud
        text = model.generate(prompt)
        return ModelResponse(text=text, model_used=model.name, was_local=use_local)
