"""
Automation module — exposes the WorkflowEngine as JARVIS actions.
"""
from __future__ import annotations

from modules.automation.workflow_engine import RunStatus, WorkflowEngine
from modules.base import ActionResult, JarvisModule, PermissionLevel


class AutomationModule(JarvisModule):
    name = "automation"
    version = "1.0.0"

    def __init__(self, engine: WorkflowEngine) -> None:
        self.engine = engine
        super().__init__()

    def register_actions(self) -> None:
        self.action("run_workflow", "Execute a registered workflow by name", PermissionLevel.LOW_RISK)(
            self.run_workflow
        )
        self.action("list_workflows", "List every registered workflow")(self.list_workflows)
        self.action("history", "Show automation run history (func 455)")(self.history)
        self.action("fire_event", "Trigger every workflow bound to an event name", PermissionLevel.LOW_RISK)(
            self.fire_event
        )

    def run_workflow(self, name: str) -> ActionResult:
        result = self.engine.run(name)
        ok = result.status == RunStatus.COMPLETED
        return ActionResult(
            ok,
            f"Workflow '{name}' finished: {result.status.value}",
            {
                "status": result.status.value,
                "steps": [s.__dict__ for s in result.step_results],
                "context": result.context,
            },
        )

    def list_workflows(self) -> ActionResult:
        names = list(self.engine.workflows.keys())
        return ActionResult(True, f"{len(names)} workflow(s)", names)

    def history(self) -> ActionResult:
        entries = [
            {
                "workflow": r.workflow_name,
                "status": r.status.value,
                "started_at": r.started_at,
                "duration_seconds": round(r.finished_at - r.started_at, 3),
            }
            for r in self.engine.history
        ]
        return ActionResult(True, f"{len(entries)} run(s) in history", entries)

    def fire_event(self, event_name: str) -> ActionResult:
        results = self.engine.fire_event(event_name)
        return ActionResult(
            True,
            f"{len(results)} workflow(s) triggered by '{event_name}'",
            [{"workflow": r.workflow_name, "status": r.status.value} for r in results],
        )
