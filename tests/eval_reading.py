"""말을 얼마나 정확히 읽고, AI를 얼마나 덜 부르는지 잰다.
실행: python3 -m tests.eval_reading   (AI까지 재려면 USE_AI=1. 요금이 든다)"""
import json
import os
from pathlib import Path

from app.extract import by_ai, by_words, check, stats, unknown_words

HERE = Path(__file__).parent
PRICE = (4, 20)   # Claude Opus 5.5 의 100만 토큰당 달러 (입력, 출력). 2026-11 기준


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
        missed = []
        for c in hard:
            try:
                raw = by_ai(c["text"])
                if not right(raw, c):
                    missed.append(f"{c['text']}  ->  {raw}")
            except Exception as exc:   # 한 문장이 실패해도 나머지는 잰다
                missed.append(f"{c['text']}  ->  호출 실패 {type(exc).__name__}: {str(exc)[:150]}")
        print(f"  AI가 맞힌 문장 {len(hard) - len(missed)}/{len(hard)}", *(f"\n    틀림: {w}" for w in missed))
    return wrong


if __name__ == "__main__":
    for f in ("sentences.json", "sentences_new.json"):
        run(f)
    if stats["ai_calls"]:
        n, i, o = stats["ai_calls"], stats["input_tokens"], stats["output_tokens"]
        cost = (i * PRICE[0] + o * PRICE[1]) / 1e6
        print(f"AI 호출 {n}번: 입력 {i} 출력 {o} 토큰, ${cost:.4f} (한 번에 평균 입력 {i / n:.0f} 출력 {o / n:.0f} 토큰, ${cost / n:.5f})")
