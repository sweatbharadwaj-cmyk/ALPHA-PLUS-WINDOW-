// In-app player engine for Shwett Plus IPTV.
// Plays Xtream / M3U streams inside a <video> element using MSE:
//   .m3u8  -> hls.js
//   .ts / live MPEG-TS -> mpegts.js
//   .mp4/.mkv/.webm (VOD) -> the browser's native <video>
// Auto-reconnects on network error or a long stall so a live channel never stays frozen.
(function () {
  const sessions = new WeakMap(); // video element -> current session

  function destroy(video) {
    const s = sessions.get(video);
    if (!s) return;
    try { clearTimeout(s.stallTimer); } catch {}
    try { clearInterval(s.watchdog); } catch {}
    try { if (s.hls) s.hls.destroy(); } catch {}
    try { if (s.mpegts) { s.mpegts.unload(); s.mpegts.detachMediaElement(); s.mpegts.destroy(); } } catch {}
    try { video.removeAttribute("src"); video.load(); } catch {}
    sessions.delete(video);
  }

  // When a stream is routed through the local proxy (/ext?u=<base64url>), the proxied URL
  // has no file extension, so decode the real URL first to detect the format correctly.
  function realUrl(url) {
    const m = /[?&]u=([^&]+)/.exec(url);
    if (m && /\/ext(\?|$|\/)/.test(url)) {
      try {
        let b = m[1].replace(/-/g, "+").replace(/_/g, "/");
        while (b.length % 4) b += "=";
        return decodeURIComponent(escape(atob(b)));
      } catch { /* fall through */ }
    }
    return url;
  }

  function kind(url) {
    const u = realUrl(url).split("?")[0].toLowerCase();
    if (u.endsWith(".m3u8")) return "hls";
    if (u.endsWith(".ts") || u.endsWith(".mpegts") || u.endsWith(".flv")) return "ts";
    if (/\.(mp4|m4v|mov|webm|mkv)$/.test(u)) return "native";
    return "ts"; // Xtream live without extension is usually MPEG-TS
  }

  // Play `url` into `video`. opts: { live (bool), onStatus(fn), onFatal(fn) }
  function play(video, url, opts = {}) {
    if (!video || !url) return;
    destroy(video);
    const live = opts.live !== false;
    const status = (t) => { try { opts.onStatus && opts.onStatus(t); } catch {} };
    const s = { url, live, retries: 0, lastTime: 0, lastProgress: Date.now(), opts };
    sessions.set(video, s);

    const retry = (why) => {
      const cur = sessions.get(video);
      if (cur !== s) return; // a newer play() took over
      s.retries++;
      if (s.retries > 40) { status("Stream unavailable. Stopped after many retries."); try { opts.onFatal && opts.onFatal(why); } catch {} return; }
      const wait = Math.min(1000 * s.retries, 8000);
      status("Reconnecting to stream… (" + s.retries + ")");
      setTimeout(() => { if (sessions.get(video) === s) attach(); }, wait);
    };

    // Watchdog: if the current time does not advance for a live stream, reconnect.
    s.watchdog = setInterval(() => {
      if (!live || video.paused) { s.lastProgress = Date.now(); return; }
      if (video.currentTime > s.lastTime + 0.1) { s.lastTime = video.currentTime; s.lastProgress = Date.now(); return; }
      if (Date.now() - s.lastProgress > 12000) { s.lastProgress = Date.now(); retry("stall"); }
    }, 3000);

    function attach() {
      const k = opts.type || kind(url);
      // reset any previous engine but keep the session
      try { if (s.hls) { s.hls.destroy(); s.hls = null; } } catch {}
      try { if (s.mpegts) { s.mpegts.unload(); s.mpegts.detachMediaElement(); s.mpegts.destroy(); s.mpegts = null; } } catch {}

      if (k === "hls" && window.Hls && window.Hls.isSupported()) {
        const hls = new Hls({ lowLatencyMode: live, liveSyncDurationCount: 3, manifestLoadingMaxRetry: 6, fragLoadingMaxRetry: 6, maxBufferLength: live ? 20 : 60 });
        s.hls = hls;
        hls.attachMedia(video);
        hls.on(Hls.Events.MEDIA_ATTACHED, () => hls.loadSource(url));
        hls.on(Hls.Events.MANIFEST_PARSED, () => { status(""); video.play().catch(() => {}); });
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (!data || !data.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) { try { hls.startLoad(); } catch { retry("hls-net"); } }
          else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) { try { hls.recoverMediaError(); } catch { retry("hls-media"); } }
          else retry("hls-fatal");
        });
        return;
      }

      if ((k === "ts" || k === "hls") && window.mpegts && mpegts.isSupported()) {
        // mpegts.js plays live MPEG-TS (and FLV); also a fallback when hls.js is unavailable.
        const player = mpegts.createPlayer(
          { type: k === "hls" ? "mse" : "mpegts", isLive: live, url },
          { enableWorker: true, liveBufferLatencyChasing: live, lazyLoad: false, reuseRedirectedURL: true }
        );
        s.mpegts = player;
        player.attachMediaElement(video);
        player.on(mpegts.Events.ERROR, () => retry("ts-error"));
        player.on(mpegts.Events.LOADING_COMPLETE, () => { if (live) retry("ts-ended"); });
        try { player.load(); player.play().then(() => status("")).catch(() => {}); } catch { retry("ts-load"); }
        return;
      }

      // Native playback (VOD mp4/mkv, or when MSE engines are unavailable).
      video.src = url;
      video.onerror = () => retry("native");
      video.oncanplay = () => status("");
      video.play().catch(() => {});
    }

    video.onstalled = null; // watchdog handles stalls
    attach();
  }

  window.ShwettPlayer = { play, destroy };
})();
