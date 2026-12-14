// Custom new-mail toast window — port of the Mail X (gmail-app) approach.
//
// On Windows/Linux the OS toast pipeline is a minefield: it silently drops
// notifications without a registered AppUserModelId + Start-menu shortcut,
// respects Focus Assist, per-app notification switches, Action Center… Mail X
// sidesteps ALL of it by rendering its own frameless always-on-top
// BrowserWindow bottom-right and never touching the Notification API there
// (native notifications remain macOS-only, where they just work).
//
// Lazy: the window is created on first showToast() and reused. Clicks funnel
// into a callback registered by unreadEmailManager (same focus+navigate path
// as the macOS native notification click).

const { BrowserWindow, screen, ipcMain, app } = require("electron");
const path = require("path");

// Window = card + 28px transparent gutter on each side so the 24px-blur
// drop shadow never clips at the window edge (it visibly "cut off" at 6px).
const TOAST_W = 444;
const TOAST_H = 154;
const TOAST_H_ACTIONS = 200; // taller card when an actions row is shown
// Visual gap from the screen corner: the window carries a 28px transparent
// gutter, so 16px visual = -12px window margin.
const TOAST_MARGIN = -12;
const AUTO_HIDE_MS = 7000;
const AUTO_HIDE_ACTIONS_MS = 12000; // actionable toasts linger a bit longer

let toastWin = null;
let hideTimer = null;
let clickHandler = null; // (accountId) => void
let actionHandler = null; // (actionId, ctx) => void
let ready = false;
let pendingPayload = null;
// Resolved app theme (pushed by the hub's ThemeSync via mm:setTheme).
let darkMode = true;
// App accent (offer-red default) — pushed from the hub via mm:setAccent.
let accentColor = "#d93025";

function setTheme(dark) {
  darkMode = !!dark;
}

function setAccent(hex) {
  if (typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex)) accentColor = hex;
}

// The hub ships the app font (Sora) in hub-dist/fonts — reuse it so the toast
// typography matches the app. Resolved lazily; falls back to system fonts.
function resolveFontUrl() {
  try {
    const fs = require("fs");
    const fontPath = path.join(app.getAppPath(), "hub-dist", "fonts", "sora-latin.woff2");
    if (fs.existsSync(fontPath)) {
      return "file://" + fontPath.replace(/\\/g, "/");
    }
  } catch { /* ignore */ }
  return "";
}

function onToastClick(cb) {
  clickHandler = cb;
}

// Action-button clicks (e.g. the PDF toast's Open / Get PDFly). `ctx` is the
// payload.ctx echoed back so the handler knows what the toast was about.
function onToastAction(cb) {
  actionHandler = cb;
}

ipcMain.on("mm:toastClicked", (_e, payload) => {
  hideToast();
  if (clickHandler && payload && payload.accountId) clickHandler(payload.accountId);
});
ipcMain.on("mm:toastAction", (_e, payload) => {
  hideToast();
  if (actionHandler && payload && payload.id) actionHandler(payload.id, payload.ctx);
});
ipcMain.on("mm:toastClose", () => hideToast());
ipcMain.on("mm:toastReady", () => {
  ready = true;
  if (pendingPayload) {
    const p = pendingPayload;
    pendingPayload = null;
    presentToast(p);
  }
});

function createToastWindow() {
  // Flags mirror Mail X's createToastWindow EXACTLY. Notably: NO
  // `focusable: false` — on Windows that flag (with a transparent frameless
  // window) makes the window swallow mouse input, so clicks/close were dead.
  // showInactive() alone is what prevents focus stealing.
  toastWin = new BrowserWindow({
    width: TOAST_W,
    height: TOAST_H,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "preload-toast.js"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      backgroundThrottling: false,
    },
  });
  // Above fullscreen apps / other always-on-top windows (Mail X parity).
  toastWin.setAlwaysOnTop(true, "screen-saver");
  toastWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  toastWin.on("closed", () => { toastWin = null; ready = false; });
  toastWin.loadFile(path.join(__dirname, "toast.html"), {
    query: { font: resolveFontUrl() },
  });
}

function positionToast(height) {
  try {
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const wa = display.workArea;
    toastWin.setBounds({
      x: Math.round(wa.x + wa.width - TOAST_W - TOAST_MARGIN),
      y: Math.round(wa.y + wa.height - height - TOAST_MARGIN),
      width: TOAST_W,
      height,
    });
  } catch { /* fall back to wherever it is */ }
}

function presentToast(payload) {
  const hasActions = Array.isArray(payload.actions) && payload.actions.length > 0;
  positionToast(hasActions ? TOAST_H_ACTIONS : TOAST_H);
  toastWin.webContents.send("mm:toastShow", { ...payload, theme: darkMode ? "dark" : "light", accent: accentColor });
  toastWin.showInactive(); // never steal focus
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(hideToast, hasActions ? AUTO_HIDE_ACTIONS_MS : AUTO_HIDE_MS);
}

function hideToast() {
  if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
  if (toastWin && !toastWin.isDestroyed()) toastWin.hide();
}

/**
 * Show (or queue, while the surface is still loading) a toast.
 * payload: { accountId, title, body, name, iconDataUrl?, color?,
 *            icon?: "pdf",                       — glyph variant instead of avatar
 *            actions?: [{ id, label, primary }], — button row (card grows)
 *            ctx?: any }                         — echoed back on mm:toastAction
 */
function showToast(payload) {
  if (app.isPackaged === undefined) return; // paranoia: not in an app context
  if (!toastWin || toastWin.isDestroyed()) {
    ready = false;
    pendingPayload = payload;
    createToastWindow();
    return;
  }
  if (!ready) { pendingPayload = payload; return; }
  presentToast(payload);
}

module.exports = { showToast, hideToast, onToastClick, onToastAction, setTheme, setAccent };
