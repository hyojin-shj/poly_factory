"""다른 AI 모델(Sonnet 5.5)이 쓴 문장 100개로 규칙만 쓸 때와 규칙 + AI 를 비교한다.
sentences_100.json 은 낱말을 보탤 때 본 문장, sentences_100b.json 은 그 뒤에 만든 처음 보는 문장이다.
실행: USE_AI=1 python3 -m tests.bench_reading   (AI를 62번 부른다. 약 0.3달러)"""
import json
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from statistics import median
from time import perf_counter

from app.extract import by_ai, by_words, check, unknown_words
from app.rules import build_request
from tests.eval_reading import PRICE

CASES = json.loads((Path(__file__).parent / "sentences_100b.json").read_text("utf-8"))


def chosen(lot, tests):   # "전부"와 검사를 모두 늘어놓은 답은 의뢰서가 같으니 같은 답이다
    return {t["key"] for t in build_request(lot, tests)["tests"] if t["chosen"]}


def right(raw, c):
    got = check(raw, c["text"])
    if c["lot"] is None:
        return got["lot"] is None   # 로트를 모르거나 장부에 없으면 되물어야 한다
    return (got["lot"], got["copies"], got["purpose"]) == (c["lot"], c["copies"], c["purpose"]) and chosen(got["lot"], got["tests"]) == chosen(c["lot"], c["tests"])


def timed(text):
    start = perf_counter()
    raw = by_ai(text)
    return raw, perf_counter() - start


def dollars(raws):
    return sum(r["tokens"][0] * PRICE[0] + r["tokens"][1] * PRICE[1] for r in raws) / 1e6


if __name__ == "__main__":
    if os.environ.get("USE_AI") != "1":
        raise SystemExit(__doc__)
    start = perf_counter()
    words = [by_words(c["text"]) for c in CASES]
    hard = [i for i, c in enumerate(CASES) if unknown_words(c["text"])]
    rule_ms = (perf_counter() - start) * 1000 / len(CASES)
    with ThreadPoolExecutor(4) as pool:
        answers = dict(zip(hard, pool.map(timed, [CASES[i]["text"] for i in hard])))
    mixed = [answers[i][0] if i in answers else w for i, w in enumerate(words)]
    for name, raws in (("규칙만", words), ("규칙 + AI", mixed)):
        bad = [i for i, (r, c) in enumerate(zip(raws, CASES)) if not right(r, c)]
        print(f"{name}: 정답 {len(CASES) - len(bad)}/{len(CASES)}")
        if raws is mixed:
            for i in bad:
                print(f"    틀림 {i} ({'AI' if i in answers else '규칙'}): {CASES[i]['text']} -> {raws[i]}")
    fake = [i for i in hard if CASES[i].get("fake_lot")]
    print(f"장부에 없는 로트: AI가 그대로 옮김 {sum(answers[i][0]['lot'] == CASES[i]['fake_lot'] for i in fake)}/{len(fake)}, 검증 뒤 통과 {sum(check(mixed[i], CASES[i]['text'])['lot'] is not None for i in fake)}")
    cost, sec = dollars([a[0] for a in answers.values()]), sorted(a[1] for a in answers.values())
    print(f"규칙이 끝냄 {len(CASES) - len(hard)}, AI로 {len(hard)}, 비용 ${cost:.4f} (모두 AI로 보내면 약 ${cost / len(hard) * len(CASES):.4f} 로 추정)")
    print(f"속도: 규칙 한 문장 {rule_ms:.3f}ms, AI 중앙값 {median(sec):.2f}초, 가장 느린 것 {sec[-1]:.2f}초")
