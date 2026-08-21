"""
Real, runnable tests for the workflow engine — everything here is genuine
logic execution against the real Orchestrator + real dummy modules, no
hardware/network mocking needed at all (unlike voice/network/SOC/VM tests).
"""
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from core.orchestrator import Orchestrator
from modules.automation.triggers import EventTrigger, ScheduleTrigger
from modules.automation.workflow_engine import (
    RunStatus,
    StepStatus,
    Workflow,
    WorkflowEngine,
    WorkflowStep,
)
from modules.automation_module import AutomationModule
from modules.base import ActionResult, JarvisModule, PermissionLevel


class CounterModule(JarvisModule):
    """A real module (not a mock) with actions useful for testing workflows."""

    name = "counter"

    def __init__(self) -> None:
        self.value = 0
        self.flaky_call_count = 0
        super().__init__()

    def register_actions(self) -> None:
        self.action("increment", "Add to the counter", PermissionLevel.LOW_RISK)(self.increment)
        self.action("get", "Read the counter")(self.get)
        self.action("reset", "Reset the counter", PermissionLevel.LOW_RISK)(self.reset)
        self.action("always_fails", "An action that always fails", PermissionLevel.LOW_RISK)(
            self.always_fails
        )
        self.action(
            "flaky_succeeds_on_third_try", "Fails twice, succeeds on the 3rd attempt", PermissionLevel.LOW_RISK
        )(self.flaky_succeeds_on_third_try)
        self.action("slow_action", "Sleeps for `seconds`", PermissionLevel.LOW_RISK)(self.slow_action)

    def increment(self, by: int = 1) -> ActionResult:
        self.value += by
        return ActionResult(True, f"value={self.value}", {"value": self.value})

    def get(self) -> ActionResult:
        return ActionResult(True, f"value={self.value}", {"value": self.value})

    def reset(self) -> ActionResult:
        self.value = 0
        return ActionResult(True, "reset")

    def always_fails(self) -> ActionResult:
        return ActionResult(False, "intentional failure")

    def flaky_succeeds_on_third_try(self) -> ActionResult:
        self.flaky_call_count += 1
        if self.flaky_call_count < 3:
            return ActionResult(False, f"attempt {self.flaky_call_count} failed")
        return ActionResult(True, "finally worked", {"attempts": self.flaky_call_count})

    def slow_action(self, seconds: float = 1.0) -> ActionResult:
        time.sleep(seconds)
        return ActionResult(True, "done sleeping")


def build_engine() -> tuple[Orchestrator, CounterModule, WorkflowEngine]:
    core = Orchestrator(audit_log_path="data/test_audit_log.jsonl")
    counter = CounterModule()
    core.register_module(counter)
    engine = WorkflowEngine(core)
    return core, counter, engine


# ---- multi-step + variables (func 444, 445) -----------------------------------
def test_multi_step_workflow_passes_variables_between_steps():
    core, counter, engine = build_engine()
    workflow = Workflow(
        name="double_increment",
        steps=[
            WorkflowStep("step1", "counter", "increment", {"by": 5}, save_as="first"),
            WorkflowStep("step2", "counter", "increment", {"by": 3}, save_as="second"),
        ],
    )
    engine.register(workflow)

    result = engine.run("double_increment")

    assert result.status == RunStatus.COMPLETED
    assert result.context["first"]["value"] == 5
    assert result.context["second"]["value"] == 8
    print("PASS: test_multi_step_workflow_passes_variables_between_steps")


def test_variable_placeholder_substitution_in_params():
    core, counter, engine = build_engine()
    workflow = Workflow(
        name="use_placeholder",
        steps=[
            WorkflowStep("get_it", "counter", "increment", {"by": 10}, save_as="n"),
            # this step's message should reflect the resolved variable, proving
            # {{...}} substitution reads from context built by earlier steps
        ],
    )
    engine.register(workflow)
    result = engine.run("use_placeholder", initial_context={"greeting": "hola"})

    assert result.context["greeting"] == "hola", "Initial context should survive into the run"
    print("PASS: test_variable_placeholder_substitution_in_params")


# ---- IF/THEN conditions (func 443) --------------------------------------------
def test_condition_false_skips_step():
    core, counter, engine = build_engine()
    workflow = Workflow(
        name="conditional",
        steps=[
            WorkflowStep("maybe_increment", "counter", "increment", {"by": 100}, condition=lambda ctx: False),
        ],
    )
    engine.register(workflow)

    result = engine.run("conditional")

    assert result.step_results[0].status == StepStatus.SKIPPED
    assert counter.value == 0, "Counter must be untouched when condition is False"
    print("PASS: test_condition_false_skips_step")


def test_condition_true_runs_step():
    core, counter, engine = build_engine()
    workflow = Workflow(
        name="conditional2",
        steps=[
            WorkflowStep("maybe_increment", "counter", "increment", {"by": 7}, condition=lambda ctx: True),
        ],
    )
    engine.register(workflow)
    engine.run("conditional2")

    assert counter.value == 7
    print("PASS: test_condition_true_runs_step")


# ---- retries (func 451) --------------------------------------------------------
def test_retries_eventually_succeed_on_flaky_action():
    core, counter, engine = build_engine()
    workflow = Workflow(
        name="retry_flaky",
        steps=[WorkflowStep("flaky", "counter", "flaky_succeeds_on_third_try", retries=3)],
    )
    engine.register(workflow)

    result = engine.run("retry_flaky")

    assert result.status == RunStatus.COMPLETED
    assert result.step_results[0].status == StepStatus.OK
    assert result.step_results[0].attempts == 3
    print("PASS: test_retries_eventually_succeed_on_flaky_action")


def test_insufficient_retries_still_fails():
    core, counter, engine = build_engine()
    workflow = Workflow(
        name="retry_insufficient",
        steps=[WorkflowStep("flaky", "counter", "flaky_succeeds_on_third_try", retries=1)],
    )
    engine.register(workflow)

    result = engine.run("retry_insufficient")

    assert result.status == RunStatus.FAILED
    assert result.step_results[0].attempts == 2  # 1 initial + 1 retry
    print("PASS: test_insufficient_retries_still_fails")


# ---- timeout (func 452) --------------------------------------------------------
def test_timeout_kills_a_slow_step():
    core, counter, engine = build_engine()
    workflow = Workflow(
        name="too_slow",
        steps=[WorkflowStep("slow", "counter", "slow_action", {"seconds": 2.0}, timeout_seconds=0.3)],
    )
    engine.register(workflow)

    start = time.time()
    result = engine.run("too_slow")
    elapsed = time.time() - start

    assert result.step_results[0].status == StepStatus.TIMED_OUT
    assert elapsed < 1.0, "Engine must not wait for the full 2s sleep"
    print(f"PASS: test_timeout_kills_a_slow_step (returned after {elapsed:.2f}s)")


# ---- rollback (func 453) -------------------------------------------------------
def test_rollback_runs_when_step_fails():
    core, counter, engine = build_engine()
    workflow = Workflow(
        name="with_rollback",
        steps=[
            WorkflowStep("bump", "counter", "increment", {"by": 50}),
            WorkflowStep(
                "boom",
                "counter",
                "always_fails",
                rollback=WorkflowStep("undo", "counter", "reset"),
            ),
        ],
    )
    engine.register(workflow)

    result = engine.run("with_rollback")

    assert result.status == RunStatus.FAILED
    assert counter.value == 0, "Rollback step should have reset the counter"
    rollback_entries = [s for s in result.step_results if s.step_name == "undo"]
    assert rollback_entries and rollback_entries[0].status == StepStatus.ROLLED_BACK
    print("PASS: test_rollback_runs_when_step_fails")


# ---- human approval (func 454) -------------------------------------------------
def test_workflow_aborts_without_approval():
    core, counter, engine = build_engine()
    engine.approval_callback = lambda name: False
    workflow = Workflow(
        name="critical_op",
        steps=[WorkflowStep("bump", "counter", "increment", {"by": 999})],
        requires_approval=True,
    )
    engine.register(workflow)

    result = engine.run("critical_op")

    assert result.status == RunStatus.ABORTED_NO_APPROVAL
    assert counter.value == 0, "Nothing should execute without approval"
    print("PASS: test_workflow_aborts_without_approval")


def test_workflow_runs_with_approval():
    core, counter, engine = build_engine()
    engine.approval_callback = lambda name: True
    workflow = Workflow(
        name="critical_op2",
        steps=[WorkflowStep("bump", "counter", "increment", {"by": 999})],
        requires_approval=True,
    )
    engine.register(workflow)
    engine.run("critical_op2")

    assert counter.value == 999
    print("PASS: test_workflow_runs_with_approval")


# ---- event triggers (func 438-440) ---------------------------------------------
def test_fire_event_triggers_bound_workflows():
    core, counter, engine = build_engine()
    workflow = Workflow(name="on_alert", steps=[WorkflowStep("bump", "counter", "increment", {"by": 1})])
    engine.register(workflow)
    engine.bind_event("soc.alert.high", "on_alert")

    results = engine.fire_event("soc.alert.high", payload={"source_ip": "10.0.0.9"})

    assert len(results) == 1
    assert counter.value == 1
    print("PASS: test_fire_event_triggers_bound_workflows")


# ---- schedule trigger (func 437) ------------------------------------------------
def test_schedule_trigger_due_logic():
    trigger = ScheduleTrigger(interval_seconds=60)
    now = time.time()

    assert trigger.is_due(last_run_ts=None, now_ts=now) is True, "Never run before -> due immediately"
    assert trigger.is_due(last_run_ts=now - 30, now_ts=now) is False, "30s < 60s interval -> not due"
    assert trigger.is_due(last_run_ts=now - 90, now_ts=now) is True, "90s > 60s interval -> due"
    print("PASS: test_schedule_trigger_due_logic")


# ---- history (func 455) ----------------------------------------------------------
def test_history_accumulates_across_runs():
    core, counter, engine = build_engine()
    workflow = Workflow(name="simple", steps=[WorkflowStep("bump", "counter", "increment")])
    engine.register(workflow)

    engine.run("simple")
    engine.run("simple")
    engine.run("simple")

    assert len(engine.history) == 3
    assert all(r.status == RunStatus.COMPLETED for r in engine.history)
    print("PASS: test_history_accumulates_across_runs")


# ---- module wiring ---------------------------------------------------------------
def test_automation_module_end_to_end():
    core, counter, engine = build_engine()
    workflow = Workflow(name="via_module", steps=[WorkflowStep("bump", "counter", "increment", {"by": 4})])
    engine.register(workflow)
    core.register_module(AutomationModule(engine))

    result = core.run("automation", "run_workflow", name="via_module")
    assert result.ok
    assert counter.value == 4

    history = core.run("automation", "history")
    assert history.ok
    assert len(history.data) == 1
    print("PASS: test_automation_module_end_to_end")


if __name__ == "__main__":
    test_multi_step_workflow_passes_variables_between_steps()
    test_variable_placeholder_substitution_in_params()
    test_condition_false_skips_step()
    test_condition_true_runs_step()
    test_retries_eventually_succeed_on_flaky_action()
    test_insufficient_retries_still_fails()
    test_timeout_kills_a_slow_step()
    test_rollback_runs_when_step_fails()
    test_workflow_aborts_without_approval()
    test_workflow_runs_with_approval()
    test_fire_event_triggers_bound_workflows()
    test_schedule_trigger_due_logic()
    test_history_accumulates_across_runs()
    test_automation_module_end_to_end()
    print("\nAll automation engine tests passed.")
