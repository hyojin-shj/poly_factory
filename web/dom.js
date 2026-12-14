// 화면 조각들이 함께 쓰는 작은 도구
export const $ = (s) => document.querySelector(s);
export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const icon = (n, c = "") => `<svg class="ic ${c}" aria-hidden="true"><use href="icons.svg#${n}"/></svg>`;
export async function post(url, body) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
}
export const law = (l) => `<small>근거: ${l.url ? `<a href="${esc(l.url)}" target="_blank" rel="noreferrer">${esc(l.name)}</a>` : esc(l.name)}${l.verify ? ` <em title="${esc(l.checked)}">원문 대조 필요</em>` : ""}</small>`;
