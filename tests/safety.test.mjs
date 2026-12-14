import test from "node:test";
import assert from "node:assert/strict";
import { closest, findRisks } from "../web/safety.js";

const person = (o) => ({ id: "p", name: "사람", suit: true, x: 0, z: 0, vx: 0, vz: 0, ...o });
const robot = (o) => ({ id: "r", name: "로봇", x: 0, z: 0, vx: 0, vz: 0, ...o });
const clean = { name: "무균구역", rule: "suit", x1: -1, x2: 1, z1: -1, z2: 1 };
const kinds = (r) => r.map((x) => x.key.split(":")[0]);

test("마주 오면 미리 알린다", () => assert.deepEqual(kinds(findRisks([person({ vx: 1 })], [robot({ x: 4, vx: -1 })], [])), ["soon"]));
test("멀어지면 알리지 않는다", () => assert.deepEqual(findRisks([person({ vx: -1 })], [robot({ x: 4, vx: 1 })], []), []));
test("이미 가까우면 위험", () => assert.deepEqual(kinds(findRisks([person()], [robot({ x: 1 })], [])), ["near"]));
test("무균복이 없을 때만 무균구역 위험", () => {
  assert.deepEqual(kinds(findRisks([person({ suit: false })], [], [clean])), ["suit"]);
  assert.deepEqual(findRisks([person()], [], [clean]), []);
});
test("둘 다 멈춰 있으면 지금 거리", () => assert.deepEqual(closest(person(), robot({ x: 3 })), { t: 0, distance: 3 }));
