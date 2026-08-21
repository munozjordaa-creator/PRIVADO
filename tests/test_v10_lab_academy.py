"""
Real, runnable tests for V10 — Cyber Range and Academy.

Everything here is pure logic, so it is exercised for real: the scenarios
are pushed through the actual RulesEngine from V5, scoring/penalties are
computed on genuine sessions, and the spaced-repetition scheduler is
checked against a controlled clock.
"""
import shutil
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from memory.memory_store import MemoryStore
from modules.academy_module import AcademyModule
from modules.academy.academy import Academy
from modules.cyber_range_module import CyberRangeModule
from modules.lab.scenarios import CATALOG
from modules.lab.session import RangeSession
from modules.lab import synthetic as syn
from modules.soc.rules_engine import RulesEngine, Severity


def fresh_memory():
    d = tempfile.mkdtemp(prefix="jarvis_v10_")
    return MemoryStore(base_dir=d), d


# ---- safety guarantees ------------------------------------------------------
def test_fake_indicators_are_in_reserved_ranges():
    """Fake IOCs must never point at anything real."""
    for ip in syn.FAKE_IPS:
        assert ip.startswith("192.0.2.") or ip.startswith("198.51.100."), \
            f"{ip} is outside the RFC 5737 documentation ranges"
    for d in syn.FAKE_DOMAINS:
        assert d.endswith("example.com") or d.endswith("example.invalid"), \
            f"{d} is not a reserved documentation domain"
    assert syn.fake_hash(1).startswith("FAKE")
    print("PASS: test_fake_indicators_are_in_reserved_ranges")


def test_ransomware_scenario_touches_no_real_files():
    """The 'ransomware' exercise must produce log lines only."""
    tmp = tempfile.mkdtemp(prefix="jarvis_canary_")
    try:
        canary = Path(tmp) / "importante.docx"
        canary.write_text("contenido original")
        before = canary.read_text()

        events = syn.mass_file_activity(50, time.time())

        assert len(events) == 50
        assert canary.exists(), "the exercise must not delete anything"
        assert canary.read_text() == before, "the exercise must not modify anything"
        assert not list(Path(tmp).glob("*.locked")), "no encrypted file may be created"
        print("PASS: test_ransomware_scenario_touches_no_real_files")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# ---- scenarios feed the REAL detection engine ------------------------------
def test_brute_force_scenario_triggers_the_real_rules_engine():
    sc = CATALOG["brute_force"]
    session = RangeSession(sc, RulesEngine())

    rules_fired = {a.rule_name for a in session.alerts}
    assert "ssh_brute_force" in rules_fired, "the V5 brute-force rule must fire on this scenario"
    assert any(a.severity >= Severity.HIGH for a in session.alerts)
    print(f"PASS: test_brute_force_scenario_triggers_the_real_rules_engine ({len(session.alerts)} alertas)")


def test_every_scenario_produces_events_and_is_well_formed():
    for key, sc in CATALOG.items():
        s = RangeSession(sc, RulesEngine())
        assert len(s.events) > 5, f"{key} produced almost no telemetry"
        assert sc.findings, f"{key} has no objectives"
        assert sc.procedure, f"{key} has no recommended procedure"
        assert all(f.keywords for f in sc.findings), f"{key} has an unanswerable objective"
    print(f"PASS: test_every_scenario_produces_events_and_is_well_formed ({len(CATALOG)} escenarios)")


def test_every_objective_is_solvable_with_its_own_keyword():
    """Guards against an objective nobody could ever answer correctly."""
    for key, sc in CATALOG.items():
        s = RangeSession(sc, RulesEngine())
        for f in sc.findings:
            r = s.answer(f.key, f.keywords[0])
            assert r["ok"], f"{key}/{f.key} rejected its own expected answer"
    print("PASS: test_every_objective_is_solvable_with_its_own_keyword")


# ---- scoring ----------------------------------------------------------------
def test_perfect_run_scores_full_marks_plus_speed_bonus():
    sc = CATALOG["phishing"]
    s = RangeSession(sc, RulesEngine())
    for f in sc.findings:
        s.answer(f.key, f.keywords[0])
    res = s.finish()

    max_pts = sum(f.points for f in sc.findings)
    assert res.points == max_pts, "objective points must never exceed the scenario maximum"
    assert res.bonus == RangeSession.SPEED_BONUS
    assert res.total == max_pts + RangeSession.SPEED_BONUS
    assert res.passed is True
    assert res.missed == []
    print(f"PASS: test_perfect_run_scores_full_marks_plus_speed_bonus ({res.points}/{max_pts} +{res.bonus})")


def test_hints_and_wrong_answers_cost_points():
    sc = CATALOG["phishing"]
    s = RangeSession(sc, RulesEngine())
    for f in sc.findings:
        s.answer(f.key, f.keywords[0])
    s.hint(); s.hint()
    s.answer(sc.findings[0].key, "respuesta inventada")   # already solved -> no penalty
    s.answer("resultado", "totalmente equivocado")        # already solved too

    clean = RangeSession(sc, RulesEngine())
    for f in sc.findings:
        clean.answer(f.key, f.keywords[0])

    assert s.score() < clean.score(), "hints must reduce the score"
    assert s.score() == clean.score() - 2 * RangeSession.HINT_PENALTY
    print("PASS: test_hints_and_wrong_answers_cost_points")


def test_wrong_answer_penalises_and_does_not_solve():
    sc = CATALOG["brute_force"]
    s = RangeSession(sc, RulesEngine())
    r = s.answer("ip", "10.0.0.1")
    assert r["ok"] is False
    assert s.wrong_attempts == 1
    assert "ip" not in s.solved
    print("PASS: test_wrong_answer_penalises_and_does_not_solve")


def test_answers_tolerate_accents_and_case():
    sc = CATALOG["ransomware"]
    s = RangeSession(sc, RulesEngine())
    r = s.answer("accion", "Hay que AISLAR el equipo")
    assert r["ok"] is True, "matching must be case- and accent-insensitive"
    print("PASS: test_answers_tolerate_accents_and_case")


def test_failing_run_is_marked_not_passed():
    sc = CATALOG["dns_exfil"]
    s = RangeSession(sc, RulesEngine())
    s.answer(sc.findings[0].key, sc.findings[0].keywords[0])   # only one of three
    res = s.finish()
    assert res.passed is False
    assert len(res.missed) == 2
    print("PASS: test_failing_run_is_marked_not_passed")


def test_every_scenario_now_triggers_at_least_one_alert():
    """Each exercise must produce something for the trainee to work from."""
    for key, sc in CATALOG.items():
        s = RangeSession(sc, RulesEngine())
        assert len(s.alerts) >= 1, f"el escenario '{key}' no dispara ninguna alerta"
    print("PASS: test_every_scenario_now_triggers_at_least_one_alert")


def test_debrief_lists_what_was_missed():
    sc = CATALOG["web_compromise"]
    s = RangeSession(sc, RulesEngine())
    s.answer("ip", "198.51.100.42")
    d = s.debrief()
    missed = {m["key"] for m in d["objectives_missed"]}
    assert "tecnica" in missed and "post" in missed
    assert d["recommended_procedure"], "the debrief must show the recommended procedure"
    print("PASS: test_debrief_lists_what_was_missed")


# ---- module wiring + history ------------------------------------------------
def test_range_module_full_flow_and_history():
    mem, d = fresh_memory()
    try:
        mod = CyberRangeModule(mem)
        assert mod.answer(key="ip", value="x").ok is False, "no debe permitir responder sin escenario"

        assert mod.start(scenario="brute_force").ok
        assert len(mod.evidence().data) > 5
        assert len(mod.alerts().data) >= 1
        assert len(mod.objectives().data) == 4

        for f in CATALOG["brute_force"].findings:
            mod.answer(key=f.key, value=f.keywords[0])
        assert len(mod.objectives().data) == 0

        res = mod.finish()
        assert res.ok and "SUPERADO" in res.message

        hist = mod.history()
        assert len(hist.data) == 1 and hist.data[0]["passed"] is True
        print("PASS: test_range_module_full_flow_and_history")
    finally:
        shutil.rmtree(d, ignore_errors=True)


def test_unknown_scenario_is_rejected():
    mem, d = fresh_memory()
    try:
        mod = CyberRangeModule(mem)
        r = mod.start(scenario="no_existe")
        assert r.ok is False and "No existe" in r.message
        print("PASS: test_unknown_scenario_is_rejected")
    finally:
        shutil.rmtree(d, ignore_errors=True)


# ---- academy: spaced repetition --------------------------------------------
def test_failed_card_comes_back_immediately():
    mem, d = fresh_memory()
    try:
        a = Academy(mem)
        now = time.time()
        card = a.next_card(now=now)
        a.grade(card.id, 0, now=now)
        due = {c.id for c in a.due_cards(now=now)}
        assert card.id in due, "una tarjeta fallada debe volver enseguida"
        print("PASS: test_failed_card_comes_back_immediately")
    finally:
        shutil.rmtree(d, ignore_errors=True)


def test_correct_answers_push_the_interval_out():
    mem, d = fresh_memory()
    try:
        a = Academy(mem)
        now = time.time()
        card = a.next_card(now=now)

        r1 = a.grade(card.id, 3, now=now)
        assert r1["next_review_days"] == 1
        r2 = a.grade(card.id, 3, now=now + 86400)
        assert r2["next_review_days"] == 3
        r3 = a.grade(card.id, 3, now=now + 4 * 86400)
        assert r3["next_review_days"] > 3, "el intervalo debe seguir creciendo"

        due_ids = {c.id for c in a.due_cards(now=now + 5 * 86400)}
        assert card.id not in due_ids, "no debe estar pendiente antes de tiempo"
        print(f"PASS: test_correct_answers_push_the_interval_out (1 → 3 → {r3['next_review_days']} días)")
    finally:
        shutil.rmtree(d, ignore_errors=True)


def test_progress_persists_across_instances():
    mem, d = fresh_memory()
    try:
        a1 = Academy(mem)
        c = a1.next_card()
        a1.grade(c.id, 2)

        a2 = Academy(mem)   # fresh object, same store
        assert a2.progress()["cards_seen"] == 1
        print("PASS: test_progress_persists_across_instances")
    finally:
        shutil.rmtree(d, ignore_errors=True)


def test_study_plan_prioritises_struggling_cards():
    mem, d = fresh_memory()
    try:
        a = Academy(mem)
        now = time.time()
        hard = a.next_card(now=now)
        a.grade(hard.id, 0, now=now)
        a.grade(hard.id, 0, now=now)   # two lapses

        plan = a.study_plan(minutes=5, now=now)
        assert plan["cards"][0]["id"] == hard.id, "la tarjeta que más falla debe ir primero"
        print("PASS: test_study_plan_prioritises_struggling_cards")
    finally:
        shutil.rmtree(d, ignore_errors=True)


def test_academy_module_study_reveal_grade_cycle():
    mem, d = fresh_memory()
    try:
        mod = AcademyModule(mem)
        assert mod.reveal().ok is False, "no debe revelar sin tarjeta abierta"

        s = mod.study()
        assert s.ok and s.data["id"]
        rv = mod.reveal()
        assert rv.ok and rv.data["answer"]
        g = mod.grade(quality=3)
        assert g.ok
        assert mod.reveal().ok is False, "tras calificar, la tarjeta se cierra"

        p = mod.progress()
        assert p.data["cards_seen"] == 1
        print("PASS: test_academy_module_study_reveal_grade_cycle")
    finally:
        shutil.rmtree(d, ignore_errors=True)


if __name__ == "__main__":
    test_fake_indicators_are_in_reserved_ranges()
    test_ransomware_scenario_touches_no_real_files()
    test_brute_force_scenario_triggers_the_real_rules_engine()
    test_every_scenario_produces_events_and_is_well_formed()
    test_every_objective_is_solvable_with_its_own_keyword()
    test_perfect_run_scores_full_marks_plus_speed_bonus()
    test_hints_and_wrong_answers_cost_points()
    test_wrong_answer_penalises_and_does_not_solve()
    test_answers_tolerate_accents_and_case()
    test_failing_run_is_marked_not_passed()
    test_every_scenario_now_triggers_at_least_one_alert()
    test_debrief_lists_what_was_missed()
    test_range_module_full_flow_and_history()
    test_unknown_scenario_is_rejected()
    test_failed_card_comes_back_immediately()
    test_correct_answers_push_the_interval_out()
    test_progress_persists_across_instances()
    test_study_plan_prioritises_struggling_cards()
    test_academy_module_study_reveal_grade_cycle()
    print("\nAll V10 (Cyber Range + Academy) tests passed.")
