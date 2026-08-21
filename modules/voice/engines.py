"""
Pluggable Speech-to-Text / Text-to-Speech engines.

Why an interface instead of hardcoding a library:
- This sandbox has no microphone/speaker, so the real engines
  (SpeechRecognitionSTT, Pyttsx3TTS) can be written and shipped, but only
  the InMemorySTT/InMemoryTTS test doubles can actually be exercised here.
- On your machine you install the extras and flip one line in main.py —
  nothing in VoiceModule or the Orchestrator has to change.
"""
from __future__ import annotations

import abc
import queue
import threading
import time


class STTEngine(abc.ABC):
    @abc.abstractmethod
    def listen_once(self, timeout: float | None = None) -> str:
        """Block until one utterance is captured, return its transcript."""
        raise NotImplementedError


class TTSEngine(abc.ABC):
    @abc.abstractmethod
    def speak(self, text: str, interrupt_event: threading.Event) -> None:
        """
        Speak text. Must check interrupt_event periodically (function 26:
        'Interrupción de JARVIS mientras está hablando') and stop early if set.
        """
        raise NotImplementedError


# ---------------------------------------------------------------------------
# Real engines (require: pip install SpeechRecognition pyttsx3 pyaudio)
# Not exercised in this sandbox (no mic/speaker/network) but this is the
# actual production implementation you run locally.
# ---------------------------------------------------------------------------
class SpeechRecognitionSTT(STTEngine):
    """Uses the `speech_recognition` library with the default microphone."""

    def __init__(self, language: str = "es-ES") -> None:
        import speech_recognition as sr  # local import: optional dependency

        self._sr = sr
        self.recognizer = sr.Recognizer()
        self.microphone = sr.Microphone()
        self.language = language
        with self.microphone as source:
            self.recognizer.adjust_for_ambient_noise(source, duration=0.5)

    def listen_once(self, timeout: float | None = None) -> str:
        with self.microphone as source:
            audio = self.recognizer.listen(source, timeout=timeout)
        try:
            return self.recognizer.recognize_google(audio, language=self.language)
        except self._sr.UnknownValueError:
            return ""
        except self._sr.RequestError as exc:
            raise RuntimeError(f"STT backend error: {exc}") from exc


class Pyttsx3TTS(TTSEngine):
    """Uses `pyttsx3` (offline TTS, works on Windows/macOS/Linux)."""

    def __init__(self, rate: int = 175, voice_id: str | None = None) -> None:
        import pyttsx3  # local import: optional dependency

        self.engine = pyttsx3.init()
        self.engine.setProperty("rate", rate)
        if voice_id:
            self.engine.setProperty("voice", voice_id)

    def speak(self, text: str, interrupt_event: threading.Event) -> None:
        # pyttsx3 has no native mid-sentence cancel, so we speak sentence by
        # sentence and check the interrupt flag between each one (func 26/27).
        for sentence in _split_sentences(text):
            if interrupt_event.is_set():
                break
            self.engine.say(sentence)
            self.engine.runAndWait()


# ---------------------------------------------------------------------------
# Test doubles — real, runnable code used for automated tests and for any
# environment (like this sandbox) without audio hardware.
# ---------------------------------------------------------------------------
class InMemorySTT(STTEngine):
    """Feed it a scripted list of utterances; listen_once() pops one each call."""

    def __init__(self, scripted_utterances: list[str] | None = None) -> None:
        self._queue: "queue.Queue[str]" = queue.Queue()
        for u in scripted_utterances or []:
            self._queue.put(u)

    def push(self, utterance: str) -> None:
        self._queue.put(utterance)

    def listen_once(self, timeout: float | None = None) -> str:
        try:
            return self._queue.get(timeout=timeout or 1.0)
        except queue.Empty:
            return ""


class InMemoryTTS(TTSEngine):
    """Records what would have been spoken instead of using real audio."""

    def __init__(self, speak_delay_per_sentence: float = 0.0) -> None:
        self.spoken: list[str] = []
        self.interrupted_at: int | None = None
        self._delay = speak_delay_per_sentence

    def speak(self, text: str, interrupt_event: threading.Event) -> None:
        for i, sentence in enumerate(_split_sentences(text)):
            if interrupt_event.is_set():
                self.interrupted_at = i
                return
            self.spoken.append(sentence)
            if self._delay:
                time.sleep(self._delay)


def _split_sentences(text: str) -> list[str]:
    parts = [p.strip() for p in text.replace("!", ".").replace("?", ".").split(".")]
    return [p for p in parts if p]
