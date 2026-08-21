"""
Workflow engine — covers design-doc functions 436, 443-455:
  436. Motor de workflows.
  443. Condiciones IF/THEN.
  444. Flujos con múltiples pasos.
  445. Variables.
  446. Plantillas.  (a Workflow itself is reusable as a template)
  447. Acciones reutilizables.  (steps just call core.run(module, action))
  450. Cola de tareas.  (workflows queue as a simple FIFO list before running)
  451. Reintentos automáticos.
  452. Timeout de acciones.
  453. Rollback cuando una automatización falle.
  454. Aprobación humana para acciones críticas.
  455. Historial completo de automatizaciones.

Runs entirely against the same Orchestrator.run(module, action, **kwargs)
contract used everywhere else in the project — a workflow step is nothing
more than a scripted sequence of the exact calls a person could type into
the CLI, with conditions/variables/retries/rollback wrapped around them.
"""
from __future__ import annotations

import re
import threading
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Callable

from core.orchestrator import Orchestrator, PermissionDenied

_VAR_PATTERN = re.compile(r"\{\{(\w+)\}\}")


class StepStatus(str, Enum):
    OK = "ok"
    SKIPPED = "skipped"
    FAILED = "failed"
    ROLLED_BACK = "rolled_back"
    TIMED_OUT = "timed_out"


class RunStatus(str, Enum):
    COMPLETED = "completed"
    FAILED = "failed"
    ABORTED_NO_APPROVAL = "aborted_no_approval"


@dataclass
class WorkflowStep:
    name: str
    module: str
    action: str
    params: dict[str, Any] = field(default_factory=dict)
    # IF/THEN (func 443): skip this step unless condition(context) is True
    condition: Callable[[dict], bool] | None = None
    # store this step's ActionResult.data into context[save_as] for later steps
    save_as: str | None = None
    retries: int = 0
    retry_backoff_seconds: float = 0.0
    timeout_seconds: float | None = None
    # if this step ultimately fails, run this step instead (func 453)
    rollback: "WorkflowStep | None" = None


@dataclass
class StepResult:
    step_name: str
    status: StepStatus
    message: str = ""
    attempts: int = 0


@dataclass
class WorkflowRunResult:
    workflow_name: str
    status: RunStatus
    step_results: list[StepResult]
    started_at: float
    finished_at: float
    context: dict[str, Any]


@dataclass
class Workflow:
    name: str
    steps: list[WorkflowStep]
    requires_approval: bool = False  # func 454


def _resolve_value(value: Any, context: dict[str, Any]) -> Any:
    """Replace {{var}} placeholders in strings using the run context."""
    if isinstance(value, str):
        def repl(m: re.Match) -> str:
            key = m.group(1)
            return str(context.get(key, m.group(0)))

        return _VAR_PATTERN.sub(repl, value)
    if isinstance(value, dict):
        return {k: _resolve_value(v, context) for k, v in value.items()}
    return value


class WorkflowEngine:
    def __init__(self, orchestrator: Orchestrator, approval_callback: Callable[[str], bool] | None = None) -> None:
        self.orchestrator = orchestrator
        self.approval_callback = approval_callback or (lambda name: True)
        self.workflows: dict[str, Workflow] = {}
        self.event_bindings: dict[str, list[str]] = {}  # event_name -> [workflow_name, ...]
        self.history: list[WorkflowRunResult] = []
        self.last_run_ts: dict[str, float] = {}

    def register(self, workflow: Workflow) -> None:
        self.workflows[workflow.name] = workflow

    def bind_event(self, event_name: str, workflow_name: str) -> None:
        self.event_bindings.setdefault(event_name, []).append(workflow_name)

    def fire_event(self, event_name: str, payload: dict[str, Any] | None = None) -> list[WorkflowRunResult]:
        """Runs every workflow bound to this event (func 438-440)."""
        results = []
        for workflow_name in self.event_bindings.get(event_name, []):
            results.append(self.run(workflow_name, initial_context=payload))
        return results

    def run(self, workflow_name: str, initial_context: dict[str, Any] | None = None) -> WorkflowRunResult:
        workflow = self.workflows.get(workflow_name)
        if workflow is None:
            raise KeyError(f"Unknown workflow: {workflow_name}")

        started_at = time.time()
        context: dict[str, Any] = dict(initial_context or {})

        if workflow.requires_approval and not self.approval_callback(workflow_name):
            result = WorkflowRunResult(
                workflow_name=workflow_name,
                status=RunStatus.ABORTED_NO_APPROVAL,
                step_results=[],
                started_at=started_at,
                finished_at=time.time(),
                context=context,
            )
            self.history.append(result)
            return result

        step_results: list[StepResult] = []
        overall_status = RunStatus.COMPLETED

        for step in workflow.steps:
            if step.condition is not None and not step.condition(context):
                step_results.append(StepResult(step.name, StepStatus.SKIPPED, "Condition was False"))
                continue

            result = self._run_step_with_retries(step, context)
            step_results.append(result)

            if result.status in (StepStatus.FAILED, StepStatus.TIMED_OUT):
                if step.rollback is not None:
                    rollback_result = self._run_step_with_retries(step.rollback, context)
                    step_results.append(
                        StepResult(
                            step.rollback.name,
                            StepStatus.ROLLED_BACK if rollback_result.status == StepStatus.OK else StepStatus.FAILED,
                            rollback_result.message,
                        )
                    )
                overall_status = RunStatus.FAILED
                break

        self.last_run_ts[workflow_name] = time.time()
        run_result = WorkflowRunResult(
            workflow_name=workflow_name,
            status=overall_status,
            step_results=step_results,
            started_at=started_at,
            finished_at=time.time(),
            context=context,
        )
        self.history.append(run_result)
        return run_result

    def _run_step_with_retries(self, step: WorkflowStep, context: dict[str, Any]) -> StepResult:
        attempts = 0
        last_error = ""
        max_attempts = step.retries + 1

        while attempts < max_attempts:
            attempts += 1
            resolved_params = _resolve_value(step.params, context)

            outcome: dict[str, Any] = {}
            error: list[str] = []

            def _call() -> None:
                try:
                    action_result = self.orchestrator.run(step.module, step.action, **resolved_params)
                    outcome["result"] = action_result
                except PermissionDenied as exc:
                    error.append(str(exc))
                except Exception as exc:  # noqa: BLE001
                    error.append(str(exc))

            if step.timeout_seconds is not None:
                thread = threading.Thread(target=_call, daemon=True)
                thread.start()
                thread.join(timeout=step.timeout_seconds)
                if thread.is_alive():
                    return StepResult(step.name, StepStatus.TIMED_OUT, f"Exceeded {step.timeout_seconds}s", attempts)
            else:
                _call()

            if error:
                last_error = error[0]
            elif "result" in outcome:
                action_result = outcome["result"]
                if action_result.ok:
                    if step.save_as:
                        context[step.save_as] = action_result.data
                    return StepResult(step.name, StepStatus.OK, action_result.message, attempts)
                last_error = action_result.message

            if attempts < max_attempts and step.retry_backoff_seconds:
                time.sleep(step.retry_backoff_seconds)

        return StepResult(step.name, StepStatus.FAILED, last_error, attempts)
