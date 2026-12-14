// New-mail "glow" overlay + chime — port of the Mail X (gmail-app) feature.
//
// A fullscreen transparent CLICK-THROUGH always-on-top window spanning the
// primary display. On new mail, main fires "mm:glowPlay" with per-pulse flags:
//   visual → four-corner green radial-gradient flash (1s + 0.3s fade)
//   sound  → short synthesized Web Audio chime (C6 + E6, no asset file)
// The window is shown even for sound-only pulses (it is invisible anyway) so
// the renderer has a live context to play audio in — exactly like Mail X.

const { BrowserWindow, screen, ipcMain } = require("electron");
const path = require("path");

// 1.0s visible + 0.3s fade + margin (Mail X GLOW_AUTO_HIDE_MS).
const AUTO_HIDE_MS = 1400;

let glowWin = null;
let hideTimer = null;
let ready = false;
let pendingFlags = null;

ipcMain.on("mm:glowReady", () => {
  ready = true;
  if (pendingFlags) {
    const f = pendingFlags;
    pendingFlags = null;
    present(f);
  }
});

function createGlowWindow() {
  const bounds = screen.getPrimaryDisplay().bounds;
  glowWin = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: false,
    fullscreenable: false,
    focusable: false, // fine here: the window is click-through anyway
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "preload-glow.js"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      backgroundThrottling: false,
    },
  });
  glowWin.setIgnoreMouseEvents(true, { forward: false });
  // Above every normal app including fullscreen windows.
  glowWin.setAlwaysOnTop(true, "screen-saver");
  glowWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  glowWin.on("closed", () => { glowWin = null; ready = false; });
  glowWin.loadFile(path.join(__dirname, "glow.html"));
}

function present(flags) {
  // Re-align to the primary display (monitor/resolution may have changed).
  try { glowWin.setBounds(screen.getPrimaryDisplay().bounds); } catch { /* ignore */ }
  glowWin.webContents.send("mm:glowPlay", flags);
  glowWin.showInactive();
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    if (glowWin && !glowWin.isDestroyed()) glowWin.hide();
  }, AUTO_HIDE_MS);
}

/** flags: { visual: boolean, sound: boolean } */
function showGlow(flags) {
  if (!flags || (!flags.visual && !flags.sound)) return;
  if (!glowWin || glowWin.isDestroyed()) {
    ready = false;
    pendingFlags = flags;
    createGlowWindow();
    return;
  }
  if (!ready) { pendingFlags = flags; return; }
  present(flags);
}

module.exports = { showGlow };
