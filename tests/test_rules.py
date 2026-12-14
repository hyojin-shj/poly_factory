import os
import unittest
from unittest import mock

from app import extract, materials
from app.extract import by_words, check
from app.rules import LOTS, build_request


def names(r, required=True):
    return {t["key"] for t in r["tests"] if t["required"] == required}


class Rules(unittest.TestCase):
    def test_big_infusion(self):
        r = build_request("SA-1201")
        self.assertTrue(r["ready"])
        self.assertEqual(len(names(r)), 6)
        self.assertIn("25개 이하", next(t for t in r["tests"] if t["key"] == "particle")["criterion"])
        self.assertEqual(r["form"]["처리기간"], "30일")

    def test_two_ingredients_take_55_days(self):
        self.assertEqual(build_request("GL-1205")["form"]["처리기간"], "55일")

    def test_small_imported_muscle_injection(self):
        r = build_request("VI-1103", purpose="수입검사")
        self.assertEqual(names(r, False), {"endotoxin"})
        self.assertIn("6000개", next(t for t in r["tests"] if t["key"] == "particle")["criterion"])
        self.assertEqual(r["todo"], ["통관예정보고서 1부를 준비해 주세요"])

    def test_missing_test_is_reported(self):
        r = build_request("SA-1201", ["sterility"])
        self.assertFalse(r["ready"])
        self.assertEqual(len(r["todo"]), 5)

    def test_bad_input_is_refused(self):
        for args in (("없음",), ("SA-1201", ["x"]), ("SA-1201", None, "아무거나"), ("SA-1201", None, "품질검사", 0), ("SA-1201", None, "품질검사", True)):
            with self.assertRaises(ValueError):
                build_request(*args)

    def test_every_lot_builds(self):
        for lot in LOTS:
            self.assertTrue(build_request(lot)["form"]["시험ㆍ검사 항목"])


class SecondLine(unittest.TestCase):
    def setUp(self):
        materials.choose(None)
        self.addCleanup(materials.choose, None)

    def test_charge_matches_hand_calculation(self):
        # 50kg ÷ (0.996 × 0.909) = 55.23, 50kg ÷ (0.997 × 0.998) = 50.25
        self.assertEqual([materials.row(k)["charge_kg"] for k in "AC"], [55.23, 50.25])

    def test_same_weight_of_anhydrous_is_out_of_limit(self):
        m = materials.row("C")
        self.assertEqual((m["if_unchanged"], m["unchanged_ok"]), (109.9, False))
        self.assertTrue(materials.row("B")["unchanged_ok"])

    def test_current_and_untested_materials_are_refused(self):
        for bad in ("A", "D", "Z"):
            with self.assertRaises(ValueError):
                materials.choose(bad)
        self.assertIsNone(materials.line2["material"])

    def test_filling_waits_for_the_sample(self):
        with self.assertRaises(ValueError):
            materials.sample(100, 4.5)   # 2라인이 꺼져 있다
        self.assertFalse(build_request("GL-1215")["ready"])
        materials.choose("C")
        self.assertIn("공정 검사", build_request("GL-1215")["todo"][0])
        self.assertFalse(materials.sample(109.9, 4.5)["line2"]["sample"]["ok"])
        self.assertFalse(build_request("GL-1215")["ready"])
        self.assertTrue(materials.sample(105, 3.2)["line2"]["sample"]["ok"])
        r = build_request("GL-1215")
        self.assertTrue(r["ready"])
        self.assertIn("무수포도당 C사 (1,000L에 50.25kg, 기존 55.23kg)", r["form"]["제조법 및 참고사항"])

    def test_bad_sample_values_are_refused(self):
        materials.choose("B")
        for v in (float("nan"), float("inf"), "100", None, True):
            with self.assertRaises(ValueError):
                materials.sample(v, 4.5)

    def test_material_cannot_change_while_running(self):
        materials.choose("B")
        with self.assertRaises(ValueError):
            materials.choose("C")


class Reading(unittest.TestCase):
    def test_invented_lot_is_dropped(self):
        raw = {"lot": "SA-1201", "tests": [], "purpose": None, "copies": None}   # AI가 글에 없는 로트를 지어낸 경우
        got = check(raw, "식염수 검사 맡겨줘")
        self.assertIsNone(got["lot"])
        self.assertIn("SA-1208", got["ask"][0])

    def test_product_and_lot_mismatch_is_asked(self):
        self.assertTrue(check(by_words("포도당 SA-1201 검사"), "포도당 SA-1201 검사")["ask"])

    def test_please_is_not_copies(self):
        self.assertIsNone(by_words("SA-1208 부탁드려요")["copies"])

    def test_rules_never_finish_a_sentence_wrongly(self):
        from tests.eval_reading import run
        with mock.patch("builtins.print"), mock.patch.dict(os.environ, {"USE_AI": "0"}):
            self.assertEqual([w for f in ("sentences.json", "sentences_new.json", "sentences_100.json", "sentences_100b.json") for w in run(f)], [])

    def test_ai_only_for_unknown_words_and_once(self):
        answer = {"lot": "SA-1201", "tests": ["endotoxin"], "purpose": None, "copies": None, "tokens": [10, 5]}
        extract._seen.clear()
        with mock.patch.dict(os.environ, {"USE_AI": "1"}), mock.patch.object(extract, "by_ai", return_value=answer) as ai:
            extract.read("SA-1201 무균시험 해줘")
            self.assertEqual(ai.call_count, 0)
            for _ in range(2):
                got = extract.read("SA-1201 무균 빼고 엔도톡신")
            self.assertEqual((ai.call_count, got["by"]), (1, "AI"))

    def test_unread_words_are_told_when_ai_fails(self):
        extract._seen.clear()
        with mock.patch.dict(os.environ, {"USE_AI": "1"}), mock.patch.object(extract, "by_ai", side_effect=RuntimeError), mock.patch("builtins.print"):
            got = extract.read("SA-1201 무균 빼고 전부")
        self.assertIn("빼고", got["ask"][0])
        self.assertEqual(got["tests"], [])   # 빈 목록은 필요한 검사 전부라는 뜻


if __name__ == "__main__":
    unittest.main()
