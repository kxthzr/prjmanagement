// One Node app that serves the website AND the API. Use this on Azure App Service (Web App)
// when Static Web Apps isn't allowed in your subscription. It reuses the exact same handlers
// as the /api folder, so nothing is written twice.
const express = require('express');
const path = require('path');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(express.text({ type: 'text/plain', limit: '1mb' }));
app.use('/guided-document-finder', express.static(path.join(__dirname, 'guided-document-finder')));

// Adapt an Azure-Functions-style handler (context, req) to Express.
const wrap = (file) => async (req, res) => {
  const context = { res: null, log: Object.assign((...a) => console.log(...a), { error: console.error, warn: console.warn }) };
  try {
    await require(file)(context, { body: req.body, headers: req.headers, query: req.query, method: req.method });
    const r = context.res || { status: 204 };
    if (r.headers) res.set(r.headers);
    res.status(r.status || 200);
    r.body === undefined ? res.end() : res.json(r.body);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
};

app.post('/api/log', wrap('./api/log/index.js'));
app.post('/api/ai-search', wrap('./api/ai-search/index.js'));
app.get('/api/admin-data', wrap('./api/admin-data/index.js'));
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Only the website files are public (not api/, db/, tools/ or the README).
const root = __dirname;
['css', 'js', 'assets'].forEach((d) => app.use('/' + d, express.static(path.join(root, d))));
app.get('/admin.html', (_req, res) => res.sendFile(path.join(root, 'admin.html')));
app.get(['/', '/index.html'], (_req, res) => res.sendFile(path.join(root, 'index.html')));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log('MPS dashboard running on port ' + port));
