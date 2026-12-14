// 현장 안전 규칙. 위치와 속도(m, m/s)만 받아서 위험을 찾는다. 화면이나 3D 와는 상관없다.
export const NEAR = 1.4;      // 사람과 로봇이 이보다 가까우면 위험 (m)
export const LOOK_AHEAD = 2;  // 지금 속도로 몇 초 뒤까지 볼지

// 둘이 지금 속도로 계속 가면 LOOK_AHEAD 초 안에 가장 가까워지는 거리
export function closest(a, b, seconds = LOOK_AHEAD) {
  const dx = b.x - a.x, dz = b.z - a.z, vx = b.vx - a.vx, vz = b.vz - a.vz;
  const speed2 = vx * vx + vz * vz;
  const t = speed2 ? Math.min(seconds, Math.max(0, -(dx * vx + dz * vz) / speed2)) : 0;
  return { t, distance: Math.hypot(dx + vx * t, dz + vz * t) };
}

const inside = (p, z) => p.x > z.x1 && p.x < z.x2 && p.z > z.z1 && p.z < z.z2;

export function findRisks(people, robots, zones) {
  const risks = [];
  for (const p of people) {
    for (const r of robots) {
      const now = Math.hypot(p.x - r.x, p.z - r.z), next = closest(p, r);
      if (now < NEAR) risks.push({ key: `near:${p.id}:${r.id}`, level: "danger", who: [p.id, r.id], text: `${p.name}과 ${r.name}이 너무 가깝습니다` });
      else if (next.distance < NEAR) risks.push({ key: `soon:${p.id}:${r.id}`, level: "warn", who: [p.id, r.id], text: `${p.name}과 ${r.name}이 곧 부딪힐 수 있습니다` });
    }
    for (const z of zones) {
      if (!inside(p, z)) continue;
      if (z.rule === "suit" && !p.suit) risks.push({ key: `suit:${p.id}`, level: "danger", who: [p.id], text: `${p.name}이 무균복 없이 ${z.name}에 들어갔습니다` });
      if (z.rule === "hot") risks.push({ key: `hot:${p.id}`, level: "warn", who: [p.id], text: `${p.name}이 ${z.name}에 있습니다. 화상 주의` });
    }
  }
  return risks;
}
