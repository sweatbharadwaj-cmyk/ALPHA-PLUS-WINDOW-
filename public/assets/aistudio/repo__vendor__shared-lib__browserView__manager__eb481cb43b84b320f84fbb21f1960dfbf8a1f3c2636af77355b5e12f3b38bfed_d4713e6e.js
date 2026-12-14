const path = require("path");
const fs = require("fs").promises;
const { BrowserView, BrowserWindow, session, shell } = require("electron");
const { deleteDirectory, getZeroWebviewBounds } = require("./utils");
const unreadEmailManager = require("../unreadEmailManager");
const { setupBrowserViewEvents } = require("./events");
const { injectGmailHandler } = require("./injectors");
const logger = require("../logger.js");
const adblockEngine = require("../adblockEngine.js");

let browserViewsInstances = [];
let sidePanelView = null;

// Stores the sidebar state for each service id
const sidebarStateById = {}; // { [id]: true/false }

let currentThemeConfig = { dark: false, theme: "neon", accentColor: "#00f2fe" };

function applyThemeToView(view, themeConfig) {
  if (!view || (view.isDestroyed && view.isDestroyed())) return;
  const cfg = themeConfig || currentThemeConfig;
  const isDark = !!cfg.dark;
  const accent = cfg.accentColor || (isDark ? "#00f2fe" : "#0984e3");

  try {
    if (view.webContents && !view.webContents.isDestroyed()) {
      if (view.webContents.emulateMedia) {
        view.webContents.emulateMedia({ colorScheme: isDark ? "dark" : "light" });
      }
      const syncCode = `(function() {
        try {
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
          s.textContent = '::-webkit-scrollbar { width: 7px; height: 7px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: ' + accent + '66; border-radius: 6px; } ::-webkit-scrollbar-thumb:hover { background: ' + accent + '; }';
        } catch(e) {}
      })();`;
      view.webContents.executeJavaScript(syncCode).catch(() => { });
    }
  } catch (err) { }
}

function broadcastThemeToAllViews(themeConfig) {
  if (themeConfig) currentThemeConfig = themeConfig;
  for (const item of browserViewsInstances) {
    if (item && item.view) {
      applyThemeToView(item.view, currentThemeConfig);
    }
  }
}

function getActiveThemeConfig() {
  return currentThemeConfig;
}

/**
 * Creates a new BrowserView, sets up events and injectors, adds it to the main window and to the list.
 * @param {Object} params
 * @param {string} params.id - Unique service id.
 * @param {string} params.url - URL to load.
 * @param {Object} params.bounds - Bounds for the BrowserView.
 * @param {BrowserWindow} params.mainWindow - Main Electron window.
 * @param {Object} params.localStorageState - Local storage state for preferences.
 */
// Google refuses to complete OAuth ("This browser or app may not be secure")
// whenever it detects the sign-in page is running inside an embedded
// Chromium surface (our BrowserView) — no user-agent tweak gets around it,
// since the check isn't UA-based. A real, standalone BrowserWindow reads as
// an ordinary browser window to Google's check instead. Using the account's
// own session for it means the cookies Google sets land right back in the
// same partition the account's BrowserView already reads from, so closing
// the popup after a successful sign-in and reloading is enough to pick up
// the authenticated session — no custom protocol/deep-link needed here.
// Same clean, Electron-free UA the rest of the app already relies on
// (app.userAgentFallback in shellMain.js) — kept as its own constant here so
// the popup never depends on setCustomUserAgent's "strip Electron/x.y.z off
// whatever this session already has" logic, which does nothing if the
// session's UA was never touched in the first place.
const CLEAN_CHROME_UA = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split(".")[0]}.0.0.0 Safari/537.36`;

function openGoogleAuthPopup(view, url) {
  const popup = new BrowserWindow({
    width: 500,
    height: 650,
    title: "Sign in with Google",
    autoHideMenuBar: true,
    webPreferences: {
      session: view.webContents.session,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      // Deliberately NO preload here. preload.js (used for the account
      // BrowserViews) hard-disables navigator.credentials/WebAuthn with a
      // rejecting stub for other reasons — exactly the kind of tampering
      // signature Google's own bot-detection would flag. This window's
      // whole point is to look like an unmodified browser window.
    },
  });
  popup.webContents.setUserAgent(CLEAN_CHROME_UA);
  popup.loadURL(url);
  popup.webContents.on("will-navigate", (_event, navUrl) => {
    try {
      if (new URL(navUrl).hostname.startsWith("accounts.google.")) return;
    } catch { }
    // Sign-in finished and redirected onward: close the popup and let the
    // account's own BrowserView pick up the now-authenticated session.
    if (!popup.isDestroyed()) popup.close();
    if (!view.webContents.isDestroyed()) view.webContents.reload();
  });
  return popup;
}

function createBrowserView({ id, url, bounds, mainWindow, localStorageState }) {
  // Try to find an existing BrowserView by id
  let item = browserViewsInstances.find((bw) => bw.id === id);

  // If exists, check if destroyed
  if (item) {
    if (item.view.isDestroyed && item.view.isDestroyed()) {
      logger.warn(`BrowserView ${id} is destroyed, recreating...`);
      browserViewsInstances = browserViewsInstances.filter((bw) => bw.id !== id);
      item = null;
    }
  }

  // Ak existuje validný view, len ho zobraz (prepni podľa id), ignoruj nové url
  if (item) {
    if (!mainWindow.getBrowserViews().includes(item.view)) {
      mainWindow.addBrowserView(item.view);
    }
    if (bounds) {
      item.view.setBounds(bounds);
    }
    item.view.setBackgroundColor("#ffffff");
    // Nevolaj loadURL, ignoruj nové url, stav ostáva zachovaný
  } else {
    // Ak neexistuje alebo je zničený, vytvor nový view a načítaj url
    const viewSession = session.fromPartition(`persist:${id}`);
    adblockEngine.attachAdBlocker(viewSession);

    // Block native notifications from web apps (WhatsApp, Telegram, etc.)
    // We use our own badge-based notifications instead
    viewSession.setPermissionRequestHandler((webContents, permission, callback) => {
      if (permission === "notifications") {
        // Always block native notifications - we handle them via badge logic
        logger.log(`🔔 Blocking native notification permission request`);
        callback(false);
      } else {
        // Allow other permissions (media, geolocation, etc.)
        callback(true);
      }
    });

    const view = new BrowserView({
      webPreferences: {
        nodeIntegration: false,
        preload: path.join(__dirname, "../preload.js"),
        contextIsolation: true,
        sandbox: false,
        session: viewSession,
      },
    });

    view.webContents.setWindowOpenHandler(({ url }) => {
      if (adblockEngine.isAdUrl(url)) {
        return { action: "deny" };
      }
      // Allow popup windows for about:blank (used by Gmail print, etc.)
      if (url === "about:blank") {
        return { action: "allow" };
      }

      try {
        const hostname = new URL(url).hostname;

        // Allow popup windows for Gmail (print, open in new window, etc.)
        if (hostname.includes("mail.google.com")) {
          return { action: "allow" };
        }

        // Google's OAuth/sign-in page rejects being loaded inside an
        // embedded BrowserView ("This browser or app may not be secure") —
        // give it a real popup window instead. See openGoogleAuthPopup.
        if (hostname.startsWith("accounts.google.")) {
          openGoogleAuthPopup(view, url);
          return { action: "deny" };
        }

        // Google services to load in same BrowserView (Drive, Docs, YouTube, etc.)
        const googleServices = [
          "drive.google.com",
          "docs.google.com",
          "sheets.google.com",
          "slides.google.com",
          "calendar.google.com",
          "meet.google.com",
          "chat.google.com",
          "photos.google.com",
          "youtube.com",
          "maps.google.com",
          "translate.google.com",
          "news.google.com",
          "play.google.com",
        ];
        if (googleServices.some((domain) => hostname.includes(domain))) {
          view.webContents.loadURL(url);
          return { action: "deny" };
        }

        // Domény ktoré sa majú načítať v rámci BrowserView (login flow, OAuth, atď.)
        const internalDomains = [
          "google.com",
          "slack.com",
          "t-online.de",
          "login.t-online.de",
          "kundencenter.telekom.de",
          "att.com",
          "idp.clogin.att.com",
          "earthlink.net",
          "webmail1.earthlink.net",
          // Microsoft / Outlook sign-in flow (inak popup unikal do systémového prehliadača)
          "login.live.com",
          "login.microsoftonline.com",
          "login.microsoft.com",
          "account.microsoft.com",
          "account.live.com",
          "outlook.live.com",
          "outlook.office.com",
          "outlook.office365.com",
          "msauth.net",
          "msftauth.net",
          // Yahoo sign-in flow
          "login.yahoo.com",
          "yahoo.com",
          "mail.yahoo.com",
          "api.login.yahoo.com",
          "guce.yahoo.com",
          // Federated identity providers — Microsoft 365 tenants often chain
          // through these (GoDaddy SSO support case: the login popup escaped
          // to the system browser and the session never reached the app).
          "godaddy.com",
          "okta.com",
          "oktapreview.com",
          "auth0.com",
          "onelogin.com",
          "pingidentity.com",
          "duosecurity.com",
        ];
        if (internalDomains.some((domain) => hostname.includes(domain))) {
          view.webContents.loadURL(url);
          return { action: "deny" };
        }
      } catch { }
      // Only web/mail schemes reach the system browser — never file:/protocol
      // handlers from mail content (parity with shellMain.safeOpenExternal).
      try { const pr = new URL(url).protocol; if (pr === "http:" || pr === "https:" || pr === "mailto:") shell.openExternal(url); } catch { }
      return { action: "deny" };
    });

    // Same fix as the popup case above, but for services that redirect the
    // page itself to accounts.google.* instead of opening a popup — that
    // in-place navigation would otherwise still load Google's sign-in page
    // inside this embedded BrowserView and get blocked the same way.
    view.webContents.on("will-navigate", (event, navUrl) => {
      try {
        if (new URL(navUrl).hostname.startsWith("accounts.google.")) {
          event.preventDefault();
          openGoogleAuthPopup(view, navUrl);
        }
      } catch { }
    });

    setupBrowserViewEvents(view, id, mainWindow, localStorageState);

    if (url && url.includes("mail.google.com")) {
      injectGmailHandler(view, id, localStorageState);
    }

    view.webContents.on("dom-ready", () => {
      view.webContents.send("update-preferences", { aiAssistantAutoOpen: localStorageState.aiAssistantAutoOpen });
      try {
        applyThemeToView(view, currentThemeConfig);
      } catch (e) { }
    });

    const appliedBounds = bounds || { x: 0, y: 0, width: 0, height: 0 };
    view.setBounds(appliedBounds);
    logger.log(`🖼️ BrowserView ${id} bounds set to:`, appliedBounds);
    view.setBackgroundColor("#ffffff");
    setCustomUserAgent(view, url);
    if (url) {
      logger.log(`🌐 Loading URL for ${id}: ${url}`);
      view.webContents.loadURL(url);
    } else {
      logger.log(`⚠️ No URL provided for ${id}`);
    }

    mainWindow.addBrowserView(view);
    browserViewsInstances.push({ id, view });
    logger.log(`✅ BrowserView ${id} created and added. Total instances: ${browserViewsInstances.length}`);
    item = { id, view };
  }

  // Set sidebar according to stored state for this id
  if (typeof sidebarStateById[id] !== "undefined") {
    if (sidebarStateById[id]) {
      mainWindow.webContents.send("show-sidebar");
    } else {
      mainWindow.webContents.send("hide-sidebar");
    }
  }
}

/**
 * Navigates or creates the sidebar BrowserView.
 * @param {Object} params
 * @param {string} params.url - URL to load in the sidebar.
 * @param {string} params.id - Sidebar id.
 * @param {Object} params.bounds - Bounds for the sidebar.
 * @param {BrowserWindow} params.mainWindow - Main Electron window.
 */
function navigateInSidebar({ url, id, bounds, mainWindow }) {
  if (!sidePanelView) {
    const sidebarSession = session.fromPartition(`persist:sidebar`);
    adblockEngine.attachAdBlocker(sidebarSession);
    sidePanelView = new BrowserView({
      webPreferences: {
        nodeIntegration: false,
        preload: path.join(__dirname, "../preload-sidebar.js"),
        contextIsolation: true,
        session: sidebarSession,
      },
    });
    mainWindow.addBrowserView(sidePanelView);
    sidePanelView.webContents.loadURL(url);
  } else {
    // If it already exists, load URL only if different from current
    const currentUrl = sidePanelView.webContents.getURL();
    if (currentUrl !== url) {
      sidePanelView.webContents.loadURL(url);
    }
  }
  // Always set bounds (even if it already exists)
  if (bounds) {
    sidePanelView.setBounds(bounds);
  }
}

/**
 * Removes a BrowserView by id, deletes its session directory and clears unread count.
 * @param {Object} params
 * @param {string} params.id - Service id.
 * @param {BrowserWindow} params.mainWindow - Main Electron window.
 */
function removeBrowserView({ id, mainWindow }) {
  logger.log(`[MAIN PROCESS] Removing BrowserView with id: ${id}`);
  browserViewsInstances = browserViewsInstances.filter((bw) => {
    logger.log(bw);
    if (bw.id === id) {
      mainWindow.removeBrowserView(bw.view);

      const userDataPath = require("electron").app.getPath("userData");
      const sessionPath = path.join(userDataPath, "Partitions", id);
      deleteDirectory(sessionPath)
        .then(() => {
          logger.log(`Successfully deleted session directory: ${sessionPath}`);
        })
        .catch((err) => {
          logger.error(`Failed to delete session directory: ${sessionPath}`, err);
        });

      unreadEmailManager.removeUnreadCount(id);

      return false;
    }
    return true;
  });
}

/**
 * Returns an array of all active BrowserView instances.
 * @returns {Array}
 */
function getBrowserViewInstances() {
  return browserViewsInstances;
}

/**
 * Resizes a BrowserView by id or the currently visible one.
 * @param {Object} params
 * @param {string} [params.id] - Service id.
 * @param {Object} params.bounds - New bounds.
 * @param {BrowserWindow} params.mainWindow - Main Electron window.
 */
function resizeBrowserView({ id, bounds, mainWindow }) {
  if (!bounds || !mainWindow) return;

  try {
    let item;
    if (id) {
      item = browserViewsInstances.find((bw) => bw.id === id);
    } else if (mainWindow) {
      // fallback: find currently visible BrowserView in mainWindow
      const webviews = mainWindow.getBrowserViews();
      item = browserViewsInstances.find((bw) => webviews.includes(bw.view) && bw.view.getBounds().width !== 0);
    }
    if (item) {
      item.view.setBackgroundColor("#ffffff");
      item.view.setBounds(bounds);
    }
  } catch (error) {
    logger.error("Error resizing BrowserView:", error);
  }
}

/**
 * Resizes the sidebar BrowserView.
 * @param {Object} params
 * @param {Object} params.bounds - New bounds.
 * @param {BrowserWindow} params.mainWindow - Main Electron window.
 */
function resizeSidebarBrowserView({ bounds, mainWindow }) {
  if (!sidePanelView || !bounds) return;
  sidePanelView.setBounds(bounds);
}

/**
 * Hides all BrowserViews (sets zero bounds).
 */
function hideAllBrowserViews() {
  browserViewsInstances.forEach((item) => {
    item.view.setBounds(getZeroWebviewBounds());
  });
}

/**
 * Loads the home page in a specific BrowserView.
 * @param {Object} params
 * @param {string} params.id - Service id.
 * @param {string} params.url - Home URL.
 */
function goHome({ id, url }) {
  const item = browserViewsInstances.find((bw) => bw.id === id);
  if (item) {
    item.view.webContents.loadURL(url);
  }
}

/**
 * Navigates back in the history of a specific BrowserView.
 * @param {Object} params
 * @param {string} params.id - Service id.
 */
function goBack({ id }) {
  const item = browserViewsInstances.find((bw) => bw.id === id);
  if (item && item.view.webContents.canGoBack()) {
    logger.log(`Navigating back in BrowserView with id: ${id}`);
    item.view.webContents.goBack();
  }
}

/**
 * Navigates forward in the history of a specific BrowserView.
 * @param {Object} params
 * @param {string} params.id - Service id.
 */
function goForward({ id }) {
  const item = browserViewsInstances.find((bw) => bw.id === id);
  if (item && item.view.webContents.canGoForward()) {
    item.view.webContents.goForward();
  }
}

/**
 * Reloads a specific BrowserView.
 * @param {Object} params
 * @param {string} params.id - Service id.
 */
function reload({ id }) {
  const item = browserViewsInstances.find((bw) => bw.id === id);
  if (item) {
    item.view.webContents.reloadIgnoringCache();
  }
}

/**
 * Returns an array of all active BrowserView instances (alias for getBrowserViewInstances).
 * @returns {Array}
 */
function get() {
  return browserViewsInstances;
}

/**
 * Initializes all BrowserViews according to the list of services.
 * @param {Object} params
 * @param {Array} params.services - List of services with id and url.
 * @param {BrowserWindow} params.mainWindow - Main Electron window.
 * @param {Object} params.localStorageState - Local storage state for preferences.
 */
function initializeAllBrowserViews({ services, views, mainWindow, localStorageState }) {
  // Support both "services" and "views" parameter names (renderer sends "views")
  const serviceList = services || views;
  logger.log("🚀 initializeAllBrowserViews called with services:", serviceList);
  if (!serviceList || serviceList.length === 0) {
    logger.log("⚠️ No services to initialize");
    return;
  }
  logger.log(`📦 Initializing ${serviceList.length} BrowserViews...`);
  serviceList.forEach(({ id, url }) => {
    logger.log(`  → Checking service: ${id}, url: ${url}`);
    const existingView = browserViewsInstances.find((view) => view.id === id);
    if (!existingView) {
      logger.log(`  ✅ Creating BrowserView for: ${id}`);
      createBrowserView({ id, url, mainWindow, localStorageState });
    } else {
      logger.log(`  ⏭️ BrowserView already exists for: ${id}`);
    }
  });
  logger.log(`📦 Total BrowserViews after init: ${browserViewsInstances.length}`);
}

/**
 * Deletes unused directories in Partitions/services that do not match existing BrowserView instances.
 */
async function cleanUpUnusedBrowserViewDirectories() {
  const userDataPath = require("electron").app.getPath("userData");
  const servicesPath = path.join(userDataPath, "Partitions", "services");
  const existingIds = browserViewsInstances.map((instance) => instance.id);

  try {
    const directories = await fs.readdir(servicesPath);
    await Promise.all(
      directories.map(async (dir) => {
        if (!existingIds.includes(dir)) {
          const dirPath = path.join(servicesPath, dir);
          await deleteDirectory(dirPath);
        }
      })
    );
  } catch (err) {
    logger.error("Error during cleanup of unused BrowserView directories:", err);
  }
}

/**
 * Returns the current side panel BrowserView.
 * @returns {BrowserView|null}
 */
function getSidePanelView() {
  return sidePanelView;
}

/**
 * Hides all BrowserViews and the side panel.
 */
function hide() {
  browserViewsInstances.forEach((item) => {
    item.view.setBounds(getZeroWebviewBounds());
  });
  hideSidePanel();
}

/**
 * Hides the side panel BrowserView.
 */
function hideSidePanel() {
  if (sidePanelView) {
    sidePanelView.setBounds({ x: 0, y: 0, width: 0, height: 0 });
  }
}

/**
 * Helper function to get the active id (by visible BrowserView).
 * @param {BrowserWindow} mainWindow - Main Electron window.
 * @returns {string|null} - Active BrowserView id or null.
 */
function getActiveBrowserViewId(mainWindow) {
  const visibleView = mainWindow.getBrowserViews().find((view) => view.getBounds().width > 0 && view.getBounds().height > 0);
  const found = browserViewsInstances.find((bw) => bw.view === visibleView);
  return found ? found.id : null;
}

/**
 * Updates Gmail handler injection for a specific BrowserView.
 * @param {string} id - Service id.
 * @param {Object} localStorageState - Local storage state for preferences.
 */
function updateGmailInject(id, localStorageState) {
  const item = browserViewsInstances.find((bw) => bw.id === id);
  logger.log(`Updating Gmail inject for BrowserView with id: ${id}`);
  if (item) {
    logger.log(`Injecting Gmail handler for BrowserView with id: ${id}`);
    injectGmailHandler(item.view, id, localStorageState);
  }
}

/**
 * Synchronizes localStorage state and preferences across BrowserViews.
 * @param {Object} manager - Reference to the manager module.
 * @param {Object} localStorageState - Local storage state for preferences.
 * @param {Object} arg - Argument for synchronization (key/value or full object).
 */
function syncLocalStorage(manager, localStorageState, arg) {
  const toBool = (v) => v === true || v === "true";
  const sendPreference = (bw, value) => {
    const boolValue = toBool(value);
    // SEND TO ALL SERVICES, not just Gmail
    bw.view.webContents.send("update-preferences", { aiAssistantAutoOpen: boolValue });
  };

  // Theme handling
  if (arg && typeof arg === "object" && arg.key) {
    // Set notification language
    if (arg.key === "i18nextLng") {
      unreadEmailManager.setLanguage(arg.value);
      localStorageState[arg.key] = arg.value;
      return;
    }

    // Toggle notifications enabled/disabled
    if (arg.key === "notificationsEnabled") {
      const enabled = arg.value === true || arg.value === "true";
      unreadEmailManager.setNotificationsEnabled(enabled);
      localStorageState[arg.key] = enabled;
      return;
    }

    // Parse installedServices and set service names
    if (arg.key === "installedServices") {
      logger.log("📦 Processing installedServices sync...");
      try {
        const services = JSON.parse(arg.value);
        logger.log("📦 Parsed services:", JSON.stringify(services));
        // services is array of arrays, each inner array contains one service object
        services.forEach((serviceArray) => {
          if (Array.isArray(serviceArray) && serviceArray.length > 0) {
            const service = serviceArray[0];
            if (service && service.id) {
              // Use customName if available, otherwise use name
              const displayName = service.customName || service.name || service.id;
              logger.log(`📦 Setting service name: ${service.id} -> ${displayName}`);
              unreadEmailManager.setServiceName(service.id, displayName);
            }
          }
        });
      } catch (err) {
        logger.error("Failed to parse installedServices:", err);
      }
      localStorageState[arg.key] = arg.value;
      return;
    }

    if (arg.key === "aiAssistantAutoOpen") {
      localStorageState[arg.key] = toBool(arg.value);
      manager.getBrowserViewInstances().forEach((bw) => sendPreference(bw, arg.value));
      return;
    }
    if (arg.key === "theme") {
      localStorageState[arg.key] = arg.value;
      // Change theme in all BrowserViews
      if (arg.value === "dark") {
        manager.getBrowserViewInstances().forEach((item) => {
          item.view.webContents.executeJavaScript(`window.electron.enableDarkMode();`);
        });
      } else if (arg.value === "light") {
        manager.getBrowserViewInstances().forEach((item) => {
          item.view.webContents.executeJavaScript(`window.electron.disableDarkMode();`);
        });
      }
      // Change theme in sidebar via postMessage
      if (typeof getSidePanelView === "function") {
        const sidebarView = getSidePanelView();
        if (sidebarView) {
          const sendThemeChange = () => {
            sidebarView.webContents.executeJavaScript(`window.postMessage({ type: "THEME_CHANGE", theme: "${arg.value}" }, "*");`);
          };
          // If the page is already loaded, send immediately
          if (sidebarView.webContents.isLoadingMainFrame()) {
            sidebarView.webContents.once("did-finish-load", sendThemeChange);
          } else {
            sendThemeChange();
          }
        }
      }
      return;
    }
    localStorageState[arg.key] = arg.value;
    return;
  }
  if (arg && typeof arg === "object" && !Array.isArray(arg) && !arg.key) {
    Object.keys(arg).forEach((k) => {
      if (k === "aiAssistantAutoOpen") {
        arg[k] = toBool(arg[k]);
      }
    });
    localStorageState = { ...localStorageState, ...arg };
    manager.getBrowserViewInstances().forEach((bw) => sendPreference(bw, localStorageState.aiAssistantAutoOpen));
    return;
  }
}

/**
 * Sets a custom user agent for specific views (e.g., WhatsApp, Telegram).
 * @param {BrowserView} view - The BrowserView instance.
 * @param {string} url - The URL to be loaded.
 */
function setCustomUserAgent(view, url) {
  if (!view || !view.webContents) return;

  if (url && url.includes("gmail")) return;

  try {
    let userAgent;

    if (url && url.includes("whatsapp")) {
      const isMac = process.platform === "darwin";
      userAgent = isMac
        ? `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split(".")[0]}.0.0.0 Safari/537.36`
        : `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split(".")[0]}.0.0.0 Safari/537.36`;
    } else {
      const currentUA = view.webContents.getUserAgent();
      userAgent = currentUA.replace(/Electron\/[\d.]+ /g, "");
    }

    view.webContents.setUserAgent(userAgent);
  } catch (err) {
    logger.error("Failed to set custom user agent:", err);
  }
}

module.exports = {
  createBrowserView,
  removeBrowserView,
  getBrowserViewInstances,
  resizeBrowserView,
  resizeSidebarBrowserView,
  hide,
  hideSidePanel,
  hideAllBrowserViews,
  goHome,
  goBack,
  goForward,
  reload,
  get,
  initializeAllBrowserViews,
  cleanUpUnusedBrowserViewDirectories,
  navigateInSidebar,
  getSidePanelView,
  sidebarStateById,
  getActiveBrowserViewId,
  updateGmailInject,
  syncLocalStorage,
  setCustomUserAgent,
  applyThemeToView,
  broadcastThemeToAllViews,
  getActiveThemeConfig,
};
