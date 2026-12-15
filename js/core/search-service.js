// One place that runs a search: safety check -> local ranking -> optional AI -> logging.
import { LEAVES, bubbleLeaves } from './tree-model.js';
import { prepare, rank } from './search-engine.js';
import { checkQuery } from './safety.js';
import { askAI } from './ai.js';
import { logEvent } from './store.js';
import { currentUser } from './auth.js';

const ALL = Object.values(LEAVES).map(prepare);
const scoped = {};
const recordsFor = (scope) => (scope === 'all' ? ALL : (scoped[scope] ||= bubbleLeaves(scope).map(prepare)));

const who = () => currentUser()?.username || 'unknown';
const lastLogged = { q: '' };

/** Instant local search. Logs once per settled query (call with log:true on Enter / pause). */
export function localSearch(query, scope = 'all', { log = false } = {}) {
  const q = query.trim();
  const safety = checkQuery(q);
  if (!safety.ok) {
    if (log && lastLogged.q !== 'x' + q) { lastLogged.q = 'x' + q; logEvent('search', { user: who(), term: q, scope, results: 0, outcome: 'blocked', flag: safety.reason }); }
    return { hits: [], blocked: safety };
  }
  const hits = rank(recordsFor(scope), q, scope === 'all' ? 10 : 30);
  if (log && lastLogged.q !== q) { lastLogged.q = q; logEvent('search', { user: who(), term: q, scope, results: hits.length, outcome: hits.length ? 'success' : 'no_result' }); }
  return { hits, blocked: null };
}

/** AI search: give the model the scoped catalog and let it pick the best matches. */
export async function aiSearch(query, scope = 'all') {
  if (!checkQuery(query).ok) return { hits: [], answer: '', unavailable: false };
  // Big scopes (thousands of files) can't all be sent to the AI, so send the best ~150 local candidates.
  const recs = recordsFor(scope);
  const catalog = recs.length <= 300 ? recs.map((r) => r.leaf) : rank(recs, query, 150).map((h) => h.leaf);
  if (!catalog.length) return { hits: [], answer: '', unavailable: false };
  const r = await askAI(query.trim(), catalog);
  logEvent('search', { user: who(), term: query.trim(), scope, ai: true, results: r?.ids ? r.ids.length : 0, outcome: r?.ids ? (r.ids.length ? 'success' : 'no_result') : 'error' });
  if (!r || r.notConfigured || r.busy) return { hits: [], answer: '', unavailable: r?.notConfigured ? 'not_configured' : r?.busy ? 'busy' : 'unreachable' };
  return { hits: r.ids.map((id) => ({ leaf: LEAVES[id], score: 1 })), answer: r.answer, unavailable: false };
}
