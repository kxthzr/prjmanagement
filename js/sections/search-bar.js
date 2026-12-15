// The big search box at the top: instant local results + "Ask AI" for deeper matches.
import { $, esc, IC, aiLoadingHtml } from '../core/dom.js';
import { localSearch, aiSearch } from '../core/search-service.js';
import { openLink } from './link-row.js';

const CHIPS = ['calendar', 'benefits', 'helpdesk', 'training', 'policy', 'forms', 'pay', 'enrollment', 'athletics', 'handbook'];
let timer;

const resRow = (l) => `${openLink(l, 'class="res"', 'search')}<span>${esc(l.t)}</span><small>${esc(l.path)}</small></a>`;
const aiButton = () => `<button class="aibtn" data-ai="1" type="button">${IC.spark}<span>Ask AI to look deeper</span></button>`;

function render(q, extra = {}) {
  const r = $('res');
  const v = q.trim();
  if (!v) {
    r.innerHTML = `<div class="chips"><b>Try a popular search</b>${CHIPS.map((c) => `<button class="chip" data-chip="${c}">${c}</button>`).join('')}</div>`;
  } else {
    const { hits, blocked } = extra.hits ? { hits: extra.hits, blocked: null } : localSearch(v);
    const msg = { not_configured: 'AI search hasn’t been switched on yet (an admin needs to add the AI key), so this is normal search only.', busy: 'AI search is busy right now (free limit reached). Try again in a minute. Here are the normal results:', unreachable: 'AI search isn’t reachable right now, so these are normal search results.' };
    const note = extra.answer ? `<p class="aitext">${esc(extra.answer)}</p>` : extra.unavailable && hits.length ? `<p class="aitext">${msg[extra.unavailable]}</p>` : '';
    if (blocked) r.innerHTML = `<div class="empty">${esc(blocked.message)}</div>`;
    else r.innerHTML = note + (hits.length ? hits.map(({ leaf }) => resRow(leaf)).join('') : `<div class="empty">${extra.unavailable ? msg[extra.unavailable] : 'No exact matches. Try Ask AI below, a shorter word, or send us feedback.'}</div>`) + aiButton();
  }
  r.classList.remove('hide');
}

export const openSearch = () => { $('scrim').classList.remove('hide'); render($('q').value); };
export const closeSearch = () => { $('scrim').classList.add('hide'); $('res').classList.add('hide'); };

export function initSearchBar() {
  const q = $('q');
  q.addEventListener('focus', openSearch);
  q.addEventListener('input', () => {
    render(q.value);
    clearTimeout(timer);
    timer = setTimeout(() => q.value.trim() && localSearch(q.value, 'all', { log: true }), 700);
  });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(timer); localSearch(q.value, 'all', { log: true }); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeSearch(); q.blur(); } });
  $('scrim').addEventListener('click', () => { closeSearch(); q.blur(); });
  document.addEventListener('click', async (e) => {
    const chip = e.target.closest('[data-chip]');
    if (chip) { q.value = chip.dataset.chip; q.focus(); render(q.value); localSearch(q.value, 'all', { log: true }); return; }
    const ai = e.target.closest('[data-ai]');
    if (ai) {
      ai.disabled = true; ai.classList.add('busy'); ai.querySelector('span').textContent = 'Thinking…';
      ai.insertAdjacentHTML('beforebegin', aiLoadingHtml());
      let r;
      try { r = await aiSearch(q.value, 'all'); } catch { r = { hits: [], answer: '', unavailable: 'unreachable' }; }
      if (r.hits.length) render(q.value, r); else render(q.value, { answer: r.answer, unavailable: r.unavailable });
      return;
    }
    if (!e.target.closest('#search')) closeSearch();
  });
}
