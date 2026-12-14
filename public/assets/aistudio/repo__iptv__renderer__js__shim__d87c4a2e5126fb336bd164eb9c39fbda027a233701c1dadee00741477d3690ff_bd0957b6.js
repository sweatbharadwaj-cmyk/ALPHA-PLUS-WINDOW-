// Shwett Plus: S.TV+ pages run inside a hub tab, so the Electron IPC they used is replaced by
// the local /api server (see iptv/server.js). Must load before every other script.
(function () {
  const post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) }).then((r) => r.json());
  window.electronAPI = {
    minimizeWindow: () => { }, maximizeWindow: () => { }, closeWindow: () => { }, isMaximized: () => Promise.resolve(false),
    getSystemStats: () => fetch('/api/stats').then((r) => r.json()),
    cleanRamCache: () => post('/api/clean-ram'),
    loadConfig: () => fetch('/api/config').then((r) => r.json()),
    saveConfig: (d) => post('/api/config', d).then((r) => !!(r && r.ok)),
    selectFolder: () => post('/api/pick-folder'),
    scanMediaFolder: (folder, type) => post('/api/scan', { folder, type }),
    playMpv: (url, options) => post('/api/mpv/play', { url, options }),
    stopMpv: () => post('/api/mpv/stop'),
  };
  // Embedded in the hub: the hub already has window controls and its own header.
  const st = document.createElement('style');
  st.textContent = '.titlebar{display:none!important}';
  document.head.appendChild(st);
})();
