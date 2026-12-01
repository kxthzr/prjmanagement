// Entry point for index.html: login, then wire every section together.
import { $ } from './core/dom.js';
import { toast } from './core/dom.js';
import { login, logout, currentUser } from './core/auth.js';
import { logEvent } from './core/store.js';
import { toggleSave, recordClick, onChange } from './core/session.js';
import { renderSaved } from './sections/saved.js';
import { renderRecent } from './sections/recent.js';
import { renderTiles, renderPanel, initTree } from './sections/tree.js';
import { initSearchBar, closeSearch } from './sections/search-bar.js';
import { initFeedback } from './sections/feedback.js';

let started = false;
function start(user) {
  $('login').classList.add('hide'); $('app').classList.remove('hide');
  $('adminlink').classList.toggle('hide', user.role !== 'admin');
  renderTiles(); renderSaved(); renderRecent(); renderPanel();
  if (!started) { started = true; initTree(); initSearchBar(); initFeedback(); }
  window.scrollTo(0, 0);
}

onChange(() => { renderSaved(); renderRecent(); renderPanel(); });

document.addEventListener('click', (e) => {
  const s = e.target.closest('[data-save]');
  if (s) { const on = toggleSave(s.dataset.save); toast(on ? 'Saved' : 'Removed from saved'); return; }
  const o = e.target.closest('[data-open]');
  if (o) { recordClick(o.dataset.open, o.dataset.via); closeSearch(); }
});

$('go').addEventListener('click', () => {
  const u = login($('u').value, $('p').value);
  if (!u) { $('err').textContent = 'That username or password isn’t right. Use 123 for both.'; return; }
  logEvent('login', { user: u.username, role: u.role });
  start(u);
});
$('out').addEventListener('click', () => {
  const u = currentUser();
  if (u) logEvent('logout', { user: u.username });
  logout();
  $('app').classList.add('hide'); $('login').classList.remove('hide');
  $('u').value = ''; $('p').value = ''; $('err').textContent = '';
});
window.addEventListener('pagehide', () => { /* tab closed: leave the session open in the log */ });

if (currentUser()) start(currentUser()); // returning from the admin page
