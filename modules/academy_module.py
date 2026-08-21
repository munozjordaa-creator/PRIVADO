"""
Academy module — exposes the study system as JARVIS actions
(design-doc functions 866-890).
"""
from __future__ import annotations

from memory.memory_store import MemoryStore
from modules.academy.academy import DECK, TOPICS, Academy
from modules.base import ActionResult, JarvisModule, PermissionLevel


class AcademyModule(JarvisModule):
    name = "academy"
    version = "1.0.0"

    def __init__(self, memory: MemoryStore) -> None:
        self.academy = Academy(memory)
        self._current: str | None = None
        super().__init__()

    def register_actions(self) -> None:
        self.action("topics", "List the study topics")(self.topics)
        self.action("study", "Get the next card due for review", PermissionLevel.LOW_RISK)(self.study)
        self.action("reveal", "Show the answer to the current card")(self.reveal)
        self.action("grade", "Grade how well you knew it (0-3)", PermissionLevel.LOW_RISK)(self.grade)
        self.action("progress", "Study progress")(self.progress)
        self.action("plan", "Adaptive study plan for N minutes")(self.plan)

    def topics(self) -> ActionResult:
        counts = {t: sum(1 for c in DECK if c.topic == t) for t in TOPICS}
        return ActionResult(True, f"{len(TOPICS)} temas, {len(DECK)} tarjetas", counts)

    def study(self, topic: str | None = None) -> ActionResult:
        card = self.academy.next_card(topic)
        if card is None:
            return ActionResult(True, "No hay tarjetas pendientes ahora mismo. Vuelve más tarde.", None)
        self._current = card.id
        return ActionResult(True, card.question,
                            {"id": card.id, "topic": card.topic, "question": card.question})

    def reveal(self) -> ActionResult:
        if not self._current:
            return ActionResult(False, "No hay ninguna tarjeta abierta. Usa academy.study.")
        c = self.academy.cards[self._current]
        return ActionResult(True, c.answer, {"answer": c.answer, "explanation": c.explanation})

    def grade(self, quality: int) -> ActionResult:
        if not self._current:
            return ActionResult(False, "No hay ninguna tarjeta abierta. Usa academy.study.")
        r = self.academy.grade(self._current, quality)
        self._current = None
        if not r["ok"]:
            return ActionResult(False, r["message"])
        d = r["next_review_days"]
        when = "ahora mismo otra vez" if d == 0 else f"en {d} día(s)"
        return ActionResult(True, f"Anotado. La repasarás {when}.", r)

    def progress(self) -> ActionResult:
        p = self.academy.progress()
        return ActionResult(
            True,
            f"{p['cards_seen']}/{p['cards_total']} tarjetas vistas, "
            f"{p['cards_mastered']} dominadas, {p['due_now']} pendientes ahora.",
            p,
        )

    def plan(self, minutes: int = 15) -> ActionResult:
        p = self.academy.plan_ = self.academy.study_plan(minutes)
        return ActionResult(True, f"Plan de {minutes} min: {p['count']} tarjetas de {', '.join(p['topics']) or '—'}", p)
