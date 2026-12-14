// bananaPlayer.js - MX Player skin for the YouTube watch page (Shwett Plus).
//
// Injected into the MAIN world of youtube.com pages by preload-webview.js (and
// again on dom-ready by shellMain.js; the __bananaPlayerLoaded guard makes the
// second copy a no-op). Styles live in bananaPlayerStyles.css, which the
// preload inserts with webFrame.insertCSS() nested under `html.bn-cinema-on`.
//
// What it does:
//   - <html> classes:  bn-cinema-on  (MX mode on; on every YouTube page)
//                      bn-watch      (a /watch page is showing)
//     The stylesheet turns the watch page into an immersive black MX Player
//     (masthead, comments, actions, description, shorts... hidden; related
//     videos as a clean grid below) and gives home/search a clean dark grid.
//   - Builds an MX Player overlay inside #movie_player and hides YouTube's own
//     player chrome: top bar (back, title, HW chip, audio, subtitles, more),
//     centre prev / play-pause / next, seekbar with elapsed/total, bottom row
//     (lock, aspect Fit/Stretch/Crop/100%, speed, pop-up, fullscreen),
//     brightness (left) / volume (right) swipe + wheel bars, double-tap
//     +-10s ripples, horizontal swipe seek preview, auto-hide, lock mode.
//
// Everything is built with createElement / createElementNS - never innerHTML -
// so YouTube's Trusted Types enforcement (require-trusted-types-for 'script')
// can never break it. Playback itself is only ever driven through YouTube's
// own player API / the <video> element, so a failure here can't stop a video.

(function initBananaPlayer() {
  if (!/(^|\.)youtube\.com$/i.test(window.location.hostname) || /^music\./i.test(window.location.hostname)) return;
  if (window.__bananaPlayerLoaded) return;
  window.__bananaPlayerLoaded = true;

  // ------------------------------------------------------------------ state
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { } },
  };

  let cinemaEnabled = LS.get("banana_cinema_enabled", "true") !== "false";
  let subtitlesWanted = LS.get("bn_subtitles_on", "false") === "true";
  let brightness = 100;          // 10 .. 150 (%), CSS filter on the <video>
  let volume = null;             // 0 .. 200 (%), >100 = Web Audio boost
  let aspectIdx = 0;
  const ASPECTS = [
    { cls: "", name: "Fit to screen" },
    { cls: "bn-fit-stretch", name: "Stretch" },
    { cls: "bn-fit-crop", name: "Crop" },
    { cls: "bn-fit-100", name: "100%" },
  ];
  const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  const QNAME = { hd2160: "4K", hd1440: "1440p", hd1080: "1080p", hd720: "720p", large: "480p", medium: "360p", small: "240p", tiny: "144p", highres: "8K" };

  window.__bananaTargetSpeed = window.__bananaTargetSpeed || 1.0;

  let mp = null;                 // #movie_player
  let video = null;              // its <video>
  let ui = null;                 // overlay element refs
  let locked = false;
  let hideTimer = null;
  let hoverControls = false;
  let sheetOpen = false;

  // Keep a user-chosen speed: YouTube resets playbackRate on every new video.
  try {
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "playbackRate");
    if (d && d.set && !HTMLMediaElement.prototype.__bnRateHooked) {
      Object.defineProperty(HTMLMediaElement.prototype, "playbackRate", {
        configurable: true,
        get() { return d.get.call(this); },
        set(val) {
          const p = document.getElementById("movie_player");
          if (p && (p.classList.contains("ad-showing") || p.classList.contains("ad-interrupting"))) return d.set.call(this, val);
          const t = window.__bananaTargetSpeed;
          return d.set.call(this, t && t !== 1 ? t : val);
        },
      });
      HTMLMediaElement.prototype.__bnRateHooked = true;
    }
  } catch (e) { }

  // ------------------------------------------------------------------ DOM helpers
  const SVGNS = "http://www.w3.org/2000/svg";
  const ICONS = {
    back: "M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z",
    play: "M8 5.14v13.72c0 .79.87 1.27 1.54.84l10.8-6.86a1 1 0 0 0 0-1.69L9.54 4.3A1 1 0 0 0 8 5.14z",
    pause: "M7 19h3a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1zm7-14a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3z",
    replay: "M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z",
    prev: "M6 6h2v12H6zm3.5 6 8.5 6V6z",
    next: "M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z",
    lock: "M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z",
    unlock: "M12 17c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm6-9h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6h1.9c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm0 12H6V10h12v10z",
    more: "M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z",
    subs: "M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zM4 12h4v2H4v-2zm10 6H4v-2h10v2zm6 0h-4v-2h4v2zm0-4H10v-2h10v2z",
    audio: "M12 3v9.28c-.47-.17-.97-.28-1.5-.28C8.01 12 6 14.01 6 16.5S8.01 21 10.5 21c2.31 0 4.2-1.75 4.45-4H15V6h4V3h-7z",
    fs: "M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z",
    fsExit: "M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z",
    pip: "M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z",
    aspect: "M19 12h-2v3h-3v2h5v-5zM7 9h3V7H5v5h2V9zm14-6H3c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16.01H3V4.99h18v14.02z",
    bright: "M20 8.69V4h-4.69L12 .69 8.69 4H4v4.69L.69 12 4 15.31V20h4.69L12 23.31 15.31 20H20v-4.69L23.31 12 20 8.69zM12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6zm0-10c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4z",
    vol: "M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z",
    mute: "M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z",
    speed: "M20.38 8.57l-1.23 1.85a8 8 0 0 1-.22 7.58H5.07A8 8 0 0 1 15.58 6.85l1.85-1.23A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0-.27-10.44zm-9.79 6.84a2 2 0 0 0 2.83 0l5.66-8.49-8.49 5.66a2 2 0 0 0 0 2.83z",
    list: "M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z",
    check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
    close: "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
    rew: "M11 18V6l-8.5 6 8.5 6zm.5-6 8.5 6V6l-8.5 6z",
    fwd: "M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z",
  };

  function icon(name, size) {
    const s = document.createElementNS(SVGNS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("class", "bn-ic");
    if (size) { s.setAttribute("width", size); s.setAttribute("height", size); }
    const p = document.createElementNS(SVGNS, "path");
    p.setAttribute("d", ICONS[name] || "");
    s.appendChild(p);
    return s;
  }
  function setIcon(svg, name) {
    try { svg.firstChild.setAttribute("d", ICONS[name] || ""); } catch (e) { }
  }
  function el(tag, cls, kids) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    (kids || []).forEach((k) => { if (k != null) e.appendChild(typeof k === "string" ? document.createTextNode(k) : k); });
    return e;
  }
  function btn(cls, iconName, title, onClick) {
    const b = el("button", "bn-btn " + (cls || ""), iconName ? [icon(iconName)] : []);
    b.type = "button";
    if (title) { b.title = title; b.setAttribute("aria-label", title); }
    b.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); try { onClick(e); } catch (err) { } wake(); });
    // Keep keyboard focus on the page so YouTube's shortcuts (space, j/k/l, arrows) keep working.
    b.addEventListener("mousedown", (e) => e.preventDefault());
    return b;
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    sec = Math.floor(sec);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const pad = (n) => (n < 10 ? "0" : "") + n;
    return h > 0 ? h + ":" + pad(m) + ":" + pad(s) : pad(m) + ":" + pad(s);
  }
  const isWatchPage = () => window.location.pathname === "/watch" || window.location.pathname.startsWith("/live/");
  const isAd = () => !!(mp && (mp.classList.contains("ad-showing") || mp.classList.contains("ad-interrupting")));
  const api = (fn, ...args) => { try { if (mp && typeof mp[fn] === "function") return mp[fn](...args); } catch (e) { } return undefined; };

  // ------------------------------------------------------------------ playback actions
  function togglePlay() {
    if (!video) return;
    if (video.ended) { api("seekTo", 0, true); api("playVideo"); return; }
    const hasApi = mp && typeof mp.playVideo === "function" && typeof mp.pauseVideo === "function";
    if (!video.paused) { if (hasApi) mp.pauseVideo(); else video.pause(); }
    else if (hasApi) mp.playVideo();
    else video.play().catch(() => { });
    // nudge suspended AudioContext (boost) on a real user gesture
    resumeAudio();
  }

  function seekTo(t) {
    if (!video || isAd()) return;
    const d = duration();
    t = clamp(t, 0, d ? d - 0.25 : t);
    if (typeof mp?.seekTo === "function") api("seekTo", t, true); else video.currentTime = t;
    updateTime(t);
  }
  function duration() {
    const d = api("getDuration");
    return isFinite(d) && d > 0 ? d : (video && isFinite(video.duration) ? video.duration : 0);
  }
  function now() { return video ? video.currentTime : 0; }

  function playNext() {
    const b = document.querySelector(".ytp-next-button");
    if (b && b.getAttribute("aria-disabled") !== "true" && (b.getAttribute("href") || b.dataset.tooltipText || b.getAttribute("data-title-no-tooltip"))) { b.click(); return; }
    if (typeof mp?.nextVideo === "function") { api("nextVideo"); return; }
    const a = document.querySelector("#related a#thumbnail[href^='/watch'], #related a[href^='/watch'], ytd-watch-next-secondary-results-renderer a[href^='/watch']");
    if (a) a.click();
  }
  function playPrev() {
    const b = document.querySelector(".ytp-prev-button");
    if (now() > 5) { seekTo(0); return; }
    if (b && b.getAttribute("aria-disabled") !== "true" && b.style.display !== "none" && getComputedStyle(b).display !== "none" && b.getAttribute("href")) { b.click(); return; }
    if (window.history.length > 1) window.history.back(); else seekTo(0);
  }

  function setSpeed(rate, silent) {
    const r = Number(rate) || 1;
    window.__bananaTargetSpeed = r;
    document.querySelectorAll("video, audio").forEach((v) => { try { v.playbackRate = r; } catch (e) { } });
    if (r <= 2) api("setPlaybackRate", r);
    if (ui) ui.speedLbl.textContent = (r % 1 === 0 ? r.toFixed(1) : String(r)) + "x";
    if (!silent) toast(r + "x", "Playback speed");
  }

  // Volume: 0..100 through YouTube's own volume, 101..200 adds a Web Audio gain stage.
  let audioCtx = null, gainNode = null;
  function resumeAudio() { try { if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => { }); } catch (e) { } }
  function ensureBoost() {
    if (!video || video.__bnBoost) return !!gainNode;
    // Only from a real gesture: a context created without one starts suspended
    // and would silence the video until the next click.
    if (navigator.userActivation && !navigator.userActivation.isActive && !navigator.userActivation.hasBeenActive) return false;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (!audioCtx) audioCtx = new AC();
      const src = audioCtx.createMediaElementSource(video);
      gainNode = audioCtx.createGain();
      src.connect(gainNode); gainNode.connect(audioCtx.destination);
      video.__bnBoost = true;
      resumeAudio();
      return true;
    } catch (e) { video.__bnBoost = true; return false; }
  }
  function currentVolume() {
    if (volume !== null) return volume;
    const v = api("getVolume");
    const muted = api("isMuted");
    if (muted || (video && video.muted)) return 0;
    return isFinite(v) ? v : (video ? Math.round(video.volume * 100) : 100);
  }
  function setVolume(pct) {
    volume = Math.round(clamp(pct, 0, 200));
    const base = Math.min(100, volume);
    if (volume === 0) { api("mute"); if (video) video.muted = true; }
    else {
      api("unMute"); api("setVolume", base);
      if (video) { video.muted = false; video.volume = base / 100; }
    }
    if (volume > 100) ensureBoost();
    if (gainNode) { try { gainNode.gain.value = volume > 100 ? volume / 100 : 1; } catch (e) { } }
    showSide("vol", volume, 200, volume === 0 ? "mute" : "vol", volume + "%");
  }
  function setBrightness(pct) {
    brightness = Math.round(clamp(pct, 10, 150));
    applyBrightness();
    showSide("bright", brightness, 150, "bright", brightness + "%");
  }
  function applyBrightness() {
    if (video) video.style.filter = brightness === 100 ? "" : "brightness(" + brightness + "%)";
  }

  function cycleAspect() {
    aspectIdx = (aspectIdx + 1) % ASPECTS.length;
    applyAspect();
    toast(ASPECTS[aspectIdx].name);
  }
  function applyAspect() {
    if (!mp) return;
    ASPECTS.forEach((a) => a.cls && mp.classList.remove(a.cls));
    if (ASPECTS[aspectIdx].cls) mp.classList.add(ASPECTS[aspectIdx].cls);
  }

  function toggleFullscreen() {
    const b = document.querySelector(".ytp-fullscreen-button");
    if (b) { b.click(); return; }
    try { if (document.fullscreenElement) document.exitFullscreen(); else mp.requestFullscreen(); } catch (e) { }
  }
  function togglePip() {
    try {
      if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => { });
      else if (video && document.pictureInPictureEnabled) video.requestPictureInPicture().then(() => toast("Pop-up player")).catch(() => toast("Pop-up not available"));
    } catch (e) { }
  }

  // Quality
  function qualityPref() { return LS.get("bn_quality_pref", "auto"); }
  function applyQuality() {
    const pref = qualityPref();
    const levels = (api("getAvailableQualityLevels") || []).filter((q) => q && q !== "auto");
    if (!levels.length) return;
    if (pref === "auto") { api("setPlaybackQualityRange", "auto", "auto"); return; }
    let q = levels[0];
    if (pref !== "best") {
      const order = Object.keys(QNAME);
      const want = order.indexOf(pref);
      q = levels.find((l) => order.indexOf(l) >= want) || levels[levels.length - 1];
    }
    api("setPlaybackQualityRange", q, q);
    api("setPlaybackQuality", q);
  }
  function qualityLabel() {
    const q = api("getPlaybackQuality");
    return QNAME[q] || "Auto";
  }

  // Subtitles: off by default; when on, Hindi or English only.
  function applySubtitles() {
    try {
      if (!mp) return;
      if (!subtitlesWanted) {
        api("unloadModule", "captions");
        return;
      }
      api("loadModule", "captions");
      const tracks = api("getOption", "captions", "tracklist") || [];
      const by = (c) => tracks.find((t) => String(t.languageCode || t.lang_code || "").toLowerCase().startsWith(c));
      const tr = by("hi") || by("en");
      if (tr) api("setOption", "captions", "track", tr);
      else api("unloadModule", "captions");
    } catch (e) { }
  }
  function toggleSubtitles() {
    subtitlesWanted = !subtitlesWanted;
    LS.set("bn_subtitles_on", subtitlesWanted);
    applySubtitles();
    if (subtitlesWanted) setTimeout(applySubtitles, 800);
    if (ui) ui.ccBtn.classList.toggle("bn-on", subtitlesWanted);
    toast(subtitlesWanted ? "Subtitles on" : "Subtitles off", subtitlesWanted ? "Hindi / English" : "");
  }

  // ------------------------------------------------------------------ overlay
  function build() {
    const r = {};
    r.root = el("div", "bn-mx bn-show");
    r.root.setAttribute("data-bn", "1");

    r.gest = el("div", "bn-gest");
    r.scrimTop = el("div", "bn-scrim bn-scrim-top");
    r.scrimBot = el("div", "bn-scrim bn-scrim-bot");

    // top bar
    r.title = el("div", "bn-title", ["YouTube"]);
    r.sub = el("div", "bn-sub", [""]);
    r.hw = el("button", "bn-chip bn-hw", ["HW"]);
    r.hw.type = "button"; r.hw.title = "Decoder";
    r.hw.addEventListener("mousedown", (e) => e.preventDefault());
    r.hw.addEventListener("click", (e) => {
      e.stopPropagation();
      let info = "";
      try { const s = api("getStatsForNerds") || {}; info = s.codecs || ""; } catch (err) { }
      toast("HW decoder", qualityLabel() + (info ? " · " + String(info).split("/")[0].trim() : ""));
      wake();
    });
    r.ccBtn = btn("", "subs", "Subtitles", toggleSubtitles);
    r.ccBtn.classList.toggle("bn-on", subtitlesWanted);
    r.top = el("div", "bn-top bn-ctl", [
      btn("bn-back", "back", "Back", () => { if (window.history.length > 1) window.history.back(); else window.location.assign("/"); }),
      el("div", "bn-titles", [r.title, r.sub]),
      r.hw,
      btn("", "audio", "Audio", () => openSheet("audio")),
      r.ccBtn,
      btn("", "more", "More", () => openSheet("more")),
    ]);

    // centre
    r.playIc = icon("pause");
    r.playBtn = el("button", "bn-btn bn-play", [r.playIc]);
    r.playBtn.type = "button"; r.playBtn.title = "Play / Pause";
    r.playBtn.addEventListener("mousedown", (e) => e.preventDefault());
    r.playBtn.addEventListener("click", (e) => { e.stopPropagation(); togglePlay(); wake(); });
    r.center = el("div", "bn-center bn-ctl", [
      btn("bn-skip", "prev", "Previous", playPrev),
      r.playBtn,
      btn("bn-skip", "next", "Next", playNext),
    ]);

    // seekbar
    r.cur = el("span", "bn-time", ["00:00"]);
    r.dur = el("span", "bn-time bn-time-r", ["00:00"]);
    r.buf = el("div", "bn-seek-buf");
    r.played = el("div", "bn-seek-played");
    r.thumb = el("div", "bn-seek-thumb");
    r.tip = el("div", "bn-seek-tip", ["00:00"]);
    r.track = el("div", "bn-seek-track", [r.buf, r.played]);
    r.seek = el("div", "bn-seek", [r.track, r.thumb, r.tip]);
    r.seekRow = el("div", "bn-seek-row", [r.cur, r.seek, r.dur]);

    // bottom row
    r.lockBtn = btn("bn-lock", "unlock", "Lock", toggleLock);
    r.speedLbl = el("span", "", ["1.0x"]);
    r.speedBtn = el("button", "bn-btn bn-chip bn-speed", [icon("speed"), r.speedLbl]);
    r.speedBtn.type = "button"; r.speedBtn.title = "Playback speed";
    r.speedBtn.addEventListener("mousedown", (e) => e.preventDefault());
    r.speedBtn.addEventListener("click", (e) => { e.stopPropagation(); openSheet("speed"); wake(); });
    r.fsIc = icon("fs");
    r.fsBtn = el("button", "bn-btn", [r.fsIc]);
    r.fsBtn.type = "button"; r.fsBtn.title = "Fullscreen";
    r.fsBtn.addEventListener("mousedown", (e) => e.preventDefault());
    r.fsBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleFullscreen(); wake(); });
    r.adBadge = el("div", "bn-ad-badge", ["Ad · skipping"]);
    r.bottomRow = el("div", "bn-row", [
      r.lockBtn,
      btn("", "aspect", "Aspect ratio", cycleAspect),
      r.adBadge,
      el("div", "bn-flex"),
      r.speedBtn,
      btn("", "pip", "Pop-up player", togglePip),
      btn("", "list", "Up next", () => { try { const t = [...document.querySelectorAll("ytd-watch-flexy #related, ytd-watch-flexy #secondary")].find((n) => n.getBoundingClientRect().height > 40); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { } }),
      r.fsBtn,
    ]);
    r.bottom = el("div", "bn-bottom bn-ctl", [r.seekRow, r.bottomRow]);

    // feedback widgets
    const side = (key) => {
      const ic = icon(key === "vol" ? "vol" : "bright");
      const fill = el("div", "bn-side-fill");
      const val = el("div", "bn-side-val", ["100%"]);
      const wrap = el("div", "bn-side bn-side-" + key, [val, el("div", "bn-side-track", [fill]), ic]);
      return { wrap, fill, val, ic };
    };
    r.sideBright = side("bright");
    r.sideVol = side("vol");
    r.toastMain = el("div", "bn-toast-main");
    r.toastSub = el("div", "bn-toast-sub");
    r.toast = el("div", "bn-toast", [r.toastMain, r.toastSub]);
    const ripple = (side) => {
      const txt = el("div", "bn-ripple-txt", ["10 seconds"]);
      const wrap = el("div", "bn-ripple bn-ripple-" + side, [el("div", "bn-ripple-arrows", [icon(side === "l" ? "rew" : "fwd")]), txt]);
      return { wrap, txt, n: 0, timer: null };
    };
    r.ripL = ripple("l");
    r.ripR = ripple("r");
    r.lockOnly = el("button", "bn-btn bn-lock-only", [icon("lock")]);
    r.lockOnly.type = "button"; r.lockOnly.title = "Unlock";
    r.lockOnly.addEventListener("mousedown", (e) => e.preventDefault());
    r.lockOnly.addEventListener("click", (e) => { e.stopPropagation(); toggleLock(); });
    r.sheet = el("div", "bn-sheet");
    r.sheet.addEventListener("pointerdown", (e) => e.stopPropagation());
    r.sheet.addEventListener("wheel", (e) => e.stopPropagation(), { passive: true });

    [r.gest, r.scrimTop, r.scrimBot, r.ripL.wrap, r.ripR.wrap, r.sideBright.wrap, r.sideVol.wrap, r.toast, r.top, r.center, r.bottom, r.lockOnly, r.sheet]
      .forEach((n) => r.root.appendChild(n));

    [r.top, r.bottom, r.center].forEach((n) => {
      n.addEventListener("pointerenter", () => { hoverControls = true; wake(); });
      n.addEventListener("pointerleave", () => { hoverControls = false; wake(); });
    });
    r.root.addEventListener("mousemove", throttle(() => wake(), 150));

    bindSeekbar(r);
    bindGestures(r);
    return r;
  }

  function throttle(fn, ms) {
    let last = 0;
    return function () { const t = Date.now(); if (t - last >= ms) { last = t; fn.apply(this, arguments); } };
  }

  // controls visibility -------------------------------------------------------
  function wake(ms) {
    if (!ui) return;
    if (locked) { flashLock(); return; }
    ui.root.classList.add("bn-show");
    clearTimeout(hideTimer);
    const playing = video && !video.paused && !video.ended;
    if (playing && !hoverControls && !sheetOpen && !dragging) {
      hideTimer = setTimeout(hideControls, ms || 3000);
    }
  }
  function hideControls() {
    if (!ui) return;
    if (sheetOpen || dragging || (video && (video.paused || video.ended))) return;
    ui.root.classList.remove("bn-show");
  }
  function toggleControls() {
    if (!ui) return;
    if (ui.root.classList.contains("bn-show")) { clearTimeout(hideTimer); ui.root.classList.remove("bn-show"); }
    else wake();
  }
  let lockFlashTimer = null;
  function flashLock() {
    if (!ui) return;
    ui.root.classList.add("bn-lock-flash");
    clearTimeout(lockFlashTimer);
    lockFlashTimer = setTimeout(() => ui && ui.root.classList.remove("bn-lock-flash"), 2500);
  }
  function toggleLock() {
    locked = !locked;
    if (!ui) return;
    closeSheet();
    ui.root.classList.toggle("bn-locked", locked);
    setIcon(ui.lockBtn.firstChild, locked ? "lock" : "unlock");
    if (locked) { ui.root.classList.remove("bn-show"); flashLock(); toast("Screen locked", "Tap the lock to unlock"); }
    else { ui.root.classList.remove("bn-lock-flash"); toast("Unlocked"); wake(); }
  }

  // feedback ------------------------------------------------------------------
  let toastTimer = null;
  function toast(main, sub, ms) {
    if (!ui) return;
    ui.toastMain.textContent = main || "";
    ui.toastSub.textContent = sub || "";
    ui.toast.classList.toggle("bn-has-sub", !!sub);
    ui.toast.classList.add("bn-vis");
    clearTimeout(toastTimer);
    if (ms !== 0) toastTimer = setTimeout(() => ui && ui.toast.classList.remove("bn-vis"), ms || 1100);
  }
  const sideTimers = {};
  function showSide(key, value, max, iconName, label) {
    if (!ui) return;
    const s = key === "vol" ? ui.sideVol : ui.sideBright;
    s.fill.style.height = clamp((value / max) * 100, 0, 100) + "%";
    s.val.textContent = label;
    setIcon(s.ic, iconName);
    s.wrap.classList.toggle("bn-boost", key === "vol" && value > 100);
    s.wrap.classList.add("bn-vis");
    clearTimeout(sideTimers[key]);
    sideTimers[key] = setTimeout(() => s.wrap.classList.remove("bn-vis"), 900);
  }
  function rippleSeek(side) {
    if (!ui || !video || isAd()) return;
    const r = side === "l" ? ui.ripL : ui.ripR;
    const other = side === "l" ? ui.ripR : ui.ripL;
    other.n = 0; other.wrap.classList.remove("bn-vis");
    r.n += 1;
    seekTo(now() + (side === "l" ? -10 : 10));
    r.txt.textContent = r.n * 10 + " seconds";
    r.wrap.classList.remove("bn-pulse"); void r.wrap.offsetWidth; r.wrap.classList.add("bn-pulse");
    r.wrap.classList.add("bn-vis");
    clearTimeout(r.timer);
    r.timer = setTimeout(() => { r.n = 0; r.wrap.classList.remove("bn-vis"); }, 750);
  }
  const rippleActive = (side) => ui && (side === "l" ? ui.ripL : ui.ripR).n > 0;

  // seekbar -------------------------------------------------------------------
  let dragging = false;
  function bindSeekbar(r) {
    const frac = (e) => { const b = r.seek.getBoundingClientRect(); return clamp((e.clientX - b.left) / (b.width || 1), 0, 1); };
    const showTip = (f) => {
      const d = duration();
      r.tip.textContent = fmt(f * d);
      r.tip.style.left = f * 100 + "%";
    };
    r.seek.addEventListener("pointermove", (e) => {
      showTip(frac(e));
      if (dragging) { const f = frac(e); setPlayed(f); r.cur.textContent = fmt(f * duration()); }
    });
    r.seek.addEventListener("pointerdown", (e) => {
      if (isAd() || !duration()) return;
      e.stopPropagation(); e.preventDefault();
      dragging = true;
      r.seek.classList.add("bn-drag");
      try { r.seek.setPointerCapture(e.pointerId); } catch (err) { }
      const f = frac(e); setPlayed(f); showTip(f); r.cur.textContent = fmt(f * duration());
      clearTimeout(hideTimer);
    });
    const end = (e) => {
      if (!dragging) return;
      dragging = false;
      r.seek.classList.remove("bn-drag");
      seekTo(frac(e) * duration());
      wake();
    };
    r.seek.addEventListener("pointerup", end);
    r.seek.addEventListener("pointercancel", () => { dragging = false; r.seek.classList.remove("bn-drag"); });
  }
  function setPlayed(f) {
    if (!ui) return;
    ui.played.style.width = f * 100 + "%";
    ui.thumb.style.left = f * 100 + "%";
  }
  function updateTime(t) {
    if (!ui || !video || dragging) return;
    const d = duration();
    const c = t !== undefined ? t : now();
    ui.cur.textContent = fmt(c);
    ui.dur.textContent = fmt(d);
    setPlayed(d ? clamp(c / d, 0, 1) : 0);
    try {
      const b = video.buffered;
      let end = 0;
      for (let i = 0; i < b.length; i++) if (b.start(i) <= c + 1 && b.end(i) > end) end = b.end(i);
      ui.buf.style.width = (d ? clamp(end / d, 0, 1) * 100 : 0) + "%";
    } catch (e) { }
  }
  function updatePlayIcon() {
    if (!ui || !video) return;
    setIcon(ui.playIc, video.ended ? "replay" : video.paused ? "play" : "pause");
    ui.root.classList.toggle("bn-paused", video.paused);
  }
  function updateMeta() {
    if (!ui) return;
    let title = "", author = "";
    const d = api("getVideoData");
    if (d) { title = d.title || ""; author = d.author || ""; }
    if (!title) title = (document.title || "").replace(/^\(\d+\)\s*/, "").replace(/\s*-\s*YouTube\s*$/, "");
    if (ui.title.textContent !== title) ui.title.textContent = title || "YouTube";
    if (ui.sub.textContent !== author) ui.sub.textContent = author;
    ui.root.classList.toggle("bn-ad", isAd());
    const fs = !!document.fullscreenElement;
    setIcon(ui.fsIc, fs ? "fsExit" : "fs");
  }

  // gestures ------------------------------------------------------------------
  function bindGestures(r) {
    const g = r.gest;
    let down = null;              // active pointer gesture
    let lastTap = { t: 0, zone: "" };
    let singleTimer = null;

    const zoneOf = (x, w) => (x < w * 0.35 ? "l" : x > w * 0.65 ? "r" : "c");

    g.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      resumeAudio();
      const b = g.getBoundingClientRect();
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, bx: b.left, bw: b.width, bh: b.height, mode: null, start: 0, t0: now(), type: e.pointerType, moved: false };
      try { g.setPointerCapture(e.pointerId); } catch (err) { }
    });

    g.addEventListener("pointermove", (e) => {
      if (!down || e.pointerId !== down.id) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.mode) {
        if (Math.abs(dx) < 14 && Math.abs(dy) < 14) return;
        if (locked || sheetOpen) { down.moved = true; return; }
        down.moved = true;
        if (Math.abs(dy) > Math.abs(dx)) {
          const left = down.x - down.bx < down.bw / 2;
          down.mode = left ? "bright" : "vol";
          down.start = left ? brightness : currentVolume();
        } else {
          if (isAd() || !duration()) return;
          down.mode = "seek";
          down.t0 = now();
        }
      }
      if (down.mode === "bright") setBrightness(down.start - (dy / (down.bh * 0.75)) * 150);
      else if (down.mode === "vol") setVolume(down.start - (dy / (down.bh * 0.75)) * 200);
      else if (down.mode === "seek") {
        const d = duration();
        const span = clamp(d, 30, 240);
        const target = clamp(down.t0 + (dx / down.bw) * span, 0, d);
        down.target = target;
        const delta = target - down.t0;
        toast((delta < 0 ? "-" : "+") + fmt(Math.abs(delta)), "[" + fmt(target) + " / " + fmt(d) + "]", 0);
        if (ui) { ui.cur.textContent = fmt(target); ui.played.style.width = (target / d) * 100 + "%"; ui.thumb.style.left = (target / d) * 100 + "%"; }
        ui.root.classList.add("bn-show");
        dragging = true;
      }
    });

    const finish = (e) => {
      if (!down || e.pointerId !== down.id) return;
      const d = down; down = null;
      if (d.mode === "seek") {
        dragging = false;
        if (d.target !== undefined) seekTo(d.target);
        if (ui) ui.toast.classList.remove("bn-vis");
        wake();
        return;
      }
      if (d.mode || d.moved) return;
      handleTap(e.clientX - d.bx, d.bw, d.type);
    };
    g.addEventListener("pointerup", finish);
    g.addEventListener("pointercancel", (e) => { if (down && down.mode === "seek") { dragging = false; if (ui) ui.toast.classList.remove("bn-vis"); } down = null; });

    function handleTap(x, w, type) {
      if (sheetOpen) { closeSheet(); return; }
      if (locked) { flashLock(); return; }
      const zone = zoneOf(x, w);
      const t = Date.now();
      // keep seeking while the ripple is up (MX: each extra tap adds 10s)
      if (zone !== "c" && rippleActive(zone)) { clearTimeout(singleTimer); lastTap = { t: 0, zone: "" }; rippleSeek(zone); return; }
      if (t - lastTap.t < 300 && lastTap.zone === zone) {
        clearTimeout(singleTimer);
        lastTap = { t: 0, zone: "" };
        if (zone === "c") { if (type === "mouse") toggleFullscreen(); else togglePlay(); }
        else rippleSeek(zone);
        return;
      }
      lastTap = { t, zone };
      clearTimeout(singleTimer);
      singleTimer = setTimeout(() => {
        // mouse: click = play/pause (desktop habit); touch: tap = show/hide controls (MX)
        if (type === "mouse") { togglePlay(); wake(); }
        else toggleControls();
      }, 260);
    }

    // Wheel over the left / right edge = brightness / volume (like MX side swipes).
    // The middle of the player lets the wheel scroll the page to the related list.
    g.addEventListener("wheel", (e) => {
      if (locked || sheetOpen) return;
      const b = g.getBoundingClientRect();
      const x = e.clientX - b.left;
      const step = e.deltaY < 0 ? 5 : -5;
      if (x < b.width * 0.3) { e.preventDefault(); setBrightness(brightness + step); }
      else if (x > b.width * 0.7) { e.preventDefault(); setVolume(currentVolume() + step); }
    }, { passive: false });
  }

  // sheets (right-hand MX panels) ----------------------------------------------
  function openSheet(kind) {
    if (!ui) return;
    const s = ui.sheet;
    while (s.firstChild) s.removeChild(s.firstChild);
    const head = (txt) => el("div", "bn-sheet-h", [txt]);
    const item = (label, active, fn, extra) => {
      const b = el("button", "bn-item" + (active ? " bn-active" : ""), [el("span", "", [label]), extra || null, active ? icon("check") : null]);
      b.type = "button";
      b.addEventListener("mousedown", (e) => e.preventDefault());
      b.addEventListener("click", (e) => { e.stopPropagation(); try { fn(); } catch (err) { } openSheet(kind); });
      return b;
    };
    const chips = (values, cur, fn, fmtv) => {
      const w = el("div", "bn-chips");
      values.forEach((v) => {
        const c = el("button", "bn-chip-opt" + (v === cur ? " bn-active" : ""), [fmtv ? fmtv(v) : String(v)]);
        c.type = "button";
        c.addEventListener("mousedown", (e) => e.preventDefault());
        c.addEventListener("click", (e) => { e.stopPropagation(); fn(v); openSheet(kind); });
        w.appendChild(c);
      });
      return w;
    };
    const closeB = btn("bn-sheet-x", "close", "Close", closeSheet);
    s.appendChild(closeB);

    if (kind === "speed" || kind === "more") {
      s.appendChild(head("Playback speed"));
      s.appendChild(chips(SPEEDS, window.__bananaTargetSpeed || 1, (v) => setSpeed(v), (v) => v + "x"));
    }
    if (kind === "more") {
      s.appendChild(head("Video zoom"));
      s.appendChild(chips(ASPECTS.map((a, i) => i), aspectIdx, (i) => { aspectIdx = i; applyAspect(); toast(ASPECTS[i].name); }, (i) => ASPECTS[i].name));
      s.appendChild(head("Quality"));
      const pref = qualityPref();
      const levels = (api("getAvailableQualityLevels") || []).filter((q) => q && q !== "auto");
      const setQ = (q) => { LS.set("bn_quality_pref", q); applyQuality(); toast("Quality", q === "auto" ? "Auto" : q === "best" ? "Best available" : QNAME[q] || q); };
      s.appendChild(item("Auto", pref === "auto", () => setQ("auto"), el("span", "bn-item-note", [pref === "auto" ? qualityLabel() : ""])));
      s.appendChild(item("Best available", pref === "best", () => setQ("best")));
      levels.forEach((q) => s.appendChild(item(QNAME[q] || q, pref === q, () => setQ(q))));
      s.appendChild(head("Player"));
      s.appendChild(item("Subtitles (Hindi / English)", subtitlesWanted, toggleSubtitles));
      s.appendChild(item("Lock screen", false, () => { closeSheet(); toggleLock(); }));
      s.appendChild(item("Classic YouTube player", false, () => { closeSheet(); setCinemaMode(false); }));
    }
    if (kind === "audio") {
      s.appendChild(head("Audio track"));
      let tracks = [];
      try { tracks = api("getAvailableAudioTracks") || []; } catch (e) { }
      let cur = null;
      try { cur = api("getAudioTrack"); } catch (e) { }
      const nameOf = (t, i) => {
        try { if (t && typeof t.getName === "function") return t.getName(); } catch (e) { }
        return (t && (t.name || (t.Hc && t.Hc.name) || t.id)) || "Track " + (i + 1);
      };
      if (tracks.length > 1) {
        tracks.forEach((t, i) => s.appendChild(item(String(nameOf(t, i)), cur && (cur === t || (cur.id && cur.id === t.id)), () => { api("setAudioTrack", t); toast("Audio", String(nameOf(t, i))); })));
      } else {
        s.appendChild(item("Default", true, () => { }));
      }
      s.appendChild(head("Volume boost"));
      const v = currentVolume();
      s.appendChild(chips([0, 50, 100, 150, 200], [0, 50, 100, 150, 200].includes(v) ? v : -1, (p) => setVolume(p), (p) => (p === 0 ? "Mute" : p + "%")));
    }
    sheetOpen = true;
    ui.root.classList.add("bn-sheet-open");
    ui.root.classList.add("bn-show");
    clearTimeout(hideTimer);
  }
  function closeSheet() {
    if (!ui || !sheetOpen) return;
    sheetOpen = false;
    ui.root.classList.remove("bn-sheet-open");
    wake();
  }

  // ------------------------------------------------------------------ mount / bind
  function bindVideo(v) {
    if (!v || v.__bnBound) return;
    v.__bnBound = true;
    const on = (ev, fn) => v.addEventListener(ev, () => { if (video === v) { try { fn(); } catch (e) { } } });
    on("timeupdate", () => updateTime());
    on("progress", () => updateTime());
    on("durationchange", () => { updateTime(); updateMeta(); });
    on("loadedmetadata", () => { updateMeta(); setSpeed(window.__bananaTargetSpeed, true); applyBrightness(); });
    on("play", () => { updatePlayIcon(); wake(); setSpeed(window.__bananaTargetSpeed, true); });
    on("playing", () => { updatePlayIcon(); updateMeta(); setTimeout(applyQuality, 1500); if (subtitlesWanted) setTimeout(applySubtitles, 1200); });
    on("pause", () => { updatePlayIcon(); wake(); });
    on("ended", () => { updatePlayIcon(); wake(); });
    on("seeked", () => updateTime());
    on("ratechange", () => {
      if (isAd()) return;
      const t = window.__bananaTargetSpeed;
      if (t && Math.abs(v.playbackRate - t) > 0.01) { try { v.playbackRate = t; } catch (e) { } }
    });
    on("volumechange", () => { if (volume !== null && volume <= 100) volume = v.muted ? 0 : Math.round(v.volume * 100); });
  }

  function mount() {
    const player = document.getElementById("movie_player");
    if (!player) return;
    const v = player.querySelector("video.html5-main-video") || player.querySelector("video");
    if (!v) return;
    if (mp !== player || !ui || !player.contains(ui.root)) {
      mp = player;
      if (!ui) ui = build();
      mp.appendChild(ui.root);
      mp.classList.add("bn-mx-on");
      applyAspect();
      setSpeed(window.__bananaTargetSpeed, true);
      if (!subtitlesWanted) applySubtitles();
      wake();
    }
    if (video !== v) {
      video = v;
      bindVideo(v);
      applyBrightness();
      updatePlayIcon();
      updateTime();
    }
    updateMeta();
  }

  function unmount() {
    try { if (ui && ui.root.parentNode) ui.root.parentNode.removeChild(ui.root); } catch (e) { }
    if (mp) { mp.classList.remove("bn-mx-on"); ASPECTS.forEach((a) => a.cls && mp.classList.remove(a.cls)); }
    if (video) video.style.filter = "";
    mp = null; video = null;
  }

  // ------------------------------------------------------------------ page mode
  function setCinemaMode(enabled) {
    cinemaEnabled = !!enabled;
    LS.set("banana_cinema_enabled", cinemaEnabled ? "true" : "false");
    refresh();
    try { window.dispatchEvent(new Event("resize")); } catch (e) { }
    const b = document.getElementById("bn-toggle-cinema-btn");
    if (b) { b.classList.toggle("bn-on", cinemaEnabled); b.title = cinemaEnabled ? "MX Player: ON (click for classic YouTube)" : "MX Player: OFF (click to turn on)"; }
  }

  // Masthead toggle (visible on home/search, and on watch pages in classic mode).
  function ensureToggleButton() {
    if (document.getElementById("bn-toggle-cinema-btn")) return;
    const target = document.querySelector("ytd-masthead #end") || document.querySelector("ytd-masthead #buttons");
    if (!target) return;
    const b = el("button", "bn-mx-toggle" + (cinemaEnabled ? " bn-on" : ""), [el("span", "bn-mx-toggle-dot"), el("span", "", ["MX"])]);
    b.id = "bn-toggle-cinema-btn";
    b.type = "button";
    b.title = cinemaEnabled ? "MX Player: ON (click for classic YouTube)" : "MX Player: OFF (click to turn on)";
    // Inline so it also looks right while the MX stylesheet is switched off.
    b.style.cssText = "display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;align-self:center;height:30px;margin-right:10px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(127,127,127,.16);color:var(--yt-spec-text-primary,#f1f1f1);cursor:pointer;font:700 12px/1 Roboto,Arial,sans-serif;letter-spacing:.6px;";
    b.firstChild.style.cssText = "width:8px;height:8px;border-radius:50%;background:" + (cinemaEnabled ? "#ff8a00" : "#888") + ";box-shadow:0 0 8px " + (cinemaEnabled ? "#ff8a00" : "transparent");
    b.addEventListener("click", (e) => {
      e.stopPropagation(); e.preventDefault();
      setCinemaMode(!cinemaEnabled);
      b.firstChild.style.background = cinemaEnabled ? "#ff8a00" : "#888";
      b.firstChild.style.boxShadow = "0 0 8px " + (cinemaEnabled ? "#ff8a00" : "transparent");
    });
    target.prepend(b);
  }

  // Dark YouTube everywhere while MX mode is on (YouTube's palette is keyed off html[dark]).
  let darkObserver = null;
  // YouTube's own appearance setting lives in the PREF cookie (f6 flag 0x400 =
  // dark, 0x80000 = light). Setting it makes every later load render natively
  // dark; the html[dark] attribute below covers the page that is already open.
  let darkCookieDone = false;
  function ensureDarkCookie() {
    if (darkCookieDone) return;
    darkCookieDone = true;
    try {
      const m = document.cookie.match(/(?:^|;\s*)PREF=([^;]*)/);
      const parts = new URLSearchParams(m ? m[1] : "");
      const f6 = parseInt(parts.get("f6") || "0", 16) || 0;
      const want = (f6 & ~0x80000) | 0x400;
      if (want === f6 && m) return;
      parts.set("f6", want.toString(16));
      document.cookie = "PREF=" + parts.toString() + "; domain=.youtube.com; path=/; max-age=63072000; secure";
    } catch (e) { }
  }

  function applyDark() {
    const root = document.documentElement;
    if (!root) return;
    if (cinemaEnabled) {
      ensureDarkCookie();
      if (!root.hasAttribute("dark")) { root.setAttribute("dark", ""); root.__bnSetDark = true; }
      if (!darkObserver) {
        darkObserver = new MutationObserver(() => { if (cinemaEnabled && !root.hasAttribute("dark")) { root.setAttribute("dark", ""); root.__bnSetDark = true; } });
        darkObserver.observe(root, { attributes: true, attributeFilter: ["dark"] });
      }
    } else if (root.__bnSetDark) {
      root.removeAttribute("dark"); root.__bnSetDark = false;
    }
  }

  let lastLayoutKey = "";
  function refresh() {
    const root = document.documentElement;
    if (!root) return;
    const watch = isWatchPage();
    root.classList.toggle("bn-cinema-on", cinemaEnabled);
    root.classList.toggle("bn-watch", cinemaEnabled && watch);
    applyDark();
    ensureToggleButton();
    if (cinemaEnabled && watch) mount();
    else if (ui && ui.root.parentNode) unmount();
    // YouTube only re-measures its player on window resize.
    const key = cinemaEnabled + "|" + watch;
    if (key !== lastLayoutKey) {
      lastLayoutKey = key;
      [50, 300, 900].forEach((ms) => setTimeout(() => { try { window.dispatchEvent(new Event("resize")); } catch (e) { } }, ms));
    }
  }

  document.addEventListener("fullscreenchange", () => { updateMeta(); wake(); });
  document.addEventListener("pointerdown", resumeAudio, true);

  window.BananaPlayer = {
    launch: () => setCinemaMode(true),
    toggle: () => setCinemaMode(!cinemaEnabled),
    setSpeed: (rate) => setSpeed(rate, true),
  };

  function start() {
    refresh();
    setInterval(() => { try { refresh(); if (ui && video) { updateMeta(); if (video.paused) updateTime(); } } catch (e) { } }, 250);
    const soon = () => { setTimeout(refresh, 60); setTimeout(refresh, 400); setTimeout(refresh, 1200); };
    window.addEventListener("yt-navigate-start", () => { if (ui) closeSheet(); });
    window.addEventListener("yt-navigate-finish", soon);
    window.addEventListener("yt-page-data-updated", soon);
    window.addEventListener("yt-player-updated", soon);
    window.addEventListener("popstate", soon);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
