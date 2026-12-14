// adblockEngine.js - High-performance native Ad and Malware Blocker for Multi Messenger
// Blocks network requests to ad networks, trackers, popunders, telemetry, and malware.

const AD_HOST_SUFFIXES = [
  // Google / DoubleClick / AdSense / AdMob
  "google-analytics.com",
  "googletagmanager.com",
  "googlesyndication.com",
  "googleadservices.com",
  "doubleclick.net",
  "adservice.google.com",
  "admob.com",
  "pagead2.googlesyndication.com",
  "pagead2.googleadservices.com",
  "afs.googlesyndication.com",
  "stats.g.doubleclick.net",

  // Major Ad Networks
  "adnxs.com",
  "adroll.com",
  "amazon-adsystem.com",
  "applovin.com",
  "bidswitch.net",
  "bidvertiser.com",
  "casalemedia.com",
  "chartboost.com",
  "contextweb.com",
  "criteo.com",
  "criteo.net",
  "ezoic.com",
  "ezoic.net",
  "exponential.com",
  "inmobi.com",
  "infolinks.com",
  "ironSource.com",
  "lijit.com",
  "media.net",
  "mgid.com",
  "moatads.com",
  "openx.net",
  "outbrain.com",
  "pubmatic.com",
  "revcontent.com",
  "rubiconproject.com",
  "sharethrough.com",
  "smartadserver.com",
  "sonobi.com",
  "spotxchange.com",
  "taboola.com",
  "teads.tv",
  "triplelift.com",
  "undertone.com",
  "vungle.com",
  "yieldmo.com",

  // Popups, Popunders, Shady & Aggressive Ad Networks
  "popads.net",
  "popcash.net",
  "propellerads.com",
  "adsterra.com",
  "exoclick.com",
  "monetag.com",
  "hilltopads.net",
  "clickadu.com",
  "zeropark.com",
  "trafficjunky.com",
  "juicyads.com",
  "adcash.com",
  "trafficfactory.biz",
  "adblade.com",
  "richpush.com",
  "admaven.com",
  "ad-maven.com",
  "evadav.com",
  "rollerads.com",
  "clickaine.com",
  "onclickalgo.com",
  "adk2x.com",
  "bongacams.com",
  "chaturbate.com",
  "livejasmin.com",

  // Analytics, Trackers & Fingerprinting
  "scorecardresearch.com",
  "quantserve.com",
  "chartbeat.com",
  "hotjar.com",
  "clarity.ms",
  "mixpanel.com",
  "segment.io",
  "segment.com",
  "optimizely.com",
  "mouseflow.com",
  "crazyegg.com",
  "yandex.ru/metrika",
  "mc.yandex.ru",

  // Social trackers
  "pixel.facebook.com",
  "an.facebook.com",
  "analytics.twitter.com",
  "t.co/i/adsct",
  "ads-twitter.com",
  "analytics.tiktok.com",

  // Crypto miners & Malware beacons
  "coinhive.com",
  "coin-hive.com",
  "cryptoloot.pro",
  "webminepool.com",
  "minr.pw",
  "coin-have.com",

  // Streaming & Video Ad SDKs (JioCinema, Hotstar, Web Players)
  "imasdk.googleapis.com",
  "dai.google.com",
  "securepubads.g.doubleclick.net",
  "adtech.advertising.com",
  "ads.pubmatic.com",
  "springserve.com",
  "aniview.com",
  "spotxchange.com",
  "tremorhub.com",
  "innovid.com",
  "hotstar-ads.akamaized.net",
  "jiocinema-ad.akamaized.net",

  // App-specific upsell & telemetry
  "iam.getbloc.app",
  "offers.getbloc.app",
  "paddle.com"
];

// Regex for common ad script paths, beacons, and endpoints
const AD_PATH_REGEX = /(\/|\?|&)(ads?|pagead|adservice|adserver|prebid|advertisement|banner_ad|popunder|sponsor|ad_provider|adunit|adnxs|doubleclick)[\.\/&=_?]/i;

// YouTube ad tracking endpoints (only block telemetry & pagead scripts, do NOT abort core player endpoints)
const YOUTUBE_AD_PATTERNS = [
  /\/api\/stats\/ads/i,
  /\/pagead\//i
];

/**
 * Checks if a given request URL belongs to an ad, tracker, or malware host.
 * @param {string} reqUrl
 * @returns {boolean}
 */
const { sameService } = require("./guestNavPolicy.js");

// Hosts whose own requests the generic path regex must never judge: logins,
// OTP/captcha, messengers, and the music/video services' APIs and CDNs.
const PATH_REGEX_EXEMPT = /(^|\.)(whatsapp\.com|whatsapp\.net|telegram\.org|messenger\.com|facebook\.com|fbcdn\.net|instagram\.com|cdninstagram\.com|discord\.com|slack\.com|google\.com|googleapis\.com|gstatic\.com|recaptcha\.net|microsoft\.com|jiosaavn\.com|saavncdn\.com|spotify\.com|scdn\.co|spotifycdn\.com|gaana\.com|wynk\.in|music\.apple\.com|mzstatic\.com|amazon\.in|amazon\.com|soundcloud\.com|sndcdn\.com|jio\.com)$/i;

/**
 * @param {string} reqUrl
 * @param {string} [pageUrl] URL of the page making the request. Requests to
 *   the page's own site are never matched by the generic path regex — an
 *   "ad" word in a first-party API path (e.g. "&ad=" on a login or player
 *   call) is not an ad.
 */
function isAdUrl(reqUrl, pageUrl) {
  if (!reqUrl || typeof reqUrl !== "string") return false;
  try {
    const u = new URL(reqUrl);
    const host = u.hostname.toLowerCase();

    // 1. Host suffix matching
    for (let i = 0; i < AD_HOST_SUFFIXES.length; i++) {
      const suffix = AD_HOST_SUFFIXES[i];
      if (host === suffix || host.endsWith("." + suffix)) {
        return true;
      }
    }

    // 2. Facebook tracking pixel (only on external third-party sites, NEVER on Facebook / Messenger / Instagram itself)
    if (host.includes("facebook.com") && u.pathname.startsWith("/tr")) {
      let pageHost = "";
      try { pageHost = pageUrl ? new URL(pageUrl).hostname : ""; } catch {}
      if (!/(^|\.)(facebook\.com|messenger\.com|instagram\.com)$/i.test(pageHost)) {
        return true;
      }
    }

    // 2b. Spotify web player ad endpoints
    if (host === "spclient.wg.spotify.com" && /^\/(ads?|ad-logic|ads-slot|ad-state|pubads|gabo-receiver-service)\b/i.test(u.pathname)) return true;
    if (/(^|\.)(adeventtracker\.spotify\.com|adstudio\.spotify\.com|ads\.spotify\.com)$/i.test(host)) return true;

    // 3. YouTube video ads
    if (host.includes("youtube.com") || host.includes("youtube-nocookie.com")) {
      for (let i = 0; i < YOUTUBE_AD_PATTERNS.length; i++) {
        if (YOUTUBE_AD_PATTERNS[i].test(u.pathname)) return true;
      }
    }

    // NOTE: We do NOT block googlevideo.com raw streams because blocking raw video chunks causes
    // player buffer starvation and black screens. YouTube ads are eliminated at the player API level.

    // 4. General ad path regex (only on external third party resources, skip main messengers)
    let pageHost = "";
    try { pageHost = pageUrl ? new URL(pageUrl).hostname : ""; } catch {}
    if (!PATH_REGEX_EXEMPT.test(host) && !(pageHost && sameService(host, pageHost))) {
      if (AD_PATH_REGEX.test(u.pathname) || AD_PATH_REGEX.test(u.search)) {
        return true;
      }
    }
  } catch {}
  return false;
}

// ── Filter-list engine (EasyList + uBlock Origin lists) ───────────────────
// The bundled uBlock Origin extension cannot work inside Electron: its
// background page dies on start-up (no chrome.browserAction) and Electron
// gives extensions no blocking chrome.webRequest, so it blocked nothing.
// @ghostery/adblocker runs the same lists — EasyList, Peter Lowe, and uBlock
// Origin's filters / quick-fixes (which carry the YouTube ad rules) — from the
// main process instead: network blocking here, cosmetic hiding + scriptlets
// through the Ghostery preload that preload-webview.js loads.
//
// The compiled engine is cached in userData and rebuilt from fresh lists every
// LIST_MAX_AGE_MS, so YouTube's ad changes are followed as the lists update.
// Until the engine is ready the hand-written rules above keep working alone.
const LIST_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
let filterEngine = null;
let filterEnginePromise = null;

// Sign-in pages are left alone entirely: scriptlets and cosmetic rewrites on
// them are exactly the kind of page tampering that makes Google refuse sign-in.
const CHAT_HOSTS = /(^|\.)(whatsapp\.com|whatsapp\.net|telegram\.org|web\.telegram\.org|messenger\.com|discord\.com|slack\.com|signal\.org|web\.snapchat\.com|messages\.google\.com|chat\.google\.com|mail\.google\.com|outlook\.live\.com|web\.wechat\.com|teams\.live\.com)$/i;
function isChatHost(url) {
  try { return CHAT_HOSTS.test(new URL(url).hostname); } catch { return false; }
}
function isSignInPage(url) {
  if (isChatHost(url)) return true;   // chat apps: no filter lists, no scriptlets (faster load, nothing to break)
  return isSignInPageOrig(url);
}
function isSignInPageOrig(url) {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return /^accounts\.google\.[a-z.]+$/.test(h) || h === "accounts.youtube.com" || /(^|\.)login\.(live|microsoftonline)\.com$/.test(h) || h === "appleid.apple.com";
  } catch { return false; }
}

const CHAT_APP_HOST = /(^|\.)(whatsapp\.com|telegram\.org|instagram\.com|messenger\.com|facebook\.com|discord\.com|slack\.com|snapchat\.com|wechat\.com|x\.com|twitter\.com|teams\.live\.com|teams\.microsoft\.com|messages\.google\.com|mail\.google\.com)$/i;
function isChatApp(url) {
  try { return CHAT_APP_HOST.test(new URL(url).hostname); } catch { return false; }
}

function initFilterEngine(cacheDir) {
  if (filterEnginePromise) return filterEnginePromise;
  const fs = require("fs");
  const path = require("path");
  const cacheFile = path.join(cacheDir, "adblock-engine.bin");
  filterEnginePromise = (async () => {
    let ElectronBlocker;
    try { ({ ElectronBlocker } = require("@ghostery/adblocker-electron")); } catch (err) {
      console.warn("[adblockEngine] filter-list engine unavailable:", err && err.message);
      return null;
    }
    // Built in a worker thread (adblockWorker.js) so parsing the lists never
    // blocks this process; only the fast deserialize happens here.
    const build = () => new Promise((resolve, reject) => {
      const { Worker } = require("worker_threads");
      const worker = new Worker(path.join(__dirname, "adblockWorker.js"));
      worker.once("message", (msg) => {
        worker.terminate();
        if (!msg || !msg.ok) return reject(new Error((msg && msg.error) || "filter list build failed"));
        const bytes = new Uint8Array(msg.bytes);
        try { fs.writeFileSync(cacheFile, bytes); } catch { /* cache is optional */ }
        resolve(ElectronBlocker.deserialize(bytes));
      });
      worker.once("error", reject);
    });
    let engine = null;
    let stale = true;
    try {
      stale = Date.now() - fs.statSync(cacheFile).mtimeMs > LIST_MAX_AGE_MS;
      engine = ElectronBlocker.deserialize(new Uint8Array(fs.readFileSync(cacheFile)));
    } catch { engine = null; }
    if (!engine) {
      try { engine = await build(); stale = false; } catch (err) {
        console.warn("[adblockEngine] could not download filter lists:", err && err.message);
        return null;
      }
    }
    filterEngine = engine;
    if (stale) {
      // Refresh in the background; the cached engine keeps blocking meanwhile.
      setTimeout(() => { build().then((e) => { filterEngine = e; }).catch(() => { }); }, 60 * 1000);
    }
    return engine;
  })();
  return filterEnginePromise;
}

// Cosmetic filters/scriptlets: the Ghostery preload asks over these channels.
let cosmeticIpcReady = false;
function registerCosmeticIpc() {
  if (cosmeticIpcReady) return;
  cosmeticIpcReady = true;
  const { ipcMain } = require("electron");
  ipcMain.handle("@ghostery/adblocker/inject-cosmetic-filters", async (event, url, msg) => {
    const engine = filterEngine || (filterEnginePromise && await filterEnginePromise);
    if (!engine || isSignInPage(url)) return;
    // Scriptlets are injected into the page's main world one after another;
    // several declare the same top-level helper (e.g. `const JSONPath`), so
    // the second one threw "already been declared" and its rejection went
    // unhandled. Each runs in its own block scope, errors are swallowed.
    const sender = event.sender;
    const wrapped = Object.create(event);
    wrapped.sender = {
      insertCSS: (css, opts) => sender.insertCSS(css, opts).catch(() => { }),
      executeJavaScript: (code, gesture) => sender.executeJavaScript(`{\n${code}\n}`, gesture).catch(() => { }),
    };
    return engine.onInjectCosmeticFilters(wrapped, url, msg);
  });
  ipcMain.handle("@ghostery/adblocker/is-mutation-observer-enabled", async () => {
    // Disabled across all webviews to eliminate continuous DOM observation and IPC thrashing
    return false;
  });
}

const attachedSessions = new WeakSet();

/**
 * Attaches the network ad blocker to an Electron Session.
 * Safe to call multiple times (idempotent).
 * @param {import('electron').Session} sess
 */
function attachAdBlocker(sess, { filterLists = false } = {}) {
  if (!sess || !sess.webRequest) return;
  if (filterLists) registerCosmeticIpc();
  if (attachedSessions.has(sess)) return;
  attachedSessions.add(sess);

  try {
    sess.webRequest.onBeforeRequest({ urls: ["*://*/*"] }, (details, callback) => {
      // HTTPS-only: upgrade plain-http page loads to https (never local/private hosts).
      if (details.url.startsWith("http://") && (details.resourceType === "mainFrame" || details.resourceType === "subFrame")) {
        try {
          const h = new URL(details.url).hostname;
          if (!/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$)|\.(local|test|localhost)$/i.test(h)) {
            return callback({ redirectURL: "https://" + details.url.slice(7) });
          }
        } catch { /* fall through */ }
      }
      // Do not block internal electron schemes
      if (
        details.url.startsWith("devtools:") ||
        details.url.startsWith("chrome:") ||
        details.url.startsWith("file:")
      ) {
        return callback({});
      }

      let pageUrl = "";
      try { pageUrl = details.webContents && !details.webContents.isDestroyed() ? details.webContents.getURL() : ""; } catch {}
      if (isAdUrl(details.url, pageUrl)) {
        return callback({ cancel: true });
      }

      if (filterLists && filterEngine && !isSignInPage(pageUrl) && !isSignInPage(details.url)) {
        try { return filterEngine.onBeforeRequest(details, callback); } catch { /* fall through */ }
      }

      callback({});
    });
  } catch (err) {
    console.error("[adblockEngine] Failed to attach webRequest filter:", err);
  }
}

module.exports = {
  isAdUrl,
  attachAdBlocker,
  initFilterEngine,
  AD_HOST_SUFFIXES
};
