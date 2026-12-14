// preload.js
const { contextBridge, ipcRenderer } = require("electron");
const hasNativeFrameArg = process.argv.find((arg) => arg.startsWith("--hasNativeFrame="));
const hasNativeFrame = hasNativeFrameArg ? hasNativeFrameArg.split("=")[1] === "true" : false;

// Microsoft Store IAP bridge → window.iap.purchase() / queryLicense().
try {
  require("./iap/preload.js").exposeIap(contextBridge, ipcRenderer);
} catch (err) {
  // Non-fatal: renderer's iap.ts falls back to "unsupported".
  console.error("IAP preload expose failed:", err);
}

// ── helper for unique ID
function uuid() {
  try {
    return require("crypto").randomUUID();
  } catch {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
}

// (optional) allowlist of actions for RPC
const ALLOW_RPC = new Set([
  "getOfferNotificationShown",
  "setOfferNotificationShown",
  "isPdflyInstalled",
  "enableDarkMode",
  "disableDarkMode",
  "openDevTools",
  "getHubStateBackup",
  "getCacheSize",
  "clearCache",
  "getWebviewHistory",
  "captureShot",
  "diagTail",
  "sendReport",
]);

// Channel gate for the one-way IPC bridge (send/on). Namespaced app channels
// plus a small fixed set of legacy shell channels; everything else is dropped.
const ALLOW_CHANNEL_EXACT = new Set([
  "eApi", "reInit", "select", "hide-sidebar", "show-sidebar",
]);
function ALLOW_CHANNEL(channel) {
  if (typeof channel !== "string") return false;
  if (ALLOW_CHANNEL_EXACT.has(channel)) return true;
  if (/^(mm:|iap:|modal:)/.test(channel)) return true;
  // eApi response channels are dynamic: "eApi:response:<uuid>"
  if (channel.startsWith("eApi:response:")) return true;
  return false;
}

/**
 * Promise-based RPC: send {requestId, action, payload} to channel
 * and wait for response on `${channel}:response:${requestId}`.
 */
function request(channel, [action, payload], { timeoutMs = 10000 } = {}) {
  if (!ALLOW_RPC.has(action)) {
    return Promise.reject(new Error(`Blocked RPC action: ${action}`));
  }

  const requestId = uuid();
  const responseChannel = `${channel}:response:${requestId}`;

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ipcRenderer.removeAllListeners(responseChannel);
      reject(new Error(`Timeout ${timeoutMs}ms for ${action}`));
    }, timeoutMs);

    ipcRenderer.once(responseChannel, (_evt, msg) => {
      clearTimeout(timer);
      if (msg?.ok) return resolve(msg.result);
      reject(new Error(msg?.error || "Unknown error"));
    });

    ipcRenderer.send(channel, { requestId, action, payload });
  });
}

contextBridge.exposeInMainWorld("electron", {
  // feature flag
  featuresList: {
    aiAssistent: true,
    pdfFileWatcher: true,
    hasNativeFrame,
    hasGlobalNotifications: true,
  },

  // original one-way API — channel-restricted. This preload also runs on the
  // external sign-in pages the main window navigates to during OAuth, so a
  // hostile IdP page must NOT be able to invoke arbitrary privileged channels.
  // Every legitimate app channel is either "eApi", an "mm:"/"iap:"/"modal:"
  // namespace, or one of the fixed shell channels below.
  sendMessage: (channel, args) => { if (ALLOW_CHANNEL(channel)) ipcRenderer.send(channel, args); },
  on: (channel, func) => { if (ALLOW_CHANNEL(channel)) ipcRenderer.on(channel, func); },
  removeListener: (channel, func) => { if (ALLOW_CHANNEL(channel)) ipcRenderer.removeListener(channel, func); },
  removeAllListeners: (channel) => { if (ALLOW_CHANNEL(channel)) ipcRenderer.removeAllListeners(channel); },

  // NEW: promise-based RPC
  request,

  // invoke method for mm: channels
  invoke: (channel, ...args) => {
    if (typeof channel === "string" && (channel.startsWith("mm:") || channel === "eApi")) {
      return ipcRenderer.invoke(channel, ...args);
    }
    return Promise.reject(new Error("Channel not allowed: " + channel));
  },

  // Restore lever (MIGRATION_PLAN.md §6 P1.2): fill ONLY missing localStorage
  // keys from the main-process hub-state.json backup. Non-destructive by
  // design — existing values always win. Returns the number of keys restored.
  restoreLocalStorage: async () => {
    try {
      const backup = await request("eApi", ["getHubStateBackup", {}]);
      if (!backup || !backup.entries) return 0;
      let restored = 0;
      for (const [key, value] of Object.entries(backup.entries)) {
        if (value == null) continue;
        if (localStorage.getItem(key) === null) {
          localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
          restored++;
        }
      }
      return restored;
    } catch (err) {
      console.error("restoreLocalStorage failed:", err);
      return 0;
    }
  },

  enableDarkMode: () => {
    const id = "__bloc_dark_toggle_style__";
    let style = document.getElementById(id);
    if (!style) {
      style = document.createElement("style");
      style.id = id;
      style.type = "text/css";
      style.textContent = `
        html {
          filter: invert(1) hue-rotate(180deg) !important;
          background: #111 !important;
        }
        img, video {
          filter: invert(1) hue-rotate(180deg) !important;
        }
      `;
      document.head.appendChild(style);
    }
  },

  disableDarkMode: () => {
    const id = "__bloc_dark_toggle_style__";
    const style = document.getElementById(id);
    if (style) style.remove();
  },

  // API for settings (preserved)
  setOfferNotificationShown: (shown) => ipcRenderer.send("main:setOfferNotificationShown", shown),
  onOfferNotificationState: (callback) => ipcRenderer.on("main:offerNotificationState", (event, state) => callback(state)),
});

// ---- OAuth escape hatch ----------------------------------------------------
// signInWithOAuth navigates the whole window to accounts.google.com etc., which
// unmounts the app shell (and its titlebar back button) — leaving the user with
// no way back if the login stalls/fails (they'd have to force-quit). This
// preload also runs on those pages, so inject a slim nav bar: Back (→ main goes
// back to the app), a secure-connection indicator, and the domain. CSP/Trusted-
// Types safe — plain DOM + element.style only, no innerHTML.
(function installOAuthNav() {
  const EXTERNAL = /(^|\.)(accounts\.google\.com|login\.microsoftonline\.com|login\.live\.com|appleid\.apple\.com|login\.yahoo\.com|api\.login\.yahoo\.com)$/i;
  // The main window is frameless, so the OS window controls are drawn on top of
  // the page: on macOS the traffic-lights sit top-LEFT (they'd cover ← Back), on
  // Windows the min/max/close sit top-RIGHT. Reserve space on the matching side
  // so nothing overlaps, and make the empty bar a drag region on both.
  const isMac = process.platform === "darwin";
  const isWin = process.platform === "win32";
  const CONTROLS_INSET = "80px"; // width of the native controls cluster + gap
  function build() {
    try {
      if (!EXTERNAL.test(location.hostname)) return;
      if (document.getElementById("__mm_oauthnav")) return;
      const secureConn = location.protocol === "https:";
      const bar = document.createElement("div");
      bar.id = "__mm_oauthnav";
      Object.assign(bar.style, {
        position: "fixed", top: "0", left: "0", right: "0", height: "40px", zIndex: "2147483647",
        background: "#ffffff", borderBottom: "1px solid #e6e6ea", display: "flex", alignItems: "center",
        gap: "10px", boxSizing: "border-box", boxShadow: "0 1px 4px rgba(0,0,0,.06)",
        font: "600 13px -apple-system,system-ui,sans-serif", color: "#17171a",
        // Clear the native controls on the side they live on for this platform.
        paddingLeft: isMac ? CONTROLS_INSET : "12px",
        paddingRight: isWin ? CONTROLS_INSET : "12px",
        // Empty bar area drags the frameless window; interactive bits opt out.
        WebkitAppRegion: "drag",
      });
      const back = document.createElement("button");
      back.textContent = "← Back";
      Object.assign(back.style, { border: "none", background: "#f1f1f4", color: "#17171a", borderRadius: "8px", padding: "5px 12px", cursor: "pointer", font: "600 13px -apple-system,system-ui,sans-serif", WebkitAppRegion: "no-drag" });
      back.addEventListener("click", () => { try { ipcRenderer.send("mm:oauthBack"); } catch (e) { /* ignore */ } });
      const lock = document.createElement("span");
      lock.textContent = secureConn ? "🔒" : "⚠️";
      const secure = document.createElement("span");
      secure.textContent = secureConn ? "Secure connection" : "Not secure";
      secure.style.color = secureConn ? "#17924a" : "#c4761c";
      const dom = document.createElement("span");
      dom.textContent = location.hostname;
      Object.assign(dom.style, { color: "#8b8b93", fontWeight: "400", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
      bar.appendChild(back); bar.appendChild(lock); bar.appendChild(secure); bar.appendChild(dom);
      (document.body || document.documentElement).appendChild(bar);
    } catch (e) { /* ignore */ }
  }
  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", build);
  else build();
  setTimeout(build, 400);
  setTimeout(build, 1200);
})();

// ---- Fix: fullscreen window shows black around the video -------------------
// shellMain.js's handleEnterFullScreen only adds a "full-screen" class to
// <body> on enter-html-full-screen — but no stylesheet anywhere in this app
// actually has a rule for that class. Electron still takes the native window
// fullscreen (that part is automatic), so the window grows to fill the
// monitor while the <webview> inside stays at its original small size/
// position — everything outside that old rectangle is just the window's own
// (dark) background. Give that class real meaning: make the active webview
// fill the viewport and hide the surrounding chrome while it's set.
(function fixFullscreenBlackWindow() {
  const style = document.createElement("style");
  style.id = "__mm_fullscreen_fix__";
  style.textContent = `
    body.full-screen webview:not([style*="display:none"]):not([style*="display: none"]) {
      position: fixed !important;
      top: 0 !important; left: 0 !important;
      width: 100vw !important; height: 100vh !important;
      z-index: 2147483000 !important;
    }
    body.full-screen aside, body.full-screen nav,
    body.full-screen .mx-titlebar, body.full-screen [role="navigation"] {
      display: none !important;
    }
  `;
  function inject() {
    if (!document.getElementById("__mm_fullscreen_fix__")) {
      (document.head || document.documentElement).appendChild(style);
    }
  }
  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", inject);
  else inject();
})();

// ---- Fix: video fullscreen renders black -----------------------------------
// Every account tab is a <webview> created by the hub's React bundle via
// document.createElement("webview") with no `allowfullscreen` attribute set.
// Electron's <webview> blocks a guest's own element.requestFullscreen() (the
// call YouTube's fullscreen button makes) unless the host explicitly opts the
// tag in with allowfullscreen — without it, the fullscreen request partially
// goes through (the outer window still gets an enter-html-full-screen event)
// but the guest's video layer never actually gets permission to paint into
// it, which is what shows as a black rectangle instead of the video. Patching
// this from here (a MutationObserver, not a bundle edit) avoids touching the
// minified React file at all.
(function fixWebviewFullscreen() {
  function patch(el) {
    if (el.tagName === "WEBVIEW" && !el.hasAttribute("allowfullscreen")) {
      el.setAttribute("allowfullscreen", "true");
    }
  }
  function scan(root) {
    try {
      if (root.querySelectorAll) root.querySelectorAll("webview").forEach(patch);
    } catch (e) {}
  }
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      m.addedNodes && m.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        patch(n);
        scan(n);
      });
    }
  });
  function start() {
    scan(document);
    try { observer.observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  }
  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", start);
  else start();
})();

// ---- Per-tab close/suspend button -----------------------------------------
// Adds a small "×" to each sidebar account icon that unloads that account's
// webview (freeing its whole Chromium renderer's memory) via mm:closeAccountTab
// — see shellMain.js for what that does. This deliberately does NOT reach into
// the hub's React state (that bundle is owned/actively edited elsewhere): it
// only overlays a button on top of the existing sidebar buttons and matches
// them by visible name against the same account list index.html injects as
// window.__MM_PERMANENT_SERVICES for the install-service merge logic.
// contextIsolation means THIS preload's `window` is a different JS object
// than the page's `window` — a plain `window.X = …` the page sets is not
// visible here, contextBridge is the only crossing point — so that table
// can't be read from here; it's duplicated below instead of relying on it.
// NOTE: could not be visually verified against the live app this session (see
// conversation) — the DOM shape is inferred from the CSS/JS already shipped
// for the sidebar ("aside button"), not confirmed against a running window.
(function installCloseTabButtons() {
  function nameToId() {
    const KNOWN = [
      ["WhatsApp", "1789749895814_6939"],
      ["WhatsApp 2 (Business)", "custom_whatsapp_business"],
      ["Telegram", "1789749944814_4348"],
      ["Google Messages", "1789894361953_2077"],
      ["Instagram", "custom_1789751455148_5596"],
      ["X (Twitter)", "custom_1789751527898_2208"],
      ["Messenger", "custom_messenger_chat"],
      ["Discord", "custom_discord_chat"],
      ["YouTube", "custom_1789751883643_4637"],
      ["YouTube Music", "custom_ytmusic"],
      ["Spotify", "custom_spotify_music"],
      ["Apple Music", "custom_applemusic"],
      ["JioSaavn", "custom_jiosaavn"],
      ["Gaana", "custom_gaana"],
      ["Amazon Music", "custom_amazonmusic"],
      ["SoundCloud", "custom_soundcloud"],
      ["Wynk Music", "custom_wynk"],
      ["Hungama", "custom_hungama"],
    ];
    const map = new Map();
    for (const [name, id] of KNOWN) map.set(name.toLowerCase(), id);
    return map;
  }

  function decorate() {
    try {
      const map = nameToId();
      const buttons = document.querySelectorAll(
        'aside button:not([data-mm-close-added]), nav button:not([data-mm-close-added]), [role="navigation"] button:not([data-mm-close-added])',
      );
      buttons.forEach((btn) => {
        const label = (btn.getAttribute("title") || btn.getAttribute("aria-label") || btn.textContent || "").trim().toLowerCase();
        if (!label) return;
        let accountId = null;
        for (const [name, id] of map.entries()) {
          if (label === name || label.startsWith(name)) { accountId = id; break; }
        }
        btn.setAttribute("data-mm-close-added", "1");
        if (!accountId) return; // unrecognised label: don't guess which account this is

        const closeBtn = document.createElement("span");
        closeBtn.textContent = "×";
        closeBtn.title = "Close this tab (frees memory; click the icon again to reopen)";
        Object.assign(closeBtn.style, {
          position: "absolute", top: "-4px", right: "-4px", width: "16px", height: "16px",
          lineHeight: "15px", textAlign: "center", borderRadius: "50%",
          background: "rgba(0,0,0,0.55)", color: "#fff", fontSize: "12px", fontWeight: "700",
          cursor: "pointer", opacity: "0", transition: "opacity 0.15s ease", zIndex: "2147483000",
        });
        if (getComputedStyle(btn).position === "static") btn.style.position = "relative";
        btn.addEventListener("mouseenter", () => { closeBtn.style.opacity = "1"; });
        btn.addEventListener("mouseleave", () => { closeBtn.style.opacity = "0"; });
        closeBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          e.preventDefault();
          try { ipcRenderer.send("mm:closeAccountTab", accountId); } catch (err) {}
        });
        btn.appendChild(closeBtn);
      });
    } catch (e) { /* never break the sidebar over this */ }
  }

  const observer = new MutationObserver(() => decorate());
  function start() {
    decorate();
    try { observer.observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }
  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", start);
  else start();
  setTimeout(decorate, 1500);
  setTimeout(decorate, 4000);
})();
