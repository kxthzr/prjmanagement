// GET /api/admin-data?days=7  (header: x-admin-passcode)  -> { events:[...], feedback:[...] }
// Protected by the ADMIN_PASSCODE setting in Azure. Replace with real SSO roles when you add SSO.
const crypto = require('crypto');
const { getPool } = require('../lib/db');

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

module.exports = async function (context, req) {
  const pass = process.env.ADMIN_PASSCODE;
  if (!pass || !same(req.headers['x-admin-passcode'] || '', pass)) { context.res = { status: 401, body: { error: 'Passcode required' } }; return; }
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 0, 0), 3650);
  try {
    const [rows] = await getPool().query(
      `SELECT event_type, user_name, user_role, link_id, search_term, scope, result_count, outcome, flag_reason, used_ai, via, rating, comment, created_at
       FROM event_log ${days ? 'WHERE created_at >= (UTC_TIMESTAMP() - INTERVAL ? DAY)' : ''}
       ORDER BY created_at ASC LIMIT 20000`, days ? [days] : []);
    const events = rows.map((r) => ({
      type: r.event_type, user: r.user_name, role: r.user_role, link: r.link_id, term: r.search_term, scope: r.scope,
      results: r.result_count, outcome: r.outcome, flag: r.flag_reason, ai: !!r.used_ai, via: r.via, rating: r.rating,
      comment: r.comment, at: new Date(r.created_at).toISOString(),
    }));
    const feedback = events.filter((e) => e.type === 'feedback' && e.rating).map((e) => ({ user: e.user, rating: e.rating, comment: e.comment || '', at: e.at }));
    context.res = { status: 200, headers: { 'Cache-Control': 'no-store' }, body: { events, feedback } };
  } catch (err) {
    context.log.error('admin-data failed: ' + err.message);
    context.res = { status: 500, body: { error: 'Database unavailable' } };
  }
};
