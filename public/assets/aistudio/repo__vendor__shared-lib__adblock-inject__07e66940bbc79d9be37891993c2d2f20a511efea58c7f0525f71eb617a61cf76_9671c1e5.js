// Page-level ad blocking for YouTube, YouTube Music and the music apps.
//
// WHY THIS EXISTS: the bundled uBlock Origin extension cannot work inside Electron (its network engine
// never starts: vAPI.net is missing, there is no browserAction / declarativeNetRequest), so it blocked
// nothing. YouTube also serves its ads from the same hosts as the video, so URL blocking cannot remove them.
// The proven way is to act inside the page:
//   1. strip the ad data from YouTube's player responses before the player ever sees it,
//   2. if an ad still gets through, skip it at once (click "Skip", or jump the ad video to its end),
//   3. hide the ad slots / banners / "ad blocker detected" pop-ups with CSS,
//   4. on Spotify: mute the ad audio and hide the banners.
// These functions are serialised and run in the PAGE's own JavaScript world from preload-webview.js.

// ---------------------------------------------------------------------------------------- YouTube
function youtubeMainWorld() {
  if (window.__shwetYtAds) return;
  window.__shwetYtAds = true;

  var AD_KEYS = ["adPlacements", "playerAds", "adSlots", "adBreakHeartbeatParams", "adBreakParams", "adBreakServiceParams"];

  function strip(o, depth) {
    try {
      if (!o || typeof o !== "object" || (depth || 0) > 3) return o;
      for (var i = 0; i < AD_KEYS.length; i++) if (AD_KEYS[i] in o) { try { delete o[AD_KEYS[i]]; } catch (e) { o[AD_KEYS[i]] = undefined; } }
      if (o.playerResponse) strip(o.playerResponse, (depth || 0) + 1);
      if (o.response) strip(o.response, (depth || 0) + 1);
      if (Array.isArray(o)) for (var j = 0; j < o.length && j < 6; j++) strip(o[j], (depth || 0) + 1);
    } catch (e) { }
    return o;
  }

  // 1a) the first page load hands the player its data through a global
  ["ytInitialPlayerResponse"].forEach(function (name) {
    var value;
    try {
      Object.defineProperty(window, name, {
        configurable: true,
        get: function () { return value; },
        set: function (v) { value = strip(v); },
      });
    } catch (e) { }
  });

  // 1b) later videos come from fetch() / XHR / JSON.parse
  var origParse = JSON.parse;
  JSON.parse = function () {
    var o = origParse.apply(this, arguments);
    try { if (o && typeof o === "object" && (o.adPlacements || o.playerAds || o.adSlots || o.playerResponse || o.streamingData)) strip(o); } catch (e) { }
    return o;
  };
  var origFetch = window.fetch;
  if (typeof origFetch === "function") {
    window.fetch = function (input) {
      var url = "";
      try { url = typeof input === "string" ? input : (input && input.url) || ""; } catch (e) { }
      var p = origFetch.apply(this, arguments);
      if (!/\/youtubei\/v1\/(player|next|get_watch|reel\/reel_item_watch|search|browse)/.test(url)) return p;
      return p.then(function (res) {
        try {
          return res.clone().text().then(function (txt) {
            try {
              var j = origParse(txt);
              strip(j);
              return new Response(JSON.stringify(j), { status: res.status, statusText: res.statusText, headers: res.headers });
            } catch (e) { return res; }
          }, function () { return res; });
        } catch (e) { return res; }
      });
    };
  }

  // 2) if an ad still starts: skip it immediately
  var saved = null;
  function tick() {
    try {
      var p = document.querySelector(".html5-video-player");
      if (!p) return;
      var v = p.querySelector("video.html5-main-video") || document.querySelector("video");
      if (p.classList.contains("ad-showing")) {
        var skip = document.querySelector(".ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button, .ytp-ad-skip-button-container button");
        if (skip) skip.click();
        if (v && isFinite(v.duration) && v.duration > 0) {
          if (!saved) saved = { muted: v.muted, rate: v.playbackRate };
          v.muted = true;
          try { v.playbackRate = 16; } catch (e) { }
          try { v.currentTime = Math.max(0, v.duration - 0.05); } catch (e) { }
        }
      } else if (saved && v) {
        v.muted = saved.muted; try { v.playbackRate = saved.rate || 1; } catch (e) { }
        saved = null;
      }
      var closers = document.querySelectorAll(".ytp-ad-overlay-close-button, .ytp-ad-overlay-close-container, .ytp-ad-skip-button-slot button");
      for (var i = 0; i < closers.length; i++) closers[i].click();
      // "Ad blockers violate YouTube's Terms" wall: remove it and let the video play
      var wall = document.querySelector("ytd-enforcement-message-view-model, tp-yt-paper-dialog:has(ytd-enforcement-message-view-model)");
      if (wall) {
        var dlg = wall.closest("tp-yt-paper-dialog") || wall;
        dlg.remove();
        var bd = document.querySelector("tp-yt-iron-overlay-backdrop"); if (bd) bd.remove();
        if (v && v.paused) { try { v.play(); } catch (e) { } }
      }
    } catch (e) { }
  }
  setInterval(tick, 250);
}

const YOUTUBE_CSS = [
  "#masthead-ad", "#player-ads", "#panels ytd-ads-engagement-panel-content-renderer",
  "ytd-ad-slot-renderer", "ytd-in-feed-ad-layout-renderer", "ytd-display-ad-renderer", "ytd-promoted-sparkles-web-renderer",
  "ytd-promoted-video-renderer", "ytd-banner-promo-renderer", "ytd-statement-banner-renderer", "ytd-primetime-promo-renderer",
  "ytd-companion-slot-renderer", "ytd-action-companion-ad-renderer", "ytd-engagement-panel-section-list-renderer[target-id='engagement-panel-ads']",
  ".ytp-ad-overlay-container", ".ytp-ad-overlay-slot", ".ytp-ad-image-overlay", ".ytp-ad-text-overlay",
  ".video-ads", ".ytp-ad-module", "ytm-promoted-sparkles-web-renderer", "ytm-companion-ad-renderer",
  "ytd-enforcement-message-view-model", "tp-yt-iron-overlay-backdrop.opened",
  "ytmusic-mealbar-promo-renderer", "ytmusic-statement-banner-renderer", "ytmusic-popup-container ytmusic-upsell-dialog-renderer",
].join(",") + " { display: none !important; }";

// ---------------------------------------------------------------------------------------- Spotify
function spotifyMainWorld() {
  if (window.__shwetSpAds) return;
  window.__shwetSpAds = true;
  var muted = false, restore = [];
  function isAd() {
    try {
      var md = navigator.mediaSession && navigator.mediaSession.metadata;
      var t = md && (md.title || "");
      if (/^(advertisement|spotify)$/i.test(t) && (!md.artist || /^(spotify|advertisement)?$/i.test(md.artist))) return true;
      if (document.querySelector('[data-testid="context-item-info-ad-title"], [data-testid="ad-title"], a[data-testid="context-item-link"][href*="/ad"]')) return true;
      var np = document.querySelector('[data-testid="now-playing-widget"]');
      if (np && /advertisement/i.test(np.getAttribute("aria-label") || "")) return true;
    } catch (e) { }
    return false;
  }
  function tick() {
    var ad = isAd();
    var media = document.querySelectorAll("audio, video");
    if (ad && !muted) {
      muted = true; restore = [];
      for (var i = 0; i < media.length; i++) { restore.push([media[i], media[i].muted]); media[i].muted = true; }
    } else if (ad) {
      for (var j = 0; j < media.length; j++) media[j].muted = true;
    } else if (muted) {
      muted = false;
      for (var k = 0; k < restore.length; k++) { try { restore[k][0].muted = restore[k][1]; } catch (e) { } }
      restore = [];
    }
  }
  setInterval(tick, 400);
}

const SPOTIFY_CSS = [
  '[data-testid="ad-slot"]', '[data-testid="ads-container"]', '[aria-label="Advertisement"]', '[data-testid="leaderboard-ad"]',
  'div[class*="AdsContainer"]', 'div[class*="ad-container"]', 'aside[aria-label*="dvertisement" i]', '[data-testid="premium-upsell-banner"]',
].join(",") + " { display: none !important; }";

// Generic banner/video-ad hiding for the other music sites (the filter lists add the rest).
const MUSIC_CSS = [
  '[id*="google_ads"]', '[id^="div-gpt-ad"]', '[class*="adsbygoogle"]', 'ins.adsbygoogle', '[class~="ad-slot"]', '[class~="ad-banner"]',
  '[class*="advert" i]:not(body):not(html)', '[id*="advert" i]:not(body):not(html)', 'iframe[src*="doubleclick"]', 'iframe[src*="googlesyndication"]',
].join(",") + " { display: none !important; }";

function cssFor(host) {
  host = String(host || "").toLowerCase();
  if (/(^|\.)(youtube\.com|youtube-nocookie\.com)$/.test(host)) return YOUTUBE_CSS;
  if (/(^|\.)spotify\.com$/.test(host)) return SPOTIFY_CSS;
  if (/(^|\.)(jiosaavn\.com|gaana\.com|wynk\.in|hungama\.com|soundcloud\.com|music\.amazon\.in|music\.amazon\.com|music\.apple\.com|deezer\.com|tidal\.com|shazam\.com|radio\.garden|tunein\.com)$/.test(host)) return MUSIC_CSS;
  return "";
}

function mainWorldFor(host) {
  host = String(host || "").toLowerCase();
  if (/(^|\.)(youtube\.com|youtube-nocookie\.com)$/.test(host)) return "(" + youtubeMainWorld.toString() + ")()";
  if (/(^|\.)spotify\.com$/.test(host)) return "(" + spotifyMainWorld.toString() + ")()";
  return "";
}

module.exports = { cssFor, mainWorldFor };
