// S.TV — free public channels from the iptv-org playlists on GitHub, grouped by
// language + category (Hindi Entertainment, Hindi News, English News, Sports, regional…).
// Data: data/india-channels.json (built by scripts/build-stv-channels.js).
// Played in-app via player_engine (hls.js / mpegts.js) through the /ext proxy.
(function () {
  const $ = (id) => document.getElementById(id);
  let CHANNELS = [];
  let GROUPS = [];          // [name, count] in display order
  let activeGroup = 'All';
  let active = null;
  let P = null;           // shared power player (chplayer.js)
  let curItems = [];      // channels currently shown (prev/next walk this list)
  const RENDER_CAP = 3000;

  function chanUrl(c) {
    let u = window.prox(c.url);
    if (c.ua) u += '&ua=' + window.b64url(c.ua);
    if (c.ref) u += '&ref=' + window.b64url(c.ref);
    return u;
  }

  async function load() {
    try {
      const r = await fetch('/data/india-channels.json', { cache: 'no-cache' });
      CHANNELS = await r.json();
      CHANNELS.forEach((c) => { c.key = c.url; });
      if (!Array.isArray(CHANNELS)) CHANNELS = [];
    } catch (e) { CHANNELS = []; }

    // Groups in the order the data file already uses (Hindi first, then Sports, English, regional).
    const seen = new Map();
    CHANNELS.forEach((c) => seen.set(c.group, (seen.get(c.group) || 0) + 1));
    GROUPS = [...seen.entries()];
    renderChips();

    if (!CHANNELS.length) $('now-title').textContent = 'No channels loaded';
    render();
  }

  function renderChips() {
    const bar = $('chips');
    bar.innerHTML = '';
    const mk = (name, count) => {
      const b = window.el('button', 'chip' + (name === activeGroup ? ' on' : ''));
      b.innerHTML = '<span></span><b></b>';
      b.firstChild.textContent = name;
      b.lastChild.textContent = count;
      b.addEventListener('click', () => {
        activeGroup = name;
        bar.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === b));
        $('list').scrollTop = 0;
        render();
      });
      bar.appendChild(b);
    };
    mk('All', CHANNELS.length);
    mk('★ Favourites', 0);
    GROUPS.forEach(([g, n]) => mk(g, n));
  }

  // Logo: try direct, then through the local proxy (imgur & co. refuse localhost referrers),
  // and if that fails too show a coloured initials badge instead of an empty box.
  function initialsBadge(c) {
    const d = window.el('div', 'logo-fb');
    const words = (c.name || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/);
    d.textContent = ((words[0] || '?')[0] + ((words[1] || '')[0] || '')).toUpperCase();
    let h = 0; for (const ch of c.name || '') h = (h * 31 + ch.charCodeAt(0)) % 360;
    d.style.background = `linear-gradient(135deg, hsl(${h} 70% 52%), hsl(${(h + 40) % 360} 70% 32%))`;
    return d;
  }
  function logoFor(c) {
    if (!c.logo) return initialsBadge(c);
    const img = window.el('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    let viaProxy = false;
    img.onerror = () => {
      if (!viaProxy) { viaProxy = true; img.src = window.prox(c.logo); return; }
      img.replaceWith(initialsBadge(c));
    };
    img.src = c.logo;
    return img;
  }

  function render() {
    const q = ($('search').value || '').toLowerCase().trim();
    const isFav = (c) => ChPlayer.isFav('stv', c.key);
    let items = CHANNELS.filter((c) =>
      (activeGroup === 'All' || (activeGroup === '★ Favourites' ? isFav(c) : c.group === activeGroup)) && (!q || (c.name || '').toLowerCase().includes(q)));
    // favourites float to the top automatically
    items = [...items.filter(isFav), ...items.filter((c) => !isFav(c))];
    curItems = items;
    $('count').textContent = items.length + ' channels' + (activeGroup !== 'All' ? ' · ' + activeGroup : '');

    const list = $('list');
    const frag = document.createDocumentFragment();
    items.slice(0, RENDER_CAP).forEach((c) => {
      const row = window.el('div', 'chan');
      if (active && active.url === c.url) row.classList.add('active');
      if (c.d) row.style.opacity = '.45';
      row.appendChild(logoFor(c));
      const info = window.el('div');
      info.appendChild(window.el('div', 'nm', c.name));
      info.appendChild(window.el('div', 'ct', c.group || ''));
      row.appendChild(info);
      const star = window.el('span', '', '★'); star.style.cssText = 'margin-left:auto;cursor:pointer;font-size:16px;color:' + (isFav(c) ? '#ffd23c' : 'rgba(255,255,255,.3)');
      star.addEventListener('click', (e) => { e.stopPropagation(); P ? P.toggleFav(c.key) : null; render(); });
      row.appendChild(star);
      row.addEventListener('click', () => play(c));
      frag.appendChild(row);
    });
    list.innerHTML = '';
    list.appendChild(frag);
    if (items.length > RENDER_CAP) {
      const more = window.el('div', 'ct');
      more.style.cssText = 'padding:10px;text-align:center;opacity:.6';
      more.textContent = 'Showing first ' + RENDER_CAP + ' — pick a category or search to narrow down.';
      list.appendChild(more);
    }
  }

  function play(c) {
    active = c;
    document.querySelectorAll('#list .chan.active').forEach((r) => r.classList.remove('active'));
    render();
    $('now-title').textContent = c.name;
    $('now-epg').textContent = c.group || '';
    if (P) { P.osd(c.name, c.group); P.status('Loading…'); }
    const ov = $('overlay'); if (ov) ov.style.display = 'none';
    $('play-status').textContent = 'Loading…';
    window.ShwettPlayer.play($('video'), chanUrl(c), {
      live: true,
      onStatus: (t) => { $('play-status').textContent = t || ''; if (P) P.status(t); },
      onFatal: () => { $('play-status').textContent = 'This channel is offline right now — try another.'; if (P) P.dead('Channel offline'); },
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    P = ChPlayer.create({
      wrap: document.querySelector('.video-wrap'), video: $('video'), ns: 'stv',
      getList: () => curItems, getActive: () => active && active.key,
      onSelect: (c) => play(c), onFavChange: render,
      onExternal: () => { if (active && window.electronAPI && window.electronAPI.playMpv) window.electronAPI.playMpv(active.url, { title: active.name }); },
    });
    $('search').addEventListener('input', render);
    $('btn-ext').addEventListener('click', () => {
      if (active && window.electronAPI && window.electronAPI.playMpv) window.electronAPI.playMpv(active.url, { title: active.name });
    });
    load();
  });
})();
