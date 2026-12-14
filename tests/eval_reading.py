"""말을 얼마나 정확히 읽는지 잰다. 실행: python3 -m tests.eval_reading   (AI까지 재려면 USE_AI=1. 요금이 든다)"""
import json
import os
from pathlib import Path

from app.extract import by_ai, by_words, check

CASES = json.loads((Path(__file__).parent / "sentences.json").read_text("utf-8"))


def score(reader):
    wrong = []
    for c in CASES:
        got = check(reader(c["text"]), c["text"])
        want = {"lot": c["lot"], "tests": set(c["tests"]), "copies": c["copies"], "purpose": c.get("purpose", "품질검사")}
        if any((set(got[k]) if k == "tests" else got[k]) != v for k, v in want.items()):
            wrong.append(c["text"])
    return len(CASES) - len(wrong), wrong


if __name__ == "__main__":
    for name, reader in [("낱말 규칙", by_words)] + ([("AI", by_ai)] if os.environ.get("USE_AI") == "1" else []):
        ok, wrong = score(reader)
        print(f"{name}: {ok}/{len(CASES)} 문장 정확", *(f"\n  틀림: {w}" for w in wrong))
