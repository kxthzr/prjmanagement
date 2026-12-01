// "Recently used" panel.
import { $ } from '../core/dom.js';
import { LEAVES } from '../core/tree-model.js';
import { getRecent } from '../core/session.js';
import { rowHtml } from './link-row.js';

export function renderRecent() {
  const ids = getRecent().filter((id) => LEAVES[id]).slice(0, 5);
  $('recent').innerHTML = ids.length ? ids.map(rowHtml).join('') : '<div class="empty">Links you open will show up here.</div>';
}
