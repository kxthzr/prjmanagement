// The information tree: bubbles (tiles) -> folders -> links. Each bubble has its own search.
import { $, esc, IC, slug } from '../core/dom.js';
import { TREE, LEAVES, count } from '../core/tree-model.js';
import { leafHtml } from './link-row.js';
import { bubbleSearchHtml, wireBubbleSearch } from './bubble-search.js';

const state = { top: null, open: {} };

const folderHtml = (n, key) => {
  const o = state.open[key];
  return `<div class="fcard ${o ? 'is-open' : ''}"><button class="fhead" data-tog="${key}" aria-expanded="${!!o}"><span>${esc(n.t)}<small>${count(n)} links</small></span>${IC.chev}</button>${o ? `<div class="fbody">${n.c.map((c) => (c.leaf ? leafHtml(LEAVES[c.id]) : folderHtml(c, key + '/' + slug(c.t)))).join('')}</div>` : ''}</div>`;
};

export function renderTiles() {
  $('tiles').innerHTML = TREE.map((n, i) => `<button class="tile ${state.top === i ? 'active' : ''}" data-top="${i}" aria-expanded="${state.top === i}" aria-pressed="${state.top === i}"><span class="dot">${IC.chev}</span>${esc(n.t)}<small>${count(n)} links</small></button>`).join('');
}

export function renderPanel() {
  const host = $('panel');
  if (state.top === null) { host.innerHTML = ''; return; }
  // Keep whatever the person typed in this bubble's search box while the panel re-renders.
  const prev = host.querySelector('.bq')?.value || '';
  const n = TREE[state.top], k = slug(n.t);
  host.innerHTML = `<div class="panel2" id="p2"><div class="phead"><h3>${esc(n.t)}</h3><button class="btn" data-close="1">Close</button></div>${bubbleSearchHtml(state.top, n.t)}<div class="grid">${n.c.map((c) => (c.leaf ? leafHtml(LEAVES[c.id]) : folderHtml(c, k + '/' + slug(c.t)))).join('')}</div></div>`;
  if (prev) { const q = host.querySelector('.bq'); q.value = prev; q.dispatchEvent(new Event('input', { bubbles: true })); }
}

export function initTree() {
  wireBubbleSearch($('panel'));
  document.addEventListener('click', (e) => {
    const g = (s) => e.target.closest(s);
    if (g('[data-tog]')) { const k = g('[data-tog]').dataset.tog; state.open[k] = !state.open[k]; renderPanel(); return; }
    if (g('[data-top]')) {
      const i = +g('[data-top]').dataset.top;
      state.top = state.top === i ? null : i;
      renderTiles(); renderPanel();
      if (state.top !== null) $('p2').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    if (g('[data-close]')) { state.top = null; renderTiles(); renderPanel(); }
  });
}
