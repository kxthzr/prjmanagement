// Local search: runs in the browser on the curated link list (no crawling of mpsomaha.org).
// Handles synonyms (cat -> pet form), plurals/endings, small typos, and weighted fields.
import { SYNONYM_GROUPS } from '../data/synonyms.js';

const STOP = new Set(['the', 'a', 'an', 'to', 'for', 'of', 'in', 'on', 'and', 'or', 'can', 'i', 'my', 'how', 'do', 'is', 'are', 'where', 'what', 'find', 'need', 'want', 'bring', 'with', 'me']);

export const stem = (w) => w.replace(/(ing|ed|es|s)$/, (m, _s, off) => (off >= 3 ? '' : m));
export const tokens = (s) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t && !STOP.has(t));

// word/phrase -> set of group ids
const GROUP_OF = new Map();
SYNONYM_GROUPS.forEach((g, i) => g.forEach((w) => { const k = w.toLowerCase(); (GROUP_OF.get(k) || GROUP_OF.set(k, new Set()).get(k)).add(i); }));
// "payment" -> "pay", "registration" -> "regist": try a few shortened forms so word endings don't block a synonym.
const root = (w) => w.replace(/(ments?|ations?|ation|tions?|ness|ers?|ly|ies|ing|ed|es|s)$/, '');
const groupsFor = (term) => {
  for (const c of [term, stem(term), root(term)]) {
    if (c.length >= 3 && GROUP_OF.has(c)) return GROUP_OF.get(c);
  }
  return new Set();
};

function within1(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

// ---- Dates: newer links should come first ----
// Links have no date field, so read one from the title or URL. Returns a number like 20251024 (bigger = newer), or 0 if undated.
// Understands: "2003, 01-13 Board Packet", "2024-08-15", "Agenda 10.24.25", "10/24/2025", "2025-26 Calendar", "12-13 Budget Packet", any 20xx.
const THIS_YEAR = new Date().getFullYear();
const ok = (y, m = 0, d = 0) => y >= 2000 && y <= THIS_YEAR + 2 && m <= 12 && d <= 31;
export function dateKey(leaf) {
  let u = leaf.u || '';
  try { u = decodeURIComponent(u); } catch { /* keep raw */ }
  const s = `${leaf.t} ${u}`;
  let m, best = 0;
  const take = (y, mo = 0, d = 0) => { if (ok(y, mo, d)) best = Math.max(best, y * 10000 + mo * 100 + d); };
  // 2003, 01-13   2024-08-15   2024/08/15
  for (m of s.matchAll(/(?<!\d)(20[0-3]\d)[,\s]*[-/._ ]?\s*(\d{1,2})[-/.](\d{1,2})(?!\d)/g)) take(+m[1], +m[2], +m[3]);
  if (best) return best;
  // 10.24.25   10/24/2025   10-24-25
  for (m of s.matchAll(/(?<![\d.])(\d{1,2})[./-](\d{1,2})[./-](20\d{2}|\d{2})(?![\d.])/g)) take(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[1], +m[2]);
  if (best) return best;
  // School years: 2025-26 -> 2026, 12-13 -> 2013
  for (m of s.matchAll(/(?<!\d)(20[0-3]\d)\s*[-–/]\s*(\d{2})(?!\d)/g)) if ((+m[1] + 1) % 100 === +m[2]) take(+m[1] + 1, 6);
  for (m of s.matchAll(/(?<![\d.\-])(\d{2})-(\d{2})(?![\d\-])/g)) if (+m[2] === +m[1] + 1) take(2000 + +m[2], 6);
  if (best) return best;
  // Any plain year
  for (m of s.matchAll(/(?<!\d)(20[0-3]\d)(?!\d)/g)) take(+m[1]);
  return best;
}
// Small boost for recent links: up to +4 for this year, fading to 0 for 10+ years old. Undated links sit in the middle.
const recency = (key) => (key ? Math.min(4, Math.max(0, 4 - 0.4 * (THIS_YEAR - Math.floor(key / 10000)))) : 2);

/** Build a searchable record for a leaf once. */
export function prepare(leaf) {
  const title = tokens(leaf.t).map(stem);
  const keys = tokens(leaf.k).map(stem);
  const path = tokens(leaf.path || '').map(stem);
  const text = ` ${leaf.t} ${leaf.k} `.toLowerCase();
  const groups = new Set();
  [...title, ...keys].forEach((t) => groupsFor(t).forEach((g) => groups.add(g)));
  // phrase synonyms ("service animal", "time off")
  SYNONYM_GROUPS.forEach((g, i) => g.forEach((w) => { if (w.includes(' ') && text.includes(' ' + w.toLowerCase() + ' ')) groups.add(i); }));
  const date = dateKey(leaf);
  return { leaf, title, keys, path, groups, text, date, boost: recency(date) };
}

function scoreTerm(rec, term) {
  const t = stem(term);
  let best = 0;
  if (rec.title.includes(t)) best = 10;
  else if (rec.title.some((x) => x.startsWith(t) && t.length >= 4)) best = 8;
  else if (rec.keys.includes(t)) best = 6;
  else if (rec.keys.some((x) => x.startsWith(t) && t.length >= 4)) best = 5;
  else if (rec.path.includes(t)) best = 3;
  if (best) return best;
  // synonyms (e.g. "cat" matches a link about "pets")
  const g = [...groupsFor(term)].concat([...groupsFor(t)]);
  if (g.some((id) => rec.groups.has(id))) return 4;
  // small typos on longer words ("benifits")
  if (t.length >= 5 && [...rec.title, ...rec.keys].some((x) => within1(x, t))) return 3;
  return 0;
}

/** Rank prepared records for a query. Returns [{leaf, score}] best first. */
export function rank(records, query, limit = 10) {
  const terms = tokens(query);
  if (!terms.length) return [];
  const out = [];
  for (const rec of records) {
    let total = 0, matched = 0;
    for (const t of terms) { const s = scoreTerm(rec, t); if (s) { total += s; matched++; } }
    if (!matched) continue;
    // All words matching beats some words matching; ignore weak partial matches on long queries.
    if (terms.length > 2 && matched < Math.ceil(terms.length / 2)) continue;
    out.push({ leaf: rec.leaf, date: rec.date, score: total * (matched / terms.length) + (matched === terms.length ? 3 : 0) + rec.boost });
  }
  // Best match first; when two links match equally well, the newer one wins.
  return out.sort((a, b) => b.score - a.score || b.date - a.date).slice(0, limit);
}
