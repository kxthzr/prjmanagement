// POST /api/log  -> saves one activity event into the event_log table.
const { getPool } = require('../lib/db');

const TYPES = new Set(['login', 'logout', 'search', 'click', 'save', 'unsave', 'feedback']);
const cut = (v, n) => (v == null || v === '' ? null : String(v).slice(0, n));
const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.trunc(Number(v)) : null);

module.exports = async function (context, req) {
  let e = req.body;
  if (typeof e === 'string') { try { e = JSON.parse(e); } catch { e = null; } }
  if (!e || !TYPES.has(e.type) || !e.user) { context.res = { status: 400, body: { error: 'Bad event' } }; return; }
  const rating = num(e.rating);
  try {
    await getPool().execute(
      `INSERT INTO event_log (event_type, user_name, user_role, link_id, search_term, scope, result_count, outcome, flag_reason, used_ai, via, rating, comment)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [e.type, cut(e.user, 100), cut(e.role, 20), cut(e.link, 120), cut(e.term, 300), cut(e.scope, 20), num(e.results),
       cut(e.outcome, 20), cut(e.flag, 30), e.ai ? 1 : 0, cut(e.via, 20), rating >= 1 && rating <= 5 ? rating : null, cut(e.comment, 2000)]
    );
    context.res = { status: 204 };
  } catch (err) {
    context.log.error('log failed: ' + err.message);
    context.res = { status: 500, body: { error: 'Could not save' } };
  }
};
