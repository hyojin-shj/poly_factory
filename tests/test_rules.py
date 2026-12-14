import unittest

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


class Reading(unittest.TestCase):
    def test_invented_lot_is_dropped(self):
        raw = {"lot": "SA-1201", "tests": [], "purpose": None, "copies": None}   # AI가 글에 없는 로트를 지어낸 경우
        got = check(raw, "식염수 검사 맡겨줘")
        self.assertIsNone(got["lot"])
        self.assertIn("SA-1208", got["ask"][0])

    def test_product_and_lot_mismatch_is_asked(self):
        self.assertTrue(check(by_words("포도당 SA-1201 검사"), "포도당 SA-1201 검사")["ask"])


if __name__ == "__main__":
    unittest.main()
