"""화면과 API 를 내주는 작은 서버. 실행: python3 -m app.server"""
from __future__ import annotations

import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from app import materials, rules
from app.extract import read, stats

WEB = Path(__file__).resolve().parent.parent / "web"


def lot_row(lot_id: str) -> dict:
    product = rules.PRODUCTS[rules.LOTS[lot_id]["product"]]
    r = rules.build_request(lot_id, purpose="수입검사" if product["imported"] else "품질검사")
    return {"id": lot_id, "product": product["name"], "made_on": rules.LOTS[lot_id]["made_on"], "purpose": r["purpose"], "tests": sum(t["required"] for t in r["tests"]), "todo": r["todo"]}


class Handler(SimpleHTTPRequestHandler):
    def _json(self, code: int, body: dict) -> None:
        raw = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        if self.path == "/api/lots":
            return self._json(200, {"lots": [lot_row(k) for k in rules.LOTS], "purposes": rules.PURPOSES, "stats": stats})
        if self.path == "/api/supply":
            return self._json(200, materials.state())
        super().do_GET()

    def do_POST(self) -> None:
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 20_000 or "application/json" not in self.headers.get("Content-Type", ""):
                raise ValueError("JSON 요청만 받아요")
            body = json.loads(self.rfile.read(size))
            if self.path == "/api/read":
                text = str(body["text"]).strip()
                if not 0 < len(text) <= 1000:
                    raise ValueError("1~1000자로 적어 주세요")
                got = read(text)
                result = rules.build_request(got["lot"], got["tests"], got["purpose"], got["copies"]) if got["lot"] else None
                got["trace"].append({"step": "규정 판정", "state": "done", "note": f"필요한 검사 {sum(t['required'] for t in result['tests'])}개"} if result else {"step": "규정 판정", "state": "skip", "note": "로트를 기다림"})
                got["trace"].append({"step": "의뢰서", "state": "ask" if result["todo"] or got["ask"] else "done", "note": f"챙길 것 {len(result['todo'])}개" if result["todo"] else "사람 확인 필요" if got["ask"] else "준비 끝"} if result else {"step": "의뢰서", "state": "skip", "note": "로트를 기다림"})
                return self._json(200, {"read": got, "request": result, "stats": stats})
            if self.path == "/api/build":
                return self._json(200, {"request": rules.build_request(body["lot"], body.get("tests"), body.get("purpose", "품질검사"), body.get("copies", 1))})
            if self.path == "/api/line2":
                return self._json(200, materials.choose(body["material"]))
            if self.path == "/api/line2/sample":
                return self._json(200, materials.sample(body["assay"], body["ph"]))
            return self._json(404, {"error": "없는 주소예요"})
        except (ValueError, KeyError, TypeError, AttributeError) as exc:
            self._json(400, {"error": str(exc)})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8600))
    print(f"http://localhost:{port}  (AI 읽기: {'켜짐' if os.environ.get('USE_AI') == '1' else '꺼짐'})")
    # shortcut: 로그인이 없어 이 컴퓨터에서만 열린다. 여럿이 쓰려면 로그인부터 붙일 것
    ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(WEB))).serve_forever()
