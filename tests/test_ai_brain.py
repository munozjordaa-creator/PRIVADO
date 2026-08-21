"""
Real, runnable tests for the AI brain module: model routing, advisor/
operator mode, and semantic memory. All fully offline/local — router tests
use a fake cloud model instead of hitting the real network-dependent
CloudAPIModel.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from core.orchestrator import Orchestrator, OperationMode, PermissionDenied
from modules.ai_brain.brain_module import AIBrainModule
from modules.ai_brain.model_router import AIModel, LocalStubModel, ModelRouter
from modules.ai_brain.semantic_memory import SemanticMemory
from modules.base import ActionResult, JarvisModule, PermissionLevel


class FakeCloudModel(AIModel):
    """Stands in for CloudAPIModel without touching the network."""

    name = "fake-cloud"

    def __init__(self, available: bool = True) -> None:
        self._available = available

    def is_available(self) -> bool:
        return self._available

    def generate(self, prompt: str) -> str:
        return f"[cloud response to]: {prompt}"


# ---- model router -----------------------------------------------------------
def test_router_uses_cloud_by_default_when_available():
    router = ModelRouter(local=LocalStubModel(), cloud=FakeCloudModel(available=True))
    result = router.route("qué tiempo hace")
    assert result.was_local is False
    assert result.model_used == "fake-cloud"
    print("PASS: test_router_uses_cloud_by_default_when_available")


def test_router_falls_back_to_local_when_cloud_unavailable():
    router = ModelRouter(local=LocalStubModel(), cloud=FakeCloudModel(available=False))
    result = router.route("qué tiempo hace")
    assert result.was_local is True
    assert result.model_used == "local-stub"
    print("PASS: test_router_falls_back_to_local_when_cloud_unavailable")


def test_router_forces_local_when_privacy_sensitive():
    router = ModelRouter(local=LocalStubModel(), cloud=FakeCloudModel(available=True))
    result = router.route("mi contraseña es 1234", privacy_sensitive=True)
    assert result.was_local is True, "Privacy-sensitive prompts must never reach the cloud"
    print("PASS: test_router_forces_local_when_privacy_sensitive")


def test_router_force_local_flag_overrides_cloud_availability():
    router = ModelRouter(local=LocalStubModel(), cloud=FakeCloudModel(available=True))
    result = router.route("hola", force_local=True)
    assert result.was_local is True
    print("PASS: test_router_force_local_flag_overrides_cloud_availability")


# ---- semantic memory ---------------------------------------------------------
def test_semantic_search_ranks_relevant_document_first():
    mem = SemanticMemory()
    mem.index_document("doc1", "El firewall de Windows bloquea el tráfico entrante no autorizado")
    mem.index_document("doc2", "Receta de tortilla de patatas con cebolla")
    mem.index_document("doc3", "Configuración de reglas de firewall en Linux con iptables")

    results = mem.search("cómo configuro el firewall")

    assert len(results) >= 1
    top_doc_id = results[0][0]
    assert top_doc_id in ("doc1", "doc3"), "Firewall docs should outrank the recipe"
    doc_ids = [r[0] for r in results]
    assert "doc2" not in doc_ids[:1], "Recipe should not be the top match for a firewall query"
    print("PASS: test_semantic_search_ranks_relevant_document_first")


def test_semantic_memory_remove_document():
    mem = SemanticMemory()
    mem.index_document("a", "texto sobre redes")
    assert len(mem) == 1
    assert mem.remove_document("a") is True
    assert len(mem) == 0
    print("PASS: test_semantic_memory_remove_document")


# ---- advisor/operator mode ----------------------------------------------------
class DummyLowRiskModule(JarvisModule):
    name = "dummy"

    def register_actions(self) -> None:
        self.action("do_thing", "A low-risk action", PermissionLevel.LOW_RISK)(self.do_thing)

    def do_thing(self) -> ActionResult:
        return ActionResult(True, "done")


def test_operator_mode_runs_low_risk_without_confirmation():
    core = Orchestrator(audit_log_path="data/test_audit_log.jsonl")
    core.register_module(DummyLowRiskModule())
    core.confirmation_callback = lambda *_: (_ for _ in ()).throw(
        AssertionError("Should not need confirmation in operator mode for LOW_RISK")
    )

    result = core.run("dummy", "do_thing")
    assert result.ok
    print("PASS: test_operator_mode_runs_low_risk_without_confirmation")


def test_advisor_mode_blocks_low_risk_without_confirmation():
    core = Orchestrator(audit_log_path="data/test_audit_log.jsonl")
    core.register_module(DummyLowRiskModule())
    core.set_mode(OperationMode.ADVISOR)
    core.confirmation_callback = lambda *_: False  # user says no

    try:
        core.run("dummy", "do_thing")
        raise AssertionError("Expected PermissionDenied in advisor mode")
    except PermissionDenied:
        print("PASS: test_advisor_mode_blocks_low_risk_without_confirmation")


def test_ai_brain_module_switches_orchestrator_mode():
    core = Orchestrator(audit_log_path="data/test_audit_log.jsonl")
    router = ModelRouter(local=LocalStubModel(), cloud=FakeCloudModel(available=False))
    brain = AIBrainModule(router, core)
    core.register_module(brain)

    assert core.run("ai_brain", "get_mode").data["mode"] == "operator"

    result = core.run("ai_brain", "set_mode", mode="advisor")
    assert result.ok
    assert core.mode == OperationMode.ADVISOR
    print("PASS: test_ai_brain_module_switches_orchestrator_mode")


if __name__ == "__main__":
    test_router_uses_cloud_by_default_when_available()
    test_router_falls_back_to_local_when_cloud_unavailable()
    test_router_forces_local_when_privacy_sensitive()
    test_router_force_local_flag_overrides_cloud_availability()
    test_semantic_search_ranks_relevant_document_first()
    test_semantic_memory_remove_document()
    test_operator_mode_runs_low_risk_without_confirmation()
    test_advisor_mode_blocks_low_risk_without_confirmation()
    test_ai_brain_module_switches_orchestrator_mode()
    print("\nAll AI brain tests passed.")
