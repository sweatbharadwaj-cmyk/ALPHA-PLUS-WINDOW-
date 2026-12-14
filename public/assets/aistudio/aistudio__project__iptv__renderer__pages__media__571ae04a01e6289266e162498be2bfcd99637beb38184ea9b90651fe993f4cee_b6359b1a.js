// Offline Video / Music player tab. type = 'video' | 'music'.
// Folders are picked with the OS dialog and saved in config; files are listed by the local
// server (/api/scan) and streamed from it (/file?p=...) with Range support for seeking.
function initMedia(type) {
  const $ = (id) => document.getElementById(id);
  const cfgKey = type === 'music' ? 'musicFolders' : 'videoFolders';
  let items = [];
  let filtered = [];
  let active = null;

  async function getFolders() {
    const cfg = (await window.electronAPI.loadConfig()) || {};
    return (cfg[cfgKey] || []).map((f) => (typeof f === 'string' ? f : (f && f.path) || '')).filter(Boolean);
  }
  async function setFolders(list) {
    const cfg = (await window.electronAPI.loadConfig()) || {};
    cfg[cfgKey] = list;
    await window.electronAPI.saveConfig(cfg);
  }

  async function rescan() {
    const folders = await getFolders();
    const sel = $('folder');
    sel.innerHTML = '<option value="All">All folders</option>';
    folders.forEach((f) => { const o = document.createElement('option'); o.value = f; o.textContent = f.split(/[\\/]/).pop() || f; sel.appendChild(o); });
    items = [];
    for (const f of folders) {
      try {
        const res = await window.electronAPI.scanMediaFolder(f, type);
        if (Array.isArray(res)) items = items.concat(res.map((x) => ({ ...x, _root: f })));
      } catch { /* skip */ }
    }
    applyFilters();
  }

  function applyFilters() {
    const q = ($('search').value || '').toLowerCase().trim();
    const f = $('folder').value;
    filtered = items.filter((it) => {
      if (f !== 'All' && it._root !== f) return false;
      if (q && !String(it.name || '').toLowerCase().includes(q)) return false;
      return true;
    });
    render();
  }

  function render() {
    const list = $('list');
    list.innerHTML = '';
    $('count').textContent = filtered.length + (type === 'music' ? ' songs' : ' videos');
    const frag = document.createDocumentFragment();
    filtered.forEach((it) => {
      const row = window.el('div', 'chan');
      if (active && active.path === it.path) row.classList.add('active');
      const ic = window.el('div'); ic.style.cssText = 'width:36px;height:36px;flex:0 0 36px;display:flex;align-items:center;justify-content:center;font-size:20px';
      ic.textContent = type === 'music' ? '🎵' : '🎞️';
      const info = window.el('div');
      info.appendChild(window.el('div', 'nm', it.name || it.fileName));
      info.appendChild(window.el('div', 'ct', (it.type || '') + (it.sizeBytes ? ' · ' + (it.sizeBytes / 1048576).toFixed(0) + ' MB' : '')));
      row.appendChild(ic); row.appendChild(info);
      row.addEventListener('click', () => play(it));
      frag.appendChild(row);
    });
    list.appendChild(frag);
  }

  function play(it) {
    active = it;
    render();
    $('now-title').textContent = it.name || it.fileName;
    const ov = $('overlay'); if (ov) ov.style.display = 'none';
    const disc = $('disc'); if (disc) disc.classList.add('spin');
    const v = $('video');
    v.src = '/file?p=' + encodeURIComponent(it.path);
    v.play().catch(() => {});
  }

  window.addEventListener('DOMContentLoaded', () => {
    $('search').addEventListener('input', applyFilters);
    $('folder').addEventListener('change', applyFilters);
    $('btn-add').addEventListener('click', async () => {
      const folder = await window.electronAPI.selectFolder();
      if (!folder) return;
      const folders = await getFolders();
      if (!folders.includes(folder)) { folders.push(folder); await setFolders(folders); }
      rescan();
    });
    $('btn-ext').addEventListener('click', () => {
      // Local files: mpv opens the absolute path directly (hardware decode).
      if (active && window.electronAPI.playMpv) window.electronAPI.playMpv(active.path, { title: active.name });
    });
    rescan();
  });
}
