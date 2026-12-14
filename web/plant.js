// 공장 그림과 시연용 움직임. 정상 범위는 예시 값이다.
export const EQUIPMENT = [
  { id: "water", name: "주사용수 탱크", model: "horizontal-tank-6e9b8b", at: [-8.4, -4.2], h: 2, sensor: { name: "물 온도", unit: "℃", low: 75, high: 90, value: 82 }, about: "주사제에 쓰는 깨끗한 물을 뜨겁게 보관합니다." },
  { id: "weigh", name: "원료 저울", model: "analytical-balance-105d5c", at: [-5.5, -4.2], h: 1.3, sensor: { name: "무게 오차", unit: "%", low: -0.5, high: 0.5, value: 0.02 }, about: "원료 무게를 정확히 잽니다." },
  { id: "mix", name: "조제 탱크", model: "fuel-tank-3a0111", at: [-3, -4.2], h: 2.6, sensor: { name: "용액 온도", unit: "℃", low: 20, high: 30, value: 25 }, about: "물과 원료를 섞어 수액을 만듭니다." },
  { id: "filter", name: "여과기", model: "sump-return-pump-a5bf42", at: [-0.6, -4.2], h: 1.3, sensor: { name: "필터 압력 차", unit: "bar", low: 0.2, high: 1.2, value: 0.6 }, about: "작은 알갱이를 걸러냅니다." },
  { id: "fill", name: "무균 충전기", model: "liquid-handling-robot-c42a98", at: [2.2, -4.4], h: 1.7, sensor: { name: "충전량", unit: "mL", low: 500, high: 515, value: 507 }, about: "깨끗한 방에서 백에 수액을 담습니다." },
  { id: "steril", name: "고압증기멸균기", model: "autoclave-d34434", at: [5.5, -4.4], h: 1.9, sensor: { name: "멸균 온도", unit: "℃", low: 121, high: 124, value: 122.3 }, about: "뜨거운 증기로 균을 없앱니다." },
  { id: "inspect", name: "이물 검사대", model: "research-microscope-77ce04", at: [8.6, -4.2], h: 1.5, sensor: { name: "불량률", unit: "%", low: 0, high: 1, value: 0.3 }, about: "수액에 떠다니는 것이 없는지 봅니다." },
  // 2라인: 대체 원료로 돌리는 라인. 값은 재지 않고 상태만 보인다
  { id: "weigh2", line: 2, name: "원료 저울 2", model: "analytical-balance-105d5c", at: [-5.5, -8.9], h: 1.3, about: "대체 원료를 바뀐 배합량대로 잽니다." },
  { id: "mix2", line: 2, name: "조제 탱크 2", model: "fuel-tank-3a0111", at: [-3, -8.9], h: 2.6, about: "대체 원료로 수액을 만들고, 여기서 시료를 뽑아 검사합니다." },
  { id: "filter2", line: 2, name: "여과기 2", model: "sump-return-pump-a5bf42", at: [-0.6, -8.9], h: 1.3, about: "시료 검사를 통과한 용액만 들어옵니다." },
  { id: "fill2", line: 2, name: "무균 충전기 2", model: "liquid-handling-robot-c42a98", at: [2.2, -9.1], h: 1.7, about: "깨끗한 방에서 백에 수액을 담습니다." },
  { id: "steril2", line: 2, name: "멸균기 2", model: "autoclave-d34434", at: [5.5, -9.1], h: 1.9, about: "뜨거운 증기로 균을 없앱니다." },
  { id: "inspect2", line: 2, name: "이물 검사대 2", model: "research-microscope-77ce04", at: [8.6, -8.9], h: 1.5, about: "수액에 떠다니는 것이 없는지 봅니다." },
  { id: "lab", name: "시험실", model: "lab-bench-740e7b", at: [-5, 4.6], h: 1.7, about: "시료를 검사하는 곳입니다." },
  { id: "fridge", name: "시료 냉장고", model: "glass-door-sample-fridge-386715", at: [-8.6, 4.6], h: 2, sensor: { name: "보관 온도", unit: "℃", low: 2, high: 8, value: 5 }, about: "검사 맡길 시료를 차갑게 보관합니다." },
];
// 원료 사일로와 라인. 1라인은 쓰던 원료, 2라인은 대체 원료
export const SILOS = [{ id: 1, at: [-11.5, -4.2], color: "#f2d16b" }, { id: 2, at: [-11.5, -8.9], color: "#7fd6c2" }];
export const LINES = [{ z: -2.95, x1: -11.5, mix: -3, fill: 2.2, x2: 8.6 }, { z: -7.5, x1: -11.5, mix: -3, fill: 2.2, x2: 8.6 }];
export const DECO = [
  { model: "iv-drip-stand-20ab17", at: [-2.2, 4.6], h: 1.9 },
  { model: "material-pallet-6af263", at: [5.8, 4.6], h: 0.9 },
  { model: "cardboard-delivery-box-59cc68", at: [7.6, 4.4], h: 0.7 },
  { model: "cardboard-delivery-box-59cc68", at: [8.7, 5], h: 0.6 },
  { model: "fire-point-station-dfd230", at: [2.6, 5.2], h: 1.6 },
];
export const ZONES = [
  { name: "무균구역", rule: "suit", x1: 0.6, x2: 3.8, z1: -5.9, z2: -1.9, color: "#7fb4ff" },
  { name: "무균구역 2", rule: "suit", x1: 0.6, x2: 3.8, z1: -10.5, z2: -6.6, color: "#7fb4ff" },
  { name: "멸균기 앞 고온구역", rule: "hot", x1: 4.2, x2: 6.8, z1: -5.9, z2: -2.3, color: "#ff9a5c" },
];
const TECH = "clean-room-technician-da290a", PLAIN = "bench-researcher-d0f1b9", ROBOT = "service-robot-93f82e";
export const ACTORS = [
  { id: "p1", kind: "person", name: "작업자 1번", suit: true, model: TECH, h: 1.75, speed: 1, path: [[-8.4, -1.7], [-1, -1.7], [-1, 2.2], [-8.4, 2.2]] },
  { id: "p2", kind: "person", name: "작업자 2번", suit: true, model: TECH, h: 1.75, speed: 0.8, path: [[1.1, -2.4], [3.4, -2.4], [3.4, -1.3], [5.5, -1.3], [5.5, -2.7], [5.5, -1.3], [1.1, -1.3]] },
  { id: "p3", kind: "person", name: "연구원", suit: false, model: PLAIN, h: 1.75, speed: 1, path: [[-5, 2.8], [2.2, 2.8], [2.2, -2.3], [2.2, 2.8], [8, 2.8], [8, 1.7], [-5, 1.7]] },
  { id: "r1", kind: "robot", name: "운반 로봇", model: ROBOT, h: 1.3, speed: 1.3, path: [[-9.4, 0.4], [9.4, 0.4]] },
];
// 카메라 자리: 보는 곳과 거리(m)
export const VIEWS = { all: { name: "전체", at: [-1.6, -3.2], far: 0 }, silo: { name: "원료", at: [-8, -5.6], far: 15 }, clean: { name: "무균실", at: [3.6, -3.2], far: 13 }, lab: { name: "시험실", at: [-5, 3.2], far: 13 }, pack: { name: "출하장", at: [6, 3.2], far: 13 } };
