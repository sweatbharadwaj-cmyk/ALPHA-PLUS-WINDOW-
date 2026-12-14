// Shwett Plus — shared "power" live-TV player shell used by BOTH the IPTV and S.TV tabs.
// Wraps a <video>: glass control bar, previous/next channel, in-player channel drawer
// (works in full screen), favourites, speed, aspect modes, PiP, full screen, mute/volume,
// OSD, keyboard + wheel control and auto-skip of dead channels.
//
//   const P = ChPlayer.create({ wrap, video, ns:'stv', getList, getActive, onSelect, onExternal });
//   P.refresh()  — call when the list changed.  P.osd(title, sub)  — show the info banner.
(function () {
  const ICON = {
    prev: '<path d="M6 5v14M20 5L9 12l11 7z" />',
    next: '<path d="M18 5v14M4 5l11 7L4 19z" />',
    play: '<path d="M7 4l13 8-13 8z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M7 4h4v16H7zM13 4h4v16h-4z" fill="currentColor" stroke="none"/>',
    vol: '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" stroke="none"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
    mute: '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" stroke="none"/><path d="M17 9l5 6M22 9l-5 6"/>',
    list: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.2 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
    pip: '<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="5" rx="1" fill="currentColor"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    exit: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    speed: '<path d="M12 14l4-5"/><path d="M3.5 18a9.5 9.5 0 1 1 17 0"/>',
    aspect: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10v4M17 10v4"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/>',
    reload: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  const svg = (n, s) => '<svg viewBox="0 0 24 24" width="' + (s || 22) + '" height="' + (s || 22) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICON[n] + '</svg>';
  const SPEEDS = [1, 1.25, 1.5, 2, 0.5, 0.75];
  const ASPECTS = [
    { n: 'Fit', fit: 'contain', t: '' }, { n: 'Fill', fit: 'cover', t: '' }, { n: 'Stretch', fit: 'fill', t: '' },
    { n: '16:9', fit: 'fill', t: 'aspect169' }, { n: '4:3', fit: 'fill', t: 'aspect43' },
  ];

  const CSS = `
  .chp-wrap{position:relative;background:#000;overflow:hidden;flex:1;min-height:0;display:flex}
  .chp-wrap video{width:100%;height:100%;background:#000;object-fit:contain}
  .chp-wrap.chp-hide{cursor:none}
  .chp-bar,.chp-top{position:absolute;left:0;right:0;z-index:5;transition:opacity .25s,transform .25s;pointer-events:none}
  .chp-bar>*,.chp-top>*{pointer-events:auto}
  .chp-bar{bottom:0;padding:34px 18px 14px;background:linear-gradient(0deg,rgba(0,0,0,.78),rgba(0,0,0,0))}
  .chp-top{top:0;padding:16px 20px 40px;background:linear-gradient(180deg,rgba(0,0,0,.7),rgba(0,0,0,0))}
  .chp-wrap.chp-hide .chp-bar{opacity:0;transform:translateY(14px);pointer-events:none}
  .chp-wrap.chp-hide .chp-top{opacity:0;transform:translateY(-10px)}
  .chp-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;
    padding:8px 14px;border-radius:999px;background:linear-gradient(180deg,rgba(255,255,255,.2),rgba(255,255,255,.05));
    border:1px solid rgba(255,255,255,.3);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 10px 30px rgba(0,0,0,.5);
    backdrop-filter:blur(22px) saturate(1.7);-webkit-backdrop-filter:blur(22px) saturate(1.7)}
  .chp-b{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:40px;height:40px;padding:0 10px;border-radius:999px;
    color:#fff;background:radial-gradient(ellipse 60% 34% at 50% 14%,rgba(255,255,255,.4),rgba(255,255,255,0));border:1px solid rgba(255,255,255,.28);
    cursor:pointer;font:700 12px 'Segoe UI',system-ui,sans-serif;transition:transform .15s,background .15s,box-shadow .15s}
  .chp-b:hover{transform:translateY(-1px) scale(1.06);border-color:rgba(255,255,255,.7);box-shadow:0 0 16px rgba(255,255,255,.3)}
  .chp-b.on{background:rgba(255,200,60,.35);border-color:rgba(255,220,120,.9);color:#ffe9a0}
  .chp-b.big{width:48px;height:48px;border-radius:50%}
  .chp-sp{flex:1}
  .chp-vol{width:84px;accent-color:#fff}
  .chp-live{font:800 11px 'Segoe UI',sans-serif;color:#fff;background:linear-gradient(180deg,#ff5a5a,#c4161c);padding:5px 10px;border-radius:999px;letter-spacing:.8px;box-shadow:0 0 12px rgba(255,60,60,.6)}
  .chp-title{font:800 20px 'Segoe UI',system-ui,sans-serif;color:#fff;text-shadow:0 2px 8px #000}
  .chp-sub{font:600 12px 'Segoe UI',sans-serif;color:#ffd77a;text-shadow:0 1px 4px #000;margin-top:2px}
  .chp-msg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:6;color:#fff;font:700 15px 'Segoe UI',sans-serif;
    padding:12px 22px;border-radius:999px;background:rgba(10,10,20,.6);border:1px solid rgba(255,255,255,.3);backdrop-filter:blur(18px);display:none;text-align:center;max-width:80%}
  .chp-toast{position:absolute;left:50%;top:18%;transform:translateX(-50%);z-index:7;color:#fff;font:800 22px 'Segoe UI',sans-serif;
    padding:10px 24px;border-radius:999px;background:rgba(10,10,20,.55);border:1px solid rgba(255,255,255,.35);backdrop-filter:blur(18px);opacity:0;transition:opacity .2s;pointer-events:none}
  .chp-toast.on{opacity:1}
  .chp-drawer{position:absolute;top:0;right:0;bottom:0;width:340px;max-width:70%;z-index:8;transform:translateX(105%);transition:transform .28s cubic-bezier(.2,.8,.2,1);
    display:flex;flex-direction:column;background:linear-gradient(160deg,rgba(255,255,255,.2),rgba(20,22,40,.82));border-left:1px solid rgba(255,255,255,.35);
    backdrop-filter:blur(28px) saturate(1.7);-webkit-backdrop-filter:blur(28px) saturate(1.7);box-shadow:-20px 0 50px rgba(0,0,0,.5)}
  .chp-drawer.on{transform:none}
  .chp-dh{display:flex;gap:8px;align-items:center;padding:12px}
  .chp-dh input{flex:1;height:36px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.35);color:#fff;padding:0 14px;outline:none;font:600 13px 'Segoe UI',sans-serif}
  .chp-dl{flex:1;overflow:auto;padding:0 8px 10px;scrollbar-width:thin}
  .chp-it{display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:999px;cursor:pointer;color:#fff;border:1px solid transparent;font:600 13px 'Segoe UI',sans-serif}
  .chp-it:hover{background:rgba(255,255,255,.14)}
  .chp-it.act{background:linear-gradient(180deg,rgba(255,255,255,.34),rgba(255,255,255,.1));border-color:rgba(255,255,255,.55);box-shadow:0 0 16px rgba(130,150,255,.4)}
  .chp-it img,.chp-it .chp-lg{width:32px;height:32px;border-radius:50%;object-fit:contain;background:#fff;flex:none;display:flex;align-items:center;justify-content:center;color:#222;font-size:11px;font-weight:800}
  .chp-it .nm{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .chp-it .st{color:rgba(255,255,255,.4);cursor:pointer;font-size:16px;line-height:1}
  .chp-it .st.on{color:#ffd23c;text-shadow:0 0 8px #ffb300}
  .aspect169{transform:scale(1.0)}
  `;

  function create(opts) {
    const wrap = opts.wrap, video = opts.video;
    if (!wrap || !video) return null;
    if (!document.getElementById('chp-css')) { const s = document.createElement('style'); s.id = 'chp-css'; s.textContent = CSS; document.head.appendChild(s); }
    wrap.classList.add('chp-wrap');
    video.controls = false;
    video.removeAttribute('controls');
    const ns = opts.ns || 'tv';
    const FKEY = 'shwet_fav_' + ns;
    const favs = new Set(JSON.parse(localStorage.getItem(FKEY) || '[]'));
    const saveFavs = () => localStorage.setItem(FKEY, JSON.stringify([...favs]));
    const E = (c, h) => { const d = document.createElement('div'); d.className = c; if (h != null) d.innerHTML = h; return d; };

    const top = E('chp-top'); const title = E('chp-title'); const sub = E('chp-sub'); top.append(title, sub);
    const msg = E('chp-msg'); const toast = E('chp-toast');
    const bar = E('chp-bar'); const row = E('chp-row'); bar.appendChild(row);
    const btn = (ic, tip, fn, cls) => { const b = document.createElement('button'); b.className = 'chp-b ' + (cls || ''); b.title = tip; b.innerHTML = ic.startsWith('<') ? ic : svg(ic); b.addEventListener('click', (e) => { e.stopPropagation(); fn(e); }); return b; };
    const prevB = btn('prev', 'Previous channel (↑)', () => step(-1));
    const playB = btn('pause', 'Play / Pause (Space)', () => togglePlay(), 'big');
    const nextB = btn('next', 'Next channel (↓)', () => step(1));
    const muteB = btn('vol', 'Mute (M)', () => { video.muted = !video.muted; syncVol(); });
    const vol = document.createElement('input'); vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = 0.02; vol.className = 'chp-vol';
    vol.value = String(+localStorage.getItem('shwet_vol') || 1);
    vol.addEventListener('input', () => { video.volume = +vol.value; video.muted = false; localStorage.setItem('shwet_vol', vol.value); syncVol(); });
    video.volume = +vol.value;
    const live = E('chp-live', '● LIVE');
    const favB = btn('star', 'Add to favourites (S)', () => toggleFav(opts.getActive && opts.getActive()));
    const speedB = btn(svg('speed') + '<span>1x</span>', 'Playback speed', () => { si = (si + 1) % SPEEDS.length; video.playbackRate = SPEEDS[si]; syncSpeed(); say('Speed ' + SPEEDS[si] + 'x'); });
    const aspB = btn(svg('aspect') + '<span>Fit</span>', 'Aspect ratio (A)', () => { ai = (ai + 1) % ASPECTS.length; syncAspect(); say('Aspect: ' + ASPECTS[ai].n); });
    const listB = btn('list', 'Channels (C)', () => toggleDrawer());
    const reloadB = btn('reload', 'Reload stream', () => { opts.onReload ? opts.onReload() : reselect(); });
    const pipB = btn('pip', 'Picture in picture', async () => { try { document.pictureInPictureElement ? await document.exitPictureInPicture() : await video.requestPictureInPicture(); } catch { say('PiP not available'); } });
    const fsB = btn('full', 'Full screen (F)', () => toggleFull());
    row.append(prevB, playB, nextB, muteB, vol, live, E('chp-sp'), favB, speedB, aspB, reloadB, listB, pipB);
    if (opts.onExternal) row.appendChild(btn('ext', 'Open in external player', () => opts.onExternal()));
    row.appendChild(fsB);

    const drawer = E('chp-drawer');
    const dh = E('chp-dh'); const q = document.createElement('input'); q.placeholder = 'Search channels…';
    const favOnly = btn('star', 'Favourites only', () => { favFilter = !favFilter; favOnly.classList.toggle('on', favFilter); drawRows(); });
    const closeB = btn('x', 'Close', () => toggleDrawer(false));
    dh.append(q, favOnly, closeB); const dl = E('chp-dl'); drawer.append(dh, dl);
    wrap.append(top, msg, toast, bar, drawer);

    let si = 0, ai = 0, favFilter = false, hideT = null, toastT = null, skipCount = 0;
    const key = (it) => (it && it.key);
    const list = () => (opts.getList && opts.getList()) || [];
    const idxActive = () => { const a = opts.getActive && opts.getActive(); return list().findIndex((x) => key(x) === a); };

    function syncVol() { muteB.innerHTML = svg(video.muted || video.volume === 0 ? 'mute' : 'vol'); }
    function syncSpeed() { speedB.querySelector('span').textContent = SPEEDS[si] + 'x'; speedB.classList.toggle('on', SPEEDS[si] !== 1); }
    function syncAspect() {
      const a = ASPECTS[ai]; video.style.objectFit = a.fit; video.style.transform = '';
      const vw = wrap.clientWidth, vh = wrap.clientHeight;
      if (a.t === 'aspect169' || a.t === 'aspect43') {
        const r = a.t === 'aspect169' ? 16 / 9 : 4 / 3; const w = Math.min(vw, vh * r); const h = w / r;
        video.style.width = w + 'px'; video.style.height = h + 'px'; video.style.margin = 'auto';
      } else { video.style.width = '100%'; video.style.height = '100%'; video.style.margin = ''; }
      aspB.querySelector('span').textContent = a.n;
    }
    function say(t) { toast.textContent = t; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), 1300); }
    function togglePlay() { video.paused ? video.play().catch(() => {}) : video.pause(); }
    video.addEventListener('play', () => { playB.innerHTML = svg('pause'); });
    video.addEventListener('pause', () => { playB.innerHTML = svg('play'); });
    playB.innerHTML = svg('pause');
    function toggleFull() { document.fullscreenElement ? document.exitFullscreen() : wrap.requestFullscreen().catch(() => {}); }
    document.addEventListener('fullscreenchange', () => { fsB.innerHTML = svg(document.fullscreenElement ? 'exit' : 'full'); setTimeout(syncAspect, 100); });
    function step(d) {
      const L = list(); if (!L.length) return;
      let i = idxActive(); i = i < 0 ? (d > 0 ? 0 : L.length - 1) : (i + d + L.length) % L.length;
      select(L[i]);
    }
    function select(it) { if (!it) return; skipCount = 0; opts.onSelect(it); drawRows(); }
    function reselect() { const L = list(); const it = L[idxActive()]; if (it) opts.onSelect(it); }
    function toggleFav(k) {
      if (k == null) return; favs.has(k) ? favs.delete(k) : favs.add(k); saveFavs(); syncFav(); drawRows();
      say(favs.has(k) ? '★ Added to favourites' : 'Removed from favourites'); opts.onFavChange && opts.onFavChange();
    }
    function syncFav() { const a = opts.getActive && opts.getActive(); favB.classList.toggle('on', a != null && favs.has(a)); }
    function toggleDrawer(on) { drawer.classList.toggle('on', on === undefined ? !drawer.classList.contains('on') : on); if (drawer.classList.contains('on')) { drawRows(); setTimeout(() => { const a = dl.querySelector('.act'); a && a.scrollIntoView({ block: 'center' }); q.focus(); }, 60); } }
    function badge(it) { const d = E('chp-lg'); d.textContent = (it.name || '?').trim().slice(0, 2).toUpperCase(); return d; }
    function drawRows() {
      if (!drawer.classList.contains('on')) return;
      const t = q.value.toLowerCase().trim(); const a = opts.getActive && opts.getActive(); dl.innerHTML = '';
      const L = list().filter((it) => (!t || (it.name || '').toLowerCase().includes(t)) && (!favFilter || favs.has(key(it)))).slice(0, 400);
      const fr = document.createDocumentFragment();
      L.forEach((it) => {
        const r = E('chp-it' + (key(it) === a ? ' act' : ''));
        let lg;
        if (it.logo) { lg = document.createElement('img'); lg.referrerPolicy = 'no-referrer'; lg.loading = 'lazy'; lg.src = it.logo; lg.onerror = () => lg.replaceWith(badge(it)); } else lg = badge(it);
        const nm = E('nm'); nm.textContent = it.name; const st = E('st' + (favs.has(key(it)) ? ' on' : ''), '★');
        st.addEventListener('click', (e) => { e.stopPropagation(); toggleFav(key(it)); });
        r.append(lg, nm, st); r.addEventListener('click', () => select(it)); fr.appendChild(r);
      });
      dl.appendChild(fr);
    }
    q.addEventListener('input', drawRows);
    q.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') toggleDrawer(false); if (e.key === 'Enter') { const first = dl.querySelector('.chp-it'); first && first.click(); } });

    function wake() { wrap.classList.remove('chp-hide'); clearTimeout(hideT); hideT = setTimeout(() => { if (!drawer.matches(':hover') && !bar.matches(':hover')) wrap.classList.add('chp-hide'); }, 3200); }
    wrap.addEventListener('mousemove', wake); wrap.addEventListener('mousedown', wake); wake();
    video.addEventListener('click', () => { togglePlay(); });
    video.addEventListener('dblclick', toggleFull);
    wrap.addEventListener('wheel', (e) => { if (drawer.contains(e.target)) return; e.preventDefault(); video.volume = Math.max(0, Math.min(1, video.volume + (e.deltaY < 0 ? .05 : -.05))); vol.value = video.volume; video.muted = false; syncVol(); say('Volume ' + Math.round(video.volume * 100) + '%'); }, { passive: false });
    wrap.tabIndex = 0;
    let digits = '', digT = null;
    document.addEventListener('keydown', (e) => {
      if (!wrap.isConnected || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) return;
      const k = e.key; let used = true;
      if (k === 'ArrowUp' || k === 'PageUp') step(-1);
      else if (k === 'ArrowDown' || k === 'PageDown') step(1);
      else if (k === ' ') togglePlay();
      else if (k === 'm' || k === 'M') { video.muted = !video.muted; syncVol(); }
      else if (k === 'f' || k === 'F') toggleFull();
      else if (k === 'c' || k === 'C') toggleDrawer();
      else if (k === 'a' || k === 'A') aspB.click();
      else if (k === 's' || k === 'S') favB.click();
      else if (k === 'ArrowRight') { video.volume = Math.min(1, video.volume + .05); vol.value = video.volume; }
      else if (k === 'ArrowLeft') { video.volume = Math.max(0, video.volume - .05); vol.value = video.volume; }
      else if (k === 'Escape') { if (drawer.classList.contains('on')) toggleDrawer(false); else used = false; }
      else if (/^[0-9]$/.test(k)) { digits += k; say('Channel ' + digits); clearTimeout(digT); digT = setTimeout(() => { const L = list(); const it = L[parseInt(digits, 10) - 1]; digits = ''; if (it) select(it); }, 1100); }
      else used = false;
      if (used) { e.preventDefault(); wake(); }
    });
    window.addEventListener('resize', syncAspect);
    syncVol(); syncSpeed();

    return {
      osd(t, s) { title.textContent = t || ''; sub.textContent = s || ''; msg.style.display = 'none'; skipCount = 0; video.playbackRate = SPEEDS[si]; syncFav(); drawRows(); wake(); },
      status(t) { if (!t) { msg.style.display = 'none'; return; } msg.textContent = t; msg.style.display = 'block'; },
      // dead channel: tell the user, then hop to the next one (max 6 in a row)
      dead(t) {
        msg.textContent = (t || 'Channel offline') + ' — switching to next…'; msg.style.display = 'block';
        if (++skipCount <= 6) setTimeout(() => { if (msg.style.display === 'block') step(1); }, 2500);
        else { msg.textContent = 'These channels are offline right now.'; skipCount = 0; }
      },
      refresh: drawRows, isFav: (k) => favs.has(k), favs, toggleFav, say, step, toggleDrawer,
    };
  }
  window.ChPlayer = { create, isFav: (ns, k) => (JSON.parse(localStorage.getItem('shwet_fav_' + ns) || '[]')).includes(k) };
})();
