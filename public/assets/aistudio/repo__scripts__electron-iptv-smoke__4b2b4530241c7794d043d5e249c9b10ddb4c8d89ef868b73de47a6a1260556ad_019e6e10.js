// Electron-runtime smoke test: boots the IPTV + IPTVnator servers exactly like the app does.
// Run: node_modules\electron\dist\electron.exe scripts\electron-iptv-smoke.js
const { app, utilityProcess } = require('electron');
const path = require('path');

app.commandLine.appendSwitch('disable-gpu');
app.whenReady().then(async () => {
  const out = (m) => { console.log(m); };
  out('electron ready, resourcesPath=' + process.resourcesPath);
  try {
    const server = require(path.join(__dirname, '..', 'iptv', 'server.js'));
    const port = server.start({ app, utilityProcess, dialog: require('electron').dialog, session: require('electron').session });
    out('iptv server port: ' + port);
  } catch (e) { out('iptv server failed: ' + e.message); }

  const probe = async (url, tries = 40) => {
    for (let i = 0; i < tries; i++) {
      try { const r = await fetch(url); return r.status + ' ' + (await r.text()).slice(0, 120); }
      catch { await new Promise((r) => setTimeout(r, 500)); }
    }
    return 'TIMEOUT';
  };
  out('5077 /api/stats -> ' + await probe('http://127.0.0.1:5077/api/stats'));
  out('5078 / -> ' + (await probe('http://127.0.0.1:5078/')).slice(0, 60));
  out('5078 /api/health -> ' + await probe('http://127.0.0.1:5078/api/health'));
  setTimeout(() => app.quit(), 1500);
}).catch((e) => { console.error('FAILED', e); app.exit(1); });
