// Azure Function: POST /api/ai-search  { query, catalog:[{id,t,path,k}] }  ->  { ids:[...], answer:"..." }
// The model only sees the catalog the page sends (our curated links). Nothing here crawls mpsomaha.org.
// Settings needed in Azure: ANTHROPIC_API_KEY (and optionally ANTHROPIC_MODEL).
module.exports = async function (context, req) {
  const { query, catalog } = req.body || {};
  if (typeof query !== 'string' || !query.trim() || query.length > 300 || !Array.isArray(catalog) || catalog.length > 400) {
    context.res = { status: 400, body: { error: 'Bad request' } };
    return;
  }
  const lines = catalog.map((c) => `${c.id} | ${c.t} | ${c.path} | ${c.k}`).join('\n').slice(0, 60000);
  const system = 'You help school district staff find the right resource link. You are given a catalog (id | title | path | keywords). ' +
    'Pick the links most likely to answer the staff member\'s request, best first, max 6. Think about what the person really needs ' +
    '(e.g. "can I bring my cat" means the pets/animals policy or handbook). Only use ids from the catalog. If nothing fits, return an empty list. ' +
    'Refuse requests for photos, videos or non-work content by returning an empty list. ' +
    'Reply with JSON only: {"ids":["id",...],"answer":"one short sentence explaining the best match"}';
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6', max_tokens: 400, system, messages: [{ role: 'user', content: `Request: ${query}\n\nCatalog:\n${lines}` }] }),
    });
    if (!r.ok) throw new Error('upstream ' + r.status);
    const data = await r.json();
    const text = (data.content || []).map((b) => b.text || '').join('').replace(/```json|```/g, '').trim();
    const out = JSON.parse(text);
    const valid = new Set(catalog.map((c) => c.id));
    context.res = { status: 200, body: { ids: (out.ids || []).filter((id) => valid.has(id)).slice(0, 8), answer: String(out.answer || '').slice(0, 400) } };
  } catch (e) {
    context.log.error(e.message);
    context.res = { status: 502, body: { error: 'AI unavailable' } };
  }
};
