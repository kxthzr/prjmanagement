// "Ask AI" layer. The AI reads ONLY the curated catalog the page sends it (titles, paths, keywords),
// never mpsomaha.org itself, because the district site doesn't allow crawling.
// The call goes to /api/ai-search (Azure Function in /api) so the API key never reaches the browser.
const ENDPOINT = '/api/ai-search';

/** catalog: [{id,t,path,k}] -> { ids: string[], answer: string } or null if unavailable. */
export async function askAI(query, catalog) {
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, catalog: catalog.map(({ id, t, path, k }) => ({ id, t, path, k })) }),
    });
    if (res.status === 503) return { notConfigured: true };
    if (res.status === 429) return { busy: true };
    if (!res.ok) return null;
    const data = await res.json();
    const valid = new Set(catalog.map((c) => c.id));
    return { ids: (data.ids || []).filter((id) => valid.has(id)).slice(0, 8), answer: String(data.answer || '').slice(0, 400) };
  } catch {
    return null;
  }
}
