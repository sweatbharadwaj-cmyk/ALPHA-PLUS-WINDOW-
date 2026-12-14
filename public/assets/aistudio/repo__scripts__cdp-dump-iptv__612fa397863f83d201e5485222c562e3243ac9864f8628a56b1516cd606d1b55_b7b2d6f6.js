// Inspect the IPTVnator web app's IndexedDB inside the running Shwett Plus app via CDP.
// Usage: node scripts/cdp-dump-iptv.js [--open]
// Prints playlist metadata and a few live stream URLs (credentials are NOT printed in full).
const CDP = 'http://127.0.0.1:9223';

async function targets() {
  const r = await fetch(CDP + '/json/list');
  return r.json();
}

async function openTab(url) {
  const r = await fetch(CDP + '/json/new?' + encodeURIComponent(url), { method: 'PUT' });
  if (!r.ok) throw new Error('createTarget failed: ' + r.status + ' ' + (await r.text()));
  return r.json();
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    ws.onopen = () => resolve(ws);
    ws.onerror = (e) => reject(new Error('ws error'));
  });
}

let nextId = 0;
function send(ws, method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const onMessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id === id) {
        ws.removeEventListener('message', onMessage);
        if (msg.error) reject(new Error(method + ': ' + JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    };
    ws.addEventListener('message', onMessage);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

const EXPR = `(async () => {
  const out = { databases: [], playlists: [], error: null };
  try {
    out.databases = (await indexedDB.databases()).map(d => d.name + '@' + d.version);
    const db = await new Promise((res, rej) => {
      const req = indexedDB.open('iptvnator');
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    out.stores = Array.from(db.objectStoreNames);
    const rows = await new Promise((res, rej) => {
      const tx = db.transaction('playlists', 'readonly');
      const req = tx.objectStore('playlists').getAll();
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    out.playlists = rows.map((p) => {
      const items = (p.playlist && p.playlist.items) || [];
      const live = items.filter(i => /live/i.test(i.group && i.group.title || '') || /\\.m3u8?(\\?|$)/i.test(i.url || '')).slice(0, 5);
      return {
        id: p._id, title: p.title, count: p.count,
        url: (p.url || '').replace(/\\/\\/([^/:]+).*/, '//$1/…'),
        xtream: p.playlist && p.playlist.xtream ? { username: !!p.playlist.xtream.username, password: !!p.playlist.xtream.password, baseUrl: String(p.playlist.xtream.baseUrl||'').replace(/\\/\\/([^/:]+).*/, '//$1/…') } : null,
        sampleChannels: live.map(i => ({ name: i.name, url: i.url, group: i.group && i.group.title }))
      };
    });
    db.close();
  } catch (e) { out.error = String(e && e.message || e); }
  return out;
})()`;

(async () => {
  let list = await targets();
  let page = list.find((t) => t.type === 'page' && /127\\.0\\.0\\.1:5078/.test(t.url));
  if (!page) {
    console.log('opening IPTVnator tab…');
    page = await openTab('http://127.0.0.1:5078/workspace/dashboard');
    await new Promise((r) => setTimeout(r, 4000));
    list = await targets();
    page = list.find((t) => t.type === 'page' && /127\\.0\\.0\\.1:5078/.test(t.url)) || page;
  }
  if (!page) throw new Error('no IPTVnator page target');
  const ws = await connect(page.webSocketDebuggerUrl);
  await send(ws, 'Runtime.enable');
  const res = await send(ws, 'Runtime.evaluate', { expression: EXPR, awaitPromise: true, returnByValue: true });
  console.log(JSON.stringify(res.result && res.result.value, null, 2));
  ws.close();
  process.exit(0);
})().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
