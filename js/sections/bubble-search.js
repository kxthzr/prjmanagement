// The search box INSIDE an open bubble. It only searches that bubble's links, and has its own AI button.
import { esc, IC } from '../core/dom.js';
import { localSearch, aiSearch } from '../core/search-service.js';
import { leafHtml } from './link-row.js';

export const bubbleSearchHtml = (top, name) => `
  <div class="bsearch" data-bscope="${top}">
    <input type="search" class="bq" placeholder="Search inside ${esc(name)}…" aria-label="Search inside ${esc(name)}" autocomplete="off">
    <button class="btn ai" data-bai="${top}" type="button">${IC.spark}Ask AI</button>
    <div class="bres hide" aria-live="polite"></div>
  </div>`;

function show(box, { hits, blocked, answer, unavailable }, q) {
  const out = box.querySelector('.bres');
  const note = answer ? `<p class="aitext">${esc(answer)}</p>` : '';
  out.innerHTML = blocked
    ? `<div class="empty">${esc(blocked.message)}</div>`
    : hits.length
      ? note + hits.map(({ leaf }) => leafHtml(leaf)).join('')
      : `<div class="empty">${unavailable ? (unavailable === 'not_configured' ? 'AI search hasn’t been switched on yet (an admin needs to add the AI key), so this is normal search only.' : 'AI search isn’t reachable right now, so this is normal search only.') : `Nothing in this topic matches “${esc(q)}”. Try Ask AI or a different word.`}</div>`;
  out.classList.remove('hide');
}

let timer;
export function wireBubbleSearch(root) {
  root.addEventListener('input', (e) => {
    const box = e.target.closest('.bsearch');
    if (!box || !e.target.classList.contains('bq')) return;
    const q = e.target.value;
    clearTimeout(timer);
    if (!q.trim()) { box.querySelector('.bres').classList.add('hide'); return; }
    const scope = +box.dataset.bscope;
    show(box, localSearch(q, scope), q);
    timer = setTimeout(() => localSearch(q, scope, { log: true }), 700); // log once the typing settles
  });
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-bai]');
    if (!b) return;
    const box = b.closest('.bsearch');
    const q = box.querySelector('.bq').value;
    if (!q.trim()) { box.querySelector('.bq').focus(); return; }
    b.disabled = true; b.classList.add('busy');
    const r = await aiSearch(q, +b.dataset.bai);
    b.disabled = false; b.classList.remove('busy');
    show(box, r.hits.length || r.unavailable ? { ...r, blocked: null } : { ...localSearch(q, +b.dataset.bai), answer: r.answer }, q);
  });
}
