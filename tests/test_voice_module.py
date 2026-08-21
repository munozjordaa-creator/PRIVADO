"""
Real, runnable tests for the voice module — using the InMemory STT/TTS test
doubles since this environment has no microphone/speaker. They exercise the
exact same VoiceModule code path that talks to real hardware on your machine.
"""
import threading
import time
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from core.orchestrator import Orchestrator
from modules.voice.engines import InMemorySTT, InMemoryTTS
from modules.voice.voice_module import VoiceConfig, VoiceModule


def test_wake_word_detected_after_noise():
    stt = InMemorySTT(["qué tal", "oye jarvis enciende la luz"])
    tts = InMemoryTTS()
    voice = VoiceModule(stt, tts, VoiceConfig(wake_words=["jarvis"]))

    result = voice.wait_for_wake_word(max_attempts=5)

    assert result.ok, "Should detect the wake word on the second utterance"
    assert "jarvis" in result.data["transcript"].lower()
    print("PASS: test_wake_word_detected_after_noise")


def test_wake_word_multiple_configured():
    stt = InMemorySTT(["ordenador enciende la luz"])
    tts = InMemoryTTS()
    voice = VoiceModule(stt, tts, VoiceConfig(wake_words=["jarvis", "ordenador"]))

    result = voice.wait_for_wake_word(max_attempts=1)

    assert result.ok, "Should support multiple configured wake words (func 552)"
    print("PASS: test_wake_word_multiple_configured")


def test_speak_streams_sentence_by_sentence():
    stt = InMemorySTT()
    tts = InMemoryTTS()
    voice = VoiceModule(stt, tts)

    result = voice.speak("Hola. Soy Jarvis. Todo funciona.")

    assert result.ok
    assert result.data["interrupted"] is False
    assert tts.spoken == ["Hola", "Soy Jarvis", "Todo funciona"]
    print("PASS: test_speak_streams_sentence_by_sentence")


def test_interrupt_stops_speech_mid_sentence():
    stt = InMemorySTT()
    tts = InMemoryTTS(speak_delay_per_sentence=0.2)
    voice = VoiceModule(stt, tts)

    speak_thread = threading.Thread(
        target=voice.speak, args=("Primera frase. Segunda frase. Tercera frase.",)
    )
    speak_thread.start()
    time.sleep(0.1)  # let it start speaking the first sentence
    voice.interrupt()
    speak_thread.join(timeout=2)

    assert len(tts.spoken) < 3, "Interrupt should stop before all sentences are spoken"
    assert tts.interrupted_at is not None
    print(f"PASS: test_interrupt_stops_speech_mid_sentence (stopped after {len(tts.spoken)} sentence(s))")


def test_voice_module_wired_into_orchestrator():
    """Same registration/permission/audit path as pc_control and system_monitor."""
    core = Orchestrator(audit_log_path="data/test_audit_log.jsonl")
    stt = InMemorySTT(["hola jarvis"])
    tts = InMemoryTTS()
    core.register_module(VoiceModule(stt, tts))

    listen_result = core.run("voice", "listen_once")
    assert listen_result.ok
    assert listen_result.data["transcript"] == "hola jarvis"

    speak_result = core.run("voice", "speak", text="Confirmado.")
    assert speak_result.ok
    assert tts.spoken == ["Confirmado"]

    print("PASS: test_voice_module_wired_into_orchestrator")


if __name__ == "__main__":
    test_wake_word_detected_after_noise()
    test_wake_word_multiple_configured()
    test_speak_streams_sentence_by_sentence()
    test_interrupt_stops_speech_mid_sentence()
    test_voice_module_wired_into_orchestrator()
    print("\nAll voice module tests passed.")
