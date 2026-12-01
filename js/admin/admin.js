// Admin dashboard: who signed in/out, top searches, top clicks, most saved, flagged searches, feedback.
import { $, esc } from '../core/dom.js';
import { currentUser } from '../core/auth.js';
import { getEvents, getFeedback, clearAllData } from '../core/store.js';
import { LEAVES } from '../core/tree-model.js';
import { bars, table, fmt } from './widgets.js';

const user = currentUser();
if (!user || user.role !== 'admin') $('denied').classList.remove('hide');
else { $('admin').classList.remove('hide'); refresh(); }

const title = (id) => LEAVES[id]?.t || id;
const tally = (items, key) => { const m = new Map(); items.forEach((x) => m.set(key(x), (m.get(key(x)) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); };

// Data comes from the MySQL database through /api/admin-data (needs the admin passcode).
// If the API isn't reachable (e.g. testing locally), fall back to this browser's own copy.
let data = { ev: [], fb: [], source: 'local' };

async function fetchServer(days) {
  for (let tries = 0; tries < 3; tries++) {
    let pass = sessionStorage.getItem('mps.adminpass') || '';
    if (!pass) { pass = prompt('Enter the admin passcode to load district-wide data:') || ''; if (!pass) return null; }
    let res;
    try { res = await fetch('/api/admin-data?days=' + days, { headers: { 'x-admin-passcode': pass }, cache: 'no-store' }); }
    catch { return null; }
    if (res.status === 401) { sessionStorage.removeItem('mps.adminpass'); alert('That passcode was not correct.'); continue; }
    if (!res.ok) return null;
    sessionStorage.setItem('mps.adminpass', pass);
    const j = await res.json();
    return { ev: j.events, fb: j.feedback, source: 'server' };
  }
  return null;
}

async function refresh() {
  const days = +$('range').value;
  const server = await fetchServer(days);
  if (server) data = server;
  else {
    const since = days ? Date.now() - days * 864e5 : 0;
    data = { ev: getEvents().filter((e) => new Date(e.at) >= since), fb: getFeedback().filter((f) => new Date(f.at) >= since), source: 'local' };
  }
  $('source').className = 'source ' + data.source;
  $('source').textContent = data.source === 'server'
    ? 'Showing all staff activity from the database.'
    : 'Database not reachable: showing only activity recorded in this browser.';
  draw();
}

const inRange = () => data;

function draw() {
  const { ev, fb } = inRange();
  const of = (t) => ev.filter((e) => e.type === t);
  const searches = of('search'), clicks = of('click'), logins = of('login');
  const flagged = searches.filter((s) => s.flag);
  const noRes = searches.filter((s) => s.outcome === 'no_result');
  const avg = fb.length ? (fb.reduce((a, f) => a + f.rating, 0) / fb.length).toFixed(1) : '–';

  $('stats').innerHTML = [
    [logins.length, 'Sign-ins'], [new Set(logins.map((l) => l.user)).size, 'Different people'], [searches.length, 'Searches'],
    [clicks.length, 'Link clicks'], [flagged.length, 'Flagged searches'], [avg, `Avg rating (${fb.length})`],
  ].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');

  $('boards').innerHTML = [
    board('Most searched terms', 'What staff type most often', bars(tally(searches.filter((s) => !s.flag), (s) => s.term.toLowerCase()).slice(0, 10))),
    board('Most clicked links', 'Links opened from search, bubbles and lists', bars(tally(clicks, (c) => c.link).slice(0, 10).map(([id, n]) => [title(id), n]))),
    board('Most saved links', 'Bookmarks added in this period', bars(tally(of('save'), (s) => s.link).slice(0, 10).map(([id, n]) => [title(id), n]))),
    board('Searches with no result', 'Gaps: add keywords or links for these', bars(tally(noRes, (s) => s.term.toLowerCase()).slice(0, 10))),
    board('Flagged searches', 'Blocked as inappropriate or off-topic (photos, media)', table(['When', 'Who', 'Search', 'Why'], flagged.slice().reverse().map((s) => [fmt(s.at), esc(s.user), esc(s.term), `<span class="pill bad">${s.flag === 'media_request' ? 'photo/media request' : 'inappropriate'}</span>`])), 'flag'),
    board('Sign-ins and sign-outs', 'Most recent first', table(['When', 'Who', 'Action'], ev.filter((e) => e.type === 'login' || e.type === 'logout').slice().reverse().slice(0, 60).map((e) => [fmt(e.at), esc(e.user), `<span class="pill ${e.type === 'login' ? 'in' : ''}">${e.type === 'login' ? 'signed in' : 'signed out'}</span>`]))),
    board('Searches that used AI', 'How often staff asked AI to look deeper', bars(tally(searches.filter((s) => s.ai), (s) => s.term.toLowerCase()).slice(0, 10))),
    board('Feedback', 'Ratings and comments from staff', table(['When', 'Who', 'Rating', 'Comment'], fb.slice().reverse().map((f) => [fmt(f.at), esc(f.user), `<span class="stars-s">${'★'.repeat(f.rating)}${'☆'.repeat(5 - f.rating)}</span>`, esc(f.comment)]))),
  ].join('');
}

function board(h, sub, inner, cls = '') {
  return `<section class="board ${cls}"><h2>${h}</h2><p>${sub}</p>${inner}</section>`;
}

$('range').addEventListener('change', refresh);
$('wipe').addEventListener('click', () => { if (confirm('Delete the copy of activity stored in THIS browser? (The database is not affected.)')) { clearAllData(); refresh(); } });
$('csv').addEventListener('click', () => {
  const { ev } = inRange();
  const cols = ['at', 'type', 'user', 'term', 'link', 'scope', 'results', 'outcome', 'flag', 'ai', 'via', 'role', 'rating'];
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.join(','), ...ev.map((e) => cols.map((c) => q(e[c])).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'mps-activity.csv'; a.click();
});
