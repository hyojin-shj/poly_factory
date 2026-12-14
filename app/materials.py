"""원료가 모자랄 때의 규칙. 대체 원료 후보, 배합량, 2라인 시료 검사를 정한다. 고르는 것은 사람이 한다."""
from __future__ import annotations

import json
import math

from app.rules import DATA, LAWS, LOTS

_D = json.loads((DATA / "materials.json").read_text("utf-8"))
MATERIALS, NOW, LOT, LIMIT, PH = _D["materials"], _D["now"], _D["lot"], _D["assay_limit"], _D["ph_limit"]
NACL_KG = _D["nacl_g_per_l"] * _D["batch_l"] / 1000
_IDLE = LOTS[LOT]["hold"]
# shortcut: 서버 메모리에만 둔다. 서버를 끄면 처음으로 돌아간다. 실제로 쓰려면 DB 에 선택한 사람과 시각까지 남길 것
line2: dict = {"material": None, "sample": None}


def pure(m: dict) -> float:
    """원료 1kg 에 든 진짜 포도당(무수물) 비율. 함수포도당은 무게의 약 9%가 물이다."""
    return m["assay"] / 100 * (1 - m["water"] / 100)


def charge_kg(m: dict) -> float:
    """한 배치에 넣을 원료 무게."""
    return _D["glucose_g_per_l"] * _D["batch_l"] / 1000 / pure(m)


def blocked(mid: str) -> str | None:
    """쓸 수 없는 이유. 쓸 수 있으면 None."""
    m = MATERIALS[mid]
    if mid == NOW:
        return "지금 쓰는 원료"
    if not m["approved"]:
        return "변경관리 승인 전"
    waiting = [k for k, ok in m["tests"].items() if not ok]
    if waiting:
        return f"{', '.join(waiting)} 시험 결과 대기"
    return None if m["stock_kg"] >= charge_kg(m) else "한 배치 분량이 안 됨"


def row(mid: str) -> dict:
    m, old = MATERIALS[mid], charge_kg(MATERIALS[NOW])
    kg = charge_kg(m)
    same = old * pure(m) / (old * pure(MATERIALS[NOW])) * 100   # 배합량을 안 바꾸고 원료만 바꿨을 때의 함량
    return {"id": mid, **m, "charge_kg": round(kg, 2), "diff_percent": round((kg / old - 1) * 100, 1), "batches": int(m["stock_kg"] // kg),
            "if_unchanged": round(same, 1), "unchanged_ok": LIMIT[0] <= same <= LIMIT[1], "blocked": blocked(mid)}


def state() -> dict:
    return {"now": NOW, "lot": LOT, "alert_percent": _D["alert_percent"], "silo_kg": _D["silo_kg"], "batch_l": _D["batch_l"], "nacl_kg": NACL_KG,
            "assay_limit": LIMIT, "ph_limit": PH, "materials": [row(k) for k in MATERIALS], "line2": line2,
            "laws": {k: LAWS[k] for k in ("gmp_release", "gmp_change", "assay")}}


def choose(mid: str | None) -> dict:
    """사람이 고른 원료로 2라인을 켠다. None 이면 2라인을 끈다."""
    lot = LOTS[LOT]
    if mid is None:
        line2.update(material=None, sample=None)
        lot.pop("note", None)
        lot["hold"] = _IDLE
        return state()
    if mid not in MATERIALS:
        raise ValueError(f"없는 원료: {mid}")
    if blocked(mid):
        raise ValueError(f"쓸 수 없는 원료입니다: {blocked(mid)}")
    if line2["material"]:
        raise ValueError("2라인이 이미 가동 중입니다. 원료를 바꾸려면 2라인을 먼저 멈춰 주세요")
    m = row(mid)
    line2.update(material=mid, sample=None)
    lot["note"] = f"대체 원료: {m['name']} ({_D['batch_l']:,}L에 {m['charge_kg']}kg, 기존 {row(NOW)['charge_kg']}kg)"
    lot["hold"] = "2라인 공정 검사를 먼저 통과해야 합니다"
    return state()


def sample(assay: float, ph: float) -> dict:
    """조제한 용액의 시료 검사값을 판정한다. 통과해야 충전으로 넘어간다."""
    if not line2["material"]:
        raise ValueError("2라인이 가동 중이 아닙니다")
    for v in (assay, ph):
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
            raise ValueError("검사값은 숫자로 적어 주세요")
    fails = [f"{name} {v}은 기준 {lo}~{hi} 밖입니다" for name, v, (lo, hi) in (("포도당 함량", assay, LIMIT), ("pH", ph, PH)) if not lo <= v <= hi]
    line2["sample"] = {"assay": assay, "ph": ph, "ok": not fails, "fails": fails}
    lot = LOTS[LOT]
    if fails:
        lot["hold"] = "2라인 공정 검사가 부적합입니다"
    else:
        lot.pop("hold", None)
    return state()
