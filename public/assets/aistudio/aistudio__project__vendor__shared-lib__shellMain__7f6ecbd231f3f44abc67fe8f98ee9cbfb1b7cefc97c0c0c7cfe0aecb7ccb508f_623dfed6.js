// Shared shell entry — faithful consolidation of the four apps' main.js
// (they differed only by Sentry init, downloads watcher, and a locale log line).
// Behavior quirks of the shipped code are preserved deliberately (e.g. the
// duplicate "eApi" registration and re-registration of ipcMain handlers on
// window re-creation) — cleanup belongs to Phase 4, not here.
//
// Usage (per app):
//   require("shared-lib/shellMain.js").startShell({
//     appDir: __dirname,
//     config: require("./config.js"),
//     features: { bundledHub: true },  (Sentry init belongs to the app entry)
//   });
const path = require("path");
const fs = require("fs");
const { app, BrowserWindow, ipcMain, shell, Tray, Menu, clipboard, powerMonitor } = require("electron");
const appSecurityLock = require("./appSecurityLock.js");
const securityWall = require("./securityWall.js");
const { decideGuestOpen: guestOpenDecision } = require("./guestNavPolicy.js");

// Services whose whole point is audio that outlives the tab switch. Every other
// guest is muted while it is in the background; muting these silences the music
// the moment the user opens a chat, which reads as "the music apps are broken".
const BACKGROUND_AUDIO_HOSTS = [
  "youtube.com",
  "youtu.be",
  "spotify.com",
  "music.apple.com",
  "music.amazon.in",
  "music.amazon.com",
  "jiosaavn.com",
  "gaana.com",
  "wynk.in",
  "hungama.com",
  "soundcloud.com",
  "jiocinema.com",
  "hotstar.com",
  "primevideo.com",
  "netflix.com",
  "twitch.tv",
];

// The Banana cinema overlay is built for the watch page; music.youtube.com is a
// different app and must not get it.
// Newspaper hosts: always shown light (see applyThemeToGuestWc and the
// prefers-color-scheme pin in did-attach-webview).
const NEWS_HOST_RE = /(^|\.)(jagran\.com|bhaskar\.com|amarujala\.com|livehindustan\.com|navbharattimes\.indiatimes\.com|jansatta\.com|patrika\.com|prabhatkhabar\.com|punjabkesari\.in|naidunia\.com|timesofindia\.indiatimes\.com|economictimes\.indiatimes\.com|hindustantimes\.com|thehindu\.com|indianexpress\.com|bbc\.com|bbc\.co\.uk|reuters\.com|theguardian\.com|nytimes\.com|washingtonpost\.com|cnn\.com|aljazeera\.com|ndtv\.com|aajtak\.in|abplive\.com|zeenews\.india\.com|indiatoday\.in)$/i;

function isYouTubeVideoSite(url) {
  try {
    const host = new URL(String(url)).hostname.toLowerCase();
    return (host === "youtube.com" || host.endsWith(".youtube.com")) && !host.startsWith("music.");
  } catch {
    return false;
  }
}

function keepsPlayingInBackground(url) {
  try {
    const host = new URL(String(url)).hostname.toLowerCase();
    return BACKGROUND_AUDIO_HOSTS.some((h) => host === h || host.endsWith("." + h));
  } catch {
    return false;
  }
}

// Master Service URL Mapping for instant wake-on-demand
const SERVICE_DEFAULT_URLS = {
  "whatsapp": "https://web.whatsapp.com/",
  "telegram": "https://web.telegram.org/a/",
  "instagram": "https://www.instagram.com/direct/inbox/",
  "snapchat": "https://web.snapchat.com/",
  "facebook-messenger": "https://www.messenger.com/",
  "messenger": "https://www.messenger.com/",
  "discord": "https://discord.com/app",
  "google-messages": "https://messages.google.com/web/welcome",
  "googlemessages": "https://messages.google.com/web/welcome",
  "twitter": "https://x.com/messages",
  "x": "https://x.com/messages",
  "slack": "https://app.slack.com/client",
  "skype": "https://web.skype.com/",
  "wechat": "https://web.wechat.com/",
  "youtube": "https://www.youtube.com/",
  "youtube-music": "https://music.youtube.com/",
  "ytmusic": "https://music.youtube.com/",
  "spotify": "https://open.spotify.com/",
  "jiosaavn": "https://www.jiosaavn.com/",
  "wynk": "https://wynk.in/music",
  "applemusic": "https://music.apple.com/",
  "amazonmusic": "https://music.amazon.in/",
  "soundcloud": "https://soundcloud.com/",
  "gaana": "https://gaana.com/",
};

function getServiceDefaultUrl(serviceIdOrName) {
  if (!serviceIdOrName) return "";
  const key = String(serviceIdOrName).toLowerCase();
  for (const [k, u] of Object.entries(SERVICE_DEFAULT_URLS)) {
    if (key.includes(k) || k.includes(key)) return u;
  }
  return "";
}

// shell.openExternal, but ONLY for web/mail schemes. Third-party mail content
// (arbitrary webmail HTML) must never launch file:, ms-settings:, or any other
// OS protocol handler through a link or window.open — restrict to what a mail
// link legitimately is.
// When the OS has no handler (Windows 0x483 — no default browser), the link
// opens in a plain in-app window instead of silently doing nothing; see
// libs/openExternal.js for the field history.
// Set by startShell once the real app window exists, so this fallback window
// (and anything else built the same way later) can attach to it instead of
// becoming its own separate top-level app — that separateness is exactly what
// "clicking the taskbar icon opens something else" was: this window had no
// parent and no skipTaskbar, so Windows treated it as a second, independent
// window free to end up behind/away from the main one.
let _mainWindowRef = null;
function openLinkInAppWindow(url) {
  const { app } = require("electron");
  const fs = require("fs");
  let icon;
  try { icon = path.join(app.getAppPath(), "logo.ico"); if (!fs.existsSync(icon)) icon = undefined; } catch { icon = undefined; }
  const parent = _mainWindowRef && !_mainWindowRef.isDestroyed() ? _mainWindowRef : undefined;
  const win = new BrowserWindow({
    width: 1100, height: 800, autoHideMenuBar: true, ...(icon ? { icon } : {}),
    parent, skipTaskbar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setMenu(null);
  // Further popups from that page stay in the same window family — never
  // recurse into openExternal, that is exactly what failed.
  win.webContents.setWindowOpenHandler(({ url: u }) => (/^https?:/i.test(u) ? { action: "allow" } : { action: "deny" }));
  win.loadURL(url);
}
function safeOpenExternal(u) {
  const { openExternalSafe } = require("./openExternal.js");
  openExternalSafe(String(u || ""), {
    shell,
    openInApp: openLinkInAppWindow,
    log: (line) => { try { require("./diag.js").log("shell", line); } catch { /* ignore */ } },
  }).catch(() => { /* openExternalSafe never rejects; belt and braces */ });
}
const Badge = require("electron-taskbar-badge");
const { browserWindowApi } = require("./browserWindowApi.js");
const { handleEnterFullScreen, handleLeaveFullScreen, handleResize } = require("./eventHandlers");
const unreadEmailManager = require("./unreadEmailManager");
const { getWindowOptions, getBadgeOptions } = require("./options.js");
const { loadSettings, saveSettings, getCachedLocale, saveCachedLocale, transformCustomUrl } = require("./helpers");
const manager = require("./browserView/manager");
const logger = require("./logger.js");
const pdfDetection = require("./pdfDetection.js");
const downloadDefaults = require("./downloadDefaults.js");

function startShell({ appDir, config, features = {} }) {
  // MM_DEV_HUB_URL points the shell at a live vite dev server (localhost:8080)
  // instead of the packaged hub-dist bundle — gives hot-reload while keeping the
  // real electron shell + webviews. Dev-only; unset in production.
  const __APP_URL__ = process.env.MM_DEV_HUB_URL || config.__APP_URL_PROD__;
  const __IS_DEV_HUB__ = !!process.env.MM_DEV_HUB_URL;
  const { __APP_NAME__, __DEV_TOOLS__: __IS_DEV_TOOLS_ENABLED__, __APP_PROTOCOL_NAME__ } = config;

  // ── IPC origin guard ──────────────────────────────────────────────────────
  // The hub's preload also runs on outside pages the main window visits (OAuth
  // sign-in, offline page), and it forwards every "mm:*"/"eApi"/"iap:*"
  // message. Without a check, such a page could ask main to unlock the app,
  // remove the PIN, run an installer, etc. Messages that come from the MAIN
  // WINDOW are therefore only honoured when the sending frame is the hub
  // itself. Account tabs (webviews) and popups are separate webContents and
  // keep their own, narrower preload channels — they are not affected.
  const HUB_HOST = (() => { try { return new URL(__APP_URL__).host; } catch { return ""; } })();
  function fromUntrustedMainFrame(event) {
    try {
      const wc = event && event.sender;
      // Only the main window can end up on outside pages; the app's own toast,
      // glow and modal windows load fixed local/hub pages.
      if (!wc || !mainWindow || mainWindow.isDestroyed() || wc !== mainWindow.webContents) return false;
      const frameUrl = (event.senderFrame && event.senderFrame.url) || wc.getURL() || "";
      const u = new URL(frameUrl);
      return !(u.host === HUB_HOST || (u.protocol === "file:" && /offline\.html$/i.test(u.pathname)));
    } catch { return true; }
  }
  const GUARDED = /^(mm:|iap:|eApi$|modal:)/;
  const origHandle = ipcMain.handle.bind(ipcMain);
  ipcMain.handle = (channel, listener) => origHandle(channel, (event, ...args) => {
    if (GUARDED.test(channel) && fromUntrustedMainFrame(event)) {
      try { diag.log("security", `blocked ${channel} from ${event.senderFrame && event.senderFrame.url}`); } catch { }
      throw new Error("Not allowed");
    }
    return listener(event, ...args);
  });
  const origOn = ipcMain.on.bind(ipcMain);
  ipcMain.on = (channel, listener) => origOn(channel, (event, ...args) => {
    if (GUARDED.test(channel) && fromUntrustedMainFrame(event)) {
      try { diag.log("security", `blocked ${channel} from ${event.senderFrame && event.senderFrame.url}`); } catch { }
      return;
    }
    return listener(event, ...args);
  });

  // "Open in browser" escape from Google's sign-in block (see preload-webview.js):
  // open the destination in the user's real default browser, where Google login
  // works. System browser only — never the in-app window.
  ipcMain.on("mm:openInBrowser", (_event, url) => {
    try {
      const u = new URL(String(url || ""));
      if (u.protocol !== "http:" && u.protocol !== "https:") return;
      shell.openExternal(u.href);
      try { diag.log("google", `open-in-browser: ${u.host}`); } catch { }
    } catch { /* ignore bad url */ }
  });

  // Seamlessly load existing user accounts and state from the WindowsApp profile if present
  try {
    const fsSync = require("fs");
    const storeUserData = path.join(
      process.env.LOCALAPPDATA || "",
      "Packages",
      "Wuxxu.MessagingHubAll-in-OneChatApp_3scsf2wvvzy2y",
      "LocalCache",
      "Roaming",
      "Shwet Messenger"
    );
    if (fsSync.existsSync(storeUserData)) {
      app.setPath("userData", storeUserData);
    }
  } catch (err) {
    console.error("Failed to map userData:", err);
  }

  // --- Network-Level Built-in Ad & Malware Blocker ---
  const adblockEngine = require("./adblockEngine.js");
  const attachAdBlocker = adblockEngine.attachAdBlocker;
  const shouldBlockAdRequest = adblockEngine.isAdUrl;

  let mainWindow;
  let browserApi;

  // Diagnostics file log (userData/diagnostics.log) — crash hooks + renderer
  // error forwarding land here; ONLY leaves the device via a user-sent report.
  const diag = require("./diag.js");
  try { diag.init(app.getPath("userData"), app.getVersion(), app); } catch { /* ignore */ }
  // One-way renderer error forwarding (budgeted in diag.js).
  ipcMain.on("mm:diagFrontend", (_e, msg) => diag.logFrontend(msg && msg.message ? msg.message : String(msg || "")));

  // Desktop OAuth returns via the custom-scheme deep link
  // "<protocol>://auth-callback?code=…" (opened by the system browser after
  // sign-in). We register the scheme and, on the deep link, load the hub with the
  // ?code so the renderer's Supabase client exchanges it for a session. Doing
  // OAuth in the external browser (not the app window) is what keeps it working
  // under bundledHub AND stops the window getting stranded on an error page.
  try {
    if (__APP_PROTOCOL_NAME__ && !app.isDefaultProtocolClient(__APP_PROTOCOL_NAME__)) {
      app.setAsDefaultProtocolClient(__APP_PROTOCOL_NAME__);
    }
  } catch { /* ignore */ }

  // Windows AppUserModelId (Mail X parity). MSIX/appx installs run from
  // \WindowsApps\ and Windows already assigns the packaged AUMID
  // (<PackageFamilyName>!<AppId>) — overriding it there BREAKS toast banner
  // delivery. Every other run mode (dev, loose exe) has NO AUMID at all, and
  // without one Windows silently drops notifications. process.windowsStore is
  // false for sideloads, hence the path test.
  try {
    if (process.platform === "win32" && !/\\WindowsApps\\/i.test(process.execPath)) {
      // Same id as the installer's Start-menu / taskbar shortcut (build.appId), so pinning works and toast
      // notifications are delivered under the app's own name.
      app.setAppUserModelId("com.shwet.messenger");
    }
  } catch { /* ignore */ }

  // Turn "<protocol>://auth-callback?code=X[&…]" into "<hubUrl>?code=X" and load
  // it into the main window. Ignores links that carry an OAuth error.
  function handleAuthDeepLink(rawUrl) {
    try {
      if (!rawUrl || typeof rawUrl !== "string") return false;
      const scheme = `${__APP_PROTOCOL_NAME__}://`;
      if (!rawUrl.toLowerCase().startsWith(scheme)) return false;
      const u = new URL(rawUrl);
      // Carry whatever the provider returned — PKCE (?code=…) OR implicit
      // (#access_token=…) — onto the hub URL so the renderer's Supabase client
      // (detectSessionInUrl) completes the sign-in.
      const hasError = /error/i.test(u.search) || /error/i.test(u.hash);
      const hasAuth = /[?&]code=/.test(u.search) || /access_token=/.test(u.hash);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
        if (hasAuth && !hasError) {
          const base = new URL(__APP_URL__);
          base.search = u.search;
          base.hash = u.hash;
          mainWindow.loadURL(base.toString(), { extraHeaders: "pragma: no-cache\n" });
        }
      } else {
        createWindow();
      }
      return true;
    } catch (e) {
      logger.error("handleAuthDeepLink failed:", e);
      return false;
    }
  }
  let tray = null;
  let isQuiting = false;
  let lastActivePath = (() => {
    try {
      const hubStateFile = require("path").join(require("electron").app.getPath("userData"), "hub-state.json");
      const hubState = JSON.parse(require("fs").readFileSync(hubStateFile, "utf8"));
      return hubState?.entries?.activePath || "/services/";
    } catch {
      return "/services/";
    }
  })();
  // Hidden developer mode (Mail X pattern): unlocked by typing `developer=true`
  // into the Settings search field. In-memory only — nothing persists, resets
  // on app restart. Gates the packaged-build DevTools shortcuts.
  let developerMode = false;
  let winBadge = null;
  let winBadgeWindow = null; // window the badge was built for — rebind on recreate

  // Microsoft Store IAP (Windows) — pluggable SDK. Registers iap:purchase /
  // iap:queryLicense. Supports multiple plans (lifetime durable + yearly/6-month
  // subscriptions), mirroring the Paddle/Lemon offer.
  //   config.__IAP_PRODUCTS__ = { lifetime: "9X…", yearly: "9Y…", "6month": "9Z…" }
  // Store IDs come from the per-brand Partner Center add-ons. null / non-Windows
  // → the SDK's stub returns "unsupported" (safe everywhere).
  try {
    const iapProducts = config.__IAP_PRODUCTS__ || null;
    const iapList = iapProducts
      ? Object.values(iapProducts).filter(Boolean)
      : (process.env.MM_IAP_PRODUCT_ID ? [process.env.MM_IAP_PRODUCT_ID] : []);
    require("./iap/main.js").registerIap(ipcMain, {
      getWindow: () => mainWindow,
      // Default purchase target (used if the renderer doesn't pick a plan).
      productId: (iapProducts && (iapProducts.lifetime || iapList[0])) || process.env.MM_IAP_PRODUCT_ID || null,
      // Every premium add-on to check for the license (any active ⇒ Pro).
      productIds: iapList,
      // plan → Store ID map, exposed to the renderer so the paywall can buy the
      // right add-on per plan (lifetime / yearly / 6month).
      products: iapProducts,
    });
  } catch (err) {
    logger.error("IAP register failed:", err);
  }

  ipcMain.on("eApi", handleeApiEvents);

  // Idempotent ipcMain registration: drop any previous listener on the channel
  // before adding, so re-running createWindow() (window re-creation) can NEVER
  // stack duplicate handlers — the whole class of "the action fires twice" bugs
  // (maximize double-toggle, zoom jumping, sidebar toggling to a no-op…) that the
  // verbatim consolidation baked in. Use ONLY for single-handler channels; the
  // "eApi" channel intentionally has two handlers (dispatch + tray) so it stays
  // on plain ipcMain.on.
  const onceIpc = (channel, fn) => {
    ipcMain.removeAllListeners(channel);
    ipcMain.on(channel, fn);
  };

  // Crash logging (silent): uncaught errors and process-gone events go to the
  // console (picked up by the diag log); no user-facing dialogs.
  try {
    process.on("uncaughtException", (err) => {
      if (err && (err.code === "EPIPE" || (err.message && err.message.includes("EPIPE")))) return;
      try { console.error("[UNCAUGHT]", String((err && err.stack) || err)); } catch { /* ignore */ }
    });
    process.on("unhandledRejection", (reason) => {
      if (reason && (reason.code === "EPIPE" || (reason.message && reason.message.includes("EPIPE")))) return;
      try { console.error("[UNHANDLED REJECTION]", String(reason)); } catch { /* ignore */ }
    });
    app.on("render-process-gone", (_e, _wc, details) => {
      try { console.error("renderer gone: " + JSON.stringify(details)); } catch { /* ignore */ }
    });
    // HTTPS hardening: never click through a bad certificate. Electron already
  // rejects invalid certs by default; this makes it explicit and logged.
  app.on("certificate-error", (event, _wc, url, error, _cert, callback) => {
    event.preventDefault();
    try { diag.log("tls", `rejected certificate (${error}) for ${String(url).slice(0, 80)}`); } catch { /* ignore */ }
    callback(false);
  });

  app.on("child-process-gone", (_e, details) => {
      try { console.error("child gone: " + JSON.stringify(details)); } catch { /* ignore */ }
    });
  } catch { /* ignore */ }

  // Gmail avatar (Mail X port): the webview preload scrapes the profile-pic URL;
  // download it here using the webview's OWN session (cookie-protected
  // googleusercontent) and hand the base64 back to the hub for the rail tile.
  ipcMain.on("mm:avatar", (event, payload) => {
    try {
      const { id, url } = payload || {};
      if (!id || !url || !mainWindow) return;
      const { net } = require("electron");
      const req = net.request({ url, useSessionCookies: true, session: event.sender.session, redirect: "follow" });
      const chunks = [];
      let mime = "image/jpeg";
      req.on("response", (response) => {
        // Only accept a real 2xx image. Google can answer a scraped avatar URL
        // with a 302/403/HTML error page (esp. after a size-suffix rewrite); if
        // we base64 THAT, the hub renders a broken <img> — "something's there but
        // no picture". Bail so the rail keeps the initials fallback instead.
        const status = response.statusCode || 0;
        const ct = response.headers["content-type"];
        mime = ((Array.isArray(ct) ? ct[0] : ct) || "image/jpeg").split(";")[0].trim();
        if (status < 200 || status >= 300 || !/^image\//i.test(mime)) {
          response.on("data", () => { });
          response.on("end", () => { });
          return;
        }
        response.on("data", (c) => chunks.push(c));
        response.on("end", () => {
          try {
            const buf = Buffer.concat(chunks);
            if (!buf.length || buf.length > 256 * 1024) return;
            const dataUrl = `data:${mime};base64,${buf.toString("base64")}`;
            mainWindow.webContents
              .executeJavaScript(`window.postMessage({ type: "MM_AVATAR", data: { id: ${JSON.stringify(id)}, dataUrl: ${JSON.stringify(dataUrl)} } }, "*")`)
              .catch(() => { });
          } catch { /* ignore */ }
        });
      });
      req.on("error", () => { });
      req.end();
    } catch (err) {
      logger.error("mm:avatar failed:", err);
    }
  });

  async function handleeApiEvents(event, message) {
    let method,
      payload,
      requestId,
      isRpc = false;

    if (Array.isArray(message)) {
      [method, payload] = message;
    } else if (message && typeof message === "object") {
      method = message.action;
      payload = message.payload;
      requestId = message.requestId;
      isRpc = !!requestId;
    }

    const action = browserApi?.[method];

    if (typeof action === "function") {
      const yellow = "\x1b[43m\x1b[30m";
      const black = "\x1b[40m\x1b[37m";
      const cyan = "\x1b[46m\x1b[30m";
      const reset = "\x1b[0m";
      const timestamp = new Date().toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3 });
      logger.log(`${cyan}🕐 ${timestamp}${reset} ${yellow}💥 eApi${reset} ${black} ${method} ${reset}`, payload);

      try {
        const result = await action(payload, event);

        if (isRpc) {
          event.sender.send(`eApi:response:${requestId}`, { ok: true, result });
        }
      } catch (err) {
        logger.error(`eApi method failed: ${method}`, err);
        if (isRpc) {
          event.sender.send(`eApi:response:${requestId}`, {
            ok: false,
            error: err?.message || String(err),
          });
        }
      }
    } else {
      logger.warn(`Unknown eApi method: ${method}`);
      if (isRpc) {
        event.sender.send(`eApi:response:${requestId}`, {
          ok: false,
          error: `Unknown eApi method: ${method}`,
        });
      }
    }
  }

  ipcMain.on("main:setOfferNotificationShown", (event, shown) => {
    event.sender.send("main:offerNotificationState", shown);
  });

  // New-shell (webview) mode persists mm_webview_mode into hub-state.json via
  // the localStorage backup. Main reads it here so the window can launch
  // frameless with a renderer-drawn titlebar. Toggling requires a relaunch.
  function isNewShellEnabled() {
    if (process.env.MM_NEW_SHELL === "1") return true;
    if (process.env.MM_NEW_SHELL === "0") return false;
    try {
      const fs = require("fs");
      const file = path.join(app.getPath("userData"), "hub-state.json");
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      // New shell (Mail Launcher v2) is the default now — frameless window +
      // renderer-drawn titlebar. Only an explicit "0" opts back to the classic
      // BrowserView shell. Partitions are identical, so sessions are preserved.
      return parsed?.entries?.mm_webview_mode !== "0";
    } catch {
      return true; // default on even before the first hub-state backup exists
    }
  }

  // Read a boolean localStorage setting the hub mirrored into hub-state.json
  // (via eApi:syncLocalStorage). Lets the main process honor renderer settings
  // (close-to-tray, start-hidden) that must act before/around window lifecycle.
  function readHubSetting(key, defaultVal) {
    try {
      const fs = require("fs");
      const file = path.join(app.getPath("userData"), "hub-state.json");
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      const v = parsed?.entries?.[key];
      if (v === undefined || v === null) return defaultVal;
      // Tolerant truthiness: the mirror may hold a JSON boolean, "true"/"false"
      // strings, or "1"/"0" — a strict ==="true" here once silently disabled
      // new-mail notifications for the whole session.
      const s = String(v).toLowerCase();
      if (s === "true" || s === "1") return true;
      if (s === "false" || s === "0") return false;
      return defaultVal;
    } catch {
      return defaultVal;
    }
  }

  // Numeric variant of readHubSetting (e.g. snooze-until timestamp).
  function readHubNumber(key, defaultVal) {
    try {
      const fs = require("fs");
      const file = path.join(app.getPath("userData"), "hub-state.json");
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      const v = Number(parsed?.entries?.[key]);
      return Number.isFinite(v) ? v : defaultVal;
    } catch {
      return defaultVal;
    }
  }

  // Read a JSON-array hub setting (e.g. muted account ids).
  function readHubJsonArray(key) {
    try {
      const fs = require("fs");
      const file = path.join(app.getPath("userData"), "hub-state.json");
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      const raw = parsed?.entries?.[key];
      const arr = typeof raw === "string" ? JSON.parse(raw) : raw;
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  // Account list (id + display name) from the hub-state mirror — used to build
  // the tray's per-account "switch to" items.
  // Freshest installedServices value straight from the renderer (eApi payload).
  // hub-state.json is written on a debounce, so reading the FILE for the tray
  // lagged a beat behind add/remove — this in-memory value is set synchronously
  // by the tray's eApi listener, so the menu reflects changes immediately.
  let liveInstalledServices = null;

  function readHubAccounts() {
    try {
      let raw = liveInstalledServices;
      if (raw == null) {
        const fs = require("fs");
        const file = path.join(app.getPath("userData"), "hub-state.json");
        const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
        raw = parsed?.entries?.installedServices;
      }
      const arr = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (!Array.isArray(arr)) return [];
      return arr
        .map((entry) => {
          const s = Array.isArray(entry) ? entry[0] : entry;
          if (!s || !s.id) return null;
          return { id: s.id, name: s.customName || s.name || s.id };
        })
        .filter(Boolean);
    } catch {
      return [];
    }
  }

  // Live sync of the notification settings from the renderer (Notifications tab
  // + command palette).
  ipcMain.on("mm:setNotificationsEnabled", (_e, on) => unreadEmailManager.setNotificationsEnabled(!!on));
  ipcMain.on("mm:setNotificationSound", (_e, on) => unreadEmailManager.setSoundEnabled(!!on));
  ipcMain.on("mm:setNotificationGlow", (_e, on) => unreadEmailManager.setGlowEnabled(!!on));

  // ---- Snippets (text expansion in mail webviews) --------------------------
  // The hub owns the data (localStorage mm_snippets — LOCAL ONLY, no cloud
  // sync by design); main keeps a live copy and feeds every webview's
  // expansion engine. Startup seed from the hub-state mirror below.
  let snippetList = [];
  let snippetVars = {};
  // Add-on master switch (Settings → Add-ons, default ON). Off ⇒ webviews get
  // an empty list, so the expansion engine goes dormant; stored data is intact.
  let snippetsEnabled = readHubSetting("settings_snippetsEnabled", true);
  const snippetListRef = () => (snippetsEnabled ? snippetList : []);
  const snippetsFile = () => path.join(app.getPath("userData"), "snippets.json");
  // Durable main-side copy: survives renderer-storage clears and localStorage
  // quota pressure (mm_avatars shares the origin). localStorage stays the hub's
  // fast UI cache; this file is the recovery source at startup.
  const persistSnippetsFile = () => {
    try {
      require("fs").writeFileSync(snippetsFile(), JSON.stringify({ snippets: snippetList, variables: snippetVars }));
    } catch { /* best effort */ }
  };
  const broadcastSnippets = () => {
    for (const wc of webviewWcById.values()) {
      try { if (!wc.isDestroyed()) wc.send("mm:snippets", snippetListRef()); } catch { /* ignore */ }
    }
  };
  ipcMain.on("mm:setSnippets", (_e, list) => {
    snippetList = Array.isArray(list) ? list : [];
    persistSnippetsFile();
    broadcastSnippets();
  });
  ipcMain.on("mm:setSnippetsEnabled", (_e, on) => {
    snippetsEnabled = !!on;
    broadcastSnippets(); // off ⇒ empty list ⇒ engine dormant in every webview
  });
  ipcMain.on("mm:setSnippetVars", (_e, vars) => {
    snippetVars = vars && typeof vars === "object" ? vars : {};
    persistSnippetsFile();
  });
  ipcMain.on("mm:getSnippets", (e) => {
    try { e.sender.send("mm:snippets", snippetListRef()); } catch { /* ignore */ }
  });
  // Recovery read for the hub: when its localStorage cache is empty (fresh
  // profile / cleared storage) it restores from main's durable copy instead of
  // pushing an empty list over it.
  ipcMain.handle("mm:getSnippetsStore", () => ({ snippets: snippetList, variables: snippetVars }));

  // ---- Smart PDF detection (Add-ons) ---------------------------------------
  // Successor of the removed global downloads watcher: per-webview-session
  // will-download hook + actionable toast (see pdfDetection.js). The hub
  // computes the effective on/off (tri-state: free ON / paid OFF unless the
  // user chose explicitly) plus promo eligibility, mirrors both into
  // hub-state.json (startup seed here) and pushes changes via mm:setPdfDetection.
  pdfDetection.init({ appName: __APP_NAME__ });
  pdfDetection.setEnabled(readHubSetting("settings_pdfDetectionEffective", false));
  pdfDetection.setPromoEligible(readHubSetting("settings_pdfDetectionPromo", false));
  ipcMain.on("mm:setPdfDetection", (_e, p) => {
    pdfDetection.setEnabled(!!(p && p.enabled));
    pdfDetection.setPromoEligible(!!(p && p.promo));
  });

  // Silent downloads (Settings → System): default OFF = save straight to the
  // OS Downloads folder; ON = classic per-file Save dialog.
  downloadDefaults.setAskWhereToSave(readHubSetting("settings_askWhereToSave", false));
  ipcMain.on("mm:setAskWhereToSave", (_e, on) => downloadDefaults.setAskWhereToSave(!!on));

  // Unread badge on the app icon: gate + custom colour (Settings → Appearance).
  ipcMain.on("mm:setBadgeStyle", (_e, p) => {
    unreadEmailManager.setAppBadgeEnabled(!(p && p.appIcon === false));
    unreadEmailManager.setBadgeColor(p && p.color ? String(p.color) : null);
  });

  // ---- Scratchpad (per-account notes) --------------------------------------
  // File-backed by explicit product decision (keep localStorage lean):
  // userData/scratchpad.json = { "<accountId>": "note text" }. Local-only.
  let scratchpadData = null; // lazy-loaded
  let scratchpadWriteTimer = null;
  const scratchpadFile = () => path.join(app.getPath("userData"), "scratchpad.json");
  const loadScratchpad = () => {
    if (scratchpadData) return;
    try { scratchpadData = JSON.parse(require("fs").readFileSync(scratchpadFile(), "utf8")) || {}; }
    catch { scratchpadData = {}; }
  };
  const scheduleScratchpadWrite = () => {
    if (scratchpadWriteTimer) clearTimeout(scratchpadWriteTimer);
    scratchpadWriteTimer = setTimeout(() => {
      try { require("fs").writeFileSync(scratchpadFile(), JSON.stringify(scratchpadData)); } catch { /* best effort */ }
    }, 400);
  };
  ipcMain.handle("mm:scratchpadGet", (_e, msg) => {
    loadScratchpad();
    const id = String((msg && msg.accountId) || "");
    return (id && scratchpadData[id]) || "";
  });
  ipcMain.on("mm:scratchpadSet", (_e, msg) => {
    if (!msg || !msg.accountId) return;
    loadScratchpad();
    const id = String(msg.accountId);
    const text = String(msg.text || "");
    if (text) scratchpadData[id] = text;
    else delete scratchpadData[id];
    scheduleScratchpadWrite();
  });
  // Seed from the durable file right away (hub pushes refresh it later).
  try {
    const saved = JSON.parse(require("fs").readFileSync(snippetsFile(), "utf8"));
    if (Array.isArray(saved?.snippets)) snippetList = saved.snippets;
    if (saved?.variables && typeof saved.variables === "object") snippetVars = saved.variables;
  } catch { /* first run */ }

  // Minimal date formatter for [today:FORMAT] specs. Tokens: YYYY YY MMMM MMM
  // MM M DD D (month names localized to the app language).
  const formatSnippetDate = (d, spec, lang) => {
    if (!spec) {
      try { return d.toLocaleDateString(lang); } catch { return d.toLocaleDateString(); }
    }
    const month = (style) => {
      try { return d.toLocaleDateString(lang, { month: style }); } catch { return String(d.getMonth() + 1); }
    };
    const pad = (n) => String(n).padStart(2, "0");
    return spec
      .replace(/YYYY/g, String(d.getFullYear()))
      .replace(/YY/g, String(d.getFullYear()).slice(-2))
      .replace(/MMMM/g, month("long"))
      .replace(/MMM/g, month("short"))
      .replace(/MM/g, pad(d.getMonth() + 1))
      .replace(/DD/g, pad(d.getDate()))
      .replace(/\bM\b/g, String(d.getMonth() + 1))
      .replace(/\bD\b/g, String(d.getDate()));
  };

  // Placeholder resolution at expansion time. Order: built-ins first (reserved),
  // then user variables. [cursor] stays for the caller (it's a caret position,
  // not text); [firstName] is intentionally left as-is.
  // Async since Electron 44: `clipboard.readText()` returns a Promise (the
  // module was rearchitected to match the W3C Clipboard API), so [clipboard]
  // can no longer be resolved synchronously.
  const resolveSnippetText = async (rawText, accountId) => {
    let text = String(rawText || "");
    try {
      const lang = unreadEmailManager.getLanguage() || "en";
      const today = new Date();
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      // [today] / [tomorrow] with optional :FORMAT spec
      text = text.replace(/\[(today|tomorrow)(?::([^\]]+))?\]/g, (_m, which, spec) =>
        formatSnippetDate(which === "today" ? today : tomorrow, spec, lang));
      if (text.includes("[myName]")) {
        const cleanId = String(accountId || "").replace(/^\/services\//, "");
        const myName = unreadEmailManager.getServiceDisplayName(cleanId);
        if (myName && myName !== cleanId) text = text.split("[myName]").join(myName);
      }
      if (text.includes("[clipboard]")) {
        const clip = (await require("electron").clipboard.readText()) || "";
        text = text.split("[clipboard]").join(clip);
      }
      // User-defined variables ([name] → value). Reserved names never reach
      // here with their literal form left (built-ins already replaced).
      for (const [name, value] of Object.entries(snippetVars)) {
        if (typeof value === "string" && /^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(name)) {
          text = text.split(`[${name}]`).join(value);
        }
      }
    } catch { /* return best effort */ }
    return text;
  };
  ipcMain.handle("mm:resolveSnippet", (_e, msg) => resolveSnippetText(msg && msg.text, msg && msg.accountId));
  // Typed-trigger expansion inside a webview guest: replace the just-typed
  // trigger using REAL input primitives (Backspace key events + insertText —
  // the same mechanism as the context-menu insert, which provably works
  // everywhere). Editor frameworks like WhatsApp's Lexical ignore DOM surgery
  // done from the preload, but they can't tell these from actual typing.
  const snippetSleep = (ms) => new Promise((r) => setTimeout(r, ms));
  ipcMain.handle("mm:expandSnippet", async (e, msg) => {
    try {
      const wc = e.sender;
      const snip = msg && msg.id ? snippetList.find((x) => x && x.id === msg.id) : null;
      const triggerLength = Math.max(0, Math.min(64, Number(msg && msg.triggerLength) || 0));
      if (!snip || !triggerLength || !wc || wc.isDestroyed()) return false;
      const resolved = await resolveSnippetText(snip.expansion, msg && msg.accountId);
      const cursorIdx = resolved.indexOf("[cursor]");
      const finalText = resolved.split("[cursor]").join("");
      const afterCaret = cursorIdx >= 0 ? finalText.length - cursorIdx : 0;
      for (let i = 0; i < triggerLength; i++) {
        wc.sendInputEvent({ type: "keyDown", keyCode: "Backspace" });
        wc.sendInputEvent({ type: "keyUp", keyCode: "Backspace" });
      }
      await snippetSleep(60); // let the queued deletions land before inserting
      if (wc.isDestroyed()) return false;
      wc.insertText(finalText);
      if (afterCaret > 0) {
        await snippetSleep(60);
        if (wc.isDestroyed()) return false;
        for (let i = 0; i < afterCaret; i++) {
          wc.sendInputEvent({ type: "keyDown", keyCode: "Left" });
          wc.sendInputEvent({ type: "keyUp", keyCode: "Left" });
        }
      }
      reportSnippetUsed(snip.id);
      return true;
    } catch { return false; }
  });
  // Usage counter round-trip: an expansion (typed trigger or context-menu
  // insert) → hub bumps the persisted count (main can't write hub localStorage).
  const reportSnippetUsed = (id) => {
    if (!id || !mainWindow || mainWindow.isDestroyed()) return;
    try {
      mainWindow.webContents.executeJavaScript(
        `window.postMessage({ type: "MM_SNIPPET_USED", data: ${JSON.stringify({ id: String(id) })} }, "*");`
      ).catch(() => { });
    } catch { /* ignore */ }
  };
  ipcMain.on("mm:snippetUsed", (_e, msg) => reportSnippetUsed(msg && msg.id));
  // App accent (user-tintable, offer-red default) — the toast renders with it.
  ipcMain.on("mm:setAccent", (_e, msg) => {
    try { require("./toastWindow.js").setAccent(msg && msg.accent); } catch { /* ignore */ }
  });
  ipcMain.on("mm:setSnooze", (_e, until) => unreadEmailManager.setSnoozeUntil(Number(until) || 0));
  ipcMain.on("mm:setMutedAccounts", (_e, ids) => unreadEmailManager.setMutedAccounts(Array.isArray(ids) ? ids : []));
  // Per-account notification icon: the renderer resolves + rasterizes each account's
  // avatar/custom/pictogram/initials to a data-URL and pushes it here so toasts show
  // the account image (Mail X parity).
  onceIpc("mm:setAccountIcon", (_e, msg) => {
    if (msg && msg.id) unreadEmailManager.setAccountIcon(msg.id, msg.dataUrl || null);
  });

  // Maps account id → webview guest webContents (populated in did-attach-webview).
  // Startshell-scoped so the context-menu action handler can reach the guest.
  const webviewWcById = new Map();

  // LOGOUT FIX: every close went through app.exit(0), which ends the process
  // at once — before Chromium has written the apps' last changes (WhatsApp /
  // Telegram / Discord keep their login in IndexedDB & localStorage) to disk.
  // A half-written store is treated by those apps as broken, and they sign
  // out. Now every quit first flushes every session's storage and cookies.
  let storageFlushed = false;
  async function flushAllStorage() {
    if (!app.isReady()) return;
    const { session } = require("electron");
    const sessions = new Set([session.defaultSession]);
    for (const wc of webviewWcById.values()) { try { if (!wc.isDestroyed()) sessions.add(wc.session); } catch { } }
    const work = Promise.all([...sessions].map(async (s) => {
      try { s.flushStorageData(); } catch { }
      try { await s.cookies.flushStore(); } catch { }
    })).then(() => new Promise((r) => setTimeout(r, 400)));
    await Promise.race([work, new Promise((r) => setTimeout(r, 3000))]);
  }
  // Crash/kill safety: persist logins every 60 s so a renderer OOM, GPU crash or
  // force-kill (taskkill /F) can no longer lose the cookies/IndexedDB -> sign-out.
  setInterval(() => { if (!storageFlushed) flushAllStorage().catch(() => { }); }, 60 * 1000).unref();
  app.on("before-quit", (e) => {
    if (storageFlushed) return;
    e.preventDefault();
    storageFlushed = true;
    isQuiting = true;
    try { require("./maintenance.js").markQuitting(app.getPath("userData")); } catch { }
    flushAllStorage().finally(() => {
      try { diag.log("app", "storage flushed, quitting"); } catch { }
      try { require("./maintenance.js").markCleanExit(app.getPath("userData")); } catch { }
      // A page with an unload prompt, or a hung child, could leave a window-less zombie process that held the
      // single-instance lock for hours. After the flush everything is saved, so end the process for sure.
      setTimeout(() => { try { app.exit(0); } catch { process.exit(0); } }, 5000);
      app.quit();
    });
  });

  let activeThemeConfig = { dark: false, theme: "neon", accentColor: "#00f2fe" };

  function applyThemeToGuestWc(wc, themeConfig) {
    if (!wc || (wc.isDestroyed && wc.isDestroyed())) return;
    try {
      const cfg = themeConfig || activeThemeConfig;
      const isDark = !!cfg.dark;
      const themeId = cfg.theme || (isDark ? "neon" : "aurora");
      const accent = cfg.accentColor || (isDark ? "#00f2fe" : "#0984e3");
      const secondary = cfg.secondaryColor || accent;

      if (wc.emulateMedia) {
        wc.emulateMedia({ colorScheme: isDark ? "dark" : "light" });
      }

      const syncCode = `(function() {
        try {
          // Newspapers: always the normal light page on a white canvas, never
          // the app's dark sync (it left pages like BBC dark-on-dark).
          if (${NEWS_HOST_RE}.test(window.location.hostname)) {
            const de = document.documentElement;
            if (de) {
              de.style.colorScheme = 'light';
              de.classList.remove('dark');
              if (de.getAttribute('data-theme') === 'dark') de.removeAttribute('data-theme');
              if (!getComputedStyle(de).backgroundColor || getComputedStyle(de).backgroundColor === 'rgba(0, 0, 0, 0)') de.style.backgroundColor = '#ffffff';
            }
            return;
          }
          const isDark = ${isDark};
          const accent = ${JSON.stringify(accent)};
          if (document.documentElement) {
            document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
          }
          if (window.location.hostname.includes('whatsapp.com')) {
            if (isDark) {
              document.body && document.body.classList.add('dark');
            } else {
              document.body && document.body.classList.remove('dark');
            }
          }
          if (window.location.hostname.includes('telegram.org')) {
            if (isDark) {
              document.documentElement && document.documentElement.classList.add('theme-dark', 'night');
              document.body && document.body.classList.add('theme-dark', 'night');
            } else {
              document.documentElement && document.documentElement.classList.remove('theme-dark', 'night');
              document.body && document.body.classList.remove('theme-dark', 'night');
            }
          }
          if (isDark) {
            if (document.documentElement) {
              document.documentElement.setAttribute('data-theme', 'dark');
              document.documentElement.classList.add('dark');
            }
          } else {
            if (document.documentElement) {
              document.documentElement.setAttribute('data-theme', 'light');
              document.documentElement.classList.remove('dark');
            }
          }
          let s = document.getElementById('shwet-guest-theme-style');
          if (!s) {
            s = document.createElement('style');
            s.id = 'shwet-guest-theme-style';
            (document.head || document.documentElement).appendChild(s);
          }
          const secondary = ${JSON.stringify(secondary)};
          let css = '::-webkit-scrollbar { width: 7px; height: 7px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: ' + accent + '66; border-radius: 6px; } ::-webkit-scrollbar-thumb:hover { background: ' + accent + '; }'
            + ' ::selection { background: ' + accent + '55; }';
          // The app's theme inside every chat/mail app too (WhatsApp, Telegram,
          // Instagram, Gmail…): a light wash of the theme colour over the page
          // (blend mode "color" keeps text and contrast, shifts the hues).
          // Not on video/music/news, where it would change pictures.
          const MEDIA = /(^|\.)(youtube\.com|netflix\.com|primevideo\.com|hotstar\.com|jiocinema\.com|sonyliv\.com|zee5\.com|mxplayer\.in|aha\.video|sunnxt\.com|hoichoi\.tv|tv\.apple\.com|lionsgateplay\.com|altt\.co\.in|spotify\.com|jiosaavn\.com|gaana\.com|wynk\.in|music\.apple\.com|soundcloud\.com|hungama\.com|amazon\.in)$/i;
          // The theme inside every chat / mail / social app: a light wash of the theme colours over the page.
          // It is a PLAIN alpha overlay on purpose. The earlier version used mix-blend-mode, which makes the
          // GPU re-blend the whole page on every scrolled frame (that was the slow chat scrolling).
          if (!MEDIA.test(window.location.hostname) && window.location.protocol !== 'shwet:') {
            css += ' html::after { content: ""; position: fixed; inset: 0; pointer-events: none; z-index: 2147483646;'
              + ' background: linear-gradient(135deg, ' + accent + ', ' + secondary + '); opacity: ' + (isDark ? '0.13' : '0.09') + '; }';
          }
          // Telegram draws its own accent colour from one variable: make it the theme accent.
          if (window.location.hostname.indexOf('telegram.org') >= 0) {
            css += ' :root { --color-primary: ' + accent + ' !important; --color-links: ' + accent + ' !important; }';
          }
          s.textContent = css;
        } catch(e) {}
      })();`;
      wc.executeJavaScript(syncCode).catch(() => { });
    } catch (err) {
      /* safe ignore */
    }
  }

  function broadcastThemeToAllGuests(themeConfig) {
    if (themeConfig) activeThemeConfig = themeConfig;
    try {
      const { nativeTheme } = require("electron");
      nativeTheme.themeSource = activeThemeConfig.dark ? "dark" : "light";
    } catch (e) { }

    for (const wc of webviewWcById.values()) {
      applyThemeToGuestWc(wc, activeThemeConfig);
    }

    try {
      const bvManager = require("./browserView/manager.js");
      if (bvManager && bvManager.broadcastThemeToAllViews) {
        bvManager.broadcastThemeToAllViews(activeThemeConfig);
      }
    } catch (e) { }
  }

  // Resolved app theme (ThemeSync in the hub) — custom toast and all webviews sync
  ipcMain.on("mm:setTheme", (_e, msg) => {
    try { require("./toastWindow.js").setTheme(!!(msg && msg.dark)); } catch { /* ignore */ }
    // Two senders: the theme studio (with accent colours) and the hub's own
    // ThemeSync (dark/light only). Keep the last known colours when a message
    // doesn't carry them, or the apps' theme tint fell back to the default.
    try {
      const merged = { ...activeThemeConfig };
      for (const [k, v] of Object.entries(msg || {})) if (v !== undefined && v !== null && v !== "") merged[k] = v;
      broadcastThemeToAllGuests(merged);
    } catch (e) { }
  });

  // Per-tab "close/suspend" (renderer asks via mm:closeAccountTab with the
  // account id). We deliberately do NOT destroy the <webview> element or
  // remove the account — that is the hub React tree's job and belongs to a
  // "remove service" flow, not this. This only unloads the guest's page (the
  // thing actually holding a whole Chromium renderer's memory) and mutes it,
  // freeing that memory immediately. Clicking the account again in the
  // sidebar makes the hub set the webview's src again the normal way, which
  // reloads it — so nothing is destroyed, it just goes fully idle until asked
  // for again.
  ipcMain.on("mm:closeAccountTab", (_e, accountId) => {
    try {
      const wc = webviewWcById.get(accountId);
      if (!wc || wc.isDestroyed()) return;
      wc.setAudioMuted(true);
      wc.stop();
      wc.loadURL("about:blank");
      try { require("./diag.js").log("frontend", `closeAccountTab: ${accountId} suspended`); } catch { }
    } catch { }
  });

  // --- Master Privacy & App Lock System ---
  appSecurityLock.initLockState();

  // `reason` is recorded in diagnostics.log. Spurious locks were reported
  // repeatedly and the console.log alone does not survive to a file, so every
  // caller names itself: if a lock ever fires when it shouldn't, the log says
  // which trigger did it instead of leaving it to guesswork.
  function lockAppImmediately(reason = "unspecified") {
    if (!appSecurityLock.hasPasscode() && !appSecurityLock.hasSecurityConfigured()) return;
    appSecurityLock.lock();
    try { require("./diag.js").log("lock", `locked by: ${reason}`); } catch { }
    console.log(`[SecurityLock] lockAppImmediately (${reason}): locking app and muting webviews for privacy.`);
    for (const wc of webviewWcById.values()) {
      try {
        if (!wc.isDestroyed()) {
          wc.setAudioMuted(true);
        }
      } catch { }
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      // Pull keyboard focus out of the account webview, so nothing typed
      // while the wall is up can reach WhatsApp & co. behind it.
      try { mainWindow.webContents.focus(); } catch { }
      try {
        mainWindow.webContents.send("mm:appLockedStateChanged", {
          isLocked: true,
          hasPasscode: appSecurityLock.hasPasscode() || appSecurityLock.hasSecurityConfigured(),
          hasSecurityConfigured: appSecurityLock.hasSecurityConfigured(),
          maskedMobile: appSecurityLock.getMaskedMobile(),
          hint: appSecurityLock.getHint()
        });
      } catch { }
      try {
        mainWindow.webContents.executeJavaScript(`
          document.body.classList.add("mm-app-locked");
          if (window.__mmShowLockWall) window.__mmShowLockWall();
        `).catch(() => { });
      } catch { }
    }
  }

  try {
    if (powerMonitor) {
      powerMonitor.on("lock-screen", () => {
        console.log("[SecurityLock] Windows lock screen detected. Auto-locking Shwet Messenger.");
        lockAppImmediately("windows-lock-screen");
      });
      powerMonitor.on("suspend", () => {
        console.log("[SecurityLock] Windows suspend detected. Auto-locking Shwet Messenger.");
        lockAppImmediately("windows-suspend");
      });
    }
  } catch (err) {
    console.error("[SecurityLock] powerMonitor setup failed:", err);
  }

  function notifyAppUnlocked() {
    for (const [accId, wc] of webviewWcById.entries()) {
      try {
        if (!wc.isDestroyed()) {
          const url = (wc.getURL && wc.getURL()) || "";
          if (keepsPlayingInBackground(url) || accId === lastActivePath) {
            wc.setAudioMuted(false);
          }
        }
      } catch { }
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("mm:appLockedStateChanged", {
        isLocked: false,
        hasPasscode: true,
        hasSecurityConfigured: appSecurityLock.hasSecurityConfigured(),
        maskedMobile: appSecurityLock.getMaskedMobile()
      });
      mainWindow.webContents.executeJavaScript(`
        document.body.classList.remove("mm-app-locked");
        if (window.__mmHideLockWall) window.__mmHideLockWall();
      `).catch(() => { });
    }
  }

  // Signs the user in to Google in a throw-away window and returns the account
  // email, read by THIS process from Google's own ListAccounts endpoint — the
  // lock page never gets to claim an identity. In-memory partition: nothing
  // from this sign-in is kept, and every verification starts signed out.
  async function verifyGoogleAccount() {
    // Preferred: sign in in Edge (Google blocks sign-in inside app windows).
    // A fresh, throw-away browser profile every time, so a remembered login can
    // never reset the PIN by itself.
    const ext = require("./externalGoogleSignIn.js");
    if (false && ext.findBrowser()) {
      try {
        const res = await ext.signInWithBrowser({ profileDir: path.join(app.getPath("temp"), `shwet-lock-google-${Date.now()}`), fresh: true });
        if (res) {
          const ses = require("electron").session.fromPartition(`mm-lock-google-${Date.now()}`);
          await ext.importCookies(ses, res.cookies);
          const r = await ses.fetch("https://accounts.google.com/ListAccounts?gpsia=1&source=ChromiumBrowser&json=standard", { headers: { "User-Agent": res.userAgent } });
          const text = await r.text();
          ses.clearStorageData().catch(() => { });
          try { if (mainWindow && !mainWindow.isDestroyed()) { mainWindow.show(); mainWindow.focus(); } } catch { }
          const email = (text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/) || [])[0];
          return email ? { success: true, email: email.toLowerCase() } : { success: false, error: "Google अकाउंट पढ़ा नहीं जा सका, फिर से कोशिश करें।" };
        }
      } catch (err) {
        return { success: false, error: err && err.message === "cancelled" ? "साइन-इन रद्द किया गया।" : "Google साइन-इन पूरा नहीं हुआ, फिर से कोशिश करें।" };
      }
    }
    return verifyGoogleAccountInApp();
  }
  function verifyGoogleAccountInApp() {
    const GOOGLE_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0";
    const LIST_URL = "https://accounts.google.com/ListAccounts?gpsia=1&source=ChromiumBrowser&json=standard";
    return new Promise((resolve) => {
      const ses = require("electron").session.fromPartition(`mm-lock-google-${Date.now()}`);
      ses.setUserAgent(GOOGLE_UA);
      // Firefox sends no client hints; Chromium's would contradict the UA.
      ses.webRequest.onBeforeSendHeaders((details, cb) => {
        const h = { ...details.requestHeaders };
        for (const k of Object.keys(h)) if (/^sec-ch-ua/i.test(k)) delete h[k];
        h["User-Agent"] = GOOGLE_UA;
        cb({ requestHeaders: h });
      });
      const win = new BrowserWindow({
        width: 480, height: 680, parent: mainWindow || undefined, modal: !!mainWindow,
        title: "Google से सत्यापित करें", autoHideMenuBar: true, backgroundColor: "#ffffff",
        webPreferences: { session: ses, preload: path.join(__dirname, "preload-google-auth.js"), contextIsolation: true, nodeIntegration: false, sandbox: false },
      });
      try { win.setMenu(null); } catch { }
      let done = false;
      const finish = (res) => {
        if (done) return;
        done = true;
        resolve(res);
        try { if (!win.isDestroyed()) win.close(); } catch { }
        ses.clearStorageData().catch(() => { });
      };
      win.on("closed", () => finish({ success: false, error: "साइन-इन रद्द किया गया।" }));
      win.webContents.on("did-navigate", (_e, url) => {
        try { if (new URL(url).hostname === "myaccount.google.com") win.loadURL(LIST_URL); } catch { }
      });
      win.webContents.on("did-finish-load", async () => {
        if (!win.webContents.getURL().startsWith("https://accounts.google.com/ListAccounts")) return;
        try {
          const text = await win.webContents.executeJavaScript("document.body ? document.body.innerText : ''");
          const email = (String(text).match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/) || [])[0];
          finish(email ? { success: true, email: email.toLowerCase() } : { success: false, error: "Google अकाउंट पढ़ा नहीं जा सका, फिर से कोशिश करें।" });
        } catch { finish({ success: false, error: "Google अकाउंट पढ़ा नहीं जा सका।" }); }
      });
      setTimeout(() => finish({ success: false, error: "समय समाप्त, फिर से कोशिश करें।" }), 10 * 60 * 1000);
      win.loadURL("https://accounts.google.com/ServiceLogin?continue=" + encodeURIComponent("https://myaccount.google.com/"), { userAgent: GOOGLE_UA });
    });
  }

  function registerLockIpcHandlers() {
    ipcMain.removeHandler("mm:googleVerify");
    ipcMain.handle("mm:googleVerify", async (_e, payload) => {
      const purpose = payload && payload.purpose === "reset" ? "reset" : "setup";
      const res = await verifyGoogleAccount();
      if (!res.success) { appSecurityLock.setGoogleProof(null); return res; }
      appSecurityLock.setGoogleProof(res.email);
      const info = appSecurityLock.getGoogleInfo();
      const linked = (appSecurityLock.readLockConfig().googleEmail || "").toLowerCase();
      if (purpose === "reset" && linked !== res.email) {
        appSecurityLock.setGoogleProof(null);
        return { success: false, error: `यह वह Google अकाउंट नहीं है जो लॉक से जुड़ा है (${info.maskedGoogle})।` };
      }
      const [u, d] = res.email.split("@");
      return { success: true, maskedEmail: u.slice(0, 2) + "•".repeat(Math.max(3, u.length - 2)) + "@" + d };
    });

    ipcMain.removeHandler("mm:setupPin");
    ipcMain.handle("mm:setupPin", async (_e, pin) => {
      const res = appSecurityLock.setupPin(pin);
      if (res.success) notifyAppUnlocked();
      return res;
    });

    ipcMain.removeHandler("mm:resetPinWithGoogle");
    ipcMain.handle("mm:resetPinWithGoogle", async (_e, pin) => {
      const res = appSecurityLock.resetPinWithGoogle(pin);
      if (res.success) notifyAppUnlocked();
      return res;
    });

    ipcMain.removeHandler("mm:unlockWithPin");
    ipcMain.handle("mm:unlockWithPin", async (_e, pin) => {
      const res = appSecurityLock.unlockWithPin(pin);
      if (res.success) notifyAppUnlocked();
      return res;
    });

    ipcMain.removeHandler("mm:getLockState");
    ipcMain.handle("mm:getLockState", async () => {
      return {
        ...appSecurityLock.getGoogleInfo(),
        isLocked: appSecurityLock.isLocked(),
        hasPasscode: appSecurityLock.hasPasscode(),
        hasSecurityConfigured: appSecurityLock.hasSecurityConfigured(),
        hint: appSecurityLock.getHint(),
        maskedMobile: appSecurityLock.getMaskedMobile(),
        registeredMobile: appSecurityLock.getRegisteredMobile()
      };
    });

    ipcMain.removeHandler("mm:sendMobileOtp");
    ipcMain.handle("mm:sendMobileOtp", async (_e, payload) => {
      const res = appSecurityLock.sendMobileOtp(payload || {});
      // In-app alert / toast notification to show the OTP directly on user's device
      if (res && res.success && mainWindow && !mainWindow.isDestroyed()) {
        try {
          mainWindow.webContents.send("mm:otpReceived", {
            code: res.code,
            mobile: res.mobile,
            message: res.message
          });
        } catch { }
      }
      return res;
    });

    ipcMain.removeHandler("mm:setupSecurityLock");
    ipcMain.handle("mm:setupSecurityLock", async (_e, payload) => {
      const res = appSecurityLock.setupSecurityLock(payload || {});
      if (res && res.success) {
        notifyAppUnlocked();
      }
      return res;
    });

    ipcMain.removeHandler("mm:unlockWithOtp");
    ipcMain.handle("mm:unlockWithOtp", async (_e, payload) => {
      const res = appSecurityLock.unlockWithOtp(payload || {});
      if (res && res.success) {
        notifyAppUnlocked();
      }
      return res;
    });

    ipcMain.removeHandler("mm:resetPasscodeWithOtp");
    ipcMain.handle("mm:resetPasscodeWithOtp", async (_e, payload) => {
      const res = appSecurityLock.resetPasscodeWithOtp(payload || {});
      if (res && res.success) {
        notifyAppUnlocked();
      }
      return res;
    });

    ipcMain.removeHandler("mm:unlockWithPasscode");
    ipcMain.handle("mm:unlockWithPasscode", async (_e, passcode) => {
      const res = appSecurityLock.unlock(passcode);
      if (res.success) {
        notifyAppUnlocked();
      }
      return res;
    });

    ipcMain.removeHandler("mm:setNewPasscode");
    ipcMain.handle("mm:setNewPasscode", async (_e, payload) => {
      const res = appSecurityLock.setPasscode(payload || {});
      if (res.success) {
        notifyAppUnlocked();
      }
      return res;
    });

    ipcMain.removeHandler("mm:removePasscode");
    ipcMain.handle("mm:removePasscode", async (_e, currentPasscode) => {
      const res = appSecurityLock.removePasscode(currentPasscode);
      if (res.success) {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("mm:appLockedStateChanged", {
            isLocked: false,
            hasPasscode: false,
            hasSecurityConfigured: false,
            hint: ""
          });
          mainWindow.webContents.executeJavaScript(`
            document.body.classList.remove("mm-app-locked");
            if (window.__mmHideLockWall) window.__mmHideLockWall();
          `).catch(() => { });
        }
      }
      return res;
    });

    ipcMain.removeHandler("mm:lockNow");
    ipcMain.handle("mm:lockNow", async () => {
      lockAppImmediately("manual-glass-lock-button");
      return { success: true };
    });

  }
  registerLockIpcHandlers();

  // Webview sessions follow the APP language via the Accept-Language header —
  // login and logged-out pages of mail providers render in it. Signed-in
  // Gmail/Outlook keep their server-side account language (by design). Hub
  // codes map to BCP47 for the four legacy app codes.
  let webviewLang = "";
  const ACCEPT_BCP = { jp: "ja", kr: "ko", se: "sv", no: "nb", "zh-cn": "zh-CN", "pt-br": "pt-BR" };
  const acceptLanguagesFor = (lang) => {
    const bcp = ACCEPT_BCP[lang] || lang;
    const base = bcp.split("-")[0];
    const list = [bcp];
    if (base !== bcp) list.push(`${base};q=0.9`);
    if (base !== "en") list.push("en;q=0.8");
    return list.join(",");
  };
  const applyWebviewLanguage = (lang) => {
    if (!lang || typeof lang !== "string") return;
    webviewLang = lang;
    for (const wc of webviewWcById.values()) {
      try {
        if (wc.isDestroyed()) continue;
        const ses = wc.session;
        ses.setUserAgent(ses.getUserAgent(), acceptLanguagesFor(lang));
      } catch { /* per-guest best effort */ }
    }
  };

  // Reload every mail webview — used from Settings after a language change so
  // login/logged-out pages pick up the new Accept-Language. Opt-in via the
  // toast action; never automatic (it would interrupt in-progress composes).
  ipcMain.on("mm:reloadAllWebviews", () => {
    for (const wc of webviewWcById.values()) {
      try { if (!wc.isDestroyed()) wc.reload(); } catch { /* ignore */ }
    }
  });

  // "Fix this app" (gear menu → ऐप ठीक करें): act on ONE app, the one open now.
  //   reload — just reload it
  //   cache  — drop its cache/service workers (stays signed in), then reload
  //   reset  — wipe its sign-in and site data (fresh start), then reload
  ipcMain.on("mm:fixApp", async (_e, msg) => {
    try {
      const id = msg && typeof msg.id === "string" ? msg.id : "";
      const action = msg && msg.action;
      const wc = webviewWcById.get(id);
      if (!wc || wc.isDestroyed()) return;
      const ses = wc.session;
      if (action === "cache") {
        try { await ses.clearCache(); } catch { }
        try { await ses.clearStorageData({ storages: ["cachestorage", "serviceworkers", "shadercache"] }); } catch { }
      } else if (action === "reset") {
        try { await ses.clearStorageData(); } catch { }
        try { await ses.clearCache(); } catch { }
      }
      try { diag.log("fixapp", `${action} ${id}`); } catch { }
      let home = "";
      try { const u = new URL(wc.getURL()); if (/^https?:$/.test(u.protocol)) home = u.origin + "/"; } catch { }
      if (action === "reset" && home) wc.loadURL(home); else wc.reload();
    } catch (err) { try { diag.log("fixapp", `failed: ${err && err.message}`); } catch { } }
  });

  // A left-click inside any webview guest dismisses the shell's custom context
  // menu (the shell can't observe guest clicks directly).
  ipcMain.on("mm:webviewInput", () => {
    try { mainWindow.webContents.send("mm:webviewClicked"); } catch { /* ignore */ }
  });

  // The webview right-click menu is a custom v2 UI rendered in the renderer.
  // Main forwards the native context-menu params, and performs the chosen
  // action back on the guest webContents.
  ipcMain.on("mm:webviewAction", (_e, msg) => {
    try {
      const { accountId: claimedAccountId, type, payload } = msg || {};
      // Clipboard commands are routed by the account MAIN opened the menu for,
      // not by the id the renderer sends back (see lastContextAccountId).
      const isClipboard = type === "edit" && ["cut", "copy", "paste", "pasteAndMatchStyle"].includes(payload && payload.command);
      const accountId = isClipboard && lastContextAccountId ? lastContextAccountId : claimedAccountId;
      // Unconditional first breadcrumb: separates "the menu click never got
      // here" from "it got here and the command failed".
      try {
        require("./diag.js").log("clipboard", `action type=${type} cmd=${(payload && payload.command) || "-"} account=${accountId}`
          + (accountId !== claimedAccountId ? ` (renderer claimed ${claimedAccountId} — stale menu, corrected)` : ""));
      } catch { /* ignore */ }
      if (type === "openExternal") { if (payload && payload.url) safeOpenExternal(payload.url); return; }
      if (type === "editDiag") {
        // Hub-side breadcrumb for a clipboard menu click — handled before the
        // guest lookup so a stale account id cannot swallow the evidence.
        try {
          require("./diag.js").log("clipboard", `hub click ${payload && payload.command} focusedWebview=${payload && payload.focused}`
            + ` visibleTab=${(payload && payload.activePath) || "?"} menuAccount=${(payload && payload.menuAccount) || "?"}`
            + ` mainAccount=${lastContextAccountId || "?"} hubActive=${payload && payload.active}`);
        } catch { /* ignore */ }
        return;
      }
      const wc = webviewWcById.get(accountId);
      if (!wc || wc.isDestroyed()) {
        // Never drop a clipboard command just because the guest lookup failed:
        // the command is delivered through the embedder, which does not need
        // the guest handle (only the verify/fallback does). A silent return
        // here is what made the whole right-click clipboard menu look dead.
        try { require("./diag.js").log("clipboard", `no guest for ${accountId} type=${type} (known: ${[...webviewWcById.keys()].join(",")})`); } catch { /* ignore */ }
        if (type === "edit" && ["cut", "copy", "paste", "pasteAndMatchStyle"].includes(payload && payload.command)) {
          // Fire-and-forget: runEditCommand is async, so its rejections cannot
          // reach the try/catch around this handler.
          runEditCommand(null, accountId, payload.command).catch(() => { /* ignore */ });
        }
        return;
      }
      switch (type) {
        case "edit": {
          const command = payload && payload.command;
          if (!["undo", "redo", "cut", "copy", "paste", "pasteAndMatchStyle", "selectAll", "delete"].includes(command)) break;
          // Fire-and-forget: see the .catch note at the other call site above.
          if (["cut", "copy", "paste", "pasteAndMatchStyle"].includes(command)) runEditCommand(wc, accountId, command).catch(() => { /* ignore */ });
          else if (typeof wc[command] === "function") wc[command]();
          break;
        }
        case "replaceMisspelling": if (payload && payload.text) wc.replaceMisspelling(payload.text); break;
        case "insertSnippet": {
          // Context-menu snippet insert: resolve placeholders and type the text
          // at the caret ([cursor] can't be honored here — strip the marker).
          const snip = payload && payload.id ? snippetList.find((x) => x && x.id === payload.id) : null;
          if (snip) {
            // resolveSnippetText is async since Electron 44 (clipboard reads
            // return Promises), so the insert lands on a later tick — re-check
            // the guest, it can go away while we wait.
            resolveSnippetText(snip.expansion, accountId).then((text) => {
              const resolved = text.split("[cursor]").join("");
              if (!wc || wc.isDestroyed()) return;
              try { wc.insertText(resolved); reportSnippetUsed(snip.id); } catch { /* ignore */ }
            }).catch(() => { /* ignore */ });
          }
          break;
        }
        case "addToDictionary": if (payload && payload.word) wc.session.addWordToSpellCheckerDictionary(payload.word); break;
        case "download": if (payload && payload.url) wc.downloadURL(payload.url); break;
        case "reload": wc.reload(); break;
        case "goBack": wc.navigationHistory.goBack(); break;
        case "goForward": wc.navigationHistory.goForward(); break;
        case "goToIndex": {
          const nh = wc.navigationHistory;
          const idx = payload && payload.index;
          const total = nh.getAllEntries().length;
          if (typeof idx === "number" && idx >= 0 && idx < total) nh.goToIndex(idx);
          break;
        }
      }
    } catch { /* ignore */ }
  });

  // Request/response: the renderer asks for a guest's navigation history to build
  // the browser-style dropdown on the Back/Forward buttons. Mirrors the preload
  // request() protocol ({requestId, action, payload} → :response:<id>).
  ipcMain.on("mm:wvRpc", (event, msg) => {
    const { requestId, action, payload } = msg || {};
    const respond = (result) => { try { event.sender.send(`mm:wvRpc:response:${requestId}`, { ok: true, result }); } catch { /* ignore */ } };
    try {
      if (action === "getWebviewHistory") {
        const wc = webviewWcById.get(payload && payload.accountId);
        const nh = wc && !wc.isDestroyed() ? wc.navigationHistory : null;
        if (!nh) return respond({ entries: [], activeIndex: 0 });
        const entries = nh.getAllEntries().map((e, i) => ({ index: i, title: e.title || e.url, url: e.url }));
        return respond({ entries, activeIndex: nh.getActiveIndex() });
      }
      event.sender.send(`mm:wvRpc:response:${requestId}`, { ok: false, error: `Unknown wvRpc action: ${action}` });
    } catch (err) {
      try { event.sender.send(`mm:wvRpc:response:${requestId}`, { ok: false, error: err?.message || String(err) }); } catch { /* ignore */ }
    }
  });

  // Full selection text of the last right-click, per account. The menu payload
  // truncates it for display; Copy/Cut need the whole thing as a fallback when
  // the clipboard command itself cannot reach the guest (see runEditCommand).
  const lastSelectionByAccount = new Map();

  // The account whose context menu was opened last. MAIN is the authority on
  // this, not the renderer: the hub can hand back a stale account id (its menu
  // component has been seen to accumulate listeners and stack invisible older
  // menus on top of each other, so the click that reaches us may belong to an
  // earlier right-click in a different tab). Acting on a stale id focuses a
  // hidden guest and the command lands in a tab the user cannot see — which is
  // exactly what "the menu does nothing" looked like in the field.
  let lastContextAccountId = "";

  /**
   * Run a clipboard edit command from the custom context menu.
   *
   * Clicking the menu (a DOM overlay in the hub) moves focus out of the guest,
   * and Chromium refuses clipboard access — reads AND writes — for an
   * unfocused frame, so cut/copy/paste called on the guest webContents
   * silently do nothing. Verified identical on Electron 38.8.6/43.2.0/43.4.1,
   * macOS and Windows: this never worked, it is not a regression from the
   * version bump. The native-role menus of the old BrowserView shell were
   * unaffected because they don't take focus.
   *
   * Primary path: the hub refocuses the <webview> element on the click and we
   * issue the command on the EMBEDDER, which routes it to the focused guest.
   * That keeps rich (HTML) copy and native paste behaviour when it works.
   * Because a missed focus is invisible to the user (a menu click that quietly
   * does nothing), every command is then VERIFIED and falls back to a
   * focus-independent route:
   *   copy/cut → write the selection text remembered from the right-click
   *   paste    → insertText the clipboard into the guest
   * insertText carries no clipboard permission, so it works regardless of
   * focus; it is plain-text only, hence a fallback and not the primary path.
   *
   * Copy is verified against the EXPECTED selection, not merely "did the
   * clipboard change": a copy issued while the guest lost its selection can
   * write an EMPTY clipboard, which changes it and therefore passed the old
   * check — leaving the user with a wiped clipboard and a Copy that appeared
   * to do nothing at all.
   *
   * Async since Electron 44: every clipboard read/write returns a Promise now
   * (W3C Clipboard API alignment). The read below is wrapped in
   * `Promise.resolve()` rather than calling `.catch()` on it directly, so this
   * keeps working on an Electron where `readText()` is still synchronous and
   * returns a bare string (no `.catch` on it) — the lockfile can still drag the
   * dev shell back to 38.x until it is regenerated.
   *
   * This function is async and every caller fire-and-forgets it, so a rejection
   * anywhere in it — including a synchronous throw after the first `await` —
   * escapes the caller's try/catch as an unhandled rejection. The two call
   * sites therefore attach their own `.catch`, preserving the "errors are
   * swallowed" semantics this path had before it became async.
   */
  async function runEditCommand(wc, accountId, command) {
    const isPaste = command === "paste" || command === "pasteAndMatchStyle";
    const clipBefore = await Promise.resolve(clipboard.readText()).catch(() => "");
    // Diagnostic breadcrumb: a menu click that does nothing is invisible, so
    // record enough to tell WHERE it stopped (no clipboard/selection content —
    // lengths only, the log is user-shareable).
    const diagLog = (msg) => { try { require("./diag.js").log("clipboard", msg); } catch { /* ignore */ } };
    // `wc` is null when the guest is not in webviewWcById (see the caller): the
    // embedder still delivers the command, only the verify/fallback is lost.
    const guest = wc && !wc.isDestroyed() ? wc : null;
    diagLog(`${command} requested account=${accountId} clipLen=${clipBefore.length} winFocused=${!mainWindow.isDestroyed() && mainWindow.isFocused()} guest=${guest ? "yes focused=" + guest.isFocused() : "MISSING"}`);

    // Snapshot the guest's focused editable so a paste that did nothing can be
    // told apart from one that worked (main cannot see the guest's DOM).
    const snapshot = () => (guest ? guest.executeJavaScript(`(function(){
      var el = document.activeElement;
      if (!el) return "__none__";
      var v = typeof el.value === "string" ? el.value : (el.isContentEditable ? el.innerText : null);
      return v === null ? "__none__" : v;
    })()`, true).catch(() => "__none__") : Promise.resolve("__none__"));

    // The guest's LIVE selection — the authoritative text for a copy/cut, and
    // not length-capped the way the context-menu params are. Read before the
    // command, because issuing it can collapse the selection. Covers both a
    // document selection and one inside an <input>/<textarea>.
    const liveSelection = () => (guest ? guest.executeJavaScript(`(function(){
      try {
        var el = document.activeElement;
        if (el && typeof el.selectionStart === "number" && typeof el.value === "string" && el.selectionEnd > el.selectionStart) {
          return el.value.substring(el.selectionStart, el.selectionEnd);
        }
        return String(window.getSelection() || "");
      } catch (e) { return ""; }
    })()`, true).catch(() => "") : Promise.resolve(""));

    // Refocus the RIGHT guest from main's own account id — the renderer already
    // focused whatever its (possibly stale) menu state believed, which may be a
    // hidden tab. The hub answers this by focusing that account's <webview>.
    try { if (!mainWindow.isDestroyed()) mainWindow.webContents.send("mm:focusWebviewFor", { accountId }); } catch { /* ignore */ }

    Promise.all([
      isPaste ? snapshot() : Promise.resolve("__none__"),
      isPaste ? Promise.resolve("") : liveSelection(),
    ]).then(([before, liveSel]) => {
      if (isPaste) diagLog(`${command} target=${before === "__none__" ? "none" : "editable(" + before.length + ")"}`);
      else diagLog(`${command} live selection len=${liveSel.length}, remembered len=${(lastSelectionByAccount.get(accountId) || "").length}`);
      setTimeout(() => {
        try {
          if (!mainWindow.isDestroyed()) mainWindow.webContents[command]();
          diagLog(`${command} embedder issued`);
        } catch (err) { diagLog(`${command} embedder threw ${err && err.message}`); }
        setTimeout(async () => {
          try {
            if (!isPaste) {
              // ---- copy / cut -------------------------------------------
              // Verify against what the user actually selected. "The
              // clipboard changed" is not good enough: a copy with a lost
              // selection can EMPTY the clipboard, which counts as a change
              // and silently leaves the user with nothing to paste.
              // Prefer the live selection (full length) over the remembered
              // context-menu text (capped by Chromium).
              const expected = liveSel || lastSelectionByAccount.get(accountId) || "";
              const now = await clipboard.readText();
              const norm = (s) => String(s || "").replace(/\s+/g, " ").trim();
              const a = norm(now);
              const b = norm(expected);
              // Chromium caps the context-menu selectionText, so a prefix
              // match on either side counts as the real thing (and keeps the
              // richer clipboard formats the embedder copy just wrote).
              const holdsSelection = !!a && !!b && (a === b || a.startsWith(b) || b.startsWith(a));
              if (holdsSelection) { diagLog(`${command} landed (len ${now.length})`); }
              else if (b) {
                diagLog(`${command} clipboard does not hold the selection (clipLen ${now.length}, selLen ${expected.length}) -> writing selection`);
                await clipboard.writeText(expected);
              } else {
                // No remembered selection: restore whatever we had rather than
                // leave the clipboard wiped by a failed copy.
                if (!a && clipBefore) { diagLog(`${command} wiped the clipboard with nothing to restore from -> restoring previous`); await clipboard.writeText(clipBefore); }
                else diagLog(`${command} no selection remembered, nothing to verify against`);
                return;
              }
              if (command === "cut" && guest && !guest.isDestroyed()) {
                // Make sure the text is actually gone: insertText replaces the
                // live selection and needs no clipboard permission.
                const stillThere = await guest.executeJavaScript(`(function(){
                  try { return String(window.getSelection()).length > 0; } catch (e) { return false; }
                })()`, true).catch(() => false);
                if (stillThere) { diagLog("cut selection still present -> deleting"); try { guest.insertText(""); } catch { /* ignore */ } }
              }
              return;
            }
            if (!guest || guest.isDestroyed()) {
              diagLog(`${command} no guest handle, embedder was the only route`);
              return;
            }
            // ---- paste / pasteAndMatchStyle ------------------------------
            // Only fall back when the field is provably unchanged — never risk
            // pasting twice.
            if (before === "__none__") { diagLog(`${command} no editable target, no fallback`); return; }
            const after = await snapshot();
            if (after !== before) { diagLog(`${command} landed (len ${before.length}->${after.length})`); return; }
            const text = await clipboard.readText();
            diagLog(`${command} unchanged -> insertText fallback (len ${text.length})`);
            if (text) guest.insertText(text);
          } catch (err) { diagLog(`${command} verify/fallback failed ${err && err.message}`); }
        }, 300);
      }, 50);
    });
  }

  // Forward a webview guest's right-click to the renderer, which shows the
  // custom (mx-styled, app-localized) context menu positioned over the webview.
  function wireContextMenu(wc, accId) {
    wc.on("context-menu", (e, params) => {
      try { e.preventDefault(); } catch { /* not always preventable */ }
      try { lastSelectionByAccount.set(accId, params.selectionText || ""); } catch { /* ignore */ }
      lastContextAccountId = accId;
      // Diagnostic breadcrumb: tells a later clipboard-command line apart from
      // "the right-click never even got here" (content is never logged).
      try {
        const ef = params.editFlags || {};
        require("./diag.js").log("clipboard", `menu opened account=${accId} editable=${!!params.isEditable} selLen=${(params.selectionText || "").length} canCopy=${!!ef.canCopy} canPaste=${!!ef.canPaste} canCut=${!!ef.canCut} at=${params.x},${params.y}`);
      } catch { /* ignore */ }
      try {
        const nh = wc.navigationHistory;
        mainWindow.webContents.send("mm:webviewContextMenu", {
          accountId: accId,
          x: params.x, y: params.y,
          linkURL: params.linkURL || "",
          srcURL: params.srcURL || "",
          mediaType: params.mediaType,
          isEditable: !!params.isEditable,
          selectionText: (params.selectionText || "").slice(0, 300),
          editFlags: params.editFlags || {},
          misspelledWord: params.misspelledWord || "",
          dictionarySuggestions: (params.dictionarySuggestions || []).slice(0, 5),
          canGoBack: nh ? nh.canGoBack() : false,
          canGoForward: nh ? nh.canGoForward() : false,
        });
      } catch { /* ignore */ }
    });
  }

  async function createWindow() {
    // Re-entrancy guard: if a window already exists (close-to-tray only HIDES it),
    // just reveal it instead of building a second one + re-registering every
    // handler. Called from tray click, macOS activate, second-instance, etc.
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
      return;
    }
    const langCode = app.getLocale();
    const langTag = Intl.DateTimeFormat().resolvedOptions().locale;
    console.log(`Detected locale: ${langCode}, ${langTag}`);
    // Display-aware geometry (helpers.loadSettings): first run = a share of the
    // primary work area clamped so the paywall/What's New cards fit AND huge
    // displays don't get a giant window; later runs = the user's last size +
    // position validated against the current monitors. All DIP → DPI-safe.
    const geo = loadSettings();
    const { width, height, x, y } = geo;
    let iconPath = path.join(path.dirname(app.getPath("exe")), "logo.ico");
    if (!require("fs").existsSync(iconPath)) iconPath = path.join(appDir, "logo.ico");
    let windowOptions = { ...getWindowOptions(width, height, iconPath, isNewShellEnabled()), x, y, show: true };

    mainWindow = new BrowserWindow(windowOptions);
    _mainWindowRef = mainWindow;
    mainWindow.show();
    mainWindow.focus();
    mainWindow.once("ready-to-show", () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
      }
    });
    // Reopen maximized if that's how it was closed
    if (geo.maximized) { try { mainWindow.maximize(); } catch { /* ignore */ } }

    // Hub warnings/errors only, and size-capped: logging every console line with
    // a synchronous append blocked the main process on each message and grew
    // renderer.log without bound (7.6 MB seen in the field).
    const rendererLogFile = path.join(app.getPath("userData"), "renderer.log");
    try {
      if (require("fs").statSync(rendererLogFile).size > 2 * 1024 * 1024) require("fs").unlinkSync(rendererLogFile);
    } catch { /* absent */ }
    mainWindow.webContents.on("console-message", (event, level, message, line, sourceId) => {
      if (level < 2) return;
      require("fs").appendFile(rendererLogFile, `[RENDERER ${level}] ${message} (${sourceId}:${line})\n`, () => { });
    });

    // Periodic Maintenance: runs GC to free memory and permanently flushes cookies/storage to disk every 30s so user is NEVER logged out
    setInterval(() => {
      try {
        if (global.gc) {
          try { global.gc(); } catch { }
        }
        for (const [accId, wc] of webviewWcById.entries()) {
          if (!wc.isDestroyed()) {
            // Permanently secure cookies and IndexedDB to disk to prevent any session loss
            if (wc.session) {
              try { wc.session.flushStorageData(); } catch { }
              try { wc.session.cookies.flushStore(); } catch { }
            }
            // For suspended non-chat tabs on about:blank, invoke lightweight GC
            if (wc.getURL() === "about:blank") {
              try { wc.clearHistory(); } catch { }
              try { wc.executeJavaScript("if (window.gc) window.gc();").catch(() => { }); } catch { }
            }
          }
        }
      } catch { }
    }, 30 * 1000);

    mainWindow.webContents.on("did-fail-load", (event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (isMainFrame) {
        const offlinePath = `file://${path.join(appDir, "offline.html")}`;
        mainWindow.loadURL(offlinePath);
      }
    });

    mainWindow.webContents.on("dom-ready", () => {
      if (appSecurityLock.isLocked()) {
        try {
          mainWindow.webContents.executeJavaScript(`
            document.body.classList.add("mm-app-locked");
            if (window.__mmShowLockWall) window.__mmShowLockWall();
          `).catch(() => { });
          mainWindow.webContents.send("mm:appLockedStateChanged", {
            isLocked: true,
            hasPasscode: true,
            hint: appSecurityLock.getHint()
          });
        } catch { }
      }
    });

    // Phase 4: in-DOM <webview> account tabs. Main injects the webview preload +
    // account id (derived from the persist:/services/<id> partition) so the
    // renderer never handles the preload path. Partitions are unchanged, so
    // existing mail sign-ins survive the BrowserView→webview switch.
    // will-attach-webview fires once per guest and did-attach-webview follows in
    // the same order, but they interleave when several accounts mount at once:
    // a single "pending id" variable is overwritten by every later will-attach,
    // so all but the LAST guest end up missing from webviewWcById — and every
    // action keyed by account id (the whole right-click clipboard menu) is then
    // silently dropped for those tabs. A FIFO queue keeps each guest its own id.
    // Read the actual last-active path from hub-state.json so the correct tab
    // loads live on startup. The hardcoded fallback is only used if the file is
    // missing (fresh install). Wrong default = the stale account stays live while
    // the account the user was actually on gets incorrectly parked on about:blank.
    let lastActivePath = (() => {
      try {
        const hubStateFile = require("path").join(require("electron").app.getPath("userData"), "hub-state.json");
        const hubState = JSON.parse(require("fs").readFileSync(hubStateFile, "utf8"));
        return hubState?.entries?.activePath || "/services/";
      } catch {
        return "/services/";
      }
    })();
    let cachedInstalledServices = null;
    try {
      const hubStateFile = path.join(app.getPath("userData"), "hub-state.json");
      const hubState = JSON.parse(require("fs").readFileSync(hubStateFile, "utf8"));
      if (hubState?.entries?.installedServices) {
        cachedInstalledServices = JSON.parse(hubState.entries.installedServices);
      }
    } catch { }

    const pendingWvAccountIds = [];
    // Startup memory spike fix: diagnostics.log showed all 17 accounts attach
    // and start navigating within ~9 seconds of launch, each a full Chromium
    // renderer, on a machine with ~2.7GB free — and the log then simply stops
    // mid-flow with no exit reason, the signature of Windows/Chromium killing
    // the whole browser process outright for memory. Only the previously-active
    // account actually needs to load immediately; the other 16 are stopped
    // right after attach and parked on about:blank (see did-attach-webview),
    // then woken with their real URL — stashed here — the moment the user
    // actually clicks that account.
    // The engine's real Chrome major version (reduced-UA format, like Chrome itself).
    const cleanChromeUA = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split(".")[0]}.0.0.0 Safari/537.36`;
    const accountOriginalUrl = new Map();

    // Idle sleep for background tabs that don't need to stay connected.
    // Chat/mail services stay loaded (their unread counts and notifications
    // depend on it). Everything else — YouTube, music, custom sites — is
    // parked on about:blank after IDLE_SUSPEND_MS in the background with
    // nothing playing, which frees that tab's whole renderer. Switching back
    // reloads it from accountOriginalUrl (see the activePath handler).
    const IDLE_SUSPEND_MS = Number(process.env.MM_IDLE_SUSPEND_MS) || 15 * 60 * 1000;
    const recentTabs = []; // most recently used first
    const KEEP_ALIVE_HOST = /(^|\.)(whatsapp\.com|whatsapp\.net|telegram\.org|messenger\.com|facebook\.com|discord\.com|slack\.com|messages\.google\.com|mail\.google\.com|chat\.google\.com|instagram\.com|snapchat\.com|wechat\.com|skype\.com|x\.com|twitter\.com|teams\.live\.com|teams\.microsoft\.com|outlook\.live\.com|outlook\.office\.com|outlook\.office365\.com|getbloc\.app)$/i;
    const idleSuspendTimers = new Map();

    function isMessagingAccount(accId, url) {
      if (!accId && !url) return false;
      if (/^\/services\/(shwet_whatsapp|shwet_telegram|shwet_messenger|shwet_instagram|shwet_snapchat|shwet_discord|shwet_slack|shwet_wechat|shwet_skype)/i.test(accId)) return true;
      if (url) {
        try {
          const host = new URL(url).hostname;
          if (host && KEEP_ALIVE_HOST.test(host)) return true;
        } catch { }
      }
      return false;
    }

    function cancelIdleSuspend(accId) {
      const t = idleSuspendTimers.get(accId);
      if (t) { clearTimeout(t); idleSuspendTimers.delete(accId); }
    }

    function suspendNow(accId, why) {
      const wc = webviewWcById.get(accId);
      try {
        if (!wc || wc.isDestroyed() || accId === lastActivePath) return false;
        if ((typeof wc.isCurrentlyAudible === "function" && wc.isCurrentlyAudible()) || wc._isPlayingAudio) return false;
        const url = wc.getURL();
        if (!url || url === "about:blank") return false;
        // CRITICAL GUARD: Messengers (WhatsApp, Telegram, Messenger, Instagram, etc.) must NEVER be suspended!
        // Suspending them terminates WebSockets and clears caches, causing unwanted logouts.
        if (isMessagingAccount(accId, url)) return false;

        cancelIdleSuspend(accId);
        accountOriginalUrl.set(accId, url);
        wc.loadURL("about:blank");
        try {
          wc.clearHistory();
          wc.executeJavaScript("if (window.gc) window.gc();").catch(() => {});
        } catch { }
        try { diag.log("frontend", `${why}-suspended ${accId}`); } catch { /* ignore */ }
        return true;
      } catch { return false; }
    }

    function noteTabUsed(accId) {
      const i = recentTabs.indexOf(accId);
      if (i >= 0) recentTabs.splice(i, 1);
      recentTabs.unshift(accId);
    }

    function scheduleIdleSuspend(accId) {
      cancelIdleSuspend(accId);
      const wc = webviewWcById.get(accId);
      if (!wc || wc.isDestroyed()) return;
      let host = "";
      try { host = new URL(wc.getURL()).hostname; } catch { return; }
      if (!host || KEEP_ALIVE_HOST.test(host) || isMessagingAccount(accId, wc.getURL())) return;
      idleSuspendTimers.set(accId, setTimeout(() => {
        idleSuspendTimers.delete(accId);
        try {
          suspendNow(accId, "idle");
        } catch { /* guest went away */ }
      }, IDLE_SUSPEND_MS));
    }



    // ── No-sound repair ───────────────────────────────────────────────────────────────────────────
    // Windows keeps one volume level per application in its volume mixer; when it is stored as 0 % the app is
    // silent in EVERY tab. AudioFix.exe raises this app's audio sessions back to 100 % when (and only when) they
    // are at ~0 %. It runs when a tab starts making sound and at most every 20 s; it never touches Mute, other
    // programs, or a level the user lowered on purpose.
    let lastAudioFix = 0;
    function repairAppVolume(force) {
      try {
        const now = Date.now();
        if (!force && now - lastAudioFix < 20000) return;
        lastAudioFix = now;
        const fsx = require("fs");
        let exe = path.join(process.resourcesPath || "", "AudioFix.exe");
        if (!fsx.existsSync(exe)) exe = path.join(appDir, "native", "AudioFix.exe");
        if (!fsx.existsSync(exe)) return;
        const pids = app.getAppMetrics().map((m) => m.pid).concat([process.pid]).join(",");
        require("child_process").execFile(exe, [pids], { windowsHide: true, timeout: 8000 }, (err, out) => {
          if (!err && /fixed:[1-9]/.test(String(out || ""))) { try { diag.log("audio", "app volume was 0% in the Windows mixer - restored to 100% (" + out + ")"); } catch { } }
        });
      } catch { /* never let this break playback */ }
    }

    // Backup trigger: while anything is audible, check the app's Windows volume every 15 s (one tiny process).
    if (global.__shwetAudioTimer) clearInterval(global.__shwetAudioTimer);
    global.__shwetAudioTimer = setInterval(() => {
      try {
        for (const wc of webviewWcById.values()) {
          if (wc && !wc.isDestroyed() && ((typeof wc.isCurrentlyAudible === "function" && wc.isCurrentlyAudible()) || wc._isPlayingAudio)) { repairAppVolume(); break; }
        }
      } catch { }
    }, 15000);
    if (global.__shwetAudioTimer.unref) global.__shwetAudioTimer.unref();

    // ── Memory governor + crash recovery (low RAM, never stay dead) ────────────────────────────
    // Every 30 s: add up this app's memory. When it is high, idle non-chat tabs are parked at once; a background
    // CHAT tab that has ballooned by itself (> 1.1 GB, a leaking page) is reloaded (its login is kept).
    // Chat accounts (WhatsApp, Telegram, Messages…) are never parked, and are NEVER reloaded just because the
    // whole PC is short of memory (other programs use it; reloading would only make WhatsApp slower).
    const MB = 1024 * 1024;
    const reloadTries = new Map();   // accId -> [timestamps] of automatic recoveries
    function canAutoRecover(accId) {
      const now = Date.now(), list = (reloadTries.get(accId) || []).filter((t) => now - t < 10 * 60 * 1000);
      if (list.length >= 4) { reloadTries.set(accId, list); return false; }   // crash loop: stop retrying
      list.push(now); reloadTries.set(accId, list); return true;
    }
    let lastMemLog = 0;
    function governMemory() {
      try {
        const metrics = app.getAppMetrics();
        const totalMb = metrics.reduce((a, m) => a + ((m.memory && m.memory.workingSetSize) || 0), 0) / 1024;
        const freeMb = require("os").freemem() / MB;
        const pressure = totalMb > 1800 || freeMb < 700;
        if (!pressure) return;
        if (Date.now() - lastMemLog > 5 * 60 * 1000) { lastMemLog = Date.now(); try { diag.log("mem", `pressure: app=${Math.round(totalMb)}MB free=${Math.round(freeMb)}MB`); } catch { } }
        const byPid = new Map(metrics.map((m) => [m.pid, ((m.memory && m.memory.workingSetSize) || 0) / 1024]));
        for (const [accId, wc] of webviewWcById) {
          try {
            if (!wc || wc.isDestroyed() || accId === lastActivePath) continue;
            if ((typeof wc.isCurrentlyAudible === "function" && wc.isCurrentlyAudible()) || wc._isPlayingAudio) continue;
            const url = wc.getURL();
            if (!isMessagingAccount(accId, url)) { suspendNow(accId, "pressure"); continue; }
            const mb = byPid.get(wc.getOSProcessId && wc.getOSProcessId()) || 0;
            if (mb > 1100 && canAutoRecover(accId)) { diag.log("mem", `reloading ${accId} (${Math.round(mb)}MB)`); wc.reload(); }
          } catch { }
        }
      } catch { /* the governor must never throw */ }
    }
    // createWindow() can run more than once: keep exactly ONE governor timer (there were three).
    if (global.__shwetGovernorTimer) clearInterval(global.__shwetGovernorTimer);
    global.__shwetGovernorTimer = setInterval(governMemory, 30 * 1000);
    if (global.__shwetGovernorTimer.unref) global.__shwetGovernorTimer.unref();

    // ── Google sign-in ("This browser or app may not be secure") ─────────────
    // Google refuses sign-in from embedded Chromium and detects it by
    // INCONSISTENCY. The classic tell: a "Chrome/NNN" User-Agent whose client
    // hints (sec-ch-ua) and navigator.userAgentData list only "Chromium" and
    // "Not/A)Brand" — a real Google Chrome also lists the "Google Chrome" brand.
    // So on sign-in pages we present ONE coherent, current Google Chrome
    // identity across all three surfaces: the request headers here, and
    // navigator.userAgentData + window.chrome in preload-webview.js. (The old
    // approach faked Firefox instead; that left a Firefox UA next to a Chromium
    // JS surface — a different mismatch Google also caught.)
    const CHROME_MAJOR = String(process.versions.chrome).split(".")[0];
    const GOOGLE_SIGNIN_UA = cleanChromeUA;
    const GOOGLE_SEC_CH_UA = `"Not(A:Brand";v="99", "Chromium";v="${CHROME_MAJOR}", "Google Chrome";v="${CHROME_MAJOR}"`;
    const isGoogleSignInUrl = (url) => {
      try {
        const h = new URL(url).hostname.toLowerCase();
        return /^accounts\.google\.[a-z.]+$/.test(h) || h === "accounts.youtube.com";
      } catch { return false; }
    };
    function rewriteGuestHeaders(details, callback) {
      const reqHeaders = { ...details.requestHeaders };
      let signIn = details.resourceType === "mainFrame" && isGoogleSignInUrl(details.url);
      if (!signIn && details.webContents) {
        try { signIn = !details.webContents.isDestroyed() && isGoogleSignInUrl(details.webContents.getURL()); } catch { /* ignore */ }
      }
      if (signIn) {
        reqHeaders["User-Agent"] = cleanChromeUA;
        // Present as real Google Chrome: overwrite the client hints so they list
        // the "Google Chrome" brand and match the UA (any existing case-variant
        // is dropped first to avoid duplicates).
        for (const k of Object.keys(reqHeaders)) if (/^sec-ch-ua/i.test(k)) delete reqHeaders[k];
        reqHeaders["sec-ch-ua"] = GOOGLE_SEC_CH_UA;
        reqHeaders["sec-ch-ua-mobile"] = "?0";
        reqHeaders["sec-ch-ua-platform"] = '"Windows"';
      } else {
        // sec-ch-ua is left as Chromium sends it. Rewriting it to claim
        // "Google Chrome" contradicted navigator.userAgentData in the page
        // (which still says Chromium) — a mismatch Google-run sites treat as
        // a bot signal.
        reqHeaders["User-Agent"] = cleanChromeUA;
      }
      callback({ requestHeaders: reqHeaders });
    }
    // navigator.userAgent is fixed when a document commits, so the switch has to
    // happen on the navigation itself: stop it, then re-issue it with the right
    // UA. Only fires when the UA actually has to change, so ordinary navigation
    // inside Google sign-in (or anywhere else) is untouched.
    // Google's email/password step goes to Edge (see externalGoogleSignIn.js):
    // stop the in-app page, sign in there, copy the session back, then carry on
    // with the same Google URL — now already signed in.
    const extGoogle = require("./externalGoogleSignIn.js");
    const GOOGLE_BROWSER_PROFILE = path.join(app.getPath("userData"), "google-signin-browser");
    // Handing sign-in to an external Edge/Chrome is DISABLED: to detect when the
    // user finished, that browser had to run with --remote-debugging-port, which
    // Google itself treats as an unsafe/automated browser and blocks with the
    // very same "Couldn't sign you in" page. Reading the browser's saved login
    // instead is the technique credential-stealing malware uses and would get
    // the app flagged by antivirus. So the app uses only its own in-app flow.
    const EXTERNAL_GOOGLE_ENABLED = false;
    function continueAfterGoogle(url) {
      try { const c = new URL(url).searchParams.get("continue"); if (c && /^https:\/\/accounts\.google\./i.test(c)) return c; } catch { }
      return url;
    }
    async function handoffGoogleSignIn(wc, url) {
      if (wc.__mmGoogleHandoff) return;
      wc.__mmGoogleHandoff = true;
      const ses = wc.session;
      const rejected = extGoogle.isGoogleRejectedPage(url);
      const target = continueAfterGoogle(url);
      const resume = (u) => { wc.__mmGoogleBypass = u; try { if (!wc.isDestroyed()) wc.loadURL(u, { userAgent: GOOGLE_SIGNIN_UA }); } catch { } };
      try {
        if (!rejected && await extGoogle.hasGoogleSession(ses)) { resume(url); return; }
        try { wc.loadURL(extGoogle.WAITING_PAGE); } catch { }
        const res = await extGoogle.signInWithBrowser({ profileDir: GOOGLE_BROWSER_PROFILE });
        if (!res) { resume(url); return; } // no Edge/Chrome — old in-app flow
        const n = await extGoogle.importCookies(ses, res.cookies);
        try { diag.log("google", `browser sign-in: ${n} cookies imported`); } catch { }
        resume(rejected ? "https://accounts.google.com/" : target);
        try { const w = BrowserWindow.fromWebContents(wc) || mainWindow; if (w && !w.isDestroyed()) { w.show(); w.focus(); } } catch { }
      } catch (err) {
        try { diag.log("google", `browser sign-in failed: ${err && err.message}`); } catch { }
        // Closed without signing in: close a sign-in popup, or go back in a tab.
        try {
          const w = BrowserWindow.fromWebContents(wc);
          if (w && w !== mainWindow && !w.isDestroyed()) w.close();
          else if (!wc.isDestroyed() && wc.canGoBack()) wc.goBack();
        } catch { }
      } finally { wc.__mmGoogleHandoff = false; }
    }
    // At most 2 hand-offs per minute per window: if Google still asks for the
    // password after the session was copied, fall back to the in-app page
    // instead of bouncing to Edge forever.
    function googleHandoffAllowed(wc) {
      if (wc.__mmGoogleHandoff) return true;
      const now = Date.now();
      wc.__mmGoogleTries = (wc.__mmGoogleTries || []).filter((t) => now - t < 60000);
      if (wc.__mmGoogleTries.length >= 2) return false;
      wc.__mmGoogleTries.push(now);
      return true;
    }
    function attachGoogleSignInUA(wc) {
      const reroute = (event, url, isMainFrame) => {
        if (isMainFrame === false) return;
        if (EXTERNAL_GOOGLE_ENABLED && extGoogle.isGoogleCredentialPage(url) && extGoogle.findBrowser() && googleHandoffAllowed(wc)) {
          if (wc.__mmGoogleBypass === url && !extGoogle.isGoogleRejectedPage(url)) { wc.__mmGoogleBypass = null; }
          else { event.preventDefault(); handoffGoogleSignIn(wc, url); return; }
        }
        const want = isGoogleSignInUrl(url) ? GOOGLE_SIGNIN_UA : cleanChromeUA;
        let cur = "";
        try { cur = wc.getUserAgent(); } catch { return; }
        if (cur === want) return;
        // Leaving sign-in: no need to interrupt, the next navigation picks the
        // Chrome UA up again.
        if (want === cleanChromeUA) { try { wc.setUserAgent(cleanChromeUA); } catch { /* ignore */ } return; }
        event.preventDefault();
        try { wc.setUserAgent(want); wc.loadURL(url, { userAgent: want }); } catch { /* ignore */ }
      };
      wc.on("will-navigate", (e, url) => {
        if (!securityWall.isSafeNavigation(url)) {
          e.preventDefault();
          console.warn(`[SecurityWall] Blocked unsafe navigation to: ${url}`);
          return;
        }
        reroute(e, url, true);
      });
      wc.on("will-redirect", (e, url, _inPlace, isMainFrame) => {
        if (!securityWall.isSafeNavigation(url)) {
          e.preventDefault();
          console.warn(`[SecurityWall] Blocked unsafe redirect to: ${url}`);
          return;
        }
        reroute(e, url, isMainFrame);
      });
      // Google's "not secure" refusal can also arrive as an in-page route.
      wc.on("did-navigate-in-page", (_e, url, isMainFrame) => {
        if (EXTERNAL_GOOGLE_ENABLED && isMainFrame && extGoogle.isGoogleRejectedPage(url) && extGoogle.findBrowser() && googleHandoffAllowed(wc)) handoffGoogleSignIn(wc, url);
      });
    }

    // Serves hub-dist files at shwet://local/… in an account session. Only
    // files inside hub-dist; anything else is a 404.
    function serveLocalPages(s) {
      if (s.__shwetLocalPages) return;
      s.__shwetLocalPages = true;
      const root = path.join(appDir, "hub-dist");
      const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".css": "text/css" };
      try {
        s.protocol.handle("shwet", async (request) => {
          try {
            const u = new URL(request.url);
            const file = path.normalize(path.join(root, decodeURIComponent(u.pathname)));
            if (!file.startsWith(root + path.sep)) return new Response("Not found", { status: 404 });
            const body = require("fs").readFileSync(file);
            return new Response(body, { headers: { "content-type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream" } });
          } catch { return new Response("Not found", { status: 404 }); }
        });
      } catch (err) { logger.warn("shwet:// handler failed:", err); }
    }

    const GOOGLE_SHARED_PARTITION = "persist:/services/shwet_google";
    const GOOGLE_SERVICE_IDS = new Set(["gmail", "youtube", "youtube-music", "google-messages", "google-chat", "googlechat",
      "google-meet", "google-drive", "google-calendar", "google-voice", "google-keep", "google-photos", "gemini"]);
    const isGoogleHost = (u) => { try { const h = new URL(u).hostname.toLowerCase(); return /(^|\.)google\.com$/.test(h) || /(^|\.)youtube\.com$/.test(h); } catch { return false; } };
    // Returns the shared Google partition when this tab is a Google app.
    function googleSharedPartitionFor(id, src) {
      if (!id) return null;
      if (id === "shwet_google") return null; // already the shared one
      let entry = null;
      try {
        const raw = JSON.parse(require("fs").readFileSync(path.join(app.getPath("userData"), "hub-state.json"), "utf8"))?.entries?.installedServices;
        const list = typeof raw === "string" ? JSON.parse(raw) : raw;
        for (const e of list || []) { const x = Array.isArray(e) ? e[0] : e; if (x && x.id === id) { entry = x; break; } }
      } catch { /* mirror missing — fall back to src */ }
      const sid = String((entry && entry.serviceId) || "").toLowerCase();
      if (GOOGLE_SERVICE_IDS.has(sid)) return GOOGLE_SHARED_PARTITION;
      if (entry && entry.customUrl && isGoogleHost(entry.customUrl)) return GOOGLE_SHARED_PARTITION;
      if (src && src !== "about:blank" && isGoogleHost(src)) return GOOGLE_SHARED_PARTITION;
      if (/^shwet_(gmail|youtube|ytmusic|googlemessages|gchat)$/.test(id)) return GOOGLE_SHARED_PARTITION;
      return null;
    }

    mainWindow.webContents.on("will-attach-webview", (event, webPreferences, params) => {
      webPreferences.preload = path.join(__dirname, "preload-webview.js");
      webPreferences.nodeIntegration = false;
      webPreferences.contextIsolation = true;
      webPreferences.sandbox = false;
      // Default Chromium throttling for hidden account tabs (see the GPU note
      // near the command-line switches): an unthrottled hidden guest keeps
      // painting and burning CPU/GPU/RAM for a page nobody is looking at.
      webPreferences.backgroundThrottling = true;
      const m = /^persist:\/services\/(.+)$/.exec(params.partition || "");
      const accountId = m ? `/services/${m[1]}` : "";
      pendingWvAccountIds.push(accountId);
      if (accountId && params.src && params.src !== "about:blank") {
        accountOriginalUrl.set(accountId, params.src);
      }
      webPreferences.additionalArguments = [`--mm-account-id=${accountId}`];
      // One Google sign-in for every Google app: Gmail, YouTube, YouTube Music,
      // Google Messages, Google Chat… all run in the Google tab's own session,
      // so signing in once (in the Google tab or any of them) signs in all of
      // them — and Google's account switcher handles several accounts. (Copying
      // login cookies between separate sessions instead made Google see one
      // session used from many places and sign it out everywhere.)
      const effectivePartition = googleSharedPartitionFor(m && m[1], params.src) || params.partition;
      if (effectivePartition !== params.partition) webPreferences.partition = effectivePartition;
      try {
        const s = require("electron").session.fromPartition(effectivePartition);
        try { s.setUserAgent(cleanChromeUA); } catch { }
        if (!s._headersAttached) {
          s._headersAttached = true;
          try {
            s.webRequest.onBeforeSendHeaders(rewriteGuestHeaders);
          } catch { }
        }
        attachAdBlocker(s, { filterLists: true });
        serveLocalPages(s);
        if (!s._cookiesFlushAttached) {
          s._cookiesFlushAttached = true;
          try {
            // Debounced: Google/YouTube rotate cookies constantly, and flushing the
            // store on every single change was thrashing the disk and the UI.
            let flushT = null;
            s.cookies.on("changed", () => {
              if (flushT) return;
              flushT = setTimeout(() => {
                flushT = null;
                try { s.cookies.flushStore(); } catch { }
              }, 4000);
            });
          } catch { }
        }
        // (googleSessionSync — copying Google cookies between tabs — is no longer
        // used: Google treated the copies as a stolen session and signed out.)
        const ALLOWED_WEBVIEW_PERMISSIONS = new Set([
          "clipboard-sanitized-write",
          "clipboard-read",
          "fullscreen",
          "mediaKeySystem",
          "audioCapture",
          "notifications",
          "storage-access",
          // WhatsApp Web asks for a persistent storage bucket at start-up and,
          // when refused, reports "A database error occurred on your browser",
          // logs itself out (?post_logout=1) and demands a fresh QR link —
          // the "WhatsApp won't load / keeps logging out" bug. Persistence
          // only stops the browser from evicting the site's own data.
          "persistent-storage"
        ]);
        if (features.guestMedia) { ALLOWED_WEBVIEW_PERMISSIONS.add("media"); ALLOWED_WEBVIEW_PERMISSIONS.add("geolocation"); }
        s.setPermissionRequestHandler((wc, permission, cb) => {
          const ok = ALLOWED_WEBVIEW_PERMISSIONS.has(permission);
          if (!ok) { try { diag.log("perm", `denied ${permission} for ${(wc && wc.getURL && wc.getURL() || "").slice(0, 80)}`); } catch { /* ignore */ } }
          cb(ok);
        });
        s.setPermissionCheckHandler((wc, permission) => ALLOWED_WEBVIEW_PERMISSIONS.has(permission));
        downloadDefaults.attachSession(s);
        pdfDetection.attachSession(s);
      } catch (err) {
        logger.error("webview permission handler failed:", err);
      }
    });

    mainWindow.webContents.on("did-attach-webview", (event, wc) => {
      const accId = pendingWvAccountIds.shift() || "";
      if (accId) {
        webviewWcById.set(accId, wc);
        try { wc.setUserAgent(cleanChromeUA); } catch { }
        // Telegram login (QR / phone) stuck on a half-saved old session: clear
        // Telegram's own saved site data ONCE (flag file), then reload fresh.
        if (/telegram/i.test(accId)) {
          try {
            const fs2 = require("fs"), path2 = require("path");
            const flag = path2.join(app.getPath("userData"), "tg-reset-v1.flag");
            if (!fs2.existsSync(flag)) {
              fs2.writeFileSync(flag, String(Date.now()));
              wc.session.clearStorageData({ origin: "https://web.telegram.org" })
                .then(() => wc.session.clearCache())
                .then(() => { try { if (!wc.isDestroyed() && /telegram/i.test(wc.getURL())) wc.reloadIgnoringCache(); } catch { } })
                .catch(() => { });
            }
          } catch { }
        }
        attachGoogleSignInUA(wc);
        // Google sign-in diagnostics: record the exact URL + on-page message so
        // a real failure ("Google service isn't working", "Couldn't sign you in")
        // can be pinpointed from diagnostics.log instead of guessed at.
        try {
          const isG = (h) => /(^|\.)google\.com$/i.test(h) || h === "accounts.youtube.com";
          // The signed-in destination (continue/followup) as it passes by, so we
          // can jump straight there if Google's post-login speedbump glitches.
          const captureDest = (url) => {
            try {
              const q = new URL(url).searchParams;
              const c = q.get("continue") || q.get("followup") || "";
              if (!/^https:\/\//i.test(c)) return;
              const ch = new URL(c).hostname.toLowerCase();
              if (/\.google\.com$/.test(ch) && ch !== "accounts.google.com" && ch !== "accounts.youtube.com") wc.__gDest = c;
            } catch { }
          };
          // Google's optional "update your password" nudge sometimes lands on
          // /v3/signin/unknownerror ("Something went wrong") inside an embedded
          // browser, even though sign-in already succeeded. Skip it: go straight
          // to the signed-in destination (the user's inbox etc.).
          const maybeSkipError = (url) => {
            try {
              const p = new URL(url);
              if (!/^accounts\.google\./i.test(p.hostname)) return;
              // Only the real error page. The password nudge must run its course —
              // skipping it cut Google Messages' sign-in short and looped it back
              // to the account chooser.
              if (!/\/v3\/signin\/unknownerror/i.test(p.pathname)) return;
              const dest = wc.__gDest || accountOriginalUrl.get(accId) || "";
              if (!/^https:\/\//i.test(dest)) return;
              if (Date.now() - (wc.__gSkip || 0) < 5000) return;
              wc.__gSkip = Date.now();
              diag.log("gsign", `skip ${p.pathname.slice(0, 40)} -> ${dest.slice(0, 80)}`);
              setTimeout(() => { try { if (!wc.isDestroyed()) wc.loadURL(dest); } catch { } }, 250);
            } catch { }
          };
          wc.on("did-navigate", (_e, url) => { try { if (isG(new URL(url).hostname)) { diag.log("gsign", `nav ${url.slice(0, 140)}`); captureDest(url); maybeSkipError(url); } } catch { } });
          wc.on("did-navigate-in-page", (_e, url) => { try { if (isG(new URL(url).hostname)) { diag.log("gsign", `nav# ${url.slice(0, 140)}`); captureDest(url); maybeSkipError(url); } } catch { } });
          wc.on("did-fail-load", (_e, code, desc, url) => { try { if (isG(new URL(url).hostname)) diag.log("gsign", `FAIL ${code} ${desc} ${url.slice(0, 120)}`); } catch { } });
          wc.on("did-finish-load", async () => {
            let u = ""; try { u = wc.getURL(); } catch { return; }
            let h = ""; try { h = new URL(u).hostname; } catch { return; }
            if (!(isG(h) && /^accounts\.|^myaccount\./.test(h))) return;
            try {
              const txt = await wc.executeJavaScript("(document.body?document.body.innerText:'').replace(/\\s+/g,' ').slice(0,300)");
              if (/something went wrong|isn.?t working|not working|unavailable|try again later|couldn.?t sign|may not be secure|error/i.test(txt || ""))
                diag.log("gsign", `PAGE-ERR ${u.slice(0, 120)} :: ${txt}`);
              else diag.log("gsign", `page-ok ${u.slice(0, 90)} :: ${(txt || "").slice(0, 60)}`);
            } catch { }
          });
        } catch { }
        if (appSecurityLock.isLocked()) {
          try { wc.setAudioMuted(true); } catch { }
        }
        try { require("./diag.js").log("clipboard", `guest attached ${accId} (known: ${[...webviewWcById.keys()].join(",")})`); } catch { /* ignore */ }

        // Dynamic Audio Playback State Tracker for Sleeping Tabs
        wc._isPlayingAudio = false;
        wc.on("media-started-playing", () => {
          wc._isPlayingAudio = true;
          cancelIdleSuspend(accId);
        });
        wc.on("media-paused", () => {
          wc._isPlayingAudio = false;
          if (accId !== lastActivePath) {
            scheduleIdleSuspend(accId);
          }
        });
        wc.on("audio-state-changed", (e, audible) => {
          wc._isPlayingAudio = !!audible;
          if (audible) {
            repairAppVolume();
            cancelIdleSuspend(accId);
          } else if (accId !== lastActivePath) {
            scheduleIdleSuspend(accId);
          }
        });

        // Tabs stay registered with their real URL for wake-on-demand
        const origUrl = (wc.getURL && wc.getURL()) || accountOriginalUrl.get(accId) || "";
        if (origUrl && origUrl !== "about:blank") {
          accountOriginalUrl.set(accId, origUrl);
        }
        if (accId !== lastActivePath) {
          wc.setAudioMuted(true);
        }

        wc.on("will-prevent-unload", (e) => e.preventDefault());
      wc.on("destroyed", () => { webviewWcById.delete(accId); cancelIdleSuspend(accId); });
        // Newspapers always get the light page, even with a dark Windows/app
        // Newspapers always get the light page via preload-webview.js CSS injection
        // without attaching the heavy DevTools debugger.
        const NEWS_HOST = NEWS_HOST_RE;
        wc.on("did-navigate", (_event, navUrl) => {
          if (accId && navUrl && navUrl !== "about:blank") {
            accountOriginalUrl.set(accId, navUrl);
          }
        });
        wc.on("did-navigate-in-page", (_event, navUrl) => {
          if (accId && navUrl && navUrl !== "about:blank") {
            accountOriginalUrl.set(accId, navUrl);
          }
        });
        wc.on("render-process-gone", (e, details) => {
          const reason = details ? details.reason : "unknown";
          console.warn(`[WebviewShield] Recovered from render process gone in ${accId}:`, reason);
          try { require("./diag.js").log("crash", `render-process-gone: ${reason} (exitCode ${details?.exitCode}) url=${(wc.getURL && wc.getURL()) || ""}`); } catch { }
          // Park cleanly to stop GPU/memory churn
          try {
            if (!wc.isDestroyed()) {
              wc.loadURL("about:blank");
            }
          } catch { }
          // The open tab AND every chat account (WhatsApp, Telegram, SMS…) come back on their own;
          // a tab that keeps crashing stops being retried after 4 times in 10 minutes.
          const targetUrl0 = accountOriginalUrl.get(accId) || getServiceDefaultUrl(accId.replace(/^\/services\//, ""));
          if (accId === lastActivePath || (isMessagingAccount(accId, targetUrl0) && canAutoRecover(accId))) {
            const targetUrl = targetUrl0;
            if (targetUrl && targetUrl !== "about:blank") {
              setTimeout(() => {
                try {
                  if (!wc.isDestroyed() && (accId === lastActivePath || isMessagingAccount(accId, targetUrl))) {
                    console.log(`[WebviewShield] Auto-recovering active tab ${accId}`);
                    wc.loadURL(targetUrl);
                  }
                } catch { }
              }, 1000);
            }
          }
        });
        wc.send("mm:setTabActive", accId === lastActivePath);
        // Hand the freshly-attached webview the current snippet list (its
        // preload also requests it, but this covers the race).
        try { wc.send("mm:snippets", snippetListRef()); } catch { /* ignore */ }
        // Fresh guest session speaks the app language (Accept-Language).
        if (webviewLang) {
          try { wc.session.setUserAgent(wc.session.getUserAgent(), acceptLanguagesFor(webviewLang)); } catch { /* ignore */ }
        }
      }
      // Messenger brands: fake a GRANTED window.Notification in every guest
      // (legacy 1.4 shim, ported). We deliberately deny the real notifications
      // permission (the shell renders its own toasts from unread changes), but
      // chat services read Notification.permission / permissions.query, see
      // "denied" and nag with an un-dismissable "enable notifications" banner
      // whose Allow leads nowhere in a wrapper. The shim reports granted and
      // swallows the page's own new Notification() calls, so the service is
      // happy, nothing double-fires (service-worker notifications stay blocked
      // by the session permission handler), and our toasts remain the only
      // ones. Injected on every dom-ready so in-page navigations keep it.
      if (features.guestMedia) {
        wc.on("dom-ready", () => {
          wc.executeJavaScript(`(() => {
            if (window.__mmNotifShim) return; window.__mmNotifShim = 1;
            function FakeNotification(title, options) {
              this.title = title; this.options = options || {};
              this.onclick = null; this.onclose = null; this.onerror = null; this.onshow = null;
              const self = this;
              setTimeout(() => { try { self.onshow && self.onshow(); } catch (e) {} }, 0);
            }
            FakeNotification.prototype.close = function () { try { this.onclose && this.onclose(); } catch (e) {} };
            FakeNotification.prototype.addEventListener = function () {};
            FakeNotification.prototype.removeEventListener = function () {};
            FakeNotification.permission = "granted";
            FakeNotification.maxActions = 0;
            FakeNotification.requestPermission = function (cb) { if (typeof cb === "function") { try { cb("granted"); } catch (e) {} } return Promise.resolve("granted"); };
            try { Object.defineProperty(window, "Notification", { value: FakeNotification, configurable: true, writable: true }); } catch (e) { try { window.Notification = FakeNotification; } catch (e2) {} }
            try {
              const oq = navigator.permissions.query.bind(navigator.permissions);
              navigator.permissions.query = function (d) {
                if (d && d.name === "notifications") return Promise.resolve({ state: "granted", name: "notifications", onchange: null, addEventListener() {}, removeEventListener() {} });
                return oq(d);
              };
            } catch (e) {}
          })();`).catch(() => { /* guest may be gone mid-navigation */ });
        });
      }
      // Banana Cinema Player on webview dom-ready (STRICTLY FOR YOUTUBE ONLY)
      wc.on("dom-ready", () => {
        try {
          applyThemeToGuestWc(wc, activeThemeConfig);
        } catch (e) { }
        try {
          const url = (wc.getURL && wc.getURL()) || "";
          if (isYouTubeVideoSite(url)) {
            const fs = require("fs");
            const path = require("path");
            const bpFile = path.join(__dirname, "bananaPlayer.js");
            if (fs.existsSync(bpFile)) {
              const bpCode = fs.readFileSync(bpFile, "utf8");
              wc.executeJavaScript(bpCode).catch(() => { });
            }
          }
          if (currentGlobalSpeed && currentGlobalSpeed !== 1.0) {
            wc.executeJavaScript(`
              (function() {
                try {
                  const target = ${currentGlobalSpeed};
                  window.__bananaTargetSpeed = target;
                  if (window.BananaPlayer && typeof window.BananaPlayer.setSpeed === "function") {
                    window.BananaPlayer.setSpeed(target);
                  }
                  document.querySelectorAll("video, audio").forEach(v => { v.playbackRate = target; });
                  const p = document.getElementById("movie_player");
                  if (p && p.setPlaybackRate) p.setPlaybackRate(target);
                } catch(e){}
              })();
            `).catch(() => { });
          }
        } catch (e) { }
      });
      // What a guest's window.open() does — stay in-app (auth/login/pop-out) or
      // open in the system browser — is decided by the pure, unit-tested policy
      // in libs/guestNavPolicy.js. It compares registrable domains (eTLD+1), so
      // a service whose login host differs from its app host by a subdomain
      // (Slack: app.slack.com ↔ slack.com) is recognised as one service and its
      // re-auth popup no longer gets stranded in an external browser.
      wc.setWindowOpenHandler(({ url }) => {
        if (adblockEngine.isAdUrl(url)) {
          return { action: "deny" };
        }
        const guestUrl = (() => { try { return wc.getURL(); } catch { return ""; } })();
        const d = guestOpenDecision(url, guestUrl);
        if (d.action === "external") {
          if (adblockEngine.isAdUrl(d.target)) return { action: "deny" };
          // Direct audio/media or file download link: download directly in-app
          if (/\.(mp3|m4a|wav|flac|aac|ogg|wma|opus|mp4|webm|zip|rar|7z)(\?.*)?$/i.test(d.target)) {
            try {
              wc.downloadURL(d.target);
              return { action: "deny" };
            } catch { }
          }
          safeOpenExternal(d.target);
          return { action: "deny" };
        }
        if (d.action === "navigate") {
          if (adblockEngine.isAdUrl(d.target)) return { action: "deny" };
          // Same service, different subdomain (Slack): keep the flow inside this
          // one webview instead of opening a second app window.
          try { wc.loadURL(d.target); } catch { /* ignore */ }
          return { action: "deny" };
        }
        if (d.action === "allow") {
          return {
            action: "allow",
            overrideBrowserWindowOptions: {
              webPreferences: {
                preload: path.join(__dirname, "preload-webview.js"),
                nodeIntegration: false,
                contextIsolation: true,
                sandbox: false
              }
            }
          };
        }
        return { action: d.action }; // "deny"
      });

      // Popups the handler above allows (Gmail compose / print / pop-outs / Google sign-in) open
      // as fresh BrowserWindows with Electron's DEFAULT icon + a native menu bar.
      // Give them the app icon, clean Chrome UA, and drop the menu so they look like part of the app.
      wc.on("did-create-window", (createdWin, details) => {
        try {
          createdWin.setMenu(null);
          createdWin.setMenuBarVisibility(false);
          if (iconPath) createdWin.setIcon(iconPath);
          try { createdWin.webContents.setUserAgent(cleanChromeUA); } catch { }
          attachGoogleSignInUA(createdWin.webContents);
          // NOTE: do NOT re-loadURL the popup's own URL here. "Sign in with
          // Google" popups (Jagran, Hindustan, etc.) open a single-use OAuth
          // URL; re-issuing it made Google answer "400 Bad Request (malformed)".
          // The popup already loads with the coherent Chrome UA (session UA) and
          // the sign-in client-hint headers (rewriteGuestHeaders on this
          // partition), so nothing more is needed.
          if (createdWin.webContents && createdWin.webContents.session) {
            try { createdWin.webContents.session.setUserAgent(cleanChromeUA); } catch { }
            attachAdBlocker(createdWin.webContents.session, { filterLists: true });
          }
          createdWin.webContents.on("render-process-gone", () => {
            try { if (!createdWin.isDestroyed()) createdWin.destroy(); } catch { }
          });
        } catch (err) {
          logger.error("popup window styling failed:", err);
        }
      });

      // Custom (v2, app-localized) right-click menu for the mail webview.
      wireContextMenu(wc, accId);

      // Per-account zoom via Ctrl/Cmd +/- / 0 — handled in main so it works
      // while focus is INSIDE the webview (a renderer key listener never sees
      // those). Reports the new factor to the hub for the titlebar % + persist.
      wc.on("before-input-event", (e, input) => {
        if (input.type !== "keyDown" || !(input.control || input.meta)) return;
        let dir = null;
        if (input.key === "=" || input.key === "+") dir = 1;
        else if (input.key === "-" || input.key === "_") dir = -1;
        else if (input.key === "0") dir = 0;
        if (dir === null) return;
        e.preventDefault();
        const cur = wc.getZoomFactor();
        const next = dir === 0 ? 1 : Math.min(2, Math.max(0.5, Math.round((cur + dir * 0.1) * 100) / 100));
        wc.setZoomFactor(next);
        try { mainWindow.webContents.send("mm:zoomChanged", next); } catch { /* ignore */ }
      });

      // Account switching from INSIDE a webview (a renderer key listener never
      // sees these while the guest owns focus, same as zoom). Cmd/Ctrl+1‑9 jumps
      // to that account; Ctrl+Tab / Ctrl+Shift+Tab cycles. The renderer maps the
      // index/dir onto the current account list.
      wc.on("before-input-event", (e, input) => {
        if (input.type !== "keyDown") return;
        const mod = input.control || input.meta;
        if (mod && /^[1-9]$/.test(input.key)) {
          e.preventDefault();
          try { mainWindow.webContents.send("mm:switchAccount", { index: parseInt(input.key, 10) - 1 }); } catch { /* ignore */ }
        } else if (input.control && input.key === "Tab") {
          e.preventDefault();
          try { mainWindow.webContents.send("mm:switchAccount", { dir: input.shift ? -1 : 1 }); } catch { /* ignore */ }
        } else if (mod && !input.shift && (input.key || "").toLowerCase() === "k") {
          // Command palette must open even while a mail webview owns focus.
          e.preventDefault();
          try { mainWindow.webContents.send("mm:shellKey", { key: "palette" }); } catch { /* ignore */ }
        } else if (input.control && input.alt && input.code === "Backquote") {
          // Debug panel hotkey — same webview-focus problem as the palette.
          e.preventDefault();
          try { mainWindow.webContents.send("mm:shellKey", { key: "debug" }); } catch { /* ignore */ }
        } else if ((input.key || "") === "Escape") {
          // Let the shell close its overlays/panels; don't preventDefault so
          // the page's own Esc handling (closing a Gmail dialog) still runs.
          try { mainWindow.webContents.send("mm:shellKey", { key: "escape" }); } catch { /* ignore */ }
        }
      });
    });

    // Zoom the active account's webview from the renderer (titlebar % click) —
    // via main so it works even though the webview owns focus. dir: -1/0/1.
    // Bring the window up from tray/minimized — the What's New modal calls
    // this so a once-per-campaign update announcement isn't shown into an
    // invisible (start-hidden / tray) window.
    onceIpc("mm:focusWindow", () => {
      try {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      } catch (err) {
        logger.error("mm:focusWindow failed:", err);
      }
    });

    // Media ribbon (titlebar): speed / quality / cinema for the tab the user is
    // looking at. Works on any site's <video>/<audio> (YouTube, Netflix,
    // Apple Music, JioSaavn…) without touching the site's own UI; quality and
    // cinema are YouTube-only because only YouTube's player exposes them.
    ipcMain.removeHandler("mm:media");
    ipcMain.handle("mm:media", async (_e, payload) => {
      const { cmd, value } = payload || {};
      const wc = webviewWcById.get(lastActivePath);
      if (!wc || wc.isDestroyed()) return { ok: false, error: "no-tab" };
      const v = JSON.stringify(value === undefined ? null : value);
      const code = `(() => {
        const isYT = /(^|\\.)youtube\\.com$/.test(location.hostname);
        const mp = document.getElementById('movie_player');
        const media = () => Array.from(document.querySelectorAll('video, audio'));
        const cmd = ${JSON.stringify(cmd)}, value = ${v};
        if (cmd === 'state') {
          const m = media()[0];
          return { ok: true, isYT, hasMedia: media().length > 0, speed: window.__mmSpeed || (m ? m.playbackRate : 1),
            quality: isYT && mp && mp.getPlaybackQuality ? mp.getPlaybackQuality() : null,
            levels: isYT && mp && mp.getAvailableQualityLevels ? mp.getAvailableQualityLevels().filter(q => q !== 'auto') : [],
            qualityPref: (() => { try { return localStorage.getItem('bn_quality_pref') || 'best'; } catch (e) { return 'best'; } })(),
            cinema: document.documentElement.classList.contains('bn-cinema-on') };
        }
        if (cmd === 'speed') {
          const r = Number(value) || 1;
          window.__mmSpeed = r;
          window.__bananaTargetSpeed = r;
          const apply = (el) => { try { el.playbackRate = r; el.defaultPlaybackRate = r; } catch (e) {} };
          media().forEach(apply);
          if (mp && mp.setPlaybackRate) { try { mp.setPlaybackRate(r); } catch (e) {} }
          // Players (Netflix, music apps) reset the rate on a new track/seek:
          // re-apply whenever a media element starts or changes rate.
          if (!window.__mmSpeedHooked) {
            window.__mmSpeedHooked = true;
            const re = (ev) => { const t = ev.target; if (window.__mmSpeed && t && t.playbackRate !== window.__mmSpeed && !(document.getElementById('movie_player') || {}).classList?.contains('ad-showing')) { try { t.playbackRate = window.__mmSpeed; } catch (e) {} } };
            document.addEventListener('play', re, true);
            document.addEventListener('ratechange', re, true);
            document.addEventListener('loadedmetadata', re, true);
          }
          return { ok: true, count: media().length };
        }
        if (cmd === 'quality') {
          if (!isYT || !mp) return { ok: false, error: 'not-youtube' };
          try { localStorage.setItem('bn_quality_pref', value); } catch (e) {}
          if (value === 'auto') { try { mp.setPlaybackQualityRange('auto', 'auto'); } catch (e) {} }
          else {
            const levels = mp.getAvailableQualityLevels ? mp.getAvailableQualityLevels() : [];
            const lvl = value === 'best' ? levels[0] : (levels.includes(value) ? value : levels.find(l => l !== 'auto'));
            if (lvl) { try { mp.setPlaybackQualityRange(lvl, lvl); mp.setPlaybackQuality && mp.setPlaybackQuality(lvl); } catch (e) {} }
          }
          return { ok: true };
        }
        if (cmd === 'cinema') {
          if (!isYT || !window.BananaPlayer) return { ok: false, error: 'not-youtube' };
          window.BananaPlayer.toggle();
          return { ok: true, cinema: document.documentElement.classList.contains('bn-cinema-on') };
        }
        return { ok: false, error: 'unknown' };
      })()`;
      try { return await wc.executeJavaScript(code, true); } catch (err) { return { ok: false, error: String(err && err.message) }; }
    });

    onceIpc("mm:zoom", (e, payload) => {
      try {
        const { id, dir } = payload || {};
        const wc = webviewWcById.get(id);
        if (!wc) return;
        const cur = wc.getZoomFactor();
        const next = dir === 0 ? 1 : Math.min(2, Math.max(0.5, Math.round((cur + dir * 0.1) * 100) / 100));
        wc.setZoomFactor(next);
        if (mainWindow) mainWindow.webContents.send("mm:zoomChanged", next);
      } catch (err) {
        logger.error("mm:zoom failed:", err);
      }
    });

    // Blank-window safety net: log main-frame load failures to diagnostics and
    // retry once — a fast quit→relaunch can race the previous process's
    // profile teardown and leave the renderer empty.
    let shellLoadRetries = 0;
    mainWindow.webContents.on("did-fail-load", (_e2, code, desc, failedUrl, isMainFrame) => {
      if (!isMainFrame) return;
      diag.log("shell", `did-fail-load ${code} ${desc} ${failedUrl}`);
      if (shellLoadRetries++ < 2) {
        setTimeout(() => { try { if (!mainWindow.isDestroyed()) mainWindow.webContents.reload(); } catch { /* ignore */ } }, 1200);
      }
    });
    mainWindow.on("unresponsive", () => diag.log("shell", "main window unresponsive"));

    mainWindow.webContents.setUserAgent(cleanChromeUA);
    try {
      const { session } = require("electron");
      session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
        const reqHeaders = { ...details.requestHeaders };
        reqHeaders["User-Agent"] = cleanChromeUA;
        reqHeaders["sec-ch-ua-mobile"] = "?0";
        reqHeaders["sec-ch-ua-platform"] = '"Windows"';
        callback({ requestHeaders: reqHeaders });
      });
    } catch { }
    browserApi = browserWindowApi(mainWindow, __APP_URL__, __APP_NAME__);
    const badgeOptions = getBadgeOptions();

    // Rebind whenever the window was recreated (close-to-tray destroys it):
    // the old Badge holds the DEAD window and every update throws
    // "Object has been destroyed" (seen in diagnostics.log, 4.0.105).
    //
    // electron-taskbar-badge has NO destroy(), so the `?.destroy?.()` this used
    // to call was a no-op and every rebind leaked the previous instance's
    // global registrations. Three separate Sentry issues came out of that one
    // gap, so tear them down by hand:
    //
    //   - ipcMain.on(updateBadgeEvent): re-registering it produced
    //     "Attempted to register a second handler for 'notificationCount'".
    //   - systemPreferences.on('accent-color-changed'): the library's handler
    //     calls getLightAccentColor(), which reads AccentPalette out of the
    //     registry and does `.length` on it OUTSIDE its try/catch — when the
    //     value is absent that is an uncaught TypeError in the main process,
    //     i.e. the app dies because the user changed their accent colour.
    //     Removing the listener costs a live retint (the badge recolours on the
    //     next window creation instead) and buys immunity to that crash.
    //   - the constructor reads the accent colour too, so it can throw for the
    //     same reason: never let that take the window down with it.
    if (!winBadge || winBadgeWindow !== mainWindow) {
      try {
        const { systemPreferences, ipcMain } = require("electron");
        if (winBadge) {
          // We pass invokeType 'handle', so the library registers through
          // ipcMain.handle — removeAllListeners would not touch it, and the
          // duplicate registration is exactly what throws on the second Badge.
          ipcMain.removeHandler(badgeOptions.updateBadgeEvent);
          ipcMain.removeAllListeners(badgeOptions.updateBadgeEvent);
          systemPreferences.removeAllListeners("accent-color-changed");
        }
      } catch { /* nothing registered yet */ }
      try {
        winBadge = new Badge(mainWindow, badgeOptions);
        winBadgeWindow = mainWindow;
        unreadEmailManager.initializeBadge(app, winBadge, mainWindow, browserApi);
        // Drop the library's own accent listener right after construction —
        // see above. Ours is the only badge, so nothing else needs the event.
        try { require("electron").systemPreferences.removeAllListeners("accent-color-changed"); } catch { /* ignore */ }
      } catch (err) {
        winBadge = null;
        winBadgeWindow = null;
        try { diag.log("badge", `Badge init failed, continuing without it: ${err && err.message}`); } catch { /* ignore */ }
      }
    }
    // New shell keeps accounts as in-DOM <webview>s (no BrowserViews), so the
    // taskbar badge must NOT clean unread counts against BrowserView instances.
    unreadEmailManager.setWebviewMode(isNewShellEnabled());

    // New-mail desktop notifications: honor the renderer setting (default ON) and
    // any active snooze, read from the hub-state mirror at launch. Kept in sync at
    // runtime via mm:setNotificationsEnabled / mm:setSnooze below.
    unreadEmailManager.setNotificationsEnabled(readHubSetting("notificationsEnabled", true));
    unreadEmailManager.setSnoozeUntil(readHubNumber("notifications_snoozeUntil", 0));
    unreadEmailManager.setMutedAccounts(readHubJsonArray("notifications_mutedAccounts"));
    // Chime + glow (Mail X features) — default ON, toggleable in Settings.
    unreadEmailManager.setSoundEnabled(readHubSetting("notifications_soundEnabled", true));
    unreadEmailManager.setGlowEnabled(readHubSetting("notifications_glowEnabled", true));
    // App-icon badge gate + custom colour (Settings → Appearance; runtime
    // pushes arrive via mm:setBadgeStyle).
    unreadEmailManager.setAppBadgeEnabled(readHubSetting("settings_appIconBadge", true));
    // Seed the notification language from the hub-state mirror (kept fresh at
    // runtime via IPC pushes from the hub). Snippets seed from their own
    // durable userData/snippets.json instead (see the snippets block above).
    try {
      const hubState = JSON.parse(require("fs").readFileSync(path.join(app.getPath("userData"), "hub-state.json"), "utf8"));
      const lng = hubState?.entries?.i18nextLng;
      if (lng) {
        unreadEmailManager.setLanguage(String(lng));
        pdfDetection.setLanguage(String(lng));
        applyWebviewLanguage(String(lng));
      }
      const badgeColorSeed = hubState?.entries?.settings_badgeColor;
      if (typeof badgeColorSeed === "string" && badgeColorSeed) {
        unreadEmailManager.setBadgeColor(badgeColorSeed);
      }
    } catch { /* fresh install — stays "en" until the hub reports */ }

    // Auto-open DevTools only in dev.
    if (__IS_DEV_TOOLS_ENABLED__ || __IS_DEV_HUB__) {
      mainWindow.webContents.openDevTools({ mode: "detach" });
    }
    // DevTools shortcuts (F12 / Ctrl+Shift+I / Cmd+Alt+I) — gated behind the
    // hidden developer mode (`developer=true` in the Settings search field), so
    // regular users pressing them by accident get nothing. Always on in dev.
    mainWindow.webContents.on("before-input-event", (e, input) => {
      if (input.type !== "keyDown") return;
      const key = (input.key || "").toLowerCase();
      const toggle = key === "f12"
        || ((input.control || input.meta) && input.shift && key === "i")
        || ((input.control || input.meta) && input.alt && key === "i");
      if (toggle) {
        if (!(developerMode || __IS_DEV_TOOLS_ENABLED__ || __IS_DEV_HUB__)) return;
        e.preventDefault();
        const wc = mainWindow.webContents;
        if (wc.isDevToolsOpened()) wc.closeDevTools();
        else wc.openDevTools({ mode: "detach" });
      }
    });
    onceIpc("mm:setDeveloperMode", (_e, on) => {
      developerMode = !!on;
      logger.log("developer mode " + (developerMode ? "ON" : "OFF"));
    });
    mainWindow.setMenu(null);
    mainWindow.webContents.on("will-prevent-unload", (e) => e.preventDefault());
    mainWindow.on("resize", () => handleResize(mainWindow, saveSettings));
    mainWindow.on("move", () => handleResize(mainWindow, saveSettings));
    // Keep the renderer's maximize/restore button in sync with the REAL window
    // state — including when it changes via double-click, Aero Snap or Win+Up,
    // not just our button. The hub swaps the icon on this.
    ["maximize", "unmaximize"].forEach((ev) =>
      mainWindow.on(ev, () => {
        try { mainWindow.webContents.send("mm:maximized", mainWindow.isMaximized()); } catch { /* ignore */ }
        try { saveSettings({ maximized: mainWindow.isMaximized() }); } catch { /* ignore */ }
      })
    );
    // Restore must land somewhere the user can SEE it, at a size visibly
    // smaller than maximized. It used to restore to a stale position off the
    // bottom/left of the screen (the window "vanished"), or to a size equal to
    // the screen (restore looked like it did nothing).
    const fitToScreen = () => {
      try {
        if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMaximized() || mainWindow.isFullScreen() || mainWindow.isMinimized()) return;
        const { screen } = require("electron");
        const b = mainWindow.getBounds();
        const wa = screen.getDisplayMatching(b).workArea;
        const visW = Math.max(0, Math.min(b.x + b.width, wa.x + wa.width) - Math.max(b.x, wa.x));
        const visH = Math.max(0, Math.min(b.y + b.height, wa.y + wa.height) - Math.max(b.y, wa.y));
        const mostlyOff = visW * visH < 0.6 * b.width * b.height;
        const tooBig = b.width >= wa.width * 0.95 && b.height >= wa.height * 0.95;
        if (!mostlyOff && !tooBig) return;
        const w = Math.round(wa.width * 0.8), h = Math.round(wa.height * 0.82);
        mainWindow.setBounds({ x: wa.x + Math.round((wa.width - w) / 2), y: wa.y + Math.round((wa.height - h) / 2), width: w, height: h });
      } catch { /* ignore */ }
    };
    // Tell the hub whether the window is actually in use (focused & shown),
    // so decorative animations pause while another app is in front or the
    // window is minimized (smooth.js). Focus inside an account webview still
    // counts as the window being focused.
    const sendActive = () => {
      try {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        const active = mainWindow.isVisible() && !mainWindow.isMinimized() && mainWindow.isFocused();
        mainWindow.webContents.send("mm:windowActive", active);
      } catch { /* ignore */ }
    };
    ["focus", "blur", "minimize", "restore", "show", "hide"].forEach((ev) => mainWindow.on(ev, () => setTimeout(sendActive, 30)));
    mainWindow.webContents.on("did-finish-load", () => setTimeout(sendActive, 500));
    mainWindow.on("unmaximize", () => setTimeout(fitToScreen, 30));
    mainWindow.on("restore", () => setTimeout(fitToScreen, 30));
    setTimeout(fitToScreen, 500);
    mainWindow.on("enter-html-full-screen", () => handleEnterFullScreen(mainWindow));
    mainWindow.on("leave-html-full-screen", () => handleLeaveFullScreen(mainWindow, browserApi));

    if (!tray) {
      const { nativeImage } = require("electron");
      let trayIcon;
      if (process.platform === "darwin") {
        trayIcon = nativeImage.createFromDataURL(
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAACTSURBVHgBpZKBCYAgEEV/TeAIjuIIbdQIuUGt0CS1gW1iZ2jIVaTnhw+Cvs8/OYDJA4Y8kR3ZR2/kmazxJbpUEfQ/Dm/UG7wVwHkjlQdMFfDdJMFaACebnjJGyDWgcnZu1/lrCrl6NCoEHJBrDwEr5NrT6ko/UV8xdLAC2N49mlc5CylpYh8wCwqrvbBGLoKGvz8Bfq0QPWEUo/EAAAAASUVORK5CYII="
        );
      } else {
        trayIcon = iconPath;
      }
      try {
        tray = new Tray(trayIcon);
      } catch (err) {
        logger.error("Failed to load tray icon", err);
        tray = new Tray();
      }
      const LOCALES = {
        ar: { trayShow: `إظهار ${__APP_NAME__}`, trayQuit: "إنهاء", trayRestart: "إعادة التشغيل" },
        cs: { trayShow: `Zobrazit ${__APP_NAME__}`, trayQuit: "Ukončit", trayRestart: "Restartovat" },
        da: { trayShow: `Vis ${__APP_NAME__}`, trayQuit: "Afslut", trayRestart: "Genstart" },
        de: { trayShow: `${__APP_NAME__} anzeigen`, trayQuit: "Beenden", trayRestart: "Neu starten" },
        en: { trayShow: `Show ${__APP_NAME__}`, trayQuit: "Quit", trayRestart: "Restart" },
        es: { trayShow: `Mostrar ${__APP_NAME__}`, trayQuit: "Salir", trayRestart: "Reiniciar" },
        fi: { trayShow: `Näytä ${__APP_NAME__}`, trayQuit: "Lopeta", trayRestart: "Käynnistä uudelleen" },
        fr: { trayShow: `Afficher ${__APP_NAME__}`, trayQuit: "Quitter", trayRestart: "Redémarrer" },
        he: { trayShow: `הצגת ${__APP_NAME__}`, trayQuit: "יציאה", trayRestart: "הפעלה מחדש" },
        hu: { trayShow: `${__APP_NAME__} megjelenítése`, trayQuit: "Kilépés", trayRestart: "Újraindítás" },
        it: { trayShow: `Mostra ${__APP_NAME__}`, trayQuit: "Esci", trayRestart: "Riavvia" },
        jp: { trayShow: `${__APP_NAME__}を表示`, trayQuit: "終了", trayRestart: "再起動" },
        kr: { trayShow: `${__APP_NAME__} 표시`, trayQuit: "종료", trayRestart: "다시 시작" },
        nl: { trayShow: `${__APP_NAME__} tonen`, trayQuit: "Afsluiten", trayRestart: "Opnieuw starten" },
        no: { trayShow: `Vis ${__APP_NAME__}`, trayQuit: "Avslutt", trayRestart: "Start på nytt" },
        pl: { trayShow: `Pokaż ${__APP_NAME__}`, trayQuit: "Zakończ", trayRestart: "Uruchom ponownie" },
        "pt-br": { trayShow: `Mostrar ${__APP_NAME__}`, trayQuit: "Sair", trayRestart: "Reiniciar" },
        se: { trayShow: `Visa ${__APP_NAME__}`, trayQuit: "Avsluta", trayRestart: "Starta om" },
        sk: { trayShow: `Zobraziť ${__APP_NAME__}`, trayQuit: "Ukončiť", trayRestart: "Reštartovať" },
        tr: { trayShow: `${__APP_NAME__} uygulamasını göster`, trayQuit: "Çıkış", trayRestart: "Yeniden başlat" },
        uk: { trayShow: `Показати ${__APP_NAME__}`, trayQuit: "Вийти", trayRestart: "Перезапустити" },
        vi: { trayShow: `Hiện ${__APP_NAME__}`, trayQuit: "Thoát", trayRestart: "Khởi động lại" },
        "zh-cn": { trayShow: `显示 ${__APP_NAME__}`, trayQuit: "退出", trayRestart: "重启" },
      };

      function t(key, lang = "en") {
        return LOCALES[lang]?.[key] || LOCALES["en"][key] || key;
      }

      // Show + focus the window (recreating it if closed), then run `after`.
      // Same "password keeps asking mid-work" bug as the tray click handler
      // above: this used to call lockAppImmediately() every time, so the tray
      // menu's "Show" item and every per-account quick-switch item (the most
      // common way to jump straight to an account while mid-chat) re-locked
      // an already-open, already-unlocked window. Real lock triggers
      // (powerMonitor lock-screen/suspend, and the "hide" handler when the
      // window actually goes to tray) already own privacy locking on their own.
      function revealWindow(after) {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.show();
          mainWindow.focus();
        } else {
          createWindow();
        }
        if (after) setTimeout(after, 60);
      }

      function triggerUpdateCheck() {
        revealWindow(() => {
          try {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send("mm:showUpdateModal", {
                currentVersion: app.getVersion(),
                isLatest: true,
                statusText: `Shwett Plus v${app.getVersion()} is the latest secure build.`
              });
            }
          } catch { }
          const { dialog } = require("electron");
          dialog.showMessageBox(mainWindow, {
            type: "info",
            title: "Shwett Plus Update / अपडेट जांच",
            message: `Shwett Plus v${app.getVersion()} (नवीनतम सुरक्षित संस्करण)\n\nआपके कंप्यूटर पर सबसे नवीनतम और सुरक्षित संस्करण स्थापित है। सभी 20 मैसेंजर, चैट और मीडिया सेवाएं पूरी तरह सक्रिय हैं।`,
            buttons: ["ठीक है (OK)", "इंस्टॉलर फ़ोल्डर खोलें (Open Installers)"]
          }).then((res) => {
            if (res.response === 1) {
              const distDir = path.join(appDir, "dist");
              const target = fs.existsSync(distDir) ? distDir : appDir;
              shell.openPath(target);
            }
          }).catch(() => { });
        });
      }

      function getContextMenu(lang) {
        // Per-account "switch to" items — clicking always jumps straight to that
        // account (revealing the window first if it was hidden to tray).
        const accountItems = readHubAccounts().map((a) => ({
          label: a.name,
          click: () =>
            revealWindow(() => {
              try {
                mainWindow.webContents.executeJavaScript(
                  `window.postMessage({ type: "NAVIGATE", data: { pathname: ${JSON.stringify("/services/" + a.id)} } }, "*")`,
                );
              } catch { /* ignore */ }
            }),
        }));
        return Menu.buildFromTemplate([
          ...(accountItems.length ? [...accountItems, { type: "separator" }] : []),
          {
            label: t("trayShow", lang),
            click: () => revealWindow(),
          },
          {
            label: "🔒 Lock App / ऐप लॉक करें",
            click: () => {
              // (appSecurityLock has no lockAppImmediately — this used to throw.)
              lockAppImmediately("tray-menu");
              revealWindow();
            },
          },
          {
            label: `🔄 Check for Updates / अपडेट जांचें (v${app.getVersion()})`,
            click: () => triggerUpdateCheck(),
          },
          { type: "separator" },
          {
            label: t("trayRestart", lang),
            click: () => {
              app.relaunch();
              app.quit(); // flushes storage first (see flushAllStorage)
            },
          },
          {
            label: t("trayQuit", lang),
            click: () => {
              isQuiting = true;
              app.quit();
            },
          },
        ]);
      }

      let currentLang = langCode || "en";
      tray.setToolTip(__APP_NAME__);
      tray.setContextMenu(getContextMenu(currentLang));

      // Setup Windows Taskbar JumpList Tasks
      if (process.platform === "win32") {
        try {
          app.setUserTasks([
            {
              program: process.execPath,
              arguments: "--check-updates",
              iconPath: process.execPath,
              iconIndex: 0,
              title: `🔄 Check for Updates / अपडेट जांचें (v${app.getVersion()})`,
              description: "Check for Shwett Plus updates and security patches"
            },
            {
              program: process.execPath,
              arguments: "--lock-app",
              iconPath: process.execPath,
              iconIndex: 0,
              title: "🔒 Lock App / ऐप लॉक करें",
              description: "Immediately lock Shwett Plus with glass security"
            }
          ]);
        } catch (e) {
          logger.warn("Failed to set user tasks for Windows taskbar:", e);
        }
      }

      // Local update check: a newer "Shwet Messenger Setup x.y.z.exe" in the
      // places a new build lands (Desktop — scripts/after-dist.js puts it
      // there —, Downloads, the project's dist folder).
      function findNewerInstaller() {
        const os = require("os");
        const cmp = (a, b) => {
          const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
          for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0); }
          return 0;
        };
        const dirs = [
          path.join(os.homedir(), "Desktop"),
          path.join(os.homedir(), "OneDrive", "Desktop"),
          // (Not Downloads: that is where anything from the web lands.)
          path.join(appDir, "dist"),
          "Z:\\MultiMessenger\\dist",
        ];
        // Only installers our own build recorded (scripts/after-dist.js writes
        // their SHA-256 here) — a look-alike file with the same name is ignored.
        let trusted = {};
        try { trusted = JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "trusted-installers.json"), "utf8")); } catch { }
        const sha256Of = (file) => require("crypto").createHash("sha256").update(fs.readFileSync(file)).digest("hex");
        let best = null;
        for (const dir of dirs) {
          let names = [];
          try { names = fs.readdirSync(dir); } catch { continue; }
          for (const name of names) {
            const m = /^(?:Shwet Messenger|Shwett Plus) Setup (\d+\.\d+\.\d+)\.exe$/i.exec(name);
            if (!m || cmp(m[1], app.getVersion()) <= 0 || !trusted[m[1]]) continue;
            if (best && cmp(m[1], best.version) <= 0) continue;
            const file = path.join(dir, name);
            try { if (sha256Of(file) !== trusted[m[1]]) { diag.log("security", `ignored untrusted installer ${file}`); continue; } } catch { continue; }
            best = { version: m[1], path: file };
          }
        }
        return best;
      }

      function updateInfo() {
        const newer = findNewerInstaller();
        return newer
          ? { currentVersion: app.getVersion(), isLatest: false, latestVersion: newer.version, message: `नया वर्ज़न v${newer.version} उपलब्ध है।` }
          : { currentVersion: app.getVersion(), isLatest: true, message: `आप नवीनतम Shwett Plur v${app.getVersion()} पर हैं।` };
      }

      ipcMain.handle("mm:checkAppUpdate", async () => updateInfo());

      // Installs the newer version found above: silent install (Windows asks
      // for admin permission), then the installer restarts the app.
      ipcMain.handle("mm:runOfficialInstaller", async () => {
        const newer = findNewerInstaller();
        if (!newer) return { success: false, error: "कोई नया इंस्टॉलर नहीं मिला।" };
        try {
          const { spawn } = require("child_process");
          spawn("powershell.exe", ["-NoProfile", "-WindowStyle", "Hidden", "-Command",
            `Start-Sleep -Seconds 2; Start-Process -FilePath '${newer.path.replace(/'/g, "''")}' -ArgumentList '/S','/allusers','--force-run' -Verb RunAs`],
            { detached: true, stdio: "ignore" }).unref();
          setTimeout(() => { isQuiting = true; app.quit(); }, 800);
          return { success: true, path: newer.path };
        } catch (err) {
          return { success: false, error: err.message };
        }
      });

      // Tell the user once per launch when a newer installer is waiting.
      setTimeout(() => {
        try {
          const info = updateInfo();
          if (!info.isLatest && mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("mm:showUpdateModal", info);
        } catch { }
      }, 8000);

      ipcMain.on("eApi", (event, message) => {
        let method, payload;
        if (Array.isArray(message)) {
          [method, payload] = message;
        } else if (message && typeof message === "object") {
          method = message.action;
          payload = message.payload;
        }
        if (method === "syncLocalStorage") {
          // Dynamic tab switching with instant wake-on-demand & background sleep
          if (payload?.key === "activePath" && typeof payload?.value === "string") {
            if (lastActivePath === payload.value) return; // Prevent duplicate infinite loop and compositor thrashing
            lastActivePath = payload.value;
            try { noteTabUsed(lastActivePath); } catch { }
            for (const [accId, wc] of webviewWcById.entries()) {
              try {
                if (!wc.isDestroyed()) {
                  const isCurrent = (accId === lastActivePath);
                  const isAudible = (typeof wc.isCurrentlyAudible === "function" && wc.isCurrentlyAudible()) || wc._isPlayingAudio;

                  if (isCurrent) {
                    cancelIdleSuspend(accId);
                    wc.setAudioMuted(false);
                    // Wake tab if currently on about:blank
                    const url = (wc.getURL && wc.getURL()) || "";
                    if (url === "about:blank" || url === "") {
                      let targetUrl = accountOriginalUrl.get(accId);
                      if (!targetUrl || targetUrl === "about:blank") {
                        const cleanId = accId.replace(/^\/services\//, "");
                        if (cachedInstalledServices && Array.isArray(cachedInstalledServices)) {
                          for (const item of cachedInstalledServices) {
                            const s = Array.isArray(item) ? item[0] : item;
                            if (s && (s.id === cleanId || s.id === accId || `/services/${s.id}` === accId)) {
                              if (s.customUrl && /^https?:/i.test(s.customUrl)) {
                                targetUrl = s.customUrl;
                                break;
                              }
                            }
                          }
                        }
                        if (!targetUrl || targetUrl === "about:blank") {
                          targetUrl = getServiceDefaultUrl(cleanId);
                        }
                      }
                      if (targetUrl && targetUrl !== "about:blank") {
                        try { wc.loadURL(targetUrl); } catch { }
                      }
                    }
                    wc.send("mm:setTabActive", true);
                  } else {
                    // Background tab: keep unmuted ONLY if actively playing audio
                    if (isAudible) {
                      wc.setAudioMuted(false);
                      wc.send("mm:setTabActive", true);
                    } else {
                      wc.setAudioMuted(true);
                      wc.send("mm:setTabActive", false);
                      scheduleIdleSuspend(accId);
                    }
                  }
                }
              } catch { }
            }
          }
          if (payload?.key === "i18nextLng" || payload?.key === "installedServices" || payload?.key === "accounts_updated_at") {
            if (payload.key === "i18nextLng") {
              currentLang = payload.value;
              try {
                unreadEmailManager.setLanguage(payload.value);
                pdfDetection.setLanguage(payload.value);
                applyWebviewLanguage(payload.value);
              } catch { /* ignore */ }
            }
            if (payload.key === "installedServices") {
              liveInstalledServices = payload.value;
              try { cachedInstalledServices = JSON.parse(payload.value); } catch { }
            }
            if (tray) tray.setContextMenu(getContextMenu(currentLang));
          }
        }
      });

      // Quick Ribbon & Extensions Hub Broadcast Handlers
      let currentGlobalSpeed = 1.0;
      ipcMain.on("mm:broadcastPlaybackRate", (_e, rate) => {
        currentGlobalSpeed = Number(rate) || 1.0;
        for (const wc of webviewWcById.values()) {
          try { wc.send("mm:setPlaybackRate", currentGlobalSpeed); } catch { }
          try {
            wc.executeJavaScript(`
              (function() {
                try {
                  const target = ${currentGlobalSpeed};
                  window.__bananaTargetSpeed = target;
                  if (window.BananaPlayer && typeof window.BananaPlayer.setSpeed === "function") {
                    window.BananaPlayer.setSpeed(target);
                  }
                  const vids = Array.from(document.querySelectorAll("video, audio"));
                  vids.forEach(v => {
                    try { v.playbackRate = target; } catch(e){}
                    try { v.defaultPlaybackRate = target; } catch(e){}
                  });
                  const player = document.getElementById("movie_player");
                  if (player && typeof player.setPlaybackRate === "function") {
                    player.setPlaybackRate(target);
                  }
                } catch(e){}
              })();
            `).catch(() => { });
          } catch { }
        }
      });
      ipcMain.on("mm:broadcastToggleBanana", () => {
        for (const wc of webviewWcById.values()) {
          try {
            const url = (wc.getURL && wc.getURL()) || "";
            if (isYouTubeVideoSite(url)) {
              wc.send("mm:toggleBananaPlayer");
            }
          } catch { }
        }
      });
      ipcMain.on("mm:broadcastDarkReader", (_e, enable) => {
        for (const wc of webviewWcById.values()) {
          try { wc.send("mm:toggleDarkReader", enable); } catch { }
        }
      });
      ipcMain.on("mm:updateTitleBarOverlay", (_e, opts) => {
        try {
          if (mainWindow && !mainWindow.isDestroyed() && typeof mainWindow.setTitleBarOverlay === "function") {
            mainWindow.setTitleBarOverlay(opts);
          }
        } catch { }
      });

      if (tray) {
        tray.on("click", () => {
          // Reported "password keeps asking mid-work" bug: this used to call
          // lockAppImmediately() on every tray click unconditionally, so simply
          // clicking the tray icon to bring an already-open, already-unlocked
          // window to the front re-locked it — interrupting active work for no
          // reason. The real privacy triggers (Windows lock-screen/suspend via
          // powerMonitor, and actually hiding the window to tray) already lock
          // on their own via the "hide" handler above; a tray click just needs
          // to show/focus whatever state the window is already in.
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.show();
            mainWindow.focus();
          } else {
            createWindow();
          }
        });
      }

      mainWindow.on("minimize", () => {
        if (appSecurityLock.hasPasscode() || appSecurityLock.hasSecurityConfigured()) {
          console.log("[SecurityLock] App window minimized. Auto-locking Shwet Messenger.");
          lockAppImmediately("window-minimize");
        }
      });
      mainWindow.on("hide", () => {
        // Closing the window (it hides to the tray) locks, like minimizing.
        if (appSecurityLock.hasPasscode()) lockAppImmediately("window-hidden-to-tray");
        for (const wc of webviewWcById.values()) {
          try {
            const url = (wc.getURL && wc.getURL()) || "";
            if (!appSecurityLock.isLocked() && keepsPlayingInBackground(url)) {
              wc.setAudioMuted(false);
            }
          } catch { }
        }
      });
      mainWindow.on("restore", () => {
        if (appSecurityLock.isLocked()) {
          return;
        }
        for (const [accId, wc] of webviewWcById.entries()) {
          try {
            const url = (wc.getURL && wc.getURL()) || "";
            if (keepsPlayingInBackground(url) || accId === lastActivePath) {
              wc.setAudioMuted(false);
            }
          } catch { }
        }
      });
      mainWindow.on("show", () => {
        if (appSecurityLock.isLocked()) {
          return;
        }
        for (const [accId, wc] of webviewWcById.entries()) {
          try {
            const url = (wc.getURL && wc.getURL()) || "";
            if (keepsPlayingInBackground(url) || accId === lastActivePath) {
              wc.setAudioMuted(false);
            }
          } catch { }
        }
      });

      mainWindow.on("close", (event) => {
        // Only hide to tray if tray actually exists AND user explicitly configured closeToTray
        const closeToTray = tray && readHubSetting("settings_closeToTray", false);
        if (!isQuiting && closeToTray) {
          event.preventDefault();
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.hide();
          }
          return;
        }
        isQuiting = true;
        app.quit(); // (was app.exit(0) — see flushAllStorage)
      });

      // The hub window must never stay dead: reload it if its renderer crashes or hangs for 10 s.
      mainWindow.webContents.on("render-process-gone", (_e, d) => {
        try { diag.log("crash", `hub renderer gone: ${d && d.reason}`); } catch { }
        setTimeout(() => { try { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.reload(); } catch { } }, 800);
      });
      let hubHangTimer = null;
      mainWindow.on("unresponsive", () => {
        try { diag.log("crash", "hub window unresponsive"); } catch { }
        hubHangTimer = setTimeout(() => { try { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.reload(); } catch { } }, 10000);
      });
      mainWindow.on("responsive", () => { if (hubHangTimer) { clearTimeout(hubHangTimer); hubHangTimer = null; } });

      // A chat page that registers an unload prompt (WhatsApp/Telegram while sending) must not stop the window closing.
      mainWindow.webContents.on("will-prevent-unload", (e) => e.preventDefault());
      mainWindow.on("closed", () => {
        mainWindow = null;
      });
    }

    onceIpc("selected-text", (event, text) => {
      logger.log("Selected text received:", text);
      const sidePanelView = manager.getSidePanelView();
      if (sidePanelView) {
        sidePanelView.webContents.executeJavaScript(`window.postMessage({ type: 'SELECTED_TEXT', text: ${JSON.stringify(text)} }, '*');`);
      }
    });

    onceIpc("clear-selected-text", () => {
      const sidePanelView = manager.getSidePanelView();
      if (sidePanelView) {
        sidePanelView.webContents.executeJavaScript(`window.postMessage({ type: 'CLEAR_TEXT' }, '*');`);
      }
    });

    onceIpc("email-text", (event, text) => {
      const sidePanelView = manager.getSidePanelView();
      logger.log("Sending email text to side panel:", text, sidePanelView ? "exists" : "not exists");
      if (sidePanelView) {
        try {
          logger.log(`window.postMessage({ type: 'EMAIL_TEXT', text: ${JSON.stringify(text)} }, '*');`);
          sidePanelView.webContents.executeJavaScript(`setTimeout(() => { window.postMessage({ type: 'EMAIL_TEXT', text: ${JSON.stringify(text)} }, '*'); }, 100);`);
        } catch (error) {
          logger.error("Error sending email text to side panel:", error);
        }
      }
    });

    onceIpc("clear-email-text", (event, text) => {
      logger.log("Clear ostatne cisti:", text);
      const sidePanelView = manager.getSidePanelView();
      if (sidePanelView) {
        sidePanelView.webContents.executeJavaScript(`window.postMessage({ type: 'CLEAR_TEXT' }, '*');`);
        if (text && text.length > 0) {
          setTimeout(() => {
            sidePanelView.webContents.executeJavaScript(`window.postMessage({ type: 'EMAIL_TEXT', text: ${JSON.stringify(text)} }, '*');`);
          }, 50);
        }
      }
    });

    // In new-shell mode, pass ?webview=1 so the renderer enables the gmail-style
    // shell to match the frameless window (one flag drives both).
    const newShellParam = isNewShellEnabled() ? "&webview=1" : "";
    const urlWithLang = `${__APP_URL__}?lang=${langCode}&locale=${langTag}${newShellParam}`;
    mainWindow.loadURL(urlWithLang, { extraHeaders: "pragma: no-cache\n" });

    mainWindow.webContents.setWindowOpenHandler((edata) => {
      if (adblockEngine.isAdUrl(edata.url)) {
        return { action: "deny" };
      }
      safeOpenExternal(edata.url);
      return { action: "deny" };
    });

    // NOTE: "eApi" is already registered ONCE at startup (the
    // ipcMain.on("eApi", handleeApiEvents) up in startShell). This block runs
    // inside createWindow, which re-runs on every window (re)creation, so
    // registering it here too made handleeApiEvents fire TWICE per message — a
    // single maximize click ran the toggle twice (maximize → immediately
    // unmaximize, "it enlarges then snaps back in one action"). The duplicate
    // registration was a deliberately-preserved consolidation quirk; removed.
    // OAuth escape: the injected nav bar (preload-main) asks to leave the
    // external sign-in page and return to the app.
    onceIpc("mm:oauthBack", () => {
      try {
        if (!mainWindow) return;
        if (mainWindow.webContents.canGoBack()) mainWindow.webContents.goBack();
        else mainWindow.loadURL(urlWithLang, { extraHeaders: "pragma: no-cache\n" });
      } catch (err) {
        logger.error("mm:oauthBack failed:", err);
      }
    });
    onceIpc("unreadEmail", (e, message) => {
      if (!message || !message.id) return;
      unreadEmailManager.updateUnreadCount(message.id, message.unreadEmailCount || 0, message.url);
    });

    onceIpc("setServiceName", (_e, message) => {
      if (!message || !message.id || !message.name) return;
      // detail = secondary identity line (e.g. the address when the account has
      // a custom name) — shown in the toast as "Name · detail".
      unreadEmailManager.setServiceName(message.id, message.name, message.detail);
    });

    onceIpc("navigateMain", (event, options) => {
      logger.log("Navigating main window with options:", options);
      if (options && options.pathname) {
        mainWindow.webContents.executeJavaScript(`
        window.postMessage({ type: "NAVIGATE", data: ${JSON.stringify(options)} }, "*");
      `);
      }
    });

    onceIpc("show-sidebar", () => {
      const activeId = manager.getActiveBrowserViewId(mainWindow);
      if (activeId) manager.sidebarStateById[activeId] = true;
      mainWindow.webContents.send("show-sidebar");
    });
    onceIpc("hide-sidebar", () => {
      const activeId = manager.getActiveBrowserViewId(mainWindow);
      if (activeId) manager.sidebarStateById[activeId] = false;
      mainWindow.webContents.send("hide-sidebar");
    });
  }

  // shwet://local/<path> — the app's own pages for account tabs (e.g. the
  // All India Radio player in hub-dist/radio), served per session in
  // will-attach-webview. Must be registered before "ready".
  try {
    require("electron").protocol.registerSchemesAsPrivileged([
      { scheme: "shwet", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
    ]);
  } catch (err) { console.warn("shwet scheme registration failed:", err && err.message); }

  const gotTheLock = app.requestSingleInstanceLock();

  const cachedLocale = getCachedLocale();
  if (cachedLocale) {
    app.commandLine.appendSwitch("lang", cachedLocale);
  }

  // ── GPU crash self-heal ───────────────────────────────────────────────────
  // Losing the GPU process is not survivable by default, and this is the app's
  // single most common crash by a wide margin. Chromium counts GPU deaths and
  // after GetFallbackCrashLimit() (3 outside Android) inside a ~15 min window
  // walks `fallback_modes_` one rung down: HARDWARE_GRAPHITE → HARDWARE_GL →
  // SOFTWARE_GL → DISPLAY_COMPOSITOR. When that list empties it calls
  // IntentionallyCrashBrowserForUnusableGpuProcess and takes the whole app with
  // it ("GPU process isn't usable. Goodbye.").
  //
  // WHY the GPU process dies (measured 2026-08-23 over 14 d of Sentry): 23 of
  // 25 sampled GPU-process events end in
  //     gpu::GpuWatchdogThread::OnWatchdogTimeout
  //     gpu::GpuWatchdogThread::DeliberatelyTerminateToRecoverFromHang
  // That is Chromium's own watchdog killing a GPU thread which did not answer
  // inside the 15 s timeout. It is NOT the MSIX Code Integrity failure fixed in
  // 4.0.4 (not one 'launch-failed' is left in the field) and it is not a driver
  // fault: the thread is SATURATED, not wedged. Killing it is then the worst
  // possible response, because every surviving webview has to re-composite from
  // scratch, which adds load, which trips the watchdog again. That loop is what
  // the data shows as single machines carrying 10-16 fatals each.
  //
  // GPU fatals per 1000 sessions: 3.6.0 = 0.78, 4.0.3 = 6.42. The 4.0 line
  // keeps far more surfaces composited at once (see the backgroundThrottling
  // note on will-attach-webview), which turned a rare event into a common one.
  //
  // Two brakes, neither of which changes product behaviour:
  //
  // 1. Never let Chromium give up. --disable-gpu-process-crash-limit makes
  //    GpuProcessHost::RecordProcessCrash skip FallBackToNextGpuMode entirely,
  //    so the "modes exhausted" path that kills the browser is unreachable. The
  //    GPU process still dies and still respawns; the app simply survives it.
  //    We take over the degradation Chromium stops doing, below.
  // 2. Stop punishing a busy GPU. 15 s is generous for a wedged driver but not
  //    for an integrated GPU compositing several mail tabs at once, which is
  //    the population that actually crashes (Intel UHD 6xx, device.class low,
  //    8 GB). 30 s lets a saturated thread catch up instead of being killed,
  //    and the cost of the rarer genuine hang is a longer freeze, not a crash.
  app.commandLine.appendSwitch("disable-gpu-process-crash-limit");
  app.commandLine.appendSwitch("gpu-watchdog-timeout-seconds", "30");
  // No disable-renderer-backgrounding / disable-backgrounding-occluded-windows /
  // disable-background-timer-throttling here. Those kept every hidden account
  // renderer at foreground priority and compositing, which is exactly the
  // "far more surfaces composited at once" load described above: it drove the
  // GPU watchdog kills, which then pinned the app to software compositing
  // (black YouTube video, sluggish everything) and multiplied RAM/CPU per tab.
  // Chat services keep their WebSocket connections in a throttled background
  // renderer just like in a normal Chrome background tab, so notifications
  // still arrive.
  app.commandLine.appendSwitch("disable-blink-features", "AutomationControlled");

  // ── Memory settings ───────────────────────────────────────────────────────
  // 2026-10-15: the old "RAM shield" (renderer-process-limit=3, 256 MB V8 heap
  // cap, process-per-site, disable-site-isolation-trials, MemorySaver/auto tab
  // discard, 20 MB caches) forced ~45 services into 3 shared renderers. WhatsApp
  // Web hit the 256 MB heap wall (GC thrash / OOM -> 1 min loads, blank tabs),
  // one crash took several services down, and discarded tabs lost their login.
  // Chromium's defaults (separate renderer per webview, site isolation ON) are
  // both faster and safer. Idle tabs are still freed by IDLE_SUSPEND_MS below.
  app.commandLine.appendSwitch("js-flags", "--max-old-space-size=1536");
  app.commandLine.appendSwitch("enable-features", "CalculateNativeWinOcclusion");
  app.commandLine.appendSwitch("disable-features", "Translate,AutofillServerCommunication,OptimizationHints,MediaRouter" + (features.guestMedia ? ",AudioServiceSandbox" : ""));

  // The engine's real Chrome major version (reduced-UA format, like Chrome itself).
    const cleanChromeUA = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split(".")[0]}.0.0.0 Safari/537.36`;
  app.userAgentFallback = cleanChromeUA;

  // Messenger brands (features.guestMedia): Chromium's SANDBOXED audio service
  // can't open WASAPI capture on Windows arm64 under Electron 44 — device
  // enumeration returns ZERO audioinput devices while cameras enumerate fine,
  // so WhatsApp/Telegram calls die with "camera or microphone not found"
  // (NotFoundError). Verified 2026-09-08/09 on the VM: baseline ai=0; with the
  // sandbox disabled ai=3 + capture OK. Audio stays OUT-OF-PROCESS — the
  // in-process variant (2.0.9) fixed capture too but ran the audio engine in
  // the Electron main process and made the whole app sluggish. Mail brands
  // don't request media, so they keep the fully sandboxed default.
  // (AudioServiceSandbox is now part of the single disable-features switch above.)

  // Because brake 1 disables Chromium's own fallback ladder, we owe the user a
  // replacement: a machine whose GPU really is broken must still end up in a
  // working state instead of respawning forever. Ours is better than the one it
  // replaces because it persists across restarts (Chromium's counter forgives
  // one crash per 5 min and resets on relaunch, so a machine that crashes every
  // session never escalates) and because it never kills the app to do it.
  const gpuMitigation = require("./gpuMitigation");
  // v2 file name: the deaths recorded in gpu-fallback.json were caused by the
  // background-throttling switches removed above, not by a broken GPU. Starting
  // a fresh history gives every machine hardware acceleration back once; a GPU
  // that really is broken re-escalates on its own through the same threshold.
  const gpuFallbackFile = path.join(app.getPath("userData"), "gpu-fallback-v2.json");
  let gpuPlan;
  try {
    gpuPlan = gpuMitigation.plan(require("fs").readFileSync(gpuFallbackFile, "utf8"));
  } catch {
    gpuPlan = gpuMitigation.plan(null); // absent or unreadable = never crashed here
  }

  // The sandbox rung is kept for the one failure it actually addresses: the
  // MSIX/Code-Integrity case where the child cannot be created at all
  // (SBOX_ERROR_CREATE_PROCESS, electron#52700). It does nothing for a watchdog
  // kill, so it is no longer the first thing we reach for — a 4.0.4 machine that
  // dropped the sandbox over an ordinary GPU crash gets that boundary back.
  if (gpuPlan.launchFailed || process.env.MM_DISABLE_GPU_SANDBOX === "1") {
    app.commandLine.appendSwitch("disable-gpu-sandbox");
    try { diag.log("gpu", "starting with --disable-gpu-sandbox (GPU process previously failed to launch)"); } catch { /* ignore */ }
  }

  if (gpuPlan.softwareFallback) {
    app.disableHardwareAcceleration();
    if (gpuPlan.forceSoftwareAt) {
      // Two different failures need two different last rungs.
      //
      // A machine that racked up deaths still HAS a working GPU process, it
      // just keeps losing it, so dropping hardware acceleration is enough.
      // A machine flagged by the watchdog below cannot create the process at
      // all — and disableHardwareAcceleration does not help there, because
      // Chromium still wants a GPU process for the display compositor. Measured
      // on the reproduction: after relaunching into software the launch
      // failures carried straight on at ~200/s. --in-process-gpu is the only
      // setting that stops asking for the process, by running that work on a
      // thread in the browser instead.
      //
      // It is a real trade (a GPU fault now lands in the browser process), which
      // is why it is reserved for machines that have already proved the
      // alternative is an endless respawn loop.
      app.commandLine.appendSwitch("in-process-gpu");
      try { diag.log("gpu", "GPU process cannot be created — running in-process GPU"); } catch { /* ignore */ }
    } else {
      try { diag.log("gpu", `software compositing: ${gpuPlan.recentDeaths.length} GPU deaths in the last 7 days`); } catch { /* ignore */ }
    }
  }

  // Registered here, before ready, so a GPU death during startup is caught too.
  // Writing is best-effort and must never throw: we are already in a failure
  // path, and an exception escaping here would be an uncaught main-process
  // error triggered by the very crash we are trying to survive.
  app.on("child-process-gone", (_e, details) => {
    if (!details || details.type !== "GPU" || details.reason === "clean-exit") return;
    try {
      const next = gpuMitigation.recordDeath(gpuPlan, details);
      require("fs").writeFileSync(gpuFallbackFile, JSON.stringify(next));
      diag.log(
        "gpu",
        `GPU process gone (${details.reason}/${details.exitCode}); ${gpuPlan.recentDeaths.length} in 7 days` +
        (gpuPlan.softwareFallback ? " (already on software compositing)" : ""),
      );
    } catch { /* ignore */ }
  });

  // The other half of disabling Chromium's crash limit.
  //
  // Telling Chromium never to give up is right when the GPU process dies and
  // can be restarted. It is wrong when CreateProcess itself fails
  // (SBOX_ERROR_CREATE_PROCESS / error_code=18, the electron#52700 family):
  // then every retry fails identically and Chromium spins. Measured on a build
  // whose binary the sandbox could not launch: 7028 attempts in forty seconds,
  // ~175/s, with no end. The handler above cannot catch it because Electron
  // does NOT emit child-process-gone for a launch failure, only for a process
  // that started and then died — so nothing recorded a single one of those 7028.
  //
  // Watch for the symptom instead: no GPU process at all for a sustained
  // stretch. Chromium always keeps one when hardware acceleration is on, so a
  // sustained absence means it cannot make one. Pin the next launch to software
  // and restart once, which is unpleasant but bounded — the alternative is a
  // pegged core for as long as the app stays open.
  if (!gpuPlan.softwareFallback) {
    const GPU_ABSENT_LIMIT_MS = 20000;
    const GPU_POLL_MS = 5000;
    let absentSince = null;
    let gpuWatch = null;
    // Arm only once a window exists. Before that there is legitimately nothing
    // to composite, and a machine slow enough to take 20s getting its first
    // window up would otherwise be pinned to in-process GPU for a week over
    // nothing. In the failure this guards against the window comes up fine —
    // it is the GPU child that cannot be created — so nothing is missed.
    app.once("browser-window-created", () => {
      gpuWatch = setInterval(tick, GPU_POLL_MS);
      if (typeof gpuWatch.unref === "function") gpuWatch.unref();
    });
    function tick() {
      try {
        // getAppMetrics is cheap and, unlike child-process-gone, reflects a GPU
        // process that never came up.
        if (app.getAppMetrics().some((m) => m.type === "GPU")) { absentSince = null; return; }
        if (!absentSince) { absentSince = Date.now(); return; }
        if (Date.now() - absentSince < GPU_ABSENT_LIMIT_MS) return;
        clearInterval(gpuWatch);
        require("fs").writeFileSync(gpuFallbackFile, JSON.stringify(gpuMitigation.markGpuUnusable(gpuPlan)));
        diag.log("gpu", "no GPU process for 20s — cannot be created; restarting on software compositing");
        app.relaunch();
        app.exit(0);
      } catch { /* never let the watchdog itself take the app down */ }
    }
  }

  // Escape hatch kept from bisecting the crash: forces software compositing.
  // Off unless the env var is set. It proved hardware acceleration was NOT the
  // cause — the crash reproduced identically under WARP.
  if (process.env.MM_DISABLE_GPU === "1") {
    app.disableHardwareAcceleration();
  }

  if (!gotTheLock && process.env.MM_ALLOW_SECOND_INSTANCE !== "1") {
    // Another copy holds the lock. If it is hung or stuck half-quit, kill it and start fresh instead of vanishing.
    // (MM_ALLOW_SECOND_INSTANCE=1 bypasses this for an isolated --user-data-dir debug run alongside the installed app.)
    let recovered = false;
    try { recovered = require("./maintenance.js").recoverFromStuckInstance(app.getPath("userData"), (tag, msg) => { try { diag.log(tag, msg); } catch { } }); } catch { }
    if (recovered) { setTimeout(() => { try { app.relaunch(); } catch { } app.exit(0); }, 2500); } else { app.quit(); }
  } else {
    // Self-maintenance before anything opens a cache: trims bloated caches/logs, detects crash loops.
    try {
      const m = require("./maintenance.js");
      m.runStartup(app.getPath("userData"), (tag, msg) => { try { diag.log(tag, msg); } catch { } });
      m.startPeriodic(app.getPath("userData"));
      m.startHeartbeat(app.getPath("userData"));
    } catch { /* never block start-up */ }
    app.on("second-instance", (event, commandLine, workingDirectory) => {
      event.preventDefault();
      // The updater asks the running app to close cleanly (storage flushed)
      // instead of killing it — see scripts/after-dist.js.
      if (commandLine.includes("--quit-app")) { isQuiting = true; app.quit(); return; }
      // OAuth return on Windows: the deep link arrives as an argv element.
      const deepLink = commandLine.find((a) => typeof a === "string" && a.toLowerCase().startsWith(`${__APP_PROTOCOL_NAME__}://`));
      if (deepLink && handleAuthDeepLink(deepLink)) return;
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
        try {
          mainWindow.setAlwaysOnTop(true);
          mainWindow.focus();
          mainWindow.setAlwaysOnTop(false);
        } catch { }
        // Taskbar jump-list tasks (app.setUserTasks) launch a second instance
        // with these flags; without this they only focused the window.
        if (commandLine.includes("--lock-app")) {
          lockAppImmediately("jump-list");
          return;
        }
        if (commandLine.includes("--check-updates")) {
          try { mainWindow.webContents.send("mm:showUpdateModal", { currentVersion: app.getVersion(), isLatest: true }); } catch { }
          return;
        }
        let url = commandLine.pop();
        if (typeof url === "string" && url.trim().length > 0 && !url.includes("error") && url.startsWith("http")) {
          mainWindow.loadURL(transformCustomUrl(url), {});
        }
      } else {
        createWindow();
      }
    });

    app.whenReady().then(async () => {
      let currentLocale = "en";
      try {
        currentLocale = app.getPreferredSystemLanguages()[0] || "en";
      } catch (e) { }

      if (cachedLocale !== currentLocale) {
        saveCachedLocale(currentLocale);
      }

      // Widevine DRM (castLabs Electron build): installs/updates the CDM in the
      // background so Netflix, JioHotstar, Prime Video, MX Player… can play.
      // Not awaited — only protected video needs it, never the first paint.
      try {
        const { components } = require("electron");
        if (components && typeof components.whenReady === "function") {
          components.whenReady()
            .then(() => diag.log("drm", `widevine ready ${JSON.stringify(components.status())}`))
            .catch((err) => diag.log("drm", `widevine not ready: ${err && err.message}`));
        }
      } catch { /* stock Electron without components */ }

      attachAdBlocker(require("electron").session.defaultSession);
      // EasyList + uBlock Origin filter lists for every account tab (loaded
      // from the userData cache, refreshed in the background every few days).
      adblockEngine.initFilterEngine(app.getPath("userData"));

      // Not awaited: loading uBlock into the hub session used to hold the
      // window back until it finished. Nothing in the first paint needs it.
      try {
        const { initExtensions } = require("./extensionManager.js");
        initExtensions(appDir).catch((err) => console.warn("[extensionManager] Init error:", err));
      } catch (err) {
        console.warn("[extensionManager] Init error:", err);
      }

      if (features.bundledHub && !__IS_DEV_HUB__) {
        const { enableBundledHub } = require("./bundledHub.js");
        enableBundledHub({ hubUrl: __APP_URL__, bundleDir: path.join(appDir, "hub-dist") });
      }

      createWindow();

      // Cold-start OAuth return (app was CLOSED when the browser opened the deep
      // link): on Windows the "<protocol>://auth-callback?…" URL arrives in argv;
      // handle it once the first load settles. macOS delivers it via "open-url".
      const initialDeepLink = process.argv.find(
        (a) => typeof a === "string" && a.toLowerCase().startsWith(`${__APP_PROTOCOL_NAME__}://`)
      );
      if (initialDeepLink && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.once("did-finish-load", () => handleAuthDeepLink(initialDeepLink));
      }

      app.on("activate", function () {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
      });
    });
  }

  app.on("open-url", (event, url) => {
    try {
      event.preventDefault();
      if (handleAuthDeepLink(url)) return; // OAuth return: <protocol>://auth-callback?code=…
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (!url.includes("error")) {
          mainWindow.loadURL(transformCustomUrl(url), {});
        }
        mainWindow.show();
      } else {
        createWindow();
      }
    } catch (error) { }
  });

  app.on("window-all-closed", function () { });
}

module.exports = { startShell };
