"""가능한 의뢰 조합을 모두 넣어 빠진 검사를 정확히 알려 주는지 잰다. 정답은 rules.py 를 쓰지 않고 손으로 적었다.
규칙을 뜻대로 옮겼는지 보는 시험이며, 법 해석이 맞는지는 현업 확인이 필요하다. 실행: python3 -m tests.bench_form"""
from itertools import combinations
from time import perf_counter

from app.rules import build_request

ALL = {"무균시험", "엔도톡신시험", "불용성이물시험", "불용성미립자시험", "실용량시험", "함량시험"}
KEY = dict(zip(("sterility", "endotoxin", "foreign", "particle", "volume", "assay"), ("무균시험", "엔도톡신시험", "불용성이물시험", "불용성미립자시험", "실용량시험", "함량시험")))
ANSWER = {"SA-1201": (ALL, "30일", set()), "SA-1208": (ALL, "30일", set()), "GL-1205": (ALL, "55일", set()),
          "VI-1103": (ALL - {"엔도톡신시험"}, "30일", {"통관예정보고서 1부를 준비해 주세요"})}

if __name__ == "__main__":
    n = wrong = with_gap = 0
    start = perf_counter()
    for lot, (need, days, papers) in ANSWER.items():
        for size in range(1, 7):
            for picked in combinations(KEY, size):
                for purpose in ("품질검사", "수입검사", "검사명령검사"):
                    r = build_request(lot, list(picked), purpose)
                    missing = {f"{t}이 빠졌습니다" for t in need - {KEY[k] for k in picked}}
                    want = missing | papers | ({"수입 제품입니다. 의뢰목적이 수입검사인지 확인해 주세요"} if lot == "VI-1103" and purpose == "품질검사" else set())
                    n += 1
                    with_gap += bool(missing)
                    wrong += set(r["todo"]) != want or r["form"]["처리기간"] != days or r["ready"] != (not want)
    form = build_request("SA-1201")["form"]
    print(f"의뢰 조합 {n}개, 검사가 빠진 조합 {with_gap}개, 판정이 틀린 조합 {wrong}개, 한 건 {(perf_counter() - start) * 1000 / n:.3f}ms")
    print(f"의뢰서 {len(form)}칸 중 자동으로 채운 칸 {sum(bool(v) for v in form.values())}, 빈칸 {[k for k, v in form.items() if not v]}")
