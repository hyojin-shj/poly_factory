// 원료가 모자랄 때: 알림 → 사람이 대체 원료 선택 → 2라인 가동 → 시료 검사 → 충전
import { $, esc, icon, law, post } from "./dom.js";

const START = 36, STEP = 0.08;   // 시연용: 재고가 실제보다 빠르게 줄어든다
let s, level = START, level2 = 0, pick = null, told = false, hooks;
const mat = (id) => s.materials.find((m) => m.id === id);
const kg = (v) => `${v.toFixed(2)}kg`;
const chosen = () => mat(s.line2.material);
const low = () => level <= s.alert_percent;
export const line1Empty = () => level <= 0;
// 2라인: off 꺼짐, hold 시료 검사 대기, on 가동
export const line2State = () => (!s?.line2.material ? "off" : s.line2.sample?.ok && level2 > 0 ? "on" : "hold");

export async function startSupply(h) {
  hooks = h;
  apply(await (await fetch("/api/supply")).json());
  if (chosen()) { level = Math.min(level, s.alert_percent - 1); told = true; }
  draw();
}
function apply(next) {
  const before = s?.line2.material;
  s = next;
  if (s.line2.material !== before) level2 = chosen() ? chosen().stock_kg / s.silo_kg * 100 : 0;
}
export function tickSupply(running) {
  if (!s) return;
  if (running) level = Math.max(0, level - STEP);
  if (line2State() === "on") level2 = Math.max(0, level2 - STEP);
  if (low() && !told) { told = true; hooks.note("danger", `${mat(s.now).name} ${s.alert_percent}% 이하. 대체 원료를 골라 주세요`); }
  draw();
}
export function makeLow() { level = Math.min(level, s.alert_percent + 0.2); }

function gauge(n, name, value, state, cls) {
  return `<li class="${cls}"><span>사일로 ${n} <small>${esc(name)}</small></span><b>${value === null ? "-" : `${value.toFixed(0)}%`}</b><div class="bar100"><i style="width:${value ?? 0}%"></i><u style="left:${s.alert_percent}%"></u></div><small>${esc(state)}</small></li>`;
}
function draw() {
  const left = Math.floor(level / 100 * s.silo_kg / mat(s.now).charge_kg), c = chosen(), st = line2State(), fail = s.line2.sample && !s.line2.sample.ok;
  $("#silos").innerHTML = gauge(1, mat(s.now).name, level, level > 0 ? `약 ${left}배치 더 만들 수 있음` : "원료를 다 씀", low() ? "short" : "")
    + gauge(2, c ? c.name : "비어 있음", c ? level2 : null, c ? `${s.batch_l.toLocaleString()}L에 ${kg(c.charge_kg)} 투입` : "대체 원료를 고르면 채워짐", c ? "alt" : "");
  const box = $("#supply"); box.hidden = !low() && !c;
  box.className = `supply ${!c || fail ? "danger" : st === "hold" ? "warn" : "ok"}`;
  const [title, text, button] = !c ? [`포도당이 ${level.toFixed(0)}% 남았습니다`, `약 ${left}배치 뒤 1라인이 멈춥니다. 대체 원료를 골라 2라인을 켜 주세요.`, "대체 원료 고르기"]
    : fail ? ["2라인 시료 검사 부적합", "충전하지 않고 멈춰 두었습니다.", "배합과 시험 보기"]
    : st === "hold" ? ["2라인 시료 검사 대기", `${c.name}로 조제했습니다. 검사를 통과해야 충전합니다.`, "시료 검사 넣기"]
    : ["두 라인 가동 중", `1라인 ${mat(s.now).name}, 2라인 ${c.name}`, "배합과 시험 보기"];
  const html = `<b>${icon(st === "on" ? "shield-check" : "triangle-alert")}${esc(title)}</b><p>${esc(text)}</p><button class="${st === "on" ? "" : "main"}">${button}</button>`;
  if (box.dataset.html !== html) { box.innerHTML = box.dataset.html = html; }   // 같은 내용이면 다시 그리지 않아야 단추가 눌린다
  hooks.changed({ level, level2, low: low(), line2: st, fail, name2: c?.name, lot2: s.lot, name1: mat(s.now).name });
}

// ── 대체 원료 창 ────────────────────────────────────
function drawSwap(error = "") {
  const now = mat(s.now), c = chosen(), m = c ?? mat(pick), done = s.line2.sample;
  $("#swap-title").textContent = c ? "2라인 배합과 시험" : "대체 원료 고르기";
  $("#swap-why").textContent = `${now.name} ${level.toFixed(0)}% 남음. 1라인은 남은 원료로 계속 돌고, 2라인을 대체 원료로 켭니다. 두 원료는 한 배치에 섞지 않습니다.`;
  $("#swap-list").innerHTML = `<tr><th>원료</th><th>형태</th><th>재고</th><th>${s.batch_l.toLocaleString()}L 배합량</th><th>기존 양 그대로 넣으면</th><th>원료 시험</th><th></th></tr>` + s.materials.map((x) => {
    const ok = !x.blocked;
    return `<tr class="${x === m ? "on" : ""} ${ok || x.id === s.now ? "" : "off"}"><th scope="row">${esc(x.name)}</th><td>${esc(x.form)}</td><td>${x.id === s.now ? `${Math.round(level * s.silo_kg / 100).toLocaleString()}kg <small>${Math.floor(level * s.silo_kg / 100 / x.charge_kg)}배치</small>` : `${x.stock_kg.toLocaleString()}kg <small>${x.batches}배치</small>`}</td>
      <td><b>${kg(x.charge_kg)}</b> ${x.id === s.now ? "" : `<small>${x.diff_percent > 0 ? "+" : ""}${x.diff_percent}%</small>`}</td>
      <td class="${x.unchanged_ok ? "" : "badtext"}">함량 ${x.if_unchanged}%${x.unchanged_ok ? "" : " 부적합"}</td>
      <td class="${ok ? "oktext" : x.id === s.now ? "" : "warntext"}">${ok ? "모두 적합" : esc(x.blocked)}</td>
      <td>${c || !ok ? (x === c ? "가동 중" : "") : `<button data-pick="${x.id}" aria-pressed="${x === m}">${x === m ? "고름" : "고르기"}</button>`}</td></tr>`;
  }).join("");
  $("#swap-more").hidden = !m;
  if (m) {
    const line = (name, a, b) => `<tr><th scope="row">${name}</th><td>${a}</td><td><b>${b}</b></td></tr>`;
    $("#recipe").innerHTML = `<tr><th></th><td>1라인<br><small>${esc(now.name)}</small></td><td>2라인<br><small>${esc(m.name)}</small></td></tr>` + line("포도당 원료", kg(now.charge_kg), kg(m.charge_kg)) + line("염화나트륨", kg(s.nacl_kg), kg(s.nacl_kg)) + line("주사용수", "전량이 1,000L 되게", "전량이 1,000L 되게");
    const step = (state, name, note, extra = "") => `<li class="${state}"><b>${name}</b><p>${note}</p>${extra}</li>`;
    const [a, b] = s.assay_limit, [p, q] = s.ph_limit;
    $("#checks").innerHTML = step("done", "1. 원료 시험", `${Object.keys(m.tests).join(", ")} 적합`, law(s.laws.gmp_release))
      + step(done ? (done.ok ? "done" : "fail") : c ? "now" : "", "2. 조제 후 시료 검사", done ? (done.ok ? `함량 ${done.assay}%, pH ${done.ph} 적합. 충전을 시작했습니다` : esc(done.fails.join(". "))) : `포도당 함량 ${a}~${b}%, pH ${p}~${q}. 통과해야 충전합니다`,
        (c && !done?.ok ? `<form id="sample" class="row"><label>함량 <input name="assay" type="number" step="0.1" required placeholder="99.8"> %</label><label>pH <input name="ph" type="number" step="0.1" required placeholder="4.5"></label><button class="main">판정</button></form>` : "") + law(s.laws.assay))
      + step(done?.ok ? "now" : "", "3. 완제품 검사", `${esc(s.lot)} 무균, 엔도톡신 등 6가지. 의뢰서에 바뀐 원료와 배합량이 함께 적힙니다`, done?.ok ? `<button id="swap-form">의뢰서 쓰기</button>` : "")
      + step("", "4. 변경 기록", "품질 영향을 검토하고, 필요하면 안정성 시험을 더 합니다", law(s.laws.gmp_change));
  }
  $("#swap-go").hidden = !!c || !m; if (m) $("#swap-go").textContent = `${m.name}로 2라인 가동`;
  $("#swap-stop").hidden = !c;
  $("#swap-error").textContent = error;
}
async function send(url, body, said) {
  try { apply(await post(url, body)); drawSwap(); draw(); said(); hooks.lots(); } catch (err) { drawSwap(err.message); }
}
export function openSwap() { drawSwap(); if (!$("#swap").open) $("#swap").showModal(); }
$("#supply").onclick = (e) => { if (e.target.closest("button")) openSwap(); };
$("#close-swap").onclick = () => $("#swap").close();
$("#swap-list").onclick = (e) => { const b = e.target.closest("[data-pick]"); if (b) { pick = b.dataset.pick; drawSwap(); } };
$("#swap-go").onclick = () => send("/api/line2", { material: pick }, () => hooks.note("", `담당자가 ${chosen().name}를 골라 2라인 가동`));
$("#swap-stop").onclick = () => send("/api/line2", { material: null }, () => { pick = null; drawSwap(); hooks.note("", "2라인 멈춤"); });
$("#checks").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  send("/api/line2/sample", { assay: Number(f.get("assay")), ph: Number(f.get("ph")) }, () => hooks.note(s.line2.sample.ok ? "" : "danger", `2라인 시료 검사 ${s.line2.sample.ok ? "적합, 충전 시작" : "부적합, 충전 멈춤"}`));
});
$("#checks").addEventListener("click", (e) => { if (e.target.id === "swap-form") { $("#swap").close(); hooks.request(s.lot); } });
