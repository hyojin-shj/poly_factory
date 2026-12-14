"""검사 항목, 첨부자료, 의뢰서를 정하는 규칙. AI는 여기에 관여하지 않는다."""
from __future__ import annotations

import json
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
LAWS = json.loads((DATA / "laws.json").read_text("utf-8"))
_DB = json.loads((DATA / "products.json").read_text("utf-8"))
PRODUCTS, LOTS, COMPANY = _DB["products"], _DB["lots"], _DB["company"]

TESTS = {"sterility": "무균시험", "endotoxin": "엔도톡신시험", "foreign": "불용성이물시험",
         "particle": "불용성미립자시험", "volume": "실용량시험", "assay": "함량시험"}
PURPOSES = ("품질검사", "수입검사", "검사명령검사")   # 의약품 시험ㆍ검사성적서(별지 제13호서식)의 목적 구분
FILES = {"sample": "시험ㆍ검사 대상물(시료)", "customs": "통관예정보고서 1부", "coa": "자사 시험성적서",
         "batch_record": "제조기록서 사본", "sampling_record": "검체채취 기록"}


def tests_for(product: dict) -> list[dict]:
    """제품 특성(용량, 투여경로)으로 필요한 검사와 근거를 정한다."""
    ml = product["volume_ml"]
    big = ml >= 100
    muscle_only = product["route"] in ("근육", "피하", "피내")

    def row(key, criterion, reason, law, required=True):
        return {"key": key, "name": TESTS[key], "required": required, "criterion": criterion, "reason": reason, "law": LAWS[law]}

    return [
        row("sterility", "무균시험법에 적합" + (" (멤브레인필터법)" if ml >= 50 else ""), "주사제는 균이 없어야 한다" + (". 50mL 이상은 멤브레인필터법으로 본다" if ml >= 50 else ""), "kp_injection"),
        row("endotoxin", "적용 제외" if muscle_only else "품목별 기준에 적합",
            f"{product['route']}에만 놓는 주사제는 엔도톡신시험 대상에서 빠진다" if muscle_only else "혈관에 들어가는 주사제는 발열을 일으키는 독소를 확인한다", "kp_injection", not muscle_only),
        row("foreign", "불용성이물시험법(주사제)에 적합", "눈에 보이는 이물이 없어야 한다", "kp_injection"),
        row("particle", "1mL당 10μm 이상 25개 이하, 25μm 이상 3개 이하" if big else "용기당 10μm 이상 6000개 이하, 25μm 이상 600개 이하",
            f"용량 {ml}mL라서 100mL {'이상' if big else '미만'} 기준을 쓴다", "kp_particle"),
        row("volume", "실용량시험법에 적합", "표시한 양만큼 들어 있어야 한다", "kp_injection"),
        row("assay", "허가받은 기준 및 시험방법에 적합", "유효성분이 맞게 들어 있어야 한다", "license"),
    ]


def files_for(product: dict, lot: dict) -> list[dict]:
    need = [("sample", True, "별지 제1호서식 뒤쪽 첨부자료", "form1")]
    if product["imported"]:
        need.append(("customs", True, "수입 의약품이라 필요하다", "form1"))
    need += [("coa", False, "회사 시험결과와 비교할 때 쓴다", "gmp"), ("batch_record", False, "제조 내역을 물을 때 바로 답할 수 있다", "gmp"),
             ("sampling_record", False, "누가, 언제, 얼마나 채취했는지 남긴다", "gmp")]
    return [{"key": k, "name": FILES[k], "legal": legal, "ready": k in lot["files"], "reason": why, "law": LAWS[law]} for k, legal, why, law in need]


def build_request(lot_id: str, tests: list[str] | None = None, purpose: str = "품질검사", copies: int = 1) -> dict:
    """별지 제1호서식 칸을 채우고 빠진 것을 알려 준다. tests 가 비면 필요한 검사를 모두 넣는다."""
    if lot_id not in LOTS:
        raise ValueError(f"없는 로트: {lot_id}")
    if purpose not in PURPOSES:
        raise ValueError(f"없는 의뢰목적: {purpose}")
    if not isinstance(copies, int) or isinstance(copies, bool) or not 1 <= copies <= 20:
        raise ValueError("성적서 부수는 1~20 사이여야 한다")
    unknown = [t for t in tests or [] if t not in TESTS]
    if unknown:
        raise ValueError(f"없는 검사: {', '.join(map(str, unknown))}")
    lot = LOTS[lot_id]
    product = PRODUCTS[lot["product"]]
    plan = tests_for(product)
    required = [t["key"] for t in plan if t["required"]]
    chosen = [k for k in TESTS if k in (tests or required)]
    files = files_for(product, lot)
    single = len(product["ingredients"]) == 1
    todo = [f"{TESTS[k]}이 빠졌습니다" for k in required if k not in chosen]
    todo += [f"{f['name']}를 준비해 주세요" for f in files if f["legal"] and not f["ready"]]
    if lot.get("hold"):
        todo.insert(0, lot["hold"])
    if product["imported"] and purpose == "품질검사":
        todo.append("수입 제품입니다. 의뢰목적이 수입검사인지 확인해 주세요")
    tips = [f"{f['name']}도 있으면 좋습니다" for f in files if not f["legal"] and not f["ready"]]
    tips += [f"{t['name']}: {t['reason']}" for t in plan if not t["required"] and t["key"] in chosen]
    return {
        "lot": lot_id, "product": product["name"], "tests": [{**t, "chosen": t["key"] in chosen} for t in plan], "files": files,
        "todo": todo, "tips": tips, "ready": not todo, "purpose": purpose, "copies": copies,
        "form": {
            "처리기간": "30일" if single else "55일",
            "의뢰인 성명": COMPANY["name"], "의뢰인 생년월일": "", "의뢰인 주소": f"{COMPANY['address']} (전화번호: {COMPANY['phone']})",
            "제조자 성명": product["maker"], "제조자 주소": product["maker_address"], "제조지 또는 산지": product["origin"],
            "시험ㆍ검사 대상물명": f"{product['name']} (제조번호 {lot_id})", "시험ㆍ검사 항목": ", ".join(TESTS[k] for k in chosen), "의뢰목적": purpose,
            "제조법 및 참고사항": f"{product['method']}\n성분: {', '.join(product['ingredients'])} / 제조일: {lot['made_on']}\n시료: {lot['sample']}, {lot['sampled_on']} {lot['sampled_by']} 채취" + (f"\n{lot['note']}" if lot.get("note") else ""),
            "성적서 부수": str(copies),
        },
        "form_kind": "단일제제" if single else "2개 성분 이상 제제", "form_law": LAWS["form1"],
    }
