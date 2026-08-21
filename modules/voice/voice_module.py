"""
Voice module — covers design-doc functions 2, 5-7, 21-27, 551-575:
  - configurable wake word(s)
  - continuous listening loop
  - interrupting JARVIS mid-speech
  - streaming-style speak (sentence by sentence)
  - per-speaker profile (very light stub — real diarization is a V3+ concern)

The module doesn't know or care whether it's talking to a real microphone
or a scripted test double: it only depends on the STTEngine/TTSEngine
interfaces from engines.py.
"""
from __future__ import annotations

import threading
import time
from dataclasses import dataclass, field

from modules.base import ActionResult, JarvisModule, PermissionLevel
from modules.voice.engines import STTEngine, TTSEngine


@dataclass
class VoiceConfig:
    wake_words: list[str] = field(default_factory=lambda: ["jarvis"])
    language: str = "es-ES"
    listen_timeout: float = 5.0


class VoiceModule(JarvisModule):
    name = "voice"
    version = "1.0.0"

    def __init__(self, stt: STTEngine, tts: TTSEngine, config: VoiceConfig | None = None) -> None:
        self.stt = stt
        self.tts = tts
        self.config = config or VoiceConfig()
        self._interrupt_event = threading.Event()
        self._speaking_lock = threading.Lock()
        self._listening = False
        self._last_speaker: str | None = None
        super().__init__()

    def register_actions(self) -> None:
        self.action("listen_once", "Capture one utterance and transcribe it")(
            self.listen_once
        )
        self.action("wait_for_wake_word", "Block until a wake word is heard")(
            self.wait_for_wake_word
        )
        self.action("speak", "Speak text out loud (streaming, interruptible)", PermissionLevel.LOW_RISK)(
            self.speak
        )
        self.action("interrupt", "Stop JARVIS mid-speech", PermissionLevel.LOW_RISK)(
            self.interrupt
        )
        self.action("set_wake_words", "Change the configured wake word(s)", PermissionLevel.LOW_RISK)(
            self.set_wake_words
        )
        self.action("is_speaking", "Whether JARVIS is currently talking")(self.is_speaking)

    # ---- listening ----------------------------------------------------------
    def listen_once(self) -> ActionResult:
        transcript = self.stt.listen_once(timeout=self.config.listen_timeout)
        if not transcript:
            return ActionResult(True, "Silence / nothing understood", {"transcript": ""})
        return ActionResult(True, transcript, {"transcript": transcript})

    def wait_for_wake_word(self, max_attempts: int = 20) -> ActionResult:
        """Loops listen_once() until a configured wake word is detected."""
        self._listening = True
        try:
            for _ in range(max_attempts):
                transcript = self.stt.listen_once(timeout=self.config.listen_timeout)
                if not transcript:
                    continue
                if self._contains_wake_word(transcript):
                    return ActionResult(True, "Wake word detected", {"transcript": transcript})
            return ActionResult(False, "No wake word within max_attempts")
        finally:
            self._listening = False

    def _contains_wake_word(self, transcript: str) -> bool:
        lowered = transcript.lower()
        return any(w.lower() in lowered for w in self.config.wake_words)

    # ---- speaking -------------------------------------------------------------
    def speak(self, text: str) -> ActionResult:
        self._interrupt_event.clear()
        with self._speaking_lock:
            self.tts.speak(text, self._interrupt_event)
        was_interrupted = self._interrupt_event.is_set()
        self._interrupt_event.clear()
        return ActionResult(
            True,
            "Interrupted" if was_interrupted else "Finished speaking",
            {"interrupted": was_interrupted},
        )

    def interrupt(self) -> ActionResult:
        self._interrupt_event.set()
        return ActionResult(True, "Interrupt signal sent")

    def is_speaking(self) -> ActionResult:
        locked = self._speaking_lock.locked()
        return ActionResult(True, "speaking" if locked else "idle", {"speaking": locked})

    # ---- config ----------------------------------------------------------------
    def set_wake_words(self, words: str) -> ActionResult:
        self.config.wake_words = [w.strip() for w in words.split(",") if w.strip()]
        return ActionResult(True, f"Wake words set to {self.config.wake_words}")
