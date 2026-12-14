// 사람과 로봇이 가끔 방향을 바꾸며 다니는 모의 상황 1만 번으로 경고가 얼마나 먼저 뜨는지 잰다.
// 실제 현장 자료가 아니라 모의실험이다. 실행: node tests/bench_safety.mjs
import { findRisks } from "../web/safety.js";

let seed = 20261214;   // 매번 같은 결과가 나오게 난수를 고정한다
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const turn = (o, max) => { const a = rnd() * 2 * Math.PI, v = rnd() * max; o.vx = Math.cos(a) * v; o.vz = Math.sin(a) * v; };
const DT = 0.1, RUNS = 10000;
let near = 0, warned = 0, alarms = 0, real = 0, ms = 0, checks = 0;
const lead = [];
for (let i = 0; i < RUNS; i++) {
  const p = { id: "p", name: "사람", suit: true, x: rnd() * 10, z: rnd() * 10 }, r = { id: "r", name: "로봇", x: rnd() * 10, z: rnd() * 10 };
  if (Math.hypot(p.x - r.x, p.z - r.z) < 3) continue;   // 처음부터 붙어 있는 경우는 뺀다
  turn(p, 1.5); turn(r, 1.2);
  let since = null;   // 지금 이어지는 경고가 시작된 시각
  for (let t = 0; t < 20; t += DT) {
    if (rnd() < DT / 4) turn(p, 1.5);   // 평균 4초에 한 번 방향을 바꾼다
    if (rnd() < DT / 8) turn(r, 1.2);
    const start = performance.now(), key = findRisks([p], [r], [])[0]?.key.split(":")[0];
    ms += performance.now() - start; checks++;
    if (key === "near") { near++; if (since !== null) { warned++; real++; lead.push(t - since); } break; }
    if (key === "soon" && since === null) { since = t; alarms++; }
    if (!key) since = null;
    for (const o of [p, r]) { o.x += o.vx * DT; o.z += o.vz * DT; }
  }
}
lead.sort((a, b) => a - b);
console.log(`가까워진 상황 ${near}번 중 미리 경고 ${warned}번 (${(warned / near * 100).toFixed(1)}%), 경고 없이 가까워짐 ${near - warned}번`);
console.log(`먼저 알린 시간 중앙값 ${lead[lead.length >> 1].toFixed(1)}초, 1초 이상 ${(lead.filter((x) => x >= 0.95).length / near * 100).toFixed(1)}% (가까워진 상황 전체 기준)`);
console.log(`경고 ${alarms}번 중 실제로 가까워진 것 ${real}번 (${(real / alarms * 100).toFixed(1)}%), 판정 한 번 ${(ms / checks).toFixed(4)}ms`);
