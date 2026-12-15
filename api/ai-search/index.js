// Azure Function / Express handler: POST /api/ai-search  { query, catalog:[{id,t,path,k}] }  ->  { ids:[...], answer:"..." }
// The model only sees the catalog the page sends (our curated links). Nothing here crawls mpsomaha.org.
//
// Turn it on with ONE of these sets of settings (Azure > your app > Environment variables):
//   A) Anthropic:     ANTHROPIC_API_KEY            (optional ANTHROPIC_MODEL)
//   B) Azure OpenAI:  AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_KEY, AZURE_OPENAI_DEPLOYMENT
//   C) Free option, any OpenAI-compatible service:  AI_API_KEY  (optional AI_BASE_URL, AI_MODEL)
//      Defaults to Google Gemini's free tier: get a key at https://aistudio.google.com/apikey
//      Groq also works: AI_BASE_URL=https://api.groq.com/openai/v1  AI_MODEL=<a model from console.groq.com>
const SYSTEM =
  'You help school district staff find the right resource link. You are given a catalog (id | title | path | keywords). ' +
  'Pick the links most likely to answer the staff member\'s request, best first, max 6. Think about what the person really needs ' +
  '(e.g. "can I bring my cat" means the pets/animals policy or handbook; "payment" can mean pay schedules, reimbursement or fees). ' +
  'Only use ids from the catalog. If nothing fits, return an empty list. ' +
  'Refuse requests for photos, videos or non-work content by returning an empty list. ' +
  'Reply with JSON only: {"ids":["id",...],"answer":"one short sentence explaining the best match"}';

async function callAnthropic(user) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6', max_tokens: 400, system: SYSTEM, messages: [{ role: 'user', content: user }] }),
  });
  if (!r.ok) throw new Error('Anthropic ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const data = await r.json();
  return (data.content || []).map((b) => b.text || '').join('');
}

async function callAzureOpenAI(user) {
  const base = process.env.AZURE_OPENAI_ENDPOINT.replace(/\/+$/, '');
  const url = `${base}/openai/deployments/${encodeURIComponent(process.env.AZURE_OPENAI_DEPLOYMENT)}/chat/completions?api-version=2024-10-21`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'api-key': process.env.AZURE_OPENAI_KEY },
    body: JSON.stringify({ messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }], response_format: { type: 'json_object' }, max_completion_tokens: 400 }),
  });
  if (!r.ok) throw new Error('Azure OpenAI ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const data = await r.json();
  return data.choices?.[0]?.message?.content || '';
}

async function callOpenAICompatible(user) {
  const base = (process.env.AI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/+$/, '');
  const r = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + process.env.AI_API_KEY },
    body: JSON.stringify({ model: process.env.AI_MODEL || 'gemini-3.8-flash', messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }], max_tokens: 4000 }),
  });
  if (r.status === 429) { const e = new Error('AI 429 rate limited'); e.busy = true; throw e; }
  if (!r.ok) throw new Error('AI ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const data = await r.json();
  return data.choices?.[0]?.message?.content || '';
}

module.exports = async function (context, req) {
  const { query, catalog } = req.body || {};
  if (typeof query !== 'string' || !query.trim() || query.length > 300 || !Array.isArray(catalog) || catalog.length > 400) {
    context.res = { status: 400, body: { error: 'Bad request' } };
    return;
  }
  const useAnthropic = !!process.env.ANTHROPIC_API_KEY;
  const useAzure = !!(process.env.AZURE_OPENAI_ENDPOINT && process.env.AZURE_OPENAI_KEY && process.env.AZURE_OPENAI_DEPLOYMENT);
  const useFree = !!process.env.AI_API_KEY;
  if (!useAnthropic && !useAzure && !useFree) { context.res = { status: 503, body: { error: 'not_configured' } }; return; }

  const lines = catalog.map((c) => `${c.id} | ${c.t} | ${c.path} | ${String(c.k || '').slice(0, 160)}`).join('\n').slice(0, 70000);
  const user = `Request: ${query}\n\nCatalog:\n${lines}`;
  try {
    const text = (useAnthropic ? await callAnthropic(user) : useAzure ? await callAzureOpenAI(user) : await callOpenAICompatible(user)).replace(/```json|```/g, '').trim();
    // If the model's reply was cut off or isn't JSON, treat it as "no AI picks" instead of an error.
    let out = {};
    try { out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { context.log.warn('AI reply was not JSON: ' + text.slice(0, 200)); }
    const valid = new Set(catalog.map((c) => c.id));
    context.res = { status: 200, body: { ids: (out.ids || []).filter((id) => valid.has(id)).slice(0, 8), answer: String(out.answer || '').slice(0, 400) } };
  } catch (e) {
    context.log.error(e.message);
    if (e.busy) { context.res = { status: 429, body: { error: 'busy' } }; return; }
    context.res = { status: 502, body: { error: 'AI unavailable' } };
  }
};
