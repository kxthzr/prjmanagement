// "Saved links" panel.
import { $, esc, IC } from '../core/dom.js';
import { LEAVES } from '../core/tree-model.js';
import { getSaved } from '../core/session.js';
import { rowHtml } from './link-row.js';

export function renderSaved() {
  const ids = getSaved().filter((id) => LEAVES[id]);
  $('saved').innerHTML = ids.length ? ids.map(rowHtml).join('') : '<div class="empty">Tap the bookmark on any link to keep it here.</div>';
}
