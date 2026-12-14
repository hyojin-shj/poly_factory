// 3D 공장. 모델을 놓고, 사람과 로봇을 움직이고, 안전 보기를 그린다.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { EQUIPMENT, DECO, ZONES, ACTORS } from "./plant.js";
import { findRisks, LOOK_AHEAD } from "./safety.js";

const BIG = 1.25;   // 설비를 조금 크게 그려 귀엽고 잘 보이게
const COLOR = { ok: "#257de0", warn: "#f2a600", danger: "#d92d3a" };

export async function createFactory(box, { onSelect, onRisks }) {
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  const labels = new CSS2DRenderer();
  labels.domElement.className = "labels";
  box.append(renderer.domElement, labels.domElement);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = 1.35; controls.minDistance = 8; controls.maxDistance = 60;
  controls.target.set(0, 0, 0);

  scene.add(new THREE.HemisphereLight("#ffffff", "#cfc6b8", 2.4));
  const sun = new THREE.DirectionalLight("#fff3dd", 2.2);
  sun.position.set(-8, 16, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 12, bottom: -12 });
  scene.add(sun);
  const tile = (w, d, color, x, z, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y - 0.15, z); m.receiveShadow = true; scene.add(m); return m;
  };
  const floors = [tile(25, 13.6, "#fdf6ea", 0, 0, 0), tile(24, 4.2, "#d8f0e6", 0, -4, 0.02), tile(24, 3.2, "#e7e2fa", 0, 4.6, 0.02)];
  const pastel = floors.map((f) => f.material.color.clone());
  for (const z of ZONES) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(z.x2 - z.x1, z.z2 - z.z1), new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.16, depthWrite: false }));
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
  const names = {};
  const actors = ACTORS.map((a) => ({ ...a, x: a.path[0][0], z: a.path[0][1], vx: 0, vz: 0, leg: 0 }));
  await Promise.all([
    ...EQUIPMENT.map(async (e) => {
      const g = await put(e.model, e.h * BIG); g.position.set(e.at[0], 0.02, e.at[1]); g.userData.id = e.id; statics.push(g);
      const b = document.createElement("button"); b.className = "name"; b.textContent = e.name; b.onclick = () => onSelect(e.id);
      const o = new CSS2DObject(b); o.position.set(0, e.h * BIG + 0.4, 0); g.add(o); names[e.id] = b;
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

  // 안전 보기에서는 설비를 회색으로 눌러 사람과 로봇만 눈에 띄게 한다
  const clay = new THREE.MeshLambertMaterial({ color: "#c3cbd3" });
  const originals = new Map();
  statics.forEach((g) => g.traverse((m) => { if (m.isMesh) originals.set(m, m.material); }));
  let safetyView = false;
  function setSafety(on) {
    safetyView = on;
    scene.background = new THREE.Color(on ? "#e6eaee" : "#fffaf1");
    floors.forEach((f, i) => f.material.color.copy(on ? new THREE.Color(i ? "#eef1f4" : "#f7f8fa") : pastel[i]));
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
  let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches, risks = [];
  function step(dt) {
    const robots = actors.filter((a) => a.kind === "robot"), people = actors.filter((a) => a.kind === "person");
    for (const a of actors) {
      const held = a.kind === "robot" && risks.some((r) => r.level === "danger" && r.who.includes(a.id));   // 사람이 가까우면 로봇이 멈춘다
      a.held = held;
      move(a, dt, held);
      a.mixer.update(held ? 0 : dt);
    }
    risks = findRisks(people, robots, ZONES);
    onRisks(risks);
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
    }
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
  function fit() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h); labels.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    const far = Math.max(26, 44 / camera.aspect);   // 좁은 화면에서도 공장 전체가 보이게
    camera.position.set(0, far * 0.8, far * 0.62);
  }
  new ResizeObserver(fit).observe(box); fit();
  let last = performance.now();
  step(0);
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!box.clientWidth) return;
    if (playing) step(dt);
    controls.update(); renderer.render(scene, camera); labels.render(scene, camera);
  });
  return {
    setSafety, step, actors,
    setPlaying: (on) => { playing = on; }, isPlaying: () => playing,
    mark: (id, bad, selected) => { if (names[id]) names[id].className = `name${bad ? " bad" : ""}${selected ? " on" : ""}`; },
  };
}
