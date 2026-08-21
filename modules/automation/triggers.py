"""
Automation triggers — covers design-doc functions 437-442
(por horario, por eventos, por alertas, por voz, según estado del PC/red).

Kept deliberately simple and pure-logic: ScheduleTrigger just answers
"is it due?" given a timestamp, so it's testable without a real background
scheduler loop; EventTrigger is a plain name match that WorkflowEngine
uses to decide which workflows to run when fire_event() is called.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass
class ScheduleTrigger:
    interval_seconds: float

    def is_due(self, last_run_ts: float | None, now_ts: float) -> bool:
        if last_run_ts is None:
            return True
        return (now_ts - last_run_ts) >= self.interval_seconds


@dataclass
class EventTrigger:
    """
    Matches any fire_event(event_name, ...) call whose name equals this.
    Any part of JARVIS can trigger one: SOC alerts (func 439), network
    changes, voice commands (func 440) — the engine doesn't care who fires it.
    """

    event_name: str
