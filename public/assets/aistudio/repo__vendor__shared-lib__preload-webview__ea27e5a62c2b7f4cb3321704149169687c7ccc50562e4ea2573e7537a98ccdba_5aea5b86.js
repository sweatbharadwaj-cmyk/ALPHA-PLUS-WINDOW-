// Phase 4: preload for in-DOM <webview> account tabs (gmail-app model).
// Runs inside each account's webview. Ports the unread parsers from preload.js
// and reports counts to main via the SAME "unreadEmail" channel, so the existing
// unreadEmailManager → OS badge → UPDATE_UNREAD_COUNT-to-hub pipeline is unchanged.
//
// The account id arrives as --mm-account-id=<id> (injected by the main process
// will-attach-webview hook, derived from the persist:/services/<id> partition).
const { ipcRenderer, webFrame } = require("electron");
const { genericTitleUnread } = require("./unreadParsers.js");

const idArg = process.argv.find((a) => a.startsWith("--mm-account-id="));
const ACCOUNT_ID = idArg ? idArg.slice("--mm-account-id=".length) : "";

// ── Ad blocking inside the page: YouTube, YouTube Music, Spotify and the other music sites ──────────────
// (The bundled uBlock Origin extension cannot run inside Electron — see adblock-inject.js.)
//  * adblock-inject.js : strips YouTube's ad data, skips ads that get through, hides ad slots, mutes Spotify ads
//  * Ghostery preload  : cosmetic hiding + scriptlets from the uBlock Origin / EasyList filter lists; the main
//                        process already answers its IPC (adblockEngine.js registerCosmeticIpc)
try {
  const host = (location.hostname || "").toLowerCase();
  const AD_SITES = /(^|\.)(youtube\.com|youtube-nocookie\.com|spotify\.com|jiosaavn\.com|gaana\.com|wynk\.in|hungama\.com|soundcloud\.com|music\.amazon\.in|music\.amazon\.com|music\.apple\.com|deezer\.com|tidal\.com|radio\.garden|tunein\.com)$/;
  const SKIP = /(^|\.)(accounts\.google\.com|accounts\.youtube\.com|login\.live\.com|microsoftonline\.com)$/;
  if (/^https?:$/.test(location.protocol) && AD_SITES.test(host) && !SKIP.test(host)) {
    const inj = require("./adblock-inject.js");
    const code = inj.mainWorldFor(host);
    if (code) webFrame.executeJavaScript(code).catch(() => { });
    const css = inj.cssFor(host);
    if (css) {
      const addCss = () => {
        try {
          if (document.getElementById("shwet-adblock-css")) return;
          const st = document.createElement("style"); st.id = "shwet-adblock-css"; st.textContent = css;
          (document.head || document.documentElement).appendChild(st);
        } catch { /* ignore */ }
      };
      if (document.documentElement) addCss();
      document.addEventListener("DOMContentLoaded", addCss);
    }
    try { require("@ghostery/adblocker-electron-preload"); } catch { /* optional */ }
  }
} catch { /* ad blocking must never break a page */ }

// Disable WebAuthn/passkeys in account guests. Otherwise a login page (Facebook,
// Google, …) that calls navigator.credentials.get (passkey autofill / conditional
// UI) makes Windows pop the native "Let Shwet Messenger enumerate your passkeys?"
// prompt over and over. Password/QR sign-in on these services works fine without
// it. contextIsolation is on, so a stub defined HERE never reaches the page —
// inject into the page's own (main) world via webFrame, same as the classic
// BrowserView preload (libs/preload.js).
try {
  webFrame.executeJavaScript(
    `(() => { try {
      const host = (window.location.hostname || '').toLowerCase();
      if (host.includes('whatsapp.com')) return;
      Object.defineProperty(window, 'PublicKeyCredential', { value: undefined, configurable: true });
      // Only passkey (publicKey) requests are refused. Replacing the whole
      // CredentialsContainer also killed OTP autofill (credentials.get({otp}))
      // and credentials.store() — mobile-number/OTP logins that call them
      // threw and never completed.
      const cc = navigator.credentials;
      if (cc) {
        const refuse = () => Promise.reject(new DOMException('Passkeys are not available here', 'NotAllowedError'));
        const origGet = cc.get && cc.get.bind(cc);
        const origCreate = cc.create && cc.create.bind(cc);
        cc.get = (opts) => (opts && opts.publicKey) || !origGet ? refuse() : origGet(opts);
        cc.create = (opts) => (opts && opts.publicKey) || !origCreate ? refuse() : origCreate(opts);
      }
    } catch {} })();`,
    true,
  );
} catch { /* ignore */ }

// Google sign-in pages are served with a Firefox identity (see
// GOOGLE_SIGNIN_UA in shellMain.js). Firefox has no navigator.userAgentData,
// so remove it there — leaving Chromium's in place is exactly the kind of
// mismatch that makes Google answer "This browser or app may not be secure".
// None of the Chrome-imitation below may run on those pages either.
const IS_GOOGLE_SIGNIN_PAGE =
  /^accounts\.google\.[a-z.]+$/i.test(location.hostname) || location.hostname === "accounts.youtube.com";
if (IS_GOOGLE_SIGNIN_PAGE) {
  // Present ONE coherent, current Google Chrome identity so Google's
  // "secure browser" check passes: navigator.userAgentData must list the
  // "Google Chrome" brand and match the UA + sec-ch-ua headers (set in
  // shellMain.js). window.chrome is filled in by the block further down, which
  // now also runs on sign-in pages.
  try {
    const V = String((navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1] || "152");
    webFrame.executeJavaScript(
      `(() => { try {
        const V = ${JSON.stringify(V)};
        const brands = [{brand:"Not(A:Brand",version:"99"},{brand:"Chromium",version:V},{brand:"Google Chrome",version:V}];
        const full = [{brand:"Not(A:Brand",version:"99.0.0.0"},{brand:"Chromium",version:V+".0.0.0"},{brand:"Google Chrome",version:V+".0.0.0"}];
        const uaData = {
          brands: brands, mobile: false, platform: "Windows",
          toJSON: function(){ return { brands: brands, mobile: false, platform: "Windows" }; },
          getHighEntropyValues: function(){ return Promise.resolve({
            architecture: "x86", bitness: "64", brands: brands, mobile: false, model: "",
            platform: "Windows", platformVersion: "15.0.0", uaFullVersion: V+".0.0.0", fullVersionList: full }); }
        };
        try { Object.defineProperty(Object.getPrototypeOf(navigator), 'userAgentData', { get: function(){ return uaData; }, configurable: true }); }
        catch (e) { try { Object.defineProperty(navigator, 'userAgentData', { value: uaData, configurable: true }); } catch (e2) {} }
        if (navigator.webdriver) { const p = Object.getPrototypeOf(navigator); if ('webdriver' in p) delete p.webdriver; }
      } catch (e) {} })();`,
      true,
    );
  } catch { /* ignore */ }
}

// Google blocks sign-in inside every app's built-in browser ("This browser or
// app may not be secure"), and there is no reliable in-app way around it. So on
// Google's sign-in pages we always offer a one-click escape: open the same
// destination in the system's real Chrome/Edge, where Google login works. On
// the actual "Couldn't sign you in" page this becomes a big, obvious card.
if (IS_GOOGLE_SIGNIN_PAGE) {
  const openDest = () => {
    let dest = "";
    try { dest = new URL(location.href).searchParams.get("continue") || ""; } catch { }
    if (!dest || !/^https?:/i.test(dest)) dest = location.origin || "https://accounts.google.com/";
    try { ipcRenderer.send("mm:openInBrowser", dest); } catch { }
  };
  // Built with DOM methods only — Google's pages enforce Trusted Types, which
  // blocks any innerHTML assignment.
  // Last-resort escape: shown ONLY if Google actually shows its block page
  // ("Couldn't sign you in" / rejected). In the normal case nothing appears —
  // the coherent Chrome identity above should let sign-in proceed in-app.
  // Built with DOM methods only (Google's pages enforce Trusted Types).
  const injectEscape = () => {
    try {
      if (!document.body) return;
      const blocked = /signin\/rejected/i.test(location.pathname) ||
        /(couldn.?t sign you in|browser or app may not be secure)/i.test(document.body.innerText || "");
      const existing = document.getElementById("shwet-open-in-browser");
      if (!blocked) { if (existing) existing.remove(); return; }
      if (existing) return;
      const st = (el, css) => { el.style.cssText = css; return el; };
      const div = (css, text) => { const d = document.createElement("div"); if (css) d.style.cssText = css; if (text != null) d.textContent = text; return d; };
      const wrap = st(document.createElement("div"), "position:fixed;left:0;right:0;bottom:0;z-index:2147483647;display:flex;justify-content:center;padding:14px;pointer-events:none;font-family:'Segoe UI','Nirmala UI',sans-serif");
      wrap.id = "shwet-open-in-browser";
      const card = st(document.createElement("div"), "pointer-events:auto;max-width:520px;width:calc(100% - 28px);background:linear-gradient(160deg,#0b1a2e,#12092a);color:#eaf8ff;border:1px solid rgba(0,242,254,.55);border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.5),0 0 22px rgba(0,242,254,.3);padding:14px 16px");
      card.appendChild(div("font-weight:800;font-size:14px;margin-bottom:5px", "Google ने यहाँ साइन-इन रोक दिया"));
      card.appendChild(div("font-size:12.5px;opacity:.85;line-height:1.5;margin-bottom:11px", "आख़िरी उपाय: इसे अपने असली ब्राउज़र में खोलकर लॉग इन करें।"));
      const btn = st(document.createElement("button"), "width:100%;border:0;cursor:pointer;border-radius:12px;padding:11px 16px;font-weight:800;font-size:13.5px;color:#04121f;background:linear-gradient(180deg,#6fe7ff,#00b4e6);box-shadow:0 4px 12px rgba(0,180,230,.5)");
      btn.id = "shwet-oib-btn";
      btn.type = "button";
      btn.textContent = "🔓 ब्राउज़र में खोलें (Chrome / Edge)";
      btn.addEventListener("click", openDest);
      card.appendChild(btn);
      wrap.appendChild(card);
      document.body.appendChild(wrap);
    } catch { }
  };
  const arm = () => { injectEscape(); setInterval(injectEscape, 1500); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arm); else arm();
}

// Filter-list ad blocking: heavy Ghostery DOM mutation preload is disabled to keep CPU low
// and prevent DOM thrashing across webviews. Fast native network blocker (isAdUrl) and pure CSS
// rules (mm-adblock-styles) protect pages seamlessly with zero CPU overhead.

// Google Security & Bot-Detection Bypass (Protects Google Sign-In on YouTube, YouTube Music, Google Messages, etc.)
// Runs on sign-in pages too now, so window.chrome is present there — part of the
// coherent Google Chrome surface (see the userAgentData override above).
try {
  webFrame.executeJavaScript(
    `(() => {
      try {
        if (navigator.webdriver) {
          const proto = Object.getPrototypeOf(navigator);
          if (proto && 'webdriver' in proto) {
            delete proto.webdriver;
          }
        }
        
        if (!window.chrome) {
          window.chrome = {};
        }
        if (!window.chrome.app) {
          window.chrome.app = {
            isInstalled: false,
            InstallState: { DISABLED: 'disabled', INSTALLED: 'installed', NOT_INSTALLED: 'not_installed' },
            RunningState: { CANNOT_RUN: 'cannot_run', READY_TO_RUN: 'ready_to_run', RUNNING: 'running' },
            getIsInstalled: () => false,
            getDetails: () => null
          };
        }
        if (!window.chrome.runtime) {
          window.chrome.runtime = {
            id: undefined,
            connect: function connect() {
              return {
                disconnect: function() {},
                onDisconnect: { addListener: function() {}, removeListener: function() {} },
                onMessage: { addListener: function() {}, removeListener: function() {} },
                postMessage: function() {}
              };
            },
            sendMessage: function sendMessage() {},
            getManifest: function getManifest() {
              return { manifest_version: 3, name: "Google Chrome", version: "${process.versions.chrome}" };
            },
            getURL: function getURL(path) {
              return "chrome-extension://invalid/" + (path || "");
            },
            PlatformOs: { MAC: 'mac', WIN: 'win', ANDROID: 'android', CROS: 'cros', LINUX: 'linux', OPENBSD: 'openbsd' },
            PlatformArch: { ARM: 'arm', X86_32: 'x86-32', X86_64: 'x86-64', MIPS: 'mips', MIPS64: 'mips64' },
            PlatformNaclArch: { ARM: 'arm', X86_32: 'x86-32', X86_64: 'x86-64', MIPS: 'mips', MIPS64: 'mips64' },
            OnInstalledReason: { INSTALL: "install", UPDATE: "update", CHROME_UPDATE: "chrome_update", SHARED_MODULE_UPDATE: "shared_module_update" },
            OnRestartRequiredReason: { APP_UPDATE: "app_update", OS_UPDATE: "os_update", PERIODIC: "periodic" },
            RequestUpdateCheckStatus: { THROTTLED: "throttled", NO_UPDATE: "no_update", UPDATE_AVAILABLE: "update_available" }
          };
        }
        if (!window.chrome.loadTimes) {
          window.chrome.loadTimes = function() {
            return {
              requestTime: performance.timeOrigin / 1000,
              startLoadTime: performance.timeOrigin / 1000,
              commitLoadTime: performance.timeOrigin / 1000,
              finishDocumentLoadTime: performance.timeOrigin / 1000,
              finishLoadTime: performance.timeOrigin / 1000,
              firstPaintTime: performance.timeOrigin / 1000,
              firstPaintAfterLoadTime: 0,
              navigationType: 'Other',
              wasFetchedViaSpdy: true,
              wasNpnNegotiated: true,
              npnNegotiatedProtocol: 'h2',
              wasAlternateProtocolAvailable: false,
              connectionInfo: 'h2'
            };
          };
        }
        if (!window.chrome.csi) {
          window.chrome.csi = function() {
            return {
              startE: performance.timeOrigin,
              onloadT: performance.timeOrigin + 100,
              pageT: 100,
              tran: 15
            };
          };
        }

        // (No navigator.userAgentData override: the engine's own brands and
        // version match the User-Agent and the sec-ch-ua headers as they are.)

        if (!navigator.plugins || navigator.plugins.length === 0) {
          const fakePlugins = [
            { name: "PDF Viewer", filename: "internal-pdf-viewer", description: "Portable Document Format" },
            { name: "Chrome PDF Viewer", filename: "internal-pdf-viewer", description: "Portable Document Format" },
            { name: "Chromium PDF Viewer", filename: "internal-pdf-viewer", description: "Portable Document Format" },
            { name: "Microsoft Edge PDF Viewer", filename: "internal-pdf-viewer", description: "Portable Document Format" },
            { name: "WebKit built-in PDF", filename: "internal-pdf-viewer", description: "Portable Document Format" }
          ];
          try {
            Object.defineProperty(navigator, 'plugins', {
              get: () => fakePlugins,
              configurable: true
            });
          } catch (e) {}
        }
      } catch (e) {}
    })();`,
    true
  );
} catch (e) { /* ignore */ }

// No "always visible" shim: background audio (YouTube Music, Spotify,
// JioSaavn, …) keeps playing in a hidden tab on its own, exactly as in a
// Chrome background tab. Pinning document.hidden to false and swallowing
// visibilitychange made every hidden tab keep rendering (GPU/CPU/RAM) and
// broke pages that rely on the event (login/OTP screens, players pausing
// video frames while hidden).

// Built-in DOM Ad Blocker & Instant Video Ad Defuser (YouTube, JioCinema, Hotstar, Web)
try {
  webFrame.executeJavaScript(
    `(() => {
      try {
        const host = (window.location.hostname || '').toLowerCase();
        // Ad blocker DOM mutations only apply to streaming video/music sites
        const isMediaSite = host.includes('youtube.com') || host.includes('youtu.be') || host.includes('jiocinema.com') || host.includes('hotstar.com') || host.includes('wynk.in') || host.includes('gaana.com') || host.includes('hungama.com');
        if (!isMediaSite) return;

        // No player-response ad stripping (deleting adPlacements from
        // ytInitialPlayerResponse / the youtubei player fetch). YouTube answers
        // a pruned response with its anti-adblock enforcement: the player
        // stays black for the length of the removed ad, or refuses to start.
        // Ads are handled below at playback time instead.

        // --- 2. Cosmetic Ad Blocker Styles ---
        function injectAdBlocker() {
          if (document.getElementById('mm-adblock-styles')) return;
          const style = document.createElement('style');
          style.id = 'mm-adblock-styles';
          const selectors = [
            'ins.adsbygoogle',
            'div[id^="google_ads_"]',
            'div[id^="ad-"]',
            'div[id^="ad_"]',
            // Class tokens that START with the ad word (^= or after a space) —
            // a bare *= also hid load-container, head-banner, thread-container…
            'div[class^="ad-container"]',
            'div[class*=" ad-container"]',
            'div[class^="ad-banner"]',
            'div[class*=" ad-banner"]',
            'div[class*="advertisement"]',
            'div[class*="sponsored-post"]',
            'div[data-ad]',
            'div[data-ad-slot]',
            'iframe[src*="doubleclick"]',
            'iframe[src*="googleads"]',
            'iframe[src*="adservice"]',
            'iframe[title*="advertisement"]',
            'iframe[title*="Advertisement"]',
            '[aria-label*="advertisement"]',
            '[aria-label*="Advertisement"]',
            '.ad-slot',
            '.ad-banner',
            '.adsbygoogle',
            '.trc_related_container',
            '.trc_rbox_div',
            '.OUTBRAIN',
            '[data-widget-id*="taboola"]',
            'div[class^="floating-ad"]',
            'div[class*=" floating-ad"]',
            'div[class^="sticky-ad"]',
            'div[class*=" sticky-ad"]',
            'div[id^="sticky-ad"]',
            'article:has([data-testid="placementTracking"])',
            '[data-testid="placementTracking"]',
            'ytd-ad-slot-renderer',
            'ytd-in-feed-ad-layout-renderer',
            'ytd-banner-promo-renderer',
            '#masthead-ad',
            '.ytd-action-companion-ad-renderer',
            '#player-ads',
            '.ytp-ad-overlay-container',
            '.ytp-ad-message-container',
            'ytd-statement-banner-renderer',
            'ytd-ad-hover-text-button-renderer',
            '.ytp-suggested-action-badge',
            'tp-yt-paper-dialog:has(ytd-enforcement-message-view-model)',
            'ytd-enforcement-message-view-model',
            '[class*="sponsored_ad"]',
            '[id*="sponsored_ad"]'
          ];
          style.textContent = selectors.join(', ') + ' { display: none !important; visibility: hidden !important; height: 0 !important; max-height: 0 !important; pointer-events: none !important; }';
          (document.head || document.documentElement).appendChild(style);
        }

        // --- 3. Instant Video Ad Skipper (YouTube, JioCinema, Hotstar, Web) ---
        // Ad state of the one YouTube <video>, so it can be put back exactly as
        // it was once the ad is over.
        let __mmAdVideo = null;
        let __mmAdSavedMuted = false;
        function instantSkipAds() {
          // A. YouTube: #movie_player
          //
          // Only the player's own ad-showing/ad-interrupting class means "an ad
          // is playing right now". The old check also matched '.video-ads',
          // an (empty) container that EVERY YouTube player always has — so
          // every normal video was treated as an ad: muted, run at 16x and
          // seeked to its end. That was the black/blank YouTube player.
          // It also never undid the mute/speed afterwards, and seeking to the
          // end skips the real video when the ad is stitched into the same
          // stream, so neither is done any more.
          try {
            const moviePlayer = document.getElementById('movie_player');
            if (moviePlayer) {
              const video = moviePlayer.querySelector('video.html5-main-video') || moviePlayer.querySelector('video');
              const isAd = moviePlayer.classList.contains('ad-showing') || moviePlayer.classList.contains('ad-interrupting');
              if (isAd && video) {
                if (__mmAdVideo !== video) {
                  __mmAdVideo = video;
                  __mmAdSavedMuted = video.muted;
                }
                video.muted = true;
                try { video.playbackRate = 16.0; } catch (e) {}
              } else if (!isAd) {
                if (__mmAdVideo) {
                  const v = __mmAdVideo;
                  __mmAdVideo = null;
                  try { v.muted = __mmAdSavedMuted; } catch (e) {}
                  try { v.playbackRate = window.__bananaTargetSpeed || 1.0; } catch (e) {}
                }
                if (video && video.playbackRate > 4.0) {
                  try { video.playbackRate = window.__bananaTargetSpeed || 1.0; } catch (e) {}
                }
              }
            }
          } catch (e) {}

          // B. Click ad "Skip" buttons only when an ad is actually active
          if (isAd || document.querySelector('.ytp-ad-player-overlay, [class*="ad-showing"]')) {
            try {
              const skipSelectors = [
                '.ytp-ad-skip-button',
                '.ytp-ad-skip-button-modern',
                '.ytp-skip-ad-button',
                '.ytp-ad-overlay-close-button',
                'button.ytp-ad-skip-button-text',
                '.ytp-ad-skip-button-slot',
                '.video-ad-skip-button',
                '.ad-skip-button'
              ];
              for (let i = 0; i < skipSelectors.length; i++) {
                const btns = document.querySelectorAll(skipSelectors[i]);
                for (let j = 0; j < btns.length; j++) {
                  btns[j].click();
                }
              }
            } catch (e) {}
          }

          // C. YouTube Term Warning Dismissal
          try {
            const dismissBtn = document.querySelector('ytd-enforcement-message-view-model #dismiss-button, tp-yt-paper-dialog #dismiss-button');
            if (dismissBtn) {
              dismissBtn.click();
              const v = document.querySelector('video');
              if (v && v.paused) v.play();
            }
          } catch (e) {}
        }

        // Anti-Popunder / Shady Ad window.open guard
        try {
          const _origOpen = window.open;
          window.open = function(url, target, features) {
            if (typeof url === 'string') {
              const low = url.toLowerCase();
              if (
                low.includes('popads') ||
                low.includes('popcash') ||
                low.includes('propeller') ||
                low.includes('adsterra') ||
                low.includes('monetag') ||
                low.includes('doubleclick') ||
                low.includes('clickadu') ||
                low.includes('trafficjunky') ||
                low.includes('exoclick')
              ) {
                console.warn('[AdBlock] Blocked popup to ad network:', url);
                return null;
              }
            }
            return _origOpen.apply(this, arguments);
          };
        } catch (e) {}

        // Bind throttled triggers to video elements
        let __lastAdScan = 0;
        const throttledSkipAds = () => {
          const now = Date.now();
          if (now - __lastAdScan < 1500) return;
          __lastAdScan = now;
          instantSkipAds();
        };

        function hookVideos() {
          const vids = document.querySelectorAll('video');
          for (let i = 0; i < vids.length; i++) {
            const v = vids[i];
            if (!v.__mm_hooked) {
              v.__mm_hooked = true;
              v.addEventListener('timeupdate', throttledSkipAds, { passive: true });
              v.addEventListener('play', instantSkipAds, { passive: true });
              v.addEventListener('playing', instantSkipAds, { passive: true });
            }
          }
        }

        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', () => {
            injectAdBlocker();
            hookVideos();
            instantSkipAds();
          });
        } else {
          injectAdBlocker();
          hookVideos();
          instantSkipAds();
        }

        // Coalesce mutation bursts to prevent high CPU loads
        let __mmAdScanTimer = null;
        const scanForAds = () => {
          __mmAdScanTimer = null;
          injectAdBlocker();
          hookVideos();
          instantSkipAds();
        };
        const obs = new MutationObserver(() => {
          if (__mmAdScanTimer) return;
          __mmAdScanTimer = setTimeout(scanForAds, 1500);
        });
        obs.observe(document.documentElement, { childList: true, subtree: true });

        // Lightweight check on YouTube only (throttled to 2500ms)
        if (/youtube\.com/i.test(location.hostname)) {
          setInterval(instantSkipAds, 2500);
        }
      } catch (e) {}
    })();`,
    true
  );
} catch { /* ignore */ }

// --- Banana Cinema Engine (STRICTLY FOR YOUTUBE ONLY) ---
// Watch-page layout lives in a webFrame.insertCSS user stylesheet, not in a
// <style> the page could reject: YouTube ships a nonce-based style-src CSP, so
// an injected <style> element is dropped and the whole cleanup silently fails.
// music.youtube.com is excluded — it is a player app, not the watch page.
//
// This used to carry its own smaller CSS block here, separate from the much
// larger MX-player stylesheet bananaPlayer.js tried to inject as a <style>
// element from inside the page (the exact thing the paragraph above warns
// against) — so the MX overlay, gesture surface, and full layout rules never
// actually painted, only this smaller block did, which is what made the
// YouTube layout look like it was randomly flipping between two different
// designs. bananaPlayerStyles.css is the full, single stylesheet now — both
// this file's own rules and bananaPlayer.js's overlay/layout rules — shipped
// through the one CSP-safe path.
//
// YouTube is a single-page app: the user lands on the home page and reaches a
// video WITHOUT a page load, so gating on location.pathname here (as the last
// edit did) meant the cinema layout never applied in practice. Instead the
// sheet is inserted on every youtube.com page but every rule is nested under
// html.bn-cinema-on, a class bananaPlayer.js sets only while a watch page is
// showing with Cinema mode on. The home page, search and the masthead (Sign in)
// are never touched, and turning Cinema off really turns the layout off.
const IS_YT_WATCH_HOST =
  /(^|\.)youtube\.com$/i.test(location.hostname) && !/^music\./i.test(location.hostname);

function scopeBananaCss(css) {
  // @keyframes cannot be nested inside a style rule; lift them out.
  const keyframes = [];
  const body = css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, (m) => { keyframes.push(m); return ""; });
  return keyframes.join("\n") + "\nhtml.bn-cinema-on {\n" + body + "\n}\n";
}

if (IS_YT_WATCH_HOST) {
  try {
    const fs = require("fs");
    const path = require("path");
    const cssPath = path.join(__dirname, "bananaPlayerStyles.css");
    webFrame.insertCSS(scopeBananaCss(fs.readFileSync(cssPath, "utf8")));
  } catch { /* insertCSS is best-effort */ }
}

try {
  if (IS_YT_WATCH_HOST) {
    const fs = require("fs");
    const path = require("path");
    const bananaScriptPath = path.join(__dirname, "bananaPlayer.js");
    if (fs.existsSync(bananaScriptPath)) {
      // Main world, once (bananaPlayer guards on __bananaPlayerLoaded). The
      // extra <script>-tag copy that used to follow is refused by YouTube's
      // Trusted Types policy anyway.
      webFrame.executeJavaScript(fs.readFileSync(bananaScriptPath, "utf8"), true);
    }
  }
} catch (err) {
  console.warn("[preload-webview] Banana player load error:", err);
}

// shellMain.js is the only place that actually knows which account tab the
// user is looking at right now; push that truth into the guest's page world
// so the autoplay/background-mute guard above has something reliable to read
// instead of document.hidden (permanently spoofed to "visible" by the
// continuous-background-media shim near the top of this file).
try {
  ipcRenderer.on("mm:setTabActive", (_e, active) => {
    try {
      webFrame.executeJavaScript(
        `(() => {
          window.__mmTabActive = ${Boolean(active)};
          window.dispatchEvent(new Event('mm:tabActiveChanged'));
          if (${Boolean(active)} === false) {
            document.querySelectorAll('video, audio').forEach(v => {
              try { if (!v.paused) v.pause(); v.muted = true; } catch (e) {}
            });
          }
        })();`,
        true,
      );
    } catch { }
  });
} catch { /* ignore */ }

// Global IPC listeners for Ribbon Controls (Speed, Dark Reader, Banana Player)
try {
  ipcRenderer.on("mm:setPlaybackRate", (_e, rate) => {
    try {
      const target = Number(rate) || 1.0;
      webFrame.executeJavaScript(`(() => {
        try {
          window.__bananaTargetSpeed = ${target};
          if (window.BananaPlayer && typeof window.BananaPlayer.setSpeed === "function") {
            window.BananaPlayer.setSpeed(${target});
          }
          const vids = document.querySelectorAll("video, audio");
          vids.forEach(v => {
            try { v.playbackRate = ${target}; } catch(e){}
            try { v.defaultPlaybackRate = ${target}; } catch(e){}
          });
          const player = document.getElementById("movie_player");
          if (player && typeof player.setPlaybackRate === "function") {
            player.setPlaybackRate(${target});
          }
        } catch {}
      })();`, true);
    } catch { }
  });

  ipcRenderer.on("mm:toggleBananaPlayer", () => {
    try {
      webFrame.executeJavaScript(`(() => {
        try {
          if (window.BananaPlayer && typeof window.BananaPlayer.toggle === "function") {
            window.BananaPlayer.toggle();
          } else {
            const v = document.querySelector(".html5-main-video, video");
            if (v && window.BananaPlayer) {
              window.BananaPlayer.launch(v);
              if (v.paused) v.play();
            }
          }
        } catch {}
      })();`, true);
    } catch { }
  });

  ipcRenderer.on("mm:toggleDarkReader", (_e, enable) => {
    try {
      // Never apply invert dark filters to sites that already have native dark themes or media players
      if (
        IS_NEWS_HOST ||
        (typeof isNativeDarkHost === "function" && isNativeDarkHost()) ||
        (typeof isPageAlreadyDark === "function" && isPageAlreadyDark())
      ) {
        webFrame.executeJavaScript(`(() => {
          try {
            document.getElementById("mm-dark-reader-style")?.remove();
            document.getElementById("__bloc_dark_toggle_style__")?.remove();
          } catch {}
        })();`, true);
        return;
      }
      webFrame.executeJavaScript(`(() => {
        try {
          let filterEl = document.getElementById("mm-dark-reader-style");
          if (${Boolean(enable)}) {
            if (!filterEl) {
              filterEl = document.createElement("style");
              filterEl.id = "mm-dark-reader-style";
              filterEl.textContent = "html { filter: invert(1) hue-rotate(180deg) !important; background: #121212 !important; } img, video, canvas, svg, picture, [style*='background-image'] { filter: invert(1) hue-rotate(180deg) !important; }";
              (document.head || document.documentElement).appendChild(filterEl);
            }
          } else {
            if (filterEl) filterEl.remove();
          }
        } catch {}
      })();`, true);
    } catch { }
  });
} catch { }


// --- Chrome Web Store In-App Extension Installer ---
if (location.hostname.includes("chromewebstore.google.com")) {
  function getExtIdFromUrl() {
    try {
      const parts = location.pathname.split('/');
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p && p.length === 32 && /^[a-z]+$/i.test(p)) {
          return p.toLowerCase();
        }
      }
      const m = location.href.match(/([a-z]{32})(?:[?&#]|$)/i);
      return m ? m[1].toLowerCase() : null;
    } catch {
      return null;
    }
  }

  function showInstallToast(message, isSuccess = true) {
    let toast = document.getElementById('mm-webstore-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'mm-webstore-toast';
      toast.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:1000000;background:#1e293b;color:#fff;font-family:system-ui,-apple-system,sans-serif;font-size:14px;font-weight:600;padding:12px 24px;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,0.5);border:1px solid rgba(255,255,255,0.1);transition:opacity 0.3s ease;pointer-events:none;';
      document.body.appendChild(toast);
    }
    toast.style.background = isSuccess ? '#15803d' : '#b91c1c';
    toast.textContent = message;
    toast.style.opacity = '1';
    setTimeout(() => { if (toast) toast.style.opacity = '0'; }, 4000);
  }

  async function triggerExtensionInstall(extId) {
    const btn = document.getElementById('mm-webstore-installer-btn');
    if (btn) {
      btn.innerHTML = '<span>⏳ Downloading & Installing...</span>';
      btn.style.pointerEvents = 'none';
    }
    showInstallToast("⏳ Downloading and installing extension into Shwett Plus...", true);

    try {
      const res = await ipcRenderer.invoke("mm:installFromWebStore", extId);
      if (res && res.success) {
        const name = res.name || "Extension";
        showInstallToast("🎉 " + name + " successfully installed and active!", true);
        if (btn) {
          btn.innerHTML = '<span>✅ ' + name + ' Installed!</span>';
          btn.style.background = '#16a34a';
          setTimeout(() => {
            btn.innerHTML = '<span>⚡ Re-install / Update</span>';
            btn.style.background = 'linear-gradient(135deg,#2563eb,#7c3aed)';
            btn.style.pointerEvents = 'auto';
          }, 4000);
        }
      } else {
        const err = (res && res.error) || "Installation failed";
        showInstallToast("❌ " + err, false);
        if (btn) {
          btn.innerHTML = '<span>❌ ' + err + '</span>';
          btn.style.background = '#dc2626';
          setTimeout(() => {
            btn.innerHTML = '<span>⚡ Try Installing Again</span>';
            btn.style.background = 'linear-gradient(135deg,#2563eb,#7c3aed)';
            btn.style.pointerEvents = 'auto';
          }, 4000);
        }
      }
    } catch (err) {
      showInstallToast("❌ Error: " + err.message, false);
      if (btn) {
        btn.innerHTML = '<span>❌ Error</span>';
        btn.style.background = '#dc2626';
        setTimeout(() => {
          btn.innerHTML = '<span>⚡ Try Installing Again</span>';
          btn.style.background = 'linear-gradient(135deg,#2563eb,#7c3aed)';
          btn.style.pointerEvents = 'auto';
        }, 4000);
      }
    }
  }

  function injectWebStoreInstaller() {
    if (document.getElementById('mm-webstore-installer-btn')) return;
    const extId = getExtIdFromUrl();
    if (!extId) return;

    const btn = document.createElement('div');
    btn.id = 'mm-webstore-installer-btn';
    btn.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:999999;background:linear-gradient(135deg,#2563eb,#7c3aed);color:#fff;font-family:system-ui,-apple-system,sans-serif;font-size:15px;font-weight:700;padding:12px 22px;border-radius:9999px;box-shadow:0 10px 30px rgba(0,0,0,0.4);cursor:pointer;display:flex;align-items:center;gap:10px;transition:all 0.2s cubic-bezier(0.34,1.56,0.64,1);border:1px solid rgba(255,255,255,0.25);';
    btn.innerHTML = '<span>⚡ Install into Shwett Plus</span>';
    btn.onmouseenter = () => btn.style.transform = 'scale(1.06)';
    btn.onmouseleave = () => btn.style.transform = 'scale(1)';

    btn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerExtensionInstall(extId);
    };
    document.body.appendChild(btn);
  }

  document.addEventListener('click', (e) => {
    const target = e.target && e.target.closest && (e.target.closest('button') || e.target.closest('[role="button"]'));
    if (target) {
      const text = (target.textContent || '').trim().toLowerCase();
      if (text.includes('add to chrome') || text.includes('install')) {
        const extId = getExtIdFromUrl();
        if (extId) {
          e.preventDefault();
          e.stopPropagation();
          triggerExtensionInstall(extId);
        }
      }
    }
  }, true);

  setInterval(injectWebStoreInstaller, 1000);
}

// NOTE: web-app native notifications are blocked at the PERMISSION level — the
// setPermissionRequestHandler allowlist in shellMain's will-attach-webview. A
// window.Notification stub here would be dead code: this preload runs in the
// isolated world (contextIsolation: true), so the page never sees it.

// ---- Unread parsers (ported from libs/preload.js) ----
function getGmailUnreadCount() {
  let countImportant = 0;
  let countNonImportant = 0;
  // Anchor on the Inbox nav link by href (#inbox) — language-independent and
  // unambiguous. The legacy `.J-Ke.n0` class match + grandparent-wide `.bsU`
  // scan could land on the Drafts/Spam nav counters (which are not unread
  // counts at all), reporting fresh drafts and spam as "new mail".
  const inboxLink =
    document.querySelector('a.J-Ke[href*="#inbox"]') ||
    document.querySelector('.J-Ke.n0');
  if (inboxLink) {
    // Read the badge from the Inbox ROW only (link → span.nU → row div).
    const row = inboxLink.parentNode && inboxLink.parentNode.parentNode;
    const badge = row ? row.querySelector(".bsU") : null;
    const unreadText = (badge && badge.textContent) || "";
    if (unreadText) {
      if (unreadText.includes(":")) {
        const [important, total] = unreadText.split(":").map((s) => parseInt(s.replace(/[^\d]/g, ""), 10));
        countImportant = important;
        countNonImportant = total - important;
      } else {
        countImportant = parseInt(unreadText.replace(/[^\d]/g, ""), 10);
      }
    }
  }
  return (countImportant || 0) + (countNonImportant || 0);
}

function getOutlookUnreadCount() {
  const ignoredFolders = ["junk", "spam", "deleted", "drafts", "trash", "archive", "sent", "nevyžiadaná", "odoslané", "kôš", "koncepty", "scheduled", "naplánované"];
  const isIgnoredFolder = (element) => {
    const folderRow = element.closest('[role="treeitem"]') || element.closest("[data-folder-name]");
    if (folderRow) {
      const folderName = folderRow.getAttribute("data-folder-name") || folderRow.innerText || "";
      return ignoredFolders.some((ig) => folderName.toLowerCase().includes(ig));
    }
    return false;
  };
  const collectCounts = (selector) => {
    let unreadCount = 0;
    const foldersElement = document.querySelector(selector);
    if (foldersElement) {
      const screenReaders = Array.from(foldersElement.querySelectorAll("span.screenReaderOnly")).filter((el) => !el.closest('div[aria-labelledby="favoritesRoot"]') && !isIgnoredFolder(el));
      for (const el of screenReaders) {
        const badge = el.previousElementSibling;
        if (badge && badge.textContent) {
          const num = parseInt(badge.textContent.replace(/[^\d]/g, ""), 10);
          if (!isNaN(num)) unreadCount += num;
        }
      }
    }
    return unreadCount;
  };
  let directUnreadCount = 0;
  if (/\/owa/.test(location.pathname)) {
    const span = document.querySelector("span[title*='Inbox'] + div > span");
    if (span && span.textContent) {
      const num = parseInt(span.textContent.replace(/[^\d]/g, ""), 10);
      if (!isNaN(num)) directUnreadCount = num;
    }
  } else {
    const inboxFolder = document.querySelector('[data-folder-name="inbox"], [title="Inbox"], [aria-label*="Inbox"]');
    if (inboxFolder) {
      const badge = inboxFolder.querySelector('span[class*="unread"], span[class*="badge"]') || inboxFolder.parentElement?.querySelector("span:not(.screenReaderOnly)");
      if (badge && badge.textContent) {
        const num = parseInt(badge.textContent.replace(/[^\d]/g, ""), 10);
        if (!isNaN(num)) directUnreadCount = num;
      }
    }
    if (directUnreadCount === 0) directUnreadCount = collectCounts("div[role=tree]:nth-child(1)");
  }
  return directUnreadCount;
}

function getRoundcubeUnreadCount() {
  const inboxLink = document.querySelector('a[rel="INBOX"] .unreadcount, a[href*="_mbox=INBOX"] .unreadcount');
  if (inboxLink && inboxLink.textContent) {
    const num = parseInt(inboxLink.textContent.replace(/[^\d]/g, ""), 10);
    if (!isNaN(num)) return num;
  }
  const titleMatch = document.title.match(/\((\d+)\)/);
  return titleMatch ? parseInt(titleMatch[1], 10) : 0;
}

function getWhatsAppUnreadCount() {
  const titleMatch = document.title.match(/^\((\d+)\)/);
  if (titleMatch) return parseInt(titleMatch[1], 10);
  if (document.title === "WhatsApp" || !document.title.startsWith("(")) return 0;
  const chatsButton = document.querySelector('button[aria-label*="unread"]');
  const m = chatsButton && (chatsButton.getAttribute("aria-label") || "").match(/(\d+)\s*unread/i);
  return m ? parseInt(m[1], 10) : 0;
}

// Telegram Web A keeps the unread number only in the chat-list badges (the page title never carries it).
// Count the numbers of the UNMUTED chats: muted chats draw a grey badge, unmuted ones a coloured one.
function getTelegramUnreadCount() {
  const fromTitle = genericTitleUnread(document.title);
  if (fromTitle) return fromTitle;
  let total = 0;
  document.querySelectorAll(".chat-badge-transition").forEach((el) => {
    const t = (el.textContent || "").trim();
    if (!/^\d/.test(t)) return;
    const inner = el.firstElementChild || el;
    const m = (getComputedStyle(inner).backgroundColor || "").match(/[\d.]+/g);
    if (!m || m.length < 3) return;
    const [r, g, b] = m.map(Number);
    if (m.length >= 4 && Number(m[3]) < 0.9) return;          // the open chat's translucent badge
    if (Math.max(r, g, b) - Math.min(r, g, b) < 40) return;   // grey = muted chat
    const k = /k$/i.test(t) ? 1000 : 1;
    total += Math.round(parseFloat(t.replace(/[^\d.]/g, "")) * k) || 0;
  });
  return Math.min(total, 99999);
}

const emailParsers = {
  "mail.google.com": getGmailUnreadCount,
  "outlook.live.com": getOutlookUnreadCount,
  "outlook.office.com": getOutlookUnreadCount,
  "outlook.office365.com": getOutlookUnreadCount,
  "hotmail.com": getOutlookUnreadCount,
  "webmail.getbloc.app": getRoundcubeUnreadCount,
  "web.whatsapp.com": getWhatsAppUnreadCount,
  "web.telegram.org": getTelegramUnreadCount,
  "discord.com": () => genericTitleUnread(document.title),
  "app.slack.com": () => genericTitleUnread(document.title),
  "teams.live.com": () => genericTitleUnread(document.title),
  "teams.microsoft.com": () => genericTitleUnread(document.title),
  "messenger.com": () => genericTitleUnread(document.title),
  "messages.google.com": () => genericTitleUnread(document.title),
  "snapchat.com": () => genericTitleUnread(document.title),
  "facebook.com": () => genericTitleUnread(document.title),
  "web.wechat.com": () => genericTitleUnread(document.title),
};

function parserForHost() {
  const host = location.hostname;
  for (const key of Object.keys(emailParsers)) {
    if (host.includes(key)) return emailParsers[key];
  }
  return null;
}

let lastCount = -1;
function reportUnread() {
  const parser = parserForHost();
  if (!parser) return;
  let count = 0;
  try {
    count = parser() || 0;
  } catch {
    count = 0;
  }
  if (count === lastCount) return;
  lastCount = count;
  ipcRenderer.send("unreadEmail", { id: ACCOUNT_ID, url: location.href, unreadEmailCount: count });
}

// ---- Gmail profile avatar (thumbnail) — ported from Mail X -----------------
// Scrape the signed-in account's profile picture, upscaled to 128px square.
function upscaleAvatar(src) {
  if (!src || !/^https?:\/\//.test(src)) return null;
  // Normalize any Google size suffix ("=s40-c", "=s40-p", "=w40-h40-no", …) to a
  // crisp 128px square; leave path-form URLs untouched.
  return src.replace(/=[sw]\d+(-h\d+)?(-[a-z]+)*$/i, "=s128-c");
}

// Gmail periodically rewrites the OneGoogle account button markup — that broke
// the old fixed-selector scrape (in every app that used it). So: try the known
// selectors first, then fall back to a POSITION heuristic — the account avatar is
// a googleusercontent image sitting in the top-right corner (which also tells it
// apart from sender avatars down in the message list). Handles <img> and CSS
// background-image variants.
function gmailAvatar() {
  const known = [
    'a[href*="SignOutOptions"] img',
    'a[aria-label*="Google Account"] img',
    '[aria-label*="Google Account"] img',
    'header img[src*="googleusercontent"]',
    "[data-ogsr-up] img",
  ];
  for (const sel of known) {
    let img = null;
    try { img = document.querySelector(sel); } catch { img = null; }
    const src = (img && (img.currentSrc || img.src)) || "";
    if (/googleusercontent/.test(src)) return upscaleAvatar(src);
  }

  const vw = window.innerWidth || 1200;
  let best = null, bestScore = Infinity;

  // <img> in the top-right, avatar-sized.
  for (const im of document.images) {
    const src = im.currentSrc || im.src || "";
    if (!/googleusercontent\.com/.test(src)) continue;
    const r = im.getBoundingClientRect();
    if (r.width < 16 || r.width > 64) continue;   // avatar-sized
    if (r.top < 0 || r.top > 96) continue;         // top bar only
    if (vw - r.right > 340) continue;              // near the right edge
    const score = (vw - r.right) + r.top;          // closest to the top-right corner wins
    if (score < bestScore) { bestScore = score; best = src; }
  }

  // Some OneGoogle variants paint the avatar as a background-image on the button.
  if (!best) {
    let candidates = [];
    try { candidates = Array.from(document.querySelectorAll('[aria-label*="Account" i], [aria-label*="účet" i]')); } catch { candidates = []; }
    for (const el of candidates) {
      const nodes = [el, ...el.querySelectorAll("*")];
      for (const n of nodes) {
        const bg = getComputedStyle(n).backgroundImage || "";
        const m = /url\(["']?(https?:\/\/[^"')]+googleusercontent[^"')]+)["']?\)/.exec(bg);
        if (m) { best = m[1]; break; }
      }
      if (best) break;
    }
  }

  return best ? upscaleAvatar(best) : null;
}
// ---- Signed-in mailbox address detection (best effort, per provider). The
// shell shows it in the switcher and notification identity lines instead of
// the misleading MultiMail-login email. No match → the shell shows nothing.
function gmailAddress() {
  // The account button links to SignOutOptions and carries
  // aria-label/title "Google Account: Name (email@host)" — stable for years.
  const a = document.querySelector('a[href*="SignOutOptions"]');
  const label = (a && (a.getAttribute("aria-label") || a.getAttribute("title"))) || "";
  const m = label.match(/\(([^()\s]+@[^()\s]+)\)/);
  return m ? m[1] : null;
}

function outlookAddress() {
  const el = document.getElementById("mectrl_currentAccount_secondary");
  const txt = el && el.textContent && el.textContent.trim();
  if (txt && txt.includes("@")) return txt;
  const btn = document.querySelector('[id^="mectrl"][aria-label*="@"], [id^="meInitials"][aria-label*="@"]');
  const label = (btn && btn.getAttribute("aria-label")) || "";
  const m = label.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/);
  return m ? m[0] : null;
}

function roundcubeAddress() {
  const el = document.querySelector(".username");
  const txt = el && el.textContent && el.textContent.trim();
  return txt && txt.includes("@") ? txt : null;
}

function detectAddress() {
  const h = location.hostname;
  try {
    if (h.includes("mail.google.com")) return gmailAddress();
    if (h.includes("outlook.") || h.includes("hotmail.com") || h.includes("office.com")) return outlookAddress();
    if (h.includes("webmail.getbloc.app")) return roundcubeAddress();
  } catch { /* best effort */ }
  return null;
}

let lastAddress = null;
function reportAddress() {
  const email = detectAddress();
  if (email && email !== lastAddress) {
    lastAddress = email;
    try { ipcRenderer.sendToHost("mm:address", { id: ACCOUNT_ID, email }); } catch { /* ignore */ }
  }
}

let lastAvatarUrl = null;
function reportAvatar() {
  if (!location.hostname.includes("mail.google.com")) return;
  let url = null;
  try { url = gmailAvatar(); } catch { url = null; }
  if (url && url !== lastAvatarUrl) {
    lastAvatarUrl = url;
    ipcRenderer.send("mm:avatar", { id: ACCOUNT_ID, url });
  }
}

// ---- Dark mode toggle: exclude native dark and media sites (JioSaavn, YouTube, Spotify, etc.)
const DARK_STYLE_ID = "__bloc_dark_toggle_style__";
const NATIVE_DARK_DOMAINS = [
  // Telegram Web ships its own dark theme but was missing from this list, so
  // the invert(1) dark-reader filter got stacked on top of an already-dark app
  // — that is the reported "Telegram is a black/horror-looking screen". The
  // isPageAlreadyDark() measurement below is meant to catch cases like this,
  // but it samples document.body at injection time, before Telegram's SPA has
  // painted its own background, so it reads as "not dark yet" and the filter
  // goes on anyway. The other messengers here have the same shape.
  "web.telegram.org",
  "telegram.org",
  "messenger.com",
  "messages.google.com",
  "slack.com",
  "teams.microsoft.com",
  "teams.live.com",
  "youtube.com",
  "youtu.be",
  "jiosaavn.com",
  "spotify.com",
  "netflix.com",
  "primevideo.com",
  "hotstar.com",
  "jiocinema.com",
  "music.apple.com",
  "music.youtube.com",
  "music.amazon.in",
  "music.amazon.com",
  "twitch.tv",
  "discord.com",
  "web.whatsapp.com",
  "whatsapp.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "outlook.live.com",
  "outlook.office.com",
  "outlook.office365.com",
  "outlook.com",
  "hotmail.com",
  "office.com"
];

function isNativeDarkHost() {
  const h = location.hostname.toLowerCase();
  return NATIVE_DARK_DOMAINS.some((x) => h.includes(x));
}

// The domain list only covers what we thought of. Inverting a site that is
// already dark produces the washed-out "wrong theme" look (and mangles its
// artwork), so measure the page instead: a dark body means leave it alone.
function isPageAlreadyDark() {
  try {
    const el = document.body || document.documentElement;
    if (!el) return false;
    const m = String(getComputedStyle(el).backgroundColor || "").match(
      /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/,
    );
    if (!m) return false;
    if (m[4] !== undefined && parseFloat(m[4]) < 0.5) return false; // see-through: no verdict
    const lum = (0.2126 * +m[1] + 0.7152 * +m[2] + 0.0722 * +m[3]) / 255;
    return lum < 0.35;
  } catch {
    return false;
  }
}

// Newspapers are always read on their normal light pages: the app's dark
// mode inverted them into white-on-black (hard to read for long articles),
// and a dark OS theme made some (BBC, Guardian…) switch to their own dark
// layout. Neither is applied to these hosts; the main process also pins
// prefers-color-scheme to light for them (see shellMain.js).
const NEWS_HOSTS = /(^|\.)(jagran\.com|bhaskar\.com|amarujala\.com|livehindustan\.com|navbharattimes\.indiatimes\.com|jansatta\.com|patrika\.com|prabhatkhabar\.com|punjabkesari\.in|naidunia\.com|timesofindia\.indiatimes\.com|economictimes\.indiatimes\.com|hindustantimes\.com|thehindu\.com|indianexpress\.com|bbc\.com|bbc\.co\.uk|reuters\.com|theguardian\.com|nytimes\.com|washingtonpost\.com|cnn\.com|aljazeera\.com|ndtv\.com|aajtak\.in|abplive\.com|zeenews\.india\.com|indiatoday\.in)$/i;
const IS_NEWS_HOST = NEWS_HOSTS.test(location.hostname);
if (IS_NEWS_HOST) {
  try { webFrame.insertCSS(":root { color-scheme: light !important; }"); } catch { /* ignore */ }
}

function enableDarkMode() {
  if (IS_NEWS_HOST) { disableDarkMode(); return; }
  // If site is already native dark, NEVER invert it and remove any existing invert filters
  if (isNativeDarkHost() || isPageAlreadyDark()) {
    disableDarkMode();
    return;
  }
  if (document.getElementById(DARK_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = DARK_STYLE_ID;
  style.textContent = "html{filter:invert(1) hue-rotate(180deg)!important;background:#121212!important}img,video,canvas,svg,picture,[style*='background-image']{filter:invert(1) hue-rotate(180deg)!important}";
  document.head.appendChild(style);
}

function disableDarkMode() {
  document.getElementById(DARK_STYLE_ID)?.remove();
  document.getElementById("mm-dark-reader-style")?.remove();
}

ipcRenderer.on("mm:setDarkMode", (_e, on) => (on ? enableDarkMode() : disableDarkMode()));

// Immediately clean up any invert filters on native dark sites
if (isNativeDarkHost()) {
  disableDarkMode();
  window.addEventListener("DOMContentLoaded", disableDarkMode);
}

// ---- Link preview on hover (browser-style URL bar, bottom-left) -----------
// Off by default; toggled from the renderer via mm:setLinkPreview. CSP/Trusted-
// Types safe — element.style + textContent only, no innerHTML.
let __mmLinkBar = null;
let __mmLinkOn = false;
function __mmEnsureLinkBar() {
  if (__mmLinkBar) return __mmLinkBar;
  const bar = document.createElement("div");
  bar.id = "__mm_linkbar";
  // Light source colours: matches a light theme directly, and the app's
  // dark-mode invert filter flips them to a dark bar for the dark theme — so it
  // stays in sync with the theme in both cases.
  Object.assign(bar.style, {
    position: "fixed", left: "0", bottom: "0", zIndex: "2147483647",
    maxWidth: "60vw", padding: "3px 10px", background: "#f4f4f5", color: "#1c1c1e",
    font: "12px/1.4 -apple-system,system-ui,sans-serif", borderTopRightRadius: "6px",
    borderTop: "1px solid #e3e3e6", borderRight: "1px solid #e3e3e6",
    boxShadow: "0 -1px 6px rgba(0,0,0,.08)", whiteSpace: "nowrap", overflow: "hidden",
    textOverflow: "ellipsis", pointerEvents: "none", display: "none",
  });
  (document.body || document.documentElement).appendChild(bar);
  __mmLinkBar = bar;
  return bar;
}
function __mmOnOver(e) {
  if (!__mmLinkOn) return;
  try {
    const a = e.target && e.target.closest && e.target.closest("a[href]");
    const bar = __mmEnsureLinkBar();
    if (a && a.href && !/^javascript:/i.test(a.href)) {
      bar.textContent = a.href;
      bar.style.display = "block";
    } else {
      bar.style.display = "none";
    }
  } catch { /* ignore */ }
}
function __mmSetLinkPreview(on) {
  __mmLinkOn = !!on;
  if (__mmLinkOn) {
    document.addEventListener("mouseover", __mmOnOver, true);
  } else {
    document.removeEventListener("mouseover", __mmOnOver, true);
    if (__mmLinkBar) __mmLinkBar.style.display = "none";
  }
}
ipcRenderer.on("mm:setLinkPreview", (_e, on) => __mmSetLinkPreview(on));

// ---- AI assistant: forward the open thread / selection to the panel ---------
// v2 port of the legacy AI sidebar scraping (libs/preload.js §5–7). Only runs
// while the shell says the feature is active (panel open OR auto-open setting
// on) — pushed via mm:setAiActive — so there is zero overhead by default.
// Instead of going through main we relay to the SHELL renderer with
// sendToHost("mm:ai", …); the shell posts it into the assistant <webview> using
// the same message contract the old main process used (EMAIL_TEXT / SELECTED_TEXT
// / CLEAR_TEXT). Auto-open/close is decided by the shell from the report.
let __mmAiActive = false;
let __mmAiLockUntil = 0;
const __mmAiState = { isThreadOpen: false, lastThreadContent: "", isSelectionActive: false };
function __mmAiSendEmail(text) { try { ipcRenderer.sendToHost("mm:ai", { kind: "email", text }); } catch { /* ignore */ } }
function __mmAiSendClear() { try { ipcRenderer.sendToHost("mm:ai", { kind: "clear" }); } catch { /* ignore */ } }
function __mmAiSendSelected(text) { try { ipcRenderer.sendToHost("mm:ai", { kind: "selected", text }); } catch { /* ignore */ } }

function __mmExtractGmail(element) {
  if (!element) return "";
  const cloned = element.cloneNode(true);
  [".gmail_quote", ".gmail_extra", '[data-smartmail="gmail_signature"]', ".moz-cite-prefix", "blockquote"]
    .forEach((sel) => cloned.querySelectorAll(sel).forEach((el) => el.remove()));
  return (cloned.textContent || "")
    .replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "")
    .replace(/On .* wrote:/g, "").replace(/From:.*$/gm, "").replace(/To:.*$/gm, "")
    .replace(/Subject:.*$/gm, "").replace(/Date:.*$/gm, "").trim();
}
function __mmDetectGmail() {
  const main = document.querySelector('[role="main"]');
  const close = () => { if (__mmAiState.isThreadOpen) __mmAiSendClear(); __mmAiState.isThreadOpen = false; __mmAiState.lastThreadContent = ""; };
  if (!main || main.offsetParent === null) return close();
  const msgs = main.querySelectorAll("[data-message-id]");
  if (!msgs.length) return close();
  const body = msgs[msgs.length - 1].querySelector(".a3s.aiL");
  if (!body) return close();
  const content = __mmExtractGmail(body);
  if (content && content.length > 30) {
    if (content !== __mmAiState.lastThreadContent) __mmAiSendEmail(content);
    __mmAiState.isThreadOpen = true;
    __mmAiState.lastThreadContent = content;
  } else close();
}
function __mmDetectOutlook() {
  const close = () => { if (__mmAiState.isThreadOpen) __mmAiSendClear(); __mmAiState.isThreadOpen = false; __mmAiState.lastThreadContent = ""; };
  try {
    const body = document.querySelector('div.allowTextSelection[id^="UniqueMessageBody"]');
    if (body && body.offsetParent !== null) {
      const text = (body.innerText || "").trim();
      if (text && text.length > 20) {
        if (text !== __mmAiState.lastThreadContent) __mmAiSendEmail(text);
        __mmAiState.isThreadOpen = true;
        __mmAiState.lastThreadContent = text;
        return;
      }
    }
    close();
  } catch { close(); }
}
function __mmDetectThread() {
  if (!__mmAiActive) return;
  if (__mmAiLockUntil && Date.now() < __mmAiLockUntil) return;
  if (__mmAiState.isSelectionActive) return;
  const host = location.hostname;
  if (host.includes("mail.google.com")) __mmDetectGmail();
  else if (host.includes("outlook.") || host.includes("hotmail.com") || host.includes("live.com")) __mmDetectOutlook();
}
// Only poll while the AI panel is actually active. This preload runs in EVERY
// account guest, so an unconditional 500ms timer meant ~18 renderers being
// woken twice a second each to immediately return at the `!__mmAiActive`
// guard — enough to keep every background renderer out of Chromium's idle
// throttling for the whole session, for no work.
let __mmAiPollTimer = null;
function __mmSetAiPolling(on) {
  if (on && !__mmAiPollTimer) {
    __mmAiPollTimer = setInterval(__mmDetectThread, 500);
  } else if (!on && __mmAiPollTimer) {
    clearInterval(__mmAiPollTimer);
    __mmAiPollTimer = null;
  }
}
document.addEventListener("selectionchange", () => {
  if (!__mmAiActive) return;
  const selection = window.getSelection();
  if ((!selection || selection.isCollapsed) && __mmAiState.isSelectionActive) {
    __mmAiState.isSelectionActive = false;
    __mmAiLockUntil = Date.now() + 100;
    if (__mmAiState.isThreadOpen && __mmAiState.lastThreadContent) __mmAiSendEmail(__mmAiState.lastThreadContent);
    else __mmDetectThread();
  } else if (selection && !selection.isCollapsed) {
    __mmAiState.isSelectionActive = true;
    const text = selection.toString().trim();
    if (text.length > 0) __mmAiSendSelected(text);
  }
});
ipcRenderer.on("mm:setAiActive", (_e, on) => {
  __mmAiActive = !!on;
  __mmSetAiPolling(__mmAiActive);
  if (__mmAiActive) __mmDetectThread();
  else { __mmAiState.isThreadOpen = false; __mmAiState.lastThreadContent = ""; __mmAiState.isSelectionActive = false; }
});

// A left-click inside the mail webview must dismiss the shell's custom context
// menu — but the shell (a different process) can't see clicks in the guest, so
// forward them. Right-clicks are left alone (they open a new menu).
document.addEventListener("mousedown", (e) => {
  if (e.button === 0) { try { ipcRenderer.send("mm:webviewInput"); } catch { /* ignore */ } }
}, true);

// ---- Lifecycle: parse on load, then observe DOM + title + poll fallback ----
let debounce = null;
const reportAll = () => { reportUnread(); reportAvatar(); reportAddress(); };
const scheduleReport = () => {
  clearTimeout(debounce);
  debounce = setTimeout(reportAll, 500);
};

// The body observer fires on EVERY DOM mutation (debounced) — fine for the one
// visible account, expensive for N-1 hidden ones: chat pages (WhatsApp, FB,
// Discord) mutate continuously (typing dots, presence), so hidden guests used
// to burn CPU scanning a page nobody sees. The shell tells each guest whether
// it is the visible account (mm:guestVisible, from the account switcher; CSS
// visibility:hidden does not flip the guest's own visibilityState, hence the
// explicit signal). Hidden guests pause the body observer and stay fresh via
// the title observer (all major services mirror unread into <title>) + the
// 30 s poll. Default is OBSERVING, so a shell that never sends the signal
// gets the old behavior unchanged.
let __mmBodyObserver = null;
function __mmStartBodyObserver() {
  if (__mmBodyObserver || !document.body) return;
  try {
    __mmBodyObserver = new MutationObserver(scheduleReport);
    __mmBodyObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  } catch { __mmBodyObserver = null; }
}
function __mmStopBodyObserver() {
  if (!__mmBodyObserver) return;
  try { __mmBodyObserver.disconnect(); } catch { /* ignore */ }
  __mmBodyObserver = null;
}
ipcRenderer.on("mm:guestVisible", (_e, visible) => {
  if (visible) { __mmStartBodyObserver(); scheduleReport(); }
  else __mmStopBodyObserver();
});

window.addEventListener("DOMContentLoaded", () => {
  reportAll();
  __mmStartBodyObserver();
  try {
    const titleEl = document.querySelector("title");
    if (titleEl) new MutationObserver(scheduleReport).observe(titleEl, { childList: true });
  } catch { }
  setInterval(reportAll, 30_000);
});

// ---- Screenshot Studio: mock-inbox rewrite (mm:demoInbox) -------------------
// Rewrites the VISIBLE Gmail thread-list rows with the demo dataset (sender /
// subject / snippet / time / unread) for Store screenshots. Pure DOM surgery in
// this guest page — nothing is sent anywhere and a reload restores the real
// inbox. Selectors are Gmail's long-stable list classes (tr.zA etc.); they only
// need to hold on screenshot day, and they live in this one block.
function __mmDemoInbox(threads) {
  try {
    if (!Array.isArray(threads) || !threads.length) return;
    const rows = Array.from(document.querySelectorAll("tr.zA"));
    rows.forEach((row, i) => {
      const t = threads[i];
      if (!t) { row.style.display = "none"; return; } // hide leftovers → clean shot
      row.style.display = "";
      // Bold/unread vs read row state.
      row.classList.toggle("zE", !!t.unread);
      row.classList.toggle("yO", !t.unread);
      // Sender cell: first participant span gets the demo name, the rest clear.
      const senders = row.querySelectorAll(".yW span");
      if (senders.length) {
        senders.forEach((s, k) => { s.textContent = k === 0 ? t.sender : ""; try { s.removeAttribute("title"); } catch { /* ignore */ } });
      }
      const subj = row.querySelector("span.bog span") || row.querySelector("span.bog");
      if (subj) subj.textContent = t.subject || "";
      const snip = row.querySelector(".y2");
      if (snip) snip.textContent = " — " + (t.snippet || "");
      const date = row.querySelector("td.xW span") || row.querySelector(".xW span");
      if (date) { date.textContent = t.time || ""; try { date.removeAttribute("title"); } catch { /* ignore */ } }
      // Label chips inside the row ("Inbox", user labels with emoji, …) carry
      // personal taxonomy — hide them wholesale for a clean generic shot.
      row.querySelectorAll(".ar").forEach((chip) => { chip.style.display = "none"; });
    });
  } catch { /* Gmail DOM changed — screenshot-day tooling only */ }
}

// Left-nav label rows: rename the user's custom labels (their text nodes hold
// the full name incl. emoji) to the demo names, in order; leftover label rows
// are hidden. System folders (Inbox/Sent/… — non-#label hrefs) are untouched.
function __mmDemoLabels(names) {
  try {
    if (!Array.isArray(names) || !names.length) return;
    const links = Array.from(document.querySelectorAll('a[href*="#label/"]'));
    let i = 0;
    for (const a of links) {
      const row = a.closest(".aim");
      if (i >= names.length) { if (row) row.style.display = "none"; continue; }
      const name = names[i++];
      // The deepest span holds the visible name; fall back to the link itself.
      const target = a.querySelector("span") || a;
      target.textContent = name;
      try { a.setAttribute("aria-label", name); } catch { /* ignore */ }
      if (row) { try { row.setAttribute("data-tooltip", name); } catch { /* ignore */ } }
    }
  } catch { /* ignore */ }
}

// Multi-inbox section headers (user-configured titles above each pane). Gmail
// renders them as small headings in the main region; best-effort rewrite of
// non-system ones — refine selectors on screenshot day if a layout misses.
function __mmDemoSections(names) {
  try {
    if (!Array.isArray(names) || !names.length) return;
    const SYSTEM = new Set(["inbox", "starred", "snoozed", "sent", "drafts", "important", "spam", "trash", "all mail"]);
    const heads = Array.from(document.querySelectorAll('[role="main"] [role="heading"], [role="main"] .qh'));
    let i = 0;
    for (const h of heads) {
      const txt = (h.textContent || "").trim();
      if (!txt || txt.length > 48 || SYSTEM.has(txt.toLowerCase())) continue;
      if (i >= names.length) break;
      h.textContent = names[i++];
    }
  } catch { /* ignore */ }
}

ipcRenderer.on("mm:demoInbox", (_e, payload) => {
  // Back-compat: a bare array is just threads; the object form carries the
  // label / section renames too.
  const p = Array.isArray(payload) ? { threads: payload } : (payload || {});
  __mmDemoInbox(p.threads);
  __mmDemoLabels(p.labels);
  __mmDemoSections(p.sections);
});

// ---- Snippets: in-place text expansion (Mail Launcher v3 feature) -----------
// Type a trigger (e.g. ";thanks") in any editable field → it's replaced by the
// snippet's expansion. The list comes from main (mm:snippets, hub-owned,
// LOCAL-ONLY storage). Placeholders [today]/[tomorrow]/[myName]/[clipboard]
// are resolved by main at expansion time; [cursor] positions the caret here.
let SNIPPETS = [];
let snippetExpanding = false;
ipcRenderer.on("mm:snippets", (_e, list) => { SNIPPETS = Array.isArray(list) ? list : []; });
try { ipcRenderer.send("mm:getSnippets"); } catch { /* ignore */ }

function snippetMatch(before) {
  for (const s of SNIPPETS) {
    const trig = s && s.trigger;
    if (!trig || typeof trig !== "string" || trig.length < 2) continue;
    if (!before.endsWith(trig)) continue;
    // Word boundary: the char before the trigger must be start-of-text or
    // whitespace, so ";sig" doesn't fire inside "css;sig-like" tokens.
    const i = before.length - trig.length;
    const prev = i > 0 ? before[i - 1] : "";
    if (!prev || /\s/.test(prev)) return s;
  }
  return null;
}

async function snippetResolve(s) {
  try {
    const res = await ipcRenderer.invoke("mm:resolveSnippet", { text: s.expansion, accountId: ACCOUNT_ID });
    return typeof res === "string" ? res : String(s.expansion || "");
  } catch {
    return String(s.expansion || "");
  }
}

function snippetUsed(s) {
  try { ipcRenderer.send("mm:snippetUsed", { id: s.id }); } catch { /* ignore */ }
}

async function expandInTextField(el, caretPos, s) {
  const resolved = await snippetResolve(s);
  // Re-verify (user may have kept typing during the async resolve).
  const pos = el.selectionStart;
  const before = el.value.slice(0, pos);
  if (!before.endsWith(s.trigger)) return;
  const cursorIdx = resolved.indexOf("[cursor]");
  const finalText = resolved.split("[cursor]").join("");
  const start = pos - s.trigger.length;
  snippetExpanding = true;
  try {
    el.value = el.value.slice(0, start) + finalText + el.value.slice(pos);
    const caret = start + (cursorIdx >= 0 ? cursorIdx : finalText.length);
    el.setSelectionRange(caret, caret);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  } finally {
    snippetExpanding = false;
  }
  snippetUsed(s);
}

async function expandInEditable(node, offset, s) {
  // Rich editors (Gmail, Outlook, WhatsApp's Lexical) get the trigger replaced
  // by MAIN using real input primitives — Backspace key events + insertText,
  // the same mechanism as the context-menu insert, which works even where
  // programmatic DOM edits are ignored. Usage is reported by main.
  try {
    await ipcRenderer.invoke("mm:expandSnippet", { id: s.id, triggerLength: s.trigger.length, accountId: ACCOUNT_ID });
    // The queued key/insert events arrive as real input events — hold the
    // detection guard until they land so the inserted text can't re-trigger.
    await new Promise((r) => setTimeout(r, 250));
  } catch { /* ignore */ }
}

/** Resolve a collapsed selection to { node: TextNode, offset } — descending
 *  from an element anchor (Lexical/WhatsApp parks the caret on the paragraph
 *  element after re-rendering) to the text node that ends at the caret. */
function editableTextAnchor(sel) {
  if (!sel || !sel.isCollapsed || !sel.anchorNode) return null;
  let node = sel.anchorNode;
  let offset = sel.anchorOffset;
  if (node.nodeType !== Node.TEXT_NODE) {
    // Element anchor: the caret sits after child[offset-1]; use that child's
    // last text node so "before caret" still means "end of that text".
    let child = node.childNodes[offset - 1];
    while (child && child.nodeType !== Node.TEXT_NODE) child = child.lastChild;
    if (!child) return null;
    node = child;
    offset = (node.textContent || "").length;
  }
  return { node, offset };
}

// One expansion in flight at a time — the resolve roundtrip is async and we
// now check from two event sources (input + keyup), which would otherwise
// race into a double insert.
let snippetPending = false;
async function runExpansion(fn) {
  snippetPending = true;
  try { await fn(); } finally { snippetPending = false; }
}

function checkForSnippet(target) {
  if (snippetExpanding || snippetPending || !SNIPPETS.length) return;
  try {
    const t = target;
    if (t && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && /^(text|search|email|url)?$/i.test(t.type || "text")))) {
      const pos = t.selectionStart;
      if (pos == null) return;
      const m = snippetMatch(t.value.slice(0, pos));
      if (m) runExpansion(() => expandInTextField(t, pos, m));
      return;
    }
    const sel = window.getSelection();
    const anchor = editableTextAnchor(sel);
    if (!anchor) return;
    const hostEl = anchor.node.parentElement && anchor.node.parentElement.closest('[contenteditable="true"],[contenteditable=""],[contenteditable="plaintext-only"]');
    if (!hostEl) return;
    const m = snippetMatch((anchor.node.textContent || "").slice(0, anchor.offset));
    if (m) runExpansion(() => expandInEditable(anchor.node, anchor.offset, m));
  } catch { /* never break typing */ }
}

document.addEventListener("input", (e) => checkForSnippet(e.target), true);
// Lexical-style editors (WhatsApp compose) preventDefault typing, so no native
// `input` event fires there — keyup always does. Only printable keys matter
// (a trigger completes on its last typed character).
document.addEventListener("keyup", (e) => {
  if (e.key && e.key.length === 1) checkForSnippet(e.target);
}, true);


