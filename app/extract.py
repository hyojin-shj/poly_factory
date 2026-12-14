"""사람이 쓴 말을 의뢰서 칸으로 옮긴다. AI가 있으면 AI가, 없으면 낱말 규칙이 한다.

AI는 로트, 검사, 목적, 부수를 '읽기'만 한다. 어떤 검사가 필요한지는 rules.py 가 정한다.
"""
from __future__ import annotations

import json
import os
import re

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


def by_words(text: str) -> dict:
    low = text.upper()
    lots = [x for x in LOTS if x in low]
    copies = re.search(r"(\d+)\s*부", text)
    return {"lot": lots[0] if len(lots) == 1 else None,
            "tests": [k for k, words in WORDS.items() if any(w in text for w in words)],
            "purpose": next((p for p in PURPOSES if p[:-2] in text), None), "copies": int(copies[1]) if copies else None}


def by_ai(text: str) -> dict:
    import anthropic

    client = anthropic.Anthropic(timeout=40)
    reply = client.beta.messages.create(
        model=MODEL, max_tokens=4000, system=SYSTEM, messages=[{"role": "user", "content": text}],
        output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}},
        betas=["server-side-fallback-2026-07-01"], fallbacks="default")
    if reply.stop_reason != "end_turn":
        raise RuntimeError(f"AI가 답을 끝내지 못함: {reply.stop_reason}")
    return json.loads(next(b.text for b in reply.content if b.type == "text"))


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
            ask.append(f"{lot}는 {PRODUCTS[LOTS[lot]['product']]['name']}예요. 제품과 로트가 맞는지 확인해 주세요")
    copies = raw.get("copies")
    if copies is not None and not 1 <= copies <= 20:
        ask.append("성적서는 1~20부까지 적을 수 있어요")
        copies = None
    return {"lot": lot, "tests": [t for t in raw.get("tests") or [] if t in TESTS], "purpose": raw.get("purpose") if raw.get("purpose") in PURPOSES else "품질검사",
            "copies": copies or 1, "ask": ask}


def read(text: str) -> dict:
    if os.environ.get("USE_AI") == "1":
        try:
            return {**check(by_ai(text), text), "by": "AI"}
        except Exception as exc:   # AI가 안 돼도 일은 계속되어야 한다. 화면에는 규칙으로 읽었다고 적는다.
            print(f"AI 호출 실패, 낱말 규칙으로 대신함: {type(exc).__name__}: {exc}")
    return {**check(by_words(text), text), "by": "낱말 규칙"}
