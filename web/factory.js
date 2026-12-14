// 3D 공장. 모델을 놓고, 사람과 로봇을 움직이고, 안전 보기를 그린다.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { EQUIPMENT, DECO, SILOS, LINES, ZONES, ACTORS, VIEWS } from "./plant.js";
import { findRisks, LOOK_AHEAD } from "./safety.js";

const BIG = 1.25;   // 설비를 조금 크게 그려 귀엽고 잘 보이게
const COLOR = { ok: "#e9ebed", warn: "#efb750", danger: "#ff5346" };

export async function createFactory(box, { onSelect, onRisks }) {
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const labels = new CSS2DRenderer();
  labels.domElement.className = "labels";
  box.append(renderer.domElement, labels.domElement);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = 1.35; controls.minDistance = 8; controls.maxDistance = 60;
  controls.target.set(0, 0, 0);

  const BG = "#0c0d0f";
  scene.background = new THREE.Color(BG); scene.fog = new THREE.Fog(BG, 34, 62);
  scene.add(new THREE.HemisphereLight("#ffffff", "#3a3d42", 1.9));
  const sun = new THREE.DirectionalLight("#fff1dc", 3);
  sun.position.set(-8, 16, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 16, top: 18, bottom: -14 });
  scene.add(sun);
  const tile = (w, d, color, x, z, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y - 0.15, z); m.receiveShadow = true; scene.add(m); return m;
  };
  const floors = [tile(24.6, 18, "#464b52", -1.6, -2.2, 0), tile(23.6, 4.4, "#6b727b", -1.6, -4.1, 0.02), tile(23.6, 4.2, "#6b727b", -1.6, -8.7, 0.02), tile(20.4, 3.4, "#5b6169", 0, 4.6, 0.02)];
  const grid = new THREE.GridHelper(120, 60, "#24272b", "#1b1d20"); grid.position.y = -0.31; scene.add(grid);
  const pastel = floors.map((f) => f.material.color.clone());
  for (const z of ZONES) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(z.x2 - z.x1, z.z2 - z.z1), new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.3, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set((z.x1 + z.x2) / 2, 0.04, (z.z1 + z.z2) / 2); scene.add(m);
    const l = document.createElement("div"); l.className = "zone"; l.textContent = z.name;
    const o = new CSS2DObject(l); o.position.set((z.x1 + z.x2) / 2, 0.05, z.z2 - 0.25); scene.add(o);
  }

  const loader = new GLTFLoader();
  const statics = [];
  async function put(id, h, parent = scene) {
    const gltf = await loader.loadAsync(`./models/${id}.glb`);
    const size = new THREE.Box3().setFromObject(gltf.scene), k = h / (size.max.y - size.min.y);
    const inner = gltf.scene, g = new THREE.Group();
    inner.scale.setScalar(k);
    inner.position.set(-k * (size.min.x + size.max.x) / 2, -k * size.min.y, -k * (size.min.z + size.max.z) / 2);
    inner.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    g.add(inner); parent.add(g);
    g.userData.size = new THREE.Vector3().subVectors(size.max, size.min).multiplyScalar(k);
    g.userData.clips = gltf.animations;
    return g;
  }
  // 원료 사일로: 투명한 통 안에 남은 양이 그대로 보인다
  const TALL = 3;
  const silos = SILOS.map((s) => {
    const g = new THREE.Group(); g.position.set(s.at[0], 0.02, s.at[1]); scene.add(g);
    const part = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
    const steel = new THREE.MeshLambertMaterial({ color: "#c9ced4" });
    part(new THREE.CylinderGeometry(0.92, 0.3, 0.7, 24), steel, 0.75).castShadow = true;
    part(new THREE.CylinderGeometry(0.2, 0.92, 0.35, 24), steel, 1.1 + TALL + 0.17).castShadow = true;
    const fill = part(new THREE.CylinderGeometry(0.82, 0.82, 1, 24), new THREE.MeshLambertMaterial({ color: s.color, emissive: s.color, emissiveIntensity: 0.25 }), 1.1);
    part(new THREE.CylinderGeometry(0.92, 0.92, TALL, 24, 1, true), new THREE.MeshLambertMaterial({ color: "#dfe8f2", transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }), 1.1 + TALL / 2);
    part(new THREE.TorusGeometry(0.94, 0.03, 8, 32), new THREE.MeshBasicMaterial({ color: "#ffffff" }), 1.1 + TALL * 0.3).rotation.x = Math.PI / 2;   // 30% 선
    const d = document.createElement("div"), o = new CSS2DObject(d); d.className = "name"; o.position.set(0, TALL + 1.9, 0); g.add(o);
    return { fill, label: d, color: s.color };
  });
  const flow = { line2: "off", empty: false };
  function supply(v) {
    if (!v) return;
    flow.line2 = v.line2; flow.empty = v.level <= 0;
    [v.level, v.name2 ? v.level2 : 0].forEach((p, i) => {
      const s = silos[i], h = Math.max(0.001, TALL * p / 100), low = i === 0 && v.low;
      s.fill.visible = p > 0; s.fill.scale.y = h; s.fill.position.y = 1.1 + h / 2;
      s.fill.material.color.set(low ? "#ff6b5e" : s.color); s.fill.material.emissive.set(low ? "#ff6b5e" : s.color);
      s.label.className = `name${low ? " bad" : ""}`; s.label.textContent = i && !v.name2 ? "사일로 2 비어 있음" : `사일로 ${i + 1} · ${p.toFixed(0)}%`;
    });
  }
  const names = {}, machines = [];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;   // 장식 움직임만 끈다
  const actors = ACTORS.map((a) => ({ ...a, x: a.path[0][0], z: a.path[0][1], vx: 0, vz: 0, leg: 0 }));
  await Promise.all([
    ...EQUIPMENT.map(async (e) => {
      const g = await put(e.model, e.h * BIG); g.position.set(e.at[0], 0.02, e.at[1]); g.userData.id = e.id; statics.push(g);
      const b = document.createElement("button"); b.className = "name"; b.textContent = e.name; b.onclick = () => onSelect(e.id);
      const o = new CSS2DObject(b); o.position.set(0, e.h * BIG + 0.4, 0); g.add(o); names[e.id] = b;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ color: "#62c795" }));
      lamp.position.set(g.userData.size.x / 2 + 0.15, 0.35, g.userData.size.z / 2); g.add(lamp);
      machines.push({ id: e.id, g, body: g.children[0], lamp, bad: false, phase: machines.length });
    }),
    ...DECO.map(async (d) => { const g = await put(d.model, d.h * BIG); g.position.set(d.at[0], 0.02, d.at[1]); statics.push(g); }),
    ...actors.map(async (a) => {
      a.g = await put(a.model, a.h);
      a.mixer = new THREE.AnimationMixer(a.g);
      const walk = a.g.userData.clips.find((c) => c.name === "Walk"); if (walk) a.mixer.clipAction(walk).play();
      const w = a.kind === "robot" ? 1.1 : 0.8;
      a.frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, a.h + 0.1, w)), new THREE.LineBasicMaterial({ color: COLOR.ok }));
      a.frame.position.y = a.h / 2 + 0.06; a.g.add(a.frame);
      a.trail = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.34), new THREE.MeshBasicMaterial({ color: COLOR.ok, transparent: true, opacity: 0.45, depthWrite: false }));
      a.trail.rotation.x = -Math.PI / 2; scene.add(a.trail);
      a.tag = document.createElement("div"); a.tag.className = "tag";
      const o = new CSS2DObject(a.tag); o.position.set(0, a.h + 0.45, 0); a.g.add(o);
    }),
  ]);

  // 바닥을 따라 흐르는 물방울(충전 전)과 수액백(충전 후)
  const GOODS = 18;
  for (const l of LINES) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(l.x2 - l.x1, 0.05, 0.34), new THREE.MeshLambertMaterial({ color: "#1a1c1f" }));
    rail.position.set((l.x1 + l.x2) / 2, 0.05, l.z); scene.add(rail);
  }
  const drop = new THREE.SphereGeometry(0.13, 12, 8), bag = new THREE.BoxGeometry(0.3, 0.16, 0.22);
  const water = new THREE.MeshLambertMaterial({ color: "#6fd3ff", emissive: "#1a6b94" }), pack = new THREE.MeshLambertMaterial({ color: "#eaf7ff", emissive: "#3a5563" });
  const alt = new THREE.MeshLambertMaterial({ color: SILOS[1].color, emissive: "#1f6f60" });   // 2라인은 대체 원료 색으로 흐른다
  const goods = LINES.map(() => Array.from({ length: GOODS }, (_, i) => { const m = new THREE.Mesh(drop, water); m.userData.at = i / GOODS; scene.add(m); return m; }));
  const puffs = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshLambertMaterial({ color: "#ffffff", transparent: true, depthWrite: false })); m.userData.at = i / 7; scene.add(m); return m; });
  let clock = 0;
  function animate(dt) {
    clock += dt;
    const stuck = machines.some((m) => m.bad);   // 설비가 이상하면 1라인이 선다
    LINES.forEach((l, n) => {
      const stop = n ? flow.line2 === "off" : stuck || flow.empty, end = n && flow.line2 !== "on" ? l.mix : l.x2;   // 시료 검사 전에는 조제 탱크까지만 간다
      for (const m of goods[n]) {
        m.visible = !(n && stop);
        if (!stop) m.userData.at = (m.userData.at + dt * 0.04 * (l.x2 - l.x1) / (end - l.x1)) % 1;
        const x = l.x1 + m.userData.at * (end - l.x1), filled = x > l.fill;
        m.geometry = filled ? bag : drop; m.material = filled ? pack : n ? alt : water; m.position.set(x, 0.18, l.z);
      }
    });
    const st = machines.find((m) => m.id === "steril").g;
    for (const p of puffs) {
      const t = (clock * 0.35 + p.userData.at) % 1;
      p.visible = !still && !stuck; p.position.set(st.position.x + 0.5 + Math.sin(p.userData.at * 20) * 0.2, st.userData.size.y + t * 1.3, st.position.z); p.scale.setScalar(0.4 + t); p.material.opacity = 0.55 * (1 - t);
    }
    for (const m of machines) {
      const wave = still ? 0 : Math.sin(clock * 4 + m.phase);
      m.g.scale.set(1 - wave * 0.008, 1 + wave * 0.018, 1 - wave * 0.008);
      m.g.rotation.z = m.bad && !still ? Math.sin(clock * 38) * 0.012 : 0;
      m.lamp.material.color.set(m.bad ? (Math.sin(clock * 8) > 0 ? "#ff5964" : "#5c1b22") : "#62c795");
    }
  }

  // 안전 보기에서는 설비를 회색으로 눌러 사람과 로봇만 눈에 띄게 한다
  const clay = new THREE.MeshLambertMaterial({ color: "#6a6f76" });
  const originals = new Map();
  statics.forEach((g) => g.traverse((m) => { if (m.isMesh && !machines.some((k) => k.lamp === m)) originals.set(m, m.material); }));
  let safetyView = false;
  function setSafety(on) {
    safetyView = on;
    floors.forEach((f, i) => f.material.color.copy(on ? new THREE.Color(i ? "#2a2d31" : "#202327") : pastel[i]));
    originals.forEach((mat, m) => { m.material = on ? clay : mat; });
    actors.forEach((a) => { a.frame.visible = a.trail.visible = on; });
    box.classList.toggle("safety", on);
  }
  setSafety(false);

  function move(a, dt, stop) {
    a.vx = a.vz = 0;
    if (stop) return;
    const to = a.path[(a.leg + 1) % a.path.length], dx = to[0] - a.x, dz = to[1] - a.z, d = Math.hypot(dx, dz);
    if (d < a.speed * dt + 0.01) { a.leg = (a.leg + 1) % a.path.length; return; }
    a.vx = dx / d * a.speed; a.vz = dz / d * a.speed;
    a.x += a.vx * dt; a.z += a.vz * dt;
  }
  let playing = true, risks = [];
  function step(dt) {
    animate(dt);
    const robots = actors.filter((a) => a.kind === "robot"), people = actors.filter((a) => a.kind === "person");
    for (const a of actors) {
      const held = a.kind === "robot" && risks.some((r) => r.level === "danger" && r.who.includes(a.id));   // 사람이 가까우면 로봇이 멈춘다
      a.held = held;
      move(a, dt, held);
      a.mixer.update(held ? 0 : dt);
    }
    risks = findRisks(people, robots, ZONES);
    for (const a of actors) {
      a.g.position.set(a.x, 0.02, a.z);
      const speed = Math.hypot(a.vx, a.vz);
      if (speed) a.g.rotation.y = Math.atan2(a.vx, a.vz);
      const mine = risks.filter((r) => r.who.includes(a.id));
      const level = mine.some((r) => r.level === "danger") ? "danger" : mine.length ? "warn" : "ok";
      a.frame.material.color.set(COLOR[level]); a.trail.material.color.set(COLOR[level]);
      const len = speed * LOOK_AHEAD;
      a.trail.visible = safetyView && len > 0;
      a.trail.scale.x = len || 1; a.trail.rotation.z = -Math.atan2(a.vz, a.vx);
      a.trail.position.set(a.x + a.vx * LOOK_AHEAD / 2, 0.06, a.z + a.vz * LOOK_AHEAD / 2);
      a.tag.className = `tag ${level}`;
      a.tag.textContent = `${a.name} · ${a.kind === "robot" ? (a.held ? "멈춤" : "운반 중") : a.suit ? "무균복 입음" : "무균복 없음"}`;
      a.level = level;
    }
    onRisks(risks, actors);
  }

  const ray = new THREE.Raycaster(), down = new THREE.Vector2();
  renderer.domElement.addEventListener("pointerdown", (e) => down.set(e.clientX, e.clientY));
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    let o = ray.intersectObjects(statics, true)[0]?.object;
    while (o && !o.userData.id) o = o.parent;
    if (o) onSelect(o.userData.id);
  });
  let view = "all", free = 1, grow = 1;
  // 3D는 화면 전체에 깔고, 판에 가리지 않는 가운데 칸(.hole)에 공장이 오도록 카메라를 민다
  function fit() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const b = box.getBoundingClientRect(), o = document.querySelector(".hole").getBoundingClientRect();
    const over = o.top >= b.top && o.bottom <= b.bottom && o.height > 160;   // 좁은 화면에서는 판이 아래에 있어 가리지 않는다
    const r = over ? o : b;
    free = r.width / r.height; grow = h / r.height;
    renderer.setSize(w, h); labels.setSize(w, h); camera.aspect = w / h;
    camera.setViewOffset(w, h, b.left + w / 2 - (r.left + r.width / 2), b.top + h / 2 - (r.top + r.height / 2), w, h);
    look(view);
  }
  function look(id) {
    view = id;
    const v = VIEWS[id], far = (v.far || Math.max(28, 45 / free)) * grow;   // 칸이 좁아도 공장 전체가 보이게
    scene.fog.near = far * 1.5; scene.fog.far = far * 2.8;
    controls.target.set(v.at[0], 0, v.at[1]);
    camera.position.set(v.at[0], far * 0.7, v.at[1] + far * 0.72);
  }
  new ResizeObserver(fit).observe(box); fit();
  let last = performance.now();
  step(0);
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(2, (now - last) / 1000); last = now;
    if (!box.clientWidth) return;
    for (let t = playing ? dt : 0; t > 0; t -= 0.1) step(Math.min(t, 0.1));   // 화면이 느려도 시간은 제대로 간다
    controls.update(); renderer.render(scene, camera); labels.render(scene, camera);
  });
  return {
    setSafety, step, actors, look, supply,
    setPlaying: (on) => { playing = on; }, isPlaying: () => playing,
    mark: (id, bad, selected) => { const m = machines.find((x) => x.id === id); if (m) m.bad = bad; if (names[id]) names[id].className = `name${bad ? " bad" : ""}${selected ? " on" : ""}`; },
  };
}
