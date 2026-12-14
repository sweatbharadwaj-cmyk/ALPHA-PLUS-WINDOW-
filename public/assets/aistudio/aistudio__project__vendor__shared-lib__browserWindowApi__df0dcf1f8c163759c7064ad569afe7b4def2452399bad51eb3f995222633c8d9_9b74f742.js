// browserWindowApi.js
const { session, app } = require("electron");
const path = require("path");
const fs = require("fs");
const settingsManager = require("./settingsManager.js");
const manager = require("./browserView/manager");
const { openModalWindow } = require("./openTopmostWindow.js");
const hubStateBackup = require("./hubStateBackup.js");

// Collect every session whose cache we measure / clear for "Offload storage":
// the default session, each account partition the renderer passes, plus the
// shared v2-shell partitions (AI panel + legacy sidebar). fromPartition loads a
// persisted partition on demand, so on-disk caches are covered even when the
// account isn't currently attached.
function storageSessions(payload) {
  const parts = Array.isArray(payload && payload.partitions) ? payload.partitions.slice() : [];
  for (const p of ["persist:mm-ai", "persist:sidebar"]) if (!parts.includes(p)) parts.push(p);
  const sessions = [session.defaultSession];
  const seen = new Set();
  for (const p of parts) {
    if (!p || seen.has(p)) continue;
    seen.add(p);
    try { sessions.push(session.fromPartition(p)); } catch { /* ignore */ }
  }
  return sessions;
}
async function totalCacheBytes(sessions) {
  let total = 0;
  for (const s of sessions) { try { total += await s.getCacheSize(); } catch { /* ignore */ } }
  return total;
}

/**
 * Provides an API for controlling the main BrowserWindow and its BrowserViews.
 * @param {BrowserWindow} mainWindow - The main Electron BrowserWindow instance.
 * @param {string} appUrl - The main application URL.
 * @param {string} [appName] - Brand name from config.js (__APP_NAME__); used for
 *   brand-specific on-disk paths such as the Screenshot Studio output folder.
 * @returns {Object} API methods for window and view management.
 */
function browserWindowApi(mainWindow, appUrl, appName) {
  const shotsDirName = `${String(appName || "app").toLowerCase()}-shots`;
  let localStorageState = {};
  let lastSentryUserId = null;
  hubStateBackup.init(appUrl);

  return {
    getWebViewInstances: manager.getBrowserViewInstances,

    navigate: (params) => manager.createBrowserView({ ...params, mainWindow, localStorageState }) || { ok: true },

    navigateInSidebar: (params) => manager.navigateInSidebar({ ...params, mainWindow }) || { ok: true },

    resize: (params) => manager.resizeBrowserView({ ...params, mainWindow }) || { ok: true },

    resizeSidebar: (params) => manager.resizeSidebarBrowserView({ ...params, mainWindow }) || { ok: true },

    hide: () => {
      manager.hideAllBrowserViews();
      manager.hideSidePanel && manager.hideSidePanel({ mainWindow });
      return { ok: true };
    },

    goBack: (params) => (manager.goBack(params), { ok: true }),

    goForward: (params) => (manager.goForward(params), { ok: true }),

    reload: (params) => (manager.reload(params), { ok: true }),

    get: (id) => manager.get(id),

    remove: (params) => manager.removeBrowserView({ ...params, mainWindow }) || { ok: true },

    goHome: (params) => (manager.goHome(params), { ok: true }),

    initializeAllBrowserViews: (params) => manager.initializeAllBrowserViews({ ...params, mainWindow, localStorageState }) || { ok: true },

    cleanUpUnusedBrowserViewDirectories: () => {
      // Backup-before-cleanup gate (MIGRATION_PLAN.md §5.1.9): never delete
      // partition dirs unless this session persisted hub-state.json and the
      // mirror holds a parseable, non-empty installedServices.
      if (!hubStateBackup.safeToCleanup(localStorageState)) {
        return { ok: true, skipped: "awaiting-hub-state-backup" };
      }
      return manager.cleanUpUnusedBrowserViewDirectories() || { ok: true };
    },

    close: () => (mainWindow.close(), { ok: true }),

    maximize: () => {
      // Plain native toggle. Reliable now that the window keeps native chrome
      // behaviour on Windows (titleBarStyle:'hidden' in options.js) — Electron
      // tracks the maximized state and restores the previous bounds itself.
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
        return { ok: true, maximized: false };
      }
      mainWindow.maximize();
      return { ok: true, maximized: true };
    },

    minimize: () => (mainWindow.minimize(), { ok: true }),

    refresh: () => (mainWindow.loadURL(appUrl), { ok: true }),

    sticky: () => {
      const active = !mainWindow.isAlwaysOnTop();
      mainWindow.setAlwaysOnTop(active);
      // Classic-shell visual indicator — guard the selector so it never throws
      // in the new shell (where .title-bar__sticky doesn't exist).
      try {
        mainWindow.webContents
          .executeJavaScript(`{const el=document.querySelector('.title-bar__sticky'); if(el) el.classList.toggle('title-bar__sticky--active', ${active});}`)
          .catch(() => {});
      } catch { /* ignore */ }
      return { ok: true, alwaysOnTop: active };
    },

    enableDarkMode: () => {
      manager.getBrowserViewInstances().forEach((item) => {
        item.view.webContents.executeJavaScript(`window.electron.enableDarkMode();`);
      });
      return { ok: true };
    },

    disableDarkMode: () => {
      manager.getBrowserViewInstances().forEach((item) => {
        item.view.webContents.executeJavaScript(`window.electron.disableDarkMode();`);
      });
      return { ok: true };
    },

    syncLocalStorage: (arg) => {
      // Record raw renderer values BEFORE manager coerces types (backup fidelity).
      hubStateBackup.record(arg);
      // Give the MAIN-process Sentry the same anonymous install id the renderer
      // reports under. Sentry.init runs before any window exists, so the id can
      // only be attached once the renderer has mirrored its localStorage here.
      // Without it native crashes arrive with "Users 0/0" and there is no way
      // to tell one machine crashing repeatedly from many crashing once.
      try {
        const id = arg && (arg.key === "app_install_id" ? arg.value : arg.app_install_id);
        if (id && id !== lastSentryUserId) {
          lastSentryUserId = id;
          require("@sentry/electron/main").setUser({ id: String(id) });
        }
      } catch { /* Sentry absent in a degraded build — never break the sync */ }
      return manager.syncLocalStorage(manager, localStorageState, arg) || { ok: true };
    },

    getHubStateBackup: () => hubStateBackup.getBackup(),

    // --- Problem reporting (Help & support) --------------------------------
    // The tail returned here is EXACTLY what a sent report attaches — the
    // preview in the dialog and the payload can never diverge.
    diagTail: () => require("./diag.js").tail(60_000),
    sendReport: (p) => require("./reportSender.js").send({
      message: p && p.message,
      email: p && p.email,
      tags: (p && p.tags) || {},
      appVersion: require("electron").app.getVersion(),
      appSlug: (p && p.slug) || "multimail",
    }),

    /**
     * Is PDFly installed (MSIX identity check, cached; false off-Windows)?
     * Used by the What's New modal to decide the paid-tier cross-promo card.
     * @returns {Promise<{ installed: boolean }>}
     */
    isPdflyInstalled: async () => {
      const installed = await require("./pdfDetection.js").checkPdflyInstalled();
      return { installed };
    },

    /**
     * LEGACY compat shim: the PDF-watcher feature that consumed this flag was
     * replaced by Smart PDF detection (pdfDetection.js), but the prebuilt
     * sibling hub bundles (apps/[star]/hub-dist) still call these two handlers, so
     * they stay as harmless setting writes.
     * @param {Object} payload - { shown: boolean }
     */
    setOfferNotificationShown: (payload, event) => {
      const shown = !!(payload && payload.shown);
      settingsManager.set("offerNotificationShown", shown);

      if (event && event.sender) {
        event.sender.send("main:offerNotificationState", shown);
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.executeJavaScript(`localStorage.setItem('offerNotifications', ${JSON.stringify(shown)});`);
      }
      return { ok: true, shown };
    },

    /**
     * Gets the current value of offerNotificationShown.
     * @returns {{ shown: boolean }}
     */
    getOfferNotificationShown: (_payload, event) => {
      const value = !!settingsManager.get("offerNotificationShown");
      if (event && event.sender) {
        event.sender.send("main:offerNotificationState", value);
      }
      return { shown: value };
    },

    openModalWindow: (url) => {
      openModalWindow(url, mainWindow);
      return { ok: true };
    },

    openDevTools: () => {
      mainWindow.webContents.openDevTools();
      return { ok: true };
    },

    // "Offload storage": measure the reclaimable HTTP cache across all account
    // partitions (payload.partitions) + shared/default sessions.
    getCacheSize: async (payload) => {
      const bytes = await totalCacheBytes(storageSessions(payload));
      return { bytes };
    },

    // Screenshot Studio: resize the window to an exact content size, capture
    // the composited page (webview guests included — OOPIF), save a PNG under
    // Desktop/<brand>-shots/ and restore the previous size. The renderer
    // hides the Studio panel before calling this.
    captureShot: async (payload) => {
      const { width = 1600, height = 900, name = "shot" } = payload || {};
      const prev = mainWindow.getContentBounds();
      const wasMaximized = mainWindow.isMaximized();
      const needResize = prev.width !== width || prev.height !== height;
      if (needResize) {
        if (wasMaximized) mainWindow.unmaximize();
        mainWindow.setContentSize(width, height);
        await new Promise((r) => setTimeout(r, 500)); // relayout + webview repaint
      }
      const image = await mainWindow.webContents.capturePage();
      const dir = path.join(app.getPath("desktop"), shotsDirName);
      fs.mkdirSync(dir, { recursive: true });
      const safe = String(name).replace(/[^a-z0-9._-]+/gi, "_");
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const file = path.join(dir, `${safe}-${stamp}.png`);
      fs.writeFileSync(file, image.toPNG());
      if (needResize) {
        if (wasMaximized) mainWindow.maximize();
        else mainWindow.setContentSize(prev.width, prev.height);
      }
      const size = image.getSize();
      return { path: file, width: size.width, height: size.height };
    },

    // Clear cache without signing out: drop HTTP cache + service workers + cache
    // storage + GPU shader cache, but KEEP cookies / localStorage / IndexedDB so
    // mail sign-ins and per-service settings survive. Returns the new size.
    clearCache: async (payload) => {
      const sessions = storageSessions(payload);
      for (const s of sessions) {
        try { await s.clearCache(); } catch { /* ignore */ }
        try { await s.clearStorageData({ storages: ["cachestorage", "serviceworkers", "shadercache"] }); } catch { /* ignore */ }
      }
      const bytes = await totalCacheBytes(sessions);
      return { bytes };
    },
  };
}

exports.browserWindowApi = browserWindowApi;
