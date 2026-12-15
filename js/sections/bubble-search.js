// The search box INSIDE an open bubble. It only searches that bubble's links, and has its own AI button.
import { esc, IC, aiLoadingHtml } from '../core/dom.js';
import { localSearch, aiSearch } from '../core/search-service.js';
import { leafHtml } from './link-row.js';

export const bubbleSearchHtml = (top, name) => `
  <div class="bsearch" data-bscope="${top}">
    <input type="search" class="bq" placeholder="Search inside ${esc(name)}…" aria-label="Search inside ${esc(name)}" autocomplete="off">
    <button class="btn ai" data-bai="${top}" type="button">${IC.spark}Ask AI</button>
    <div class="bres hide" aria-live="polite"></div>
  </div>`;

const AI_MSG = { not_configured: 'AI search hasn’t been switched on yet (an admin needs to add the AI key), so this is normal search only.', busy: 'AI search is busy right now (free limit reached). Try again in a minute. Here are the normal results:', unreachable: 'AI search isn’t reachable right now, so these are normal search results.' };

function show(box, { hits, blocked, answer, unavailable }, q) {
  const out = box.querySelector('.bres');
  const note = answer ? `<p class="aitext">${esc(answer)}</p>` : unavailable && hits.length ? `<p class="aitext">${AI_MSG[unavailable]}</p>` : '';
  out.innerHTML = blocked
    ? `<div class="empty">${esc(blocked.message)}</div>`
    : hits.length
      ? note + hits.map(({ leaf }) => leafHtml(leaf)).join('')
      : `<div class="empty">${unavailable ? AI_MSG[unavailable] : `Nothing in this topic matches “${esc(q)}”. Try Ask AI or a different word.`}</div>`;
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
    const label = b.innerHTML;
    b.disabled = true; b.classList.add('busy'); b.innerHTML = `${IC.spark}Thinking…`;
    const out = box.querySelector('.bres');
    out.innerHTML = aiLoadingHtml(); out.classList.remove('hide');
    let r;
    try { r = await aiSearch(q, +b.dataset.bai); }
    catch { r = { hits: [], answer: '', unavailable: 'unreachable' }; }
    finally { b.disabled = false; b.classList.remove('busy'); b.innerHTML = label; }
    const local = localSearch(q, +b.dataset.bai);
    show(box, r.hits.length ? { ...r, blocked: null } : { ...local, answer: r.answer, unavailable: r.unavailable }, q);
  });
}
