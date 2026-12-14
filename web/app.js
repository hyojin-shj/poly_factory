import { EQUIPMENT, VIEWS } from "./plant.js";

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const LOT_NOW = "SA-1208";   // 지금 만들고 있는 로트 (시연)

// ── 의뢰서 창 ───────────────────────────────────────
const openForm = () => { if (!$("#form").open) $("#form").showModal(); };
$("#open-form").onclick = openForm;
$("#close-form").onclick = () => $("#form").close();

// ── 현장: 설비 값 ───────────────────────────────────
let factory = null, selected = "steril", broken = false;
const show1 = (s) => `${(s.now.toFixed(s.high - s.low < 5 ? 2 : 1)).replace(/^-(0\.?0*)$/, "$1")}${s.unit}`;
const bad = (e) => e.sensor && (e.sensor.now < e.sensor.low || e.sensor.now > e.sensor.high);
EQUIPMENT.forEach((e) => { if (e.sensor) { e.sensor.now = e.sensor.value; e.sensor.past = []; } });
const MAX = 40;
// 최근 1분 추이. 흐린 띠가 예시 정상 범위다
function spark(s) {
  const pad = (s.high - s.low) * 0.25, lo = Math.min(s.low - pad, ...s.past), hi = Math.max(s.high + pad, ...s.past), y = (v) => 26 - (v - lo) / (hi - lo) * 24;
  return `<svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><rect x="0" width="100" y="${y(s.high)}" height="${y(s.low) - y(s.high)}"/><polyline points="${s.past.map((v, i) => `${100 - (s.past.length - 1 - i) * 100 / (MAX - 1)},${y(v)}`).join(" ")}"/></svg>`;
}
function tick() {
  for (const { id, sensor: s } of EQUIPMENT) {
    if (!s) continue;
    const goal = id === "steril" && broken ? 116 : s.value;
    s.now += (goal - s.now) * 0.3 + (Math.random() - 0.5) * (s.high - s.low) * 0.12;
    s.past.push(s.now); if (s.past.length > MAX) s.past.shift();
  }
  drawEquipment();
}
const FLOW = ["water", "weigh", "mix", "filter", "fill", "steril", "inspect"];
function drawEquipment() {
  const measured = EQUIPMENT.filter((e) => e.sensor), wrong = measured.filter(bad);
  $("#equipment").innerHTML = measured.map((e) => `<li><button data-id="${e.id}" class="${bad(e) ? "bad" : ""}" aria-pressed="${e.id === selected}">
    <span>${esc(e.name)} <i>${bad(e) ? "⚠ 이상" : "● 정상"}</i></span><b title="${esc(e.sensor.name)}">${esc(show1(e.sensor))}</b>${spark(e.sensor)}</button></li>`).join("");
  const e = EQUIPMENT.find((x) => x.id === selected), s = e.sensor;
  $("#card").innerHTML = `<h3>${esc(e.name)}</h3><p>${esc(e.about)}</p>` + (s ? `<p class="${bad(e) ? "badtext" : ""}">${esc(s.name)} <b>${esc(show1(s))}</b> <small>예시 범위 ${s.low}~${s.high}</small></p>` : "")
    + (bad(e) ? `<p class="badtext">⚠ 범위를 벗어났어요. ${LOT_NOW} 시료를 검사해 보세요.</p>` : "");
  $("#k-eq").innerHTML = `<b>${measured.length - wrong.length}</b>/${measured.length}`; $("#k-eq").parentElement.classList.toggle("bad", wrong.length > 0);
  const stop = FLOW.findIndex((id) => bad(EQUIPMENT.find((x) => x.id === id)));
  $("#flow").innerHTML = FLOW.map((id, i) => `<li class="${i === stop ? "bad" : stop >= 0 ? "wait" : ""}"><b>${i + 1}</b>${esc(EQUIPMENT.find((x) => x.id === id).name)}<small>${i === stop ? "⚠ 멈춤" : stop >= 0 ? "대기" : "가동 중"}</small></li>`).join("");
  EQUIPMENT.forEach((x) => factory?.mark(x.id, bad(x), x.id === selected));
}
function select(id) { selected = id; drawEquipment(); }
// 누르는 도중 목록이 다시 그려져도 선택되도록 pointerdown 과 키보드 click 을 함께 받는다
for (const type of ["pointerdown", "click"]) $("#equipment").addEventListener(type, (e) => { const b = e.target.closest("button"); if (b) select(b.dataset.id); });
$("#to-form").onclick = () => { openForm(); build({ lot: LOT_NOW }); };
$("#break").onclick = () => { broken = !broken; $("#break").textContent = broken ? "멸균기 고치기" : "멸균기 이상 만들어 보기"; if (broken) select("steril"); };

// ── 현장: 안전 ──────────────────────────────────────
const log = []; let before = new Set(), count = 0, people = "";
function onRisks(risks, actors) {
  const now = actors.map((a) => `<li class="${a.level}"><span>${a.kind === "robot" ? "🤖" : "🧑‍🔬"} ${esc(a.name)}</span><small>${a.kind === "robot" ? (a.held ? "멈춤" : "운반 중") : a.suit ? "무균복 입음" : "무균복 없음"}</small><b>${{ ok: "안전", warn: "주의", danger: "위험" }[a.level]}</b></li>`).join("");
  if (now !== people) $("#people").innerHTML = people = now;
  const keys = new Set(risks.map((r) => r.key));
  const fresh = risks.filter((r) => !before.has(r.key));
  const changed = fresh.length || keys.size !== before.size;
  before = keys;
  if (!changed && $("#risk").dataset.ready) return;
  $("#risk").dataset.ready = "1";
  for (const r of fresh) log.unshift({ ...r, at: new Date().toLocaleTimeString("ko-KR", { hour12: false }) });
  count += fresh.length; $("#k-risk").innerHTML = `<b>${count}</b>건`;
  log.length = Math.min(log.length, 8);
  const top = risks.find((r) => r.level === "danger") ?? risks[0];
  $("#risk").className = `risk ${top?.level ?? "ok"}`;
  $("#risk").textContent = top ? `${top.level === "danger" ? "⛔ 위험" : "⚠ 주의"} · ${top.text}` : "✅ 지금은 모두 안전해요";
  $("#log").innerHTML = log.map((r) => `<li><time>${r.at}</time> ${r.level === "danger" ? "⛔" : "⚠"} ${esc(r.text)}</li>`).join("") || "<li>아직 없어요</li>";
}
$("#safety").onclick = () => {
  const on = $("#safety").getAttribute("aria-pressed") !== "true";
  $("#safety").setAttribute("aria-pressed", on); factory?.setSafety(on);
};
const playLabel = () => { $("#play").textContent = factory.isPlaying() ? "⏸ 멈추기" : "▶ 움직이기"; };
$("#views").innerHTML = Object.entries(VIEWS).map(([id, v]) => `<button data-view="${id}">${v.name}</button>`).join("");
$("#views").onclick = (e) => { const b = e.target.closest("button"); if (b) factory?.look(b.dataset.view); };
const time = () => { $("#clock").textContent = new Date().toLocaleString("ko-KR", { month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }); };
time(); setInterval(time, 1000);
$("#play").onclick = () => { if (factory) { factory.setPlaying(!factory.isPlaying()); playLabel(); } };

// ── 검사 맡기기 ─────────────────────────────────────
let current = null, turn = 0;
async function post(url, body) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
}
async function ask(url, body) {
  const mine = ++turn;
  $("#answer").textContent = "읽고 있어요…";
  try {
    const { read, request } = await post(url, body);
    if (mine !== turn) return;   // 늦게 온 옛 답은 버린다
    $("#answer").innerHTML = read ? `${read.by === "AI" ? "AI가" : "낱말 규칙이"} 읽었어요. ${read.ask.map((a) => `<b>${esc(a)}</b>`).join(" ")}` : "";
    if (request) draw(request); else { current = null; $("#result").hidden = true; }
  } catch (err) {
    if (mine === turn) $("#answer").textContent = `잘 안 됐어요: ${err.message}`;
  }
}
const build = (body) => ask("/api/build", body);
const law = (l) => `<small>근거: ${l.url ? `<a href="${esc(l.url)}" target="_blank" rel="noreferrer">${esc(l.name)}</a>` : esc(l.name)}${l.verify ? ` <em title="${esc(l.checked)}">원문 대조 필요</em>` : ""}</small>`;
function draw(r) {
  current = r;
  $("#result").hidden = false;
  $("#lot").value = r.lot; $("#purpose").value = r.purpose; $("#copies").value = r.copies;
  $("#status").className = `status ${r.ready ? "ok" : "todo"}`;
  $("#status").innerHTML = (r.ready ? "<b>✅ 맡길 준비가 됐어요</b>" : `<b>📌 ${r.todo.length}가지만 더 챙기면 돼요</b><ul>${r.todo.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`)
    + (r.tips.length ? `<p>💡 ${r.tips.map(esc).join("<br>💡 ")}</p>` : "");
  $("#tests").innerHTML = r.tests.map((t) => `<li><label><input type="checkbox" value="${t.key}" ${t.chosen ? "checked" : ""}> <b>${esc(t.name)}</b> <span class="pill">${t.required ? "필요" : "제외 대상"}</span></label>
    <p>${esc(t.reason)}</p><p>기준: ${esc(t.criterion)}</p>${law(t.law)}</li>`).join("");
  $("#files").innerHTML = r.files.map((f) => `<li>${f.ready ? "✅" : "⬜"} <b>${esc(f.name)}</b> <span class="pill">${f.legal ? "꼭 필요" : "있으면 좋음"}</span><p>${f.ready ? "준비됨" : "아직 없음"} · ${esc(f.reason)}</p></li>`).join("");
  const f = r.form, cell = (n, k) => `<tr><th scope="row">${n} ${esc(k.replace(/^(의뢰인|제조자) /, ""))}</th><td>${esc(f[k])}</td></tr>`;
  $("#paper").innerHTML = `<p class="src">■ 식품의약품안전처 및 그 소속기관 시험ㆍ검사 의뢰규칙 [별지 제1호서식]</p><h2>( 의약품 ) 시험ㆍ검사의뢰서</h2>
    <table><tr><th scope="row">접수번호 / 접수일</th><td></td></tr><tr><th scope="row">처리기간</th><td>${esc(f["처리기간"])} <small>(${esc(r.form_kind)})</small></td></tr>
    <tr><th colspan="2" class="h">의뢰인</th></tr>${cell("①", "의뢰인 성명")}${cell("②", "의뢰인 생년월일")}${cell("③", "의뢰인 주소")}
    <tr><th colspan="2" class="h">제조자</th></tr>${cell("④", "제조자 성명")}${cell("⑤", "제조자 주소")}
    <tr><th colspan="2" class="h">의뢰내용</th></tr>${cell("⑥", "제조지 또는 산지")}${cell("⑦", "시험ㆍ검사 대상물명")}${cell("⑧", "시험ㆍ검사 항목")}${cell("⑨", "의뢰목적")}${cell("⑩", "제조법 및 참고사항")}
    <tr><th scope="row">⑪ 시험ㆍ검사성적서 필요부수</th><td>${esc(f["성적서 부수"])} 부</td></tr></table>
    <p>「식품의약품안전처 및 그 소속기관 시험ㆍ검사의뢰 규칙」 제4조에 따라 위와 같이 시험ㆍ검사를 의뢰합니다.</p>
    <p class="sign">년 &nbsp; 월 &nbsp; 일<br>의뢰인 &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (서명 또는 인)</p>
    <p><b>첨부자료</b> ${r.files.filter((x) => x.legal).map((x) => esc(x.name)).join(", ")}</p><p class="src">연습용 문서 · 회사와 제품은 모두 가상입니다</p>`;
}
$("#say").onsubmit = (e) => { e.preventDefault(); ask("/api/read", { text: $("#text").value }); };
document.querySelectorAll("[data-say]").forEach((b) => { b.onclick = () => { $("#text").value = b.dataset.say; $("#say").requestSubmit(); }; });
const chosen = () => [...document.querySelectorAll("#tests input:checked")].map((i) => i.value);
const rebuild = () => build({ lot: $("#lot").value, tests: chosen(), purpose: $("#purpose").value, copies: Number($("#copies").value) });
$("#tests").onchange = (e) => { if (chosen().length) rebuild(); else { e.target.checked = true; $("#answer").textContent = "검사는 하나 이상 골라 주세요"; } };
$("#purpose").onchange = $("#copies").onchange = () => current && rebuild();
$("#lot").onchange = () => build({ lot: $("#lot").value, purpose: meta.lots.find((l) => l.id === $("#lot").value).purpose });
$("#all").onclick = () => build({ lot: current.lot, purpose: current.purpose, copies: current.copies });
$("#print").onclick = () => print();

const meta = await (await fetch("/api/lots")).json();
$("#lot").innerHTML = `<option value="" disabled selected>고르기</option>` + meta.lots.map((l) => `<option value="${esc(l.id)}">${esc(l.id)} · ${esc(l.product)}</option>`).join("");
$("#purpose").innerHTML = meta.purposes.map((p) => `<option>${esc(p)}</option>`).join("");
$("#k-lot").innerHTML = `<b>${meta.lots.filter((l) => !l.todo.length).length}</b>/${meta.lots.length}`;
$("#lots").innerHTML = meta.lots.map((l) => `<tr><th scope="row">${esc(l.id)}</th><td>${esc(l.product)}</td><td>${l.tests}개</td><td class="${l.todo.length ? "warntext" : "oktext"}">${l.todo.length ? `⚠ ${esc(l.todo[0])}` : "✅ 준비됨"}</td><td><button data-lot="${esc(l.id)}">의뢰서</button></td></tr>`).join("");
$("#lots").onclick = (e) => { const b = e.target.closest("button"); if (b) { openForm(); build({ lot: b.dataset.lot, purpose: meta.lots.find((l) => l.id === b.dataset.lot).purpose }); } };
for (let i = 0; i < MAX; i++) tick();
setInterval(tick, 1500);
try {
  const { createFactory } = await import("./factory.js");
  factory = await createFactory($("#scene"), { onSelect: select, onRisks });
  window.factory = factory;
  $("#loading").remove(); playLabel(); drawEquipment();
} catch (err) {
  console.error(err);
  $("#loading").textContent = "3D 화면을 열지 못했어요. 양쪽 목록은 그대로 쓸 수 있어요.";
}
