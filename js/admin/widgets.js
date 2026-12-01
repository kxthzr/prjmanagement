import { esc } from '../core/dom.js';

export const fmt = (iso) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** rows: [[label, count]] */
export function bars(rows) {
  if (!rows.length) return '<div class="empty">Nothing yet.</div>';
  const max = rows[0][1];
  return rows.map(([name, n]) => `<div class="bar"><span class="nm" title="${esc(name)}">${esc(name)}</span><span class="n">${n}</span><div class="track"><div class="fill" style="width:${Math.max(4, (n / max) * 100)}%"></div></div></div>`).join('');
}

/** cells are already-escaped HTML strings */
export function table(head, rows) {
  if (!rows.length) return '<div class="empty">Nothing yet.</div>';
  return `<div class="scroll"><table class="tbl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
