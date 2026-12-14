// Standalone smoke test for the bundled IPTVnator (web + web-backend).
// Usage: node scripts/test-iptvnator-bundle.js
const path = require('path');
const iptvnator = require(path.join(__dirname, '..', 'iptv', 'iptvnator.js'));

async function get(url, tries = 30) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      const text = await res.text();
      return { status: res.status, type: res.headers.get('content-type') || '', body: text };
    } catch {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw new Error('timeout: ' + url);
}

(async () => {
  const port = iptvnator.start(null);
  console.log('start() ->', port);
  const index = await get('http://127.0.0.1:5078/');
  console.log('GET / ->', index.status, index.type, 'bytes=' + index.body.length);
  console.log('has <app-root> ->', /<app-root[\s>]/.test(index.body));
  console.log('has splash ->', /initial-splash/.test(index.body));

  const cfg = await get('http://127.0.0.1:5078/assets/app-config.js');
  console.log('GET /assets/app-config.js ->', cfg.status, JSON.stringify(cfg.body.trim()));

  const api = await get('http://127.0.0.1:5078/api/health');
  console.log('GET /api/health ->', api.status, api.type, 'bytes=' + api.body.length);
  console.log('api body:', api.body.slice(0, 200));

  await new Promise((r) => setTimeout(r, 500));
  iptvnator.stop();
  console.log('stopped');
  process.exit(0);
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
