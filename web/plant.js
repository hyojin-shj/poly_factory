// 공장 그림과 시연용 움직임. 정상 범위는 예시 값이다.
export const EQUIPMENT = [
  { id: "water", name: "주사용수 탱크", model: "horizontal-tank-6e9b8b", at: [-10, -4], h: 2, sensor: { name: "물 온도", unit: "℃", low: 75, high: 90, value: 82 }, about: "주사제에 쓰는 깨끗한 물을 뜨겁게 보관해요." },
  { id: "weigh", name: "원료 저울", model: "analytical-balance-105d5c", at: [-6.8, -4], h: 1.3, sensor: { name: "무게 오차", unit: "%", low: -0.5, high: 0.5, value: 0.02 }, about: "원료 무게를 정확히 재요." },
  { id: "mix", name: "조제 탱크", model: "fuel-tank-3a0111", at: [-3.8, -4], h: 2.6, sensor: { name: "용액 온도", unit: "℃", low: 20, high: 30, value: 25 }, about: "물과 원료를 섞어 수액을 만들어요." },
  { id: "filter", name: "여과기", model: "sump-return-pump-a5bf42", at: [-1, -4], h: 1.3, sensor: { name: "필터 압력 차", unit: "bar", low: 0.2, high: 1.2, value: 0.6 }, about: "작은 알갱이를 걸러내요." },
  { id: "fill", name: "무균 충전기", model: "liquid-handling-robot-c42a98", at: [2.6, -4.4], h: 1.7, sensor: { name: "충전량", unit: "mL", low: 500, high: 515, value: 507 }, about: "깨끗한 방에서 백에 수액을 담아요." },
  { id: "steril", name: "고압증기멸균기", model: "autoclave-d34434", at: [6.6, -4.4], h: 1.9, sensor: { name: "멸균 온도", unit: "℃", low: 121, high: 124, value: 122.3 }, about: "뜨거운 증기로 균을 없애요." },
  { id: "inspect", name: "이물 검사대", model: "research-microscope-77ce04", at: [10, -4], h: 1.5, sensor: { name: "불량률", unit: "%", low: 0, high: 1, value: 0.3 }, about: "수액에 떠다니는 것이 없는지 봐요." },
  { id: "lab", name: "시험실", model: "lab-bench-740e7b", at: [-6, 4.6], h: 1.7, about: "시료를 검사하는 곳이에요." },
  { id: "fridge", name: "시료 냉장고", model: "glass-door-sample-fridge-386715", at: [-9.8, 4.6], h: 2, sensor: { name: "보관 온도", unit: "℃", low: 2, high: 8, value: 5 }, about: "검사 맡길 시료를 차갑게 보관해요." },
];
export const DECO = [
  { model: "iv-drip-stand-20ab17", at: [-2.8, 4.6], h: 1.9 },
  { model: "material-pallet-6af263", at: [7, 4.6], h: 0.9 },
  { model: "cardboard-delivery-box-59cc68", at: [9, 4.4], h: 0.7 },
  { model: "cardboard-delivery-box-59cc68", at: [10, 5], h: 0.6 },
  { model: "fire-point-station-dfd230", at: [3.4, 5.2], h: 1.6 },
];
export const ZONES = [
  { name: "무균구역", rule: "suit", x1: 0.8, x2: 4.6, z1: -5.6, z2: -1.9, color: "#257de0" },
  { name: "멸균기 앞 고온구역", rule: "hot", x1: 5.2, x2: 8.2, z1: -5.6, z2: -2.3, color: "#f47230" },
];
const TECH = "clean-room-technician-da290a", PLAIN = "bench-researcher-d0f1b9", ROBOT = "service-robot-93f82e";
export const ACTORS = [
  { id: "p1", kind: "person", name: "작업자 1번", suit: true, model: TECH, h: 1.75, speed: 0.9, path: [[-10, -1.8], [-1.5, -1.8], [-1.5, 2.4], [-10, 2.4]] },
  { id: "p2", kind: "person", name: "작업자 2번", suit: true, model: TECH, h: 1.75, speed: 0.6, path: [[1.4, -2.5], [4, -2.5], [4, -1.4], [6.8, -1.4], [6.8, -2.8], [6.8, -1.4], [1.4, -1.4]] },
  { id: "p3", kind: "person", name: "연구원", suit: false, model: PLAIN, h: 1.75, speed: 0.8, path: [[-6, 3], [2.4, 3], [2.4, -2.4], [2.4, 3], [9, 3], [9, 1.8], [-6, 1.8]] },
  { id: "r1", kind: "robot", name: "운반 로봇", model: ROBOT, h: 1.3, speed: 1.1, path: [[-11, 0.5], [11, 0.5]] },
];
