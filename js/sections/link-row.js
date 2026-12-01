// Shared link markup: rows (saved/recent/search) and leaves (inside bubbles).
import { esc, IC } from '../core/dom.js';
import { LEAVES } from '../core/tree-model.js';
import { getSaved } from '../core/session.js';

export const openLink = (l, cls = '', via = 'browse') => `<a href="${esc(l.u)}" target="_blank" rel="noopener" data-open="${l.id}" data-via="${via}" ${cls}>`;

export const bmBtn = (id, t) => {
  const on = getSaved().includes(id);
  return `<button class="bm ${on ? 'on' : ''}" data-save="${id}" aria-label="${on ? 'Remove from saved' : 'Save'}: ${esc(t)}">${IC.bm}</button>`;
};

export const rowHtml = (id) => { const l = LEAVES[id]; return `<div class="row">${openLink(l, '', 'list')}${esc(l.t)}</a>${bmBtn(id, l.t)}</div>`; };
export const leafHtml = (l) => `<div class="leaf">${openLink(l)}<span>${esc(l.t)}</span>${IC.ext}</a>${bmBtn(l.id, l.t)}</div>`;
