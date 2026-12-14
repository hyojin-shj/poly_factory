"""사람이 쓴 말을 의뢰서 칸으로 옮긴다.

1. 낱말 규칙이 먼저 읽는다. 모르는 낱말이 하나도 없으면 여기서 끝난다 (토큰 0).
2. 모르는 낱말이 남은 문장만 AI가 읽는다. 로트, 검사, 목적, 부수를 '읽기'만 하고, 어떤 검사가 필요한지는 rules.py 가 정한다.
"""
from __future__ import annotations

import json
import os
import re
from time import perf_counter

from app.rules import LOTS, PRODUCTS, PURPOSES, TESTS

MODEL = "claude-opus-5-5"
WORDS = {"sterility": ("무균",), "endotoxin": ("엔도톡신", "내독소"), "foreign": ("이물",), "particle": ("미립자",),
         "volume": ("실용량", "용량시험"), "assay": ("함량",)}
SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["lot", "tests", "purpose", "copies"],
    "properties": {
        "lot": {"anyOf": [{"type": "string"}, {"type": "null"}], "description": "글에 적힌 로트번호. 없으면 null"},
        "tests": {"type": "array", "items": {"type": "string", "enum": list(TESTS)}, "description": "맡기려는 검사. 전부거나 말이 없으면 빈 배열"},
        "purpose": {"anyOf": [{"type": "string", "enum": list(PURPOSES)}, {"type": "null"}]},
        "copies": {"anyOf": [{"type": "integer"}, {"type": "null"}], "description": "성적서 부수"},
    },
}
SYSTEM = f"""의약품 시험 의뢰 문장을 읽고 의뢰서 칸에 옮긴다. 글에 있는 것만 옮기고, 없는 값은 null 로 둔다.
검사 이름: {json.dumps(TESTS, ensure_ascii=False)}
"무균 빼고 전부"처럼 빼라고 하면 나머지 검사를 모두 적는다. 로트번호는 글에 적힌 그대로 옮긴다."""

LOT = r"[A-Z]{2}-\d{4}"
# 뜻을 아는 낱말과 어미. 문장이 이것만으로 되어 있으면 규칙이 끝까지 읽은 것으로 본다
KNOWN = "|".join(sorted([w for ws in WORDS.values() for w in ws] + [a for p in PRODUCTS.values() for a in p["aliases"]] + """
불용성 시험 검사 품질 수입 검사명령 의뢰 성적서 수액 주사제 주사 로트 필요한 필요해요 전부 모두 다
맡겨야 맡겨줘 맡겨 맡길게요 맡기 부탁 드려요 드립니다 합니다 해주세요 해줘 하는데 주세요 봐주세요 봐줘 줘 요
진행 돌려 요청 발급 준비 필요 필요합니다 해 할게요 할께요 하려고 합니다만 바랍니다 주시기 주시고 주시면 감사하겠습니다 싶습니다 싶고 싶어요 맡기고
시료 제품 가상 염화나트륨 이번에 그리고 같이 함께 좀 건 용 빠짐없이 입니다 인데요 인데 이에요 예요 이요 야 드리며 드리고
이랑 하고 랑 와 과 을 를 은 는 이 가 만 도 의 로 으로 에 에서""".split(), key=len, reverse=True))


def unknown_words(text: str) -> list[str]:
    """규칙이 뜻을 모르는 낱말. 하나라도 있으면 규칙의 답을 믿지 않는다."""
    rest = re.sub(r"\d{1,2}\s*부(?!탁)|(?<=수액 )\d+ML", " ", re.sub(LOT, " ", text.upper()))
    left = [w for w in re.findall(r"[^\W_]+", rest) if not re.fullmatch(f"(?:{KNOWN})+", w)]
    if re.search("전부|모두", text) and any(w in text for ws in WORDS.values() for w in ws):
        left.append("전부")   # "무균이랑 전부"는 하나인지 전부인지 알 수 없다
    return left


def by_words(text: str) -> dict:
    low = text.upper()
    lots = [x for x in LOTS if x in low]
    copies = re.search(r"(\d+)\s*부(?!탁)", re.sub(LOT, " ", low))
    return {"lot": lots[0] if len(lots) == 1 else None,
            "tests": [k for k, words in WORDS.items() if any(w in text for w in words)],
            "purpose": next((p for p in PURPOSES if p[:-2] in text), None), "copies": int(copies[1]) if copies else None}


_seen: dict[str, dict] = {}   # 같은 문장을 다시 물으면 돈을 또 내지 않는다. 서버를 끄면 사라진다
stats = {"requests": 0, "rules_only": 0, "ai_calls": 0, "reused": 0, "input_tokens": 0, "output_tokens": 0}


def by_ai(text: str) -> dict:
    import anthropic

    client = anthropic.Anthropic(timeout=40)
    reply = client.beta.messages.create(
        model=MODEL, max_tokens=4000, system=SYSTEM, messages=[{"role": "user", "content": text}],
        output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}},
        betas=["server-side-fallback-2026-07-01"], fallbacks="default")
    if reply.stop_reason != "end_turn":
        raise RuntimeError(f"AI가 답을 끝내지 못함: {reply.stop_reason}")
    stats["ai_calls"] += 1
    stats["input_tokens"] += reply.usage.input_tokens
    stats["output_tokens"] += reply.usage.output_tokens
    return {**json.loads(next(b.text for b in reply.content if b.type == "text")), "tokens": [reply.usage.input_tokens, reply.usage.output_tokens]}


def check(raw: dict, text: str) -> dict:
    """읽은 값을 그대로 믿지 않는다. 글에 없거나 장부에 없는 로트는 버리고 사람에게 묻는다."""
    ask = []
    lot = (raw.get("lot") or "").upper() or None
    if lot not in LOTS or lot not in text.upper():
        lot = None
        named = [pid for pid, p in PRODUCTS.items() if any(a in text for a in p["aliases"])]
        options = [x for x, v in LOTS.items() if not named or v["product"] in named]
        ask.append("어느 로트인가요? " + ", ".join(options))
    else:
        named = [pid for pid, p in PRODUCTS.items() if any(a in text for a in p["aliases"])]
        if named and LOTS[lot]["product"] not in named:
            ask.append(f"{lot}는 {PRODUCTS[LOTS[lot]['product']]['name']}입니다. 제품과 로트가 맞는지 확인해 주세요")
    copies = raw.get("copies")
    if copies is not None and not 1 <= copies <= 20:
        ask.append("성적서는 1~20부까지 적을 수 있습니다")
        copies = None
    return {"lot": lot, "tests": [t for t in raw.get("tests") or [] if t in TESTS], "purpose": raw.get("purpose") if raw.get("purpose") in PURPOSES else "품질검사",
            "copies": copies or 1, "ask": ask}


def read(text: str) -> dict:
    """읽은 값과, 어느 단계가 무엇을 했는지 적은 trace 를 함께 돌려준다."""
    start = perf_counter()
    stats["requests"] += 1
    unknown, raw, by, doubt = unknown_words(text), by_words(text), "낱말 규칙", []
    trace = [{"step": "낱말 규칙", "state": "ask" if unknown else "done", "note": f"모르는 말: {', '.join(unknown)}" if unknown else "모두 아는 말"}]
    if not unknown:
        stats["rules_only"] += 1
        trace.append({"step": "AI 읽기", "state": "skip", "note": "부르지 않음, 0토큰"})
    elif os.environ.get("USE_AI") == "1":
        try:
            if text in _seen:
                stats["reused"] += 1
                raw, note = _seen[text], "앞서 읽은 답을 다시 씀, 0토큰"
            else:
                raw = by_ai(text)
                if len(_seen) >= 500:
                    _seen.clear()
                _seen[text] = raw
                note = "입력 {} 출력 {} 토큰".format(*raw["tokens"])
            by = "AI"
            trace.append({"step": "AI 읽기", "state": "done", "note": note})
        except Exception as exc:   # AI가 안 돼도 일은 계속되어야 한다
            print(f"AI 호출 실패, 낱말 규칙으로 대신함: {type(exc).__name__}: {exc}")
            trace.append({"step": "AI 읽기", "state": "fail", "note": "호출 실패, 검사를 모두 넣어 둠"})
    else:
        trace.append({"step": "AI 읽기", "state": "fail", "note": "꺼져 있음, 검사를 모두 넣어 둠"})
    if unknown and by != "AI":
        raw = {**raw, "tests": []}   # "무균 빼고"를 무균만으로 읽는 일이 없게, 다 읽지 못하면 필요한 검사를 모두 넣어 둔다
        doubt = [f"다 읽지 못했습니다 (모르는 말: {', '.join(unknown)}). 검사와 부수를 직접 확인해 주세요"]
    got = check(raw, text)
    trace.append({"step": "장부 대조", "state": "done" if got["lot"] else "ask", "note": got["lot"] or "로트를 되물음"})
    got["ask"] += doubt
    return {**got, "by": by, "trace": trace, "ms": round((perf_counter() - start) * 1000, 1)}
