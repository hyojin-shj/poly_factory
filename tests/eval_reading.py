"""말을 얼마나 정확히 읽고, AI를 얼마나 덜 부르는지 잰다.
실행: python3 -m tests.eval_reading   (AI까지 재려면 USE_AI=1. 요금이 든다)"""
import json
import os
from pathlib import Path

from app.extract import by_ai, by_words, check, stats, unknown_words

HERE = Path(__file__).parent


def right(raw, c):
    got = check(raw, c["text"])
    want = {"lot": c["lot"], "tests": set(c["tests"]), "copies": c["copies"], "purpose": c.get("purpose", "품질검사")}
    return all((set(got[k]) if k == "tests" else got[k]) == v for k, v in want.items())


def run(name):
    cases = json.loads((HERE / name).read_text("utf-8"))
    sure = [c for c in cases if not unknown_words(c["text"])]
    hard = [c for c in cases if unknown_words(c["text"])]
    wrong = [c["text"] for c in sure if not right(by_words(c["text"]), c)]
    rules_all = sum(right(by_words(c["text"]), c) for c in cases)
    print(f"{name}: {len(cases)}문장\n  규칙만 썼을 때 정확 {rules_all}\n  규칙이 끝낸 문장 {len(sure)} (그중 틀림 {len(wrong)})\n  AI로 넘길 문장 {len(hard)}", *(f"\n    확신하고 틀림: {w}" for w in wrong))
    if os.environ.get("USE_AI") == "1":
        missed = [c["text"] for c in hard if not right(by_ai(c["text"]), c)]
        print(f"  AI가 맞힌 문장 {len(hard) - len(missed)}/{len(hard)}", *(f"\n    틀림: {w}" for w in missed))
    return wrong


if __name__ == "__main__":
    for f in ("sentences.json", "sentences_new.json"):
        run(f)
    if stats["ai_calls"]:
        print(stats)
