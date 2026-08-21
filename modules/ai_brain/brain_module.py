"""
AI Brain module — ties together model routing (12-15), operation mode
(517-519) and semantic memory (538-541) as JARVIS actions.

Needs a reference to the Orchestrator itself because "operation mode" is a
core-wide policy, not module-local state — this is the one module in the
project with that dependency, and it's intentional.
"""
from __future__ import annotations

from core.orchestrator import OperationMode, Orchestrator
from modules.ai_brain.agent import Agent
from modules.ai_brain.model_router import ModelRouter
from modules.ai_brain.planner import LLMPlanner, RulePlanner
from modules.ai_brain.semantic_memory import SemanticMemory
from modules.base import ActionResult, JarvisModule, PermissionLevel


class AIBrainModule(JarvisModule):
    name = "ai_brain"
    version = "1.0.0"

    def __init__(self, router: ModelRouter, orchestrator: Orchestrator,
                 plan_in_cloud: bool = False, planner_timeout: float = 20.0) -> None:
        self.router = router
        self.orchestrator = orchestrator
        self.plan_in_cloud = plan_in_cloud
        self.memory = SemanticMemory()
        # Planning happens on the LOCAL model by default, and this is a
        # deliberate choice rather than an oversight: the prompt sent to the
        # planner contains the full catalogue of what JARVIS can do on this
        # machine, which is a fairly detailed description of the user's setup.
        # Keeping it local means that inventory never leaves the computer,
        # even when conversational answers are allowed to use the cloud.
        # Set plan_in_cloud=True to opt out of that.
        planner_model = router.cloud if plan_in_cloud else router.local
        self.agent = Agent(orchestrator, planner=LLMPlanner(planner_model, RulePlanner()),
                           planner_timeout=planner_timeout)
        super().__init__()

    def register_actions(self) -> None:
        self.action("ask", "Ask JARVIS's AI brain a question")(self.ask)
        self.action("agent", "Resolver una petición eligiendo y encadenando herramientas")(
            self.agent_run)
        self.action("plan", "Ver qué herramientas usaría, sin ejecutarlas")(self.plan)
        self.action("set_mode", "Switch advisor/operator/automatic mode", PermissionLevel.LOW_RISK)(
            self.set_mode
        )
        self.action("get_mode", "Report the current operation mode")(self.get_mode)
        self.action("remember_document", "Index a document into semantic memory",
                    PermissionLevel.INTERNAL_WRITE)(self.remember_document)
        self.action("semantic_search", "Search semantic memory by meaning")(
            self.semantic_search
        )

    def ask(self, prompt: str, force_local: bool = False, privacy_sensitive: bool = False) -> ActionResult:
        response = self.router.route(prompt, force_local=force_local, privacy_sensitive=privacy_sensitive)
        return ActionResult(
            True,
            response.text,
            {"model_used": response.model_used, "was_local": response.was_local},
        )

    def agent_run(self, request: str) -> ActionResult:
        run = self.agent.run(request)
        return ActionResult(
            True,
            run.answer,
            {
                "planner": run.plan.planner,
                "steps": [{"tool": r.tool, "ok": r.ok, "message": r.message,
                           "skipped": r.skipped_reason, "seconds": r.seconds}
                          for r in run.results],
                "proposals": run.proposals,
                "seconds": run.seconds,
            },
        )

    def plan(self, request: str) -> ActionResult:
        """Dry run: what the agent would do, without touching anything."""
        from modules.ai_brain.tools import build_registry
        tools = build_registry(self.orchestrator)
        p = self.agent.planner.plan(request, tools)
        lines = [f"{i+1}. {s.tool}" + (f" — {s.reason}" if s.reason else "")
                 for i, s in enumerate(p.steps)]
        return ActionResult(True,
                            f"Plan ({p.planner}): " + ("; ".join(lines) if lines else "sin pasos"),
                            {"planner": p.planner, "notes": p.notes,
                             "steps": [{"tool": s.tool, "params": s.params, "reason": s.reason}
                                       for s in p.steps]})

    def set_mode(self, mode: str) -> ActionResult:
        try:
            new_mode = OperationMode(mode)
        except ValueError:
            valid = ", ".join(m.value for m in OperationMode)
            return ActionResult(False, f"Invalid mode '{mode}'. Valid: {valid}")
        self.orchestrator.set_mode(new_mode)
        return ActionResult(True, f"Mode set to {new_mode.value}")

    def get_mode(self) -> ActionResult:
        return ActionResult(True, self.orchestrator.mode.value, {"mode": self.orchestrator.mode.value})

    def remember_document(self, doc_id: str, text: str) -> ActionResult:
        self.memory.index_document(doc_id, text)
        return ActionResult(True, f"Indexed '{doc_id}' ({len(text)} chars)")

    def semantic_search(self, query: str, k: int = 3) -> ActionResult:
        results = self.memory.search(query, k=k)
        if not results:
            return ActionResult(True, "No matches", {"results": []})
        formatted = [{"doc_id": d, "score": round(s, 3), "text": t} for d, s, t in results]
        return ActionResult(True, f"{len(formatted)} matches", {"results": formatted})
