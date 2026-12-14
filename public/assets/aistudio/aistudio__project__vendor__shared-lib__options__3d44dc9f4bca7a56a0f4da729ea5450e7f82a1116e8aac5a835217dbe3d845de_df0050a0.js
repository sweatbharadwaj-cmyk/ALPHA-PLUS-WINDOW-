const { webContents } = require("electron");
const path = require("path");

/**
 * Generates configuration options for creating a BrowserWindow in Electron.
 *
 * @param {number} width - The width of the window.
 * @param {number} height - The height of the window.
 * @param {string} iconPath - Absolute path to the window icon.
 * @returns {Object} The configuration object for the BrowserWindow.
 */
function getWindowOptions(width, height, iconPath, frameless) {
  const isMac = process.platform === "darwin";
  const macTitlebar = frameless && isMac;

  return {
    width: width,
    height: height,
    minWidth: 600,
    minHeight: 400,
    // Windows: keep the real window frame but hide its title bar, and let
    // Windows draw its own minimize / maximize / close buttons over our
    // titlebar (Windows Controls Overlay). That brings back everything a
    // normal Windows app has — Snap Layouts on hovering maximize, restore to
    // the previous size, edge resizing, Aero Snap. The hub's own drawn
    // buttons couldn't do Snap Layouts at all (header-dock.js hides them and
    // keeps their space free for the native ones).
    // (Windows: real frame kept for resizing/Aero Snap, title bar hidden; the
    // app draws its own 3D glass minimize/maximize/close — the owner wanted
    // those styled like the rest of the UI, which Windows' own overlay
    // buttons can't be. Snap Layouts stay available via Win+Z.)
    // Windows: Windows' OWN minimize / maximize / close buttons (Window
    // Controls Overlay). Only native caption buttons get Windows 11 Snap
    // Layouts (the layout picker on hovering maximize) — the app's own drawn
    // buttons never could. Colours follow the app theme (header-dock.js sends
    // them via mm:updateTitleBarOverlay).
    ...(process.platform === "win32"
      ? { titleBarStyle: "hidden" } /* no native caption buttons: the hub draws its own premium glass minimise/maximise/close */
      : { frame: false }),
    autoHideMenuBar: true,
    // Electron paints a solid black window until the renderer's first frame is
    // ready; with no backgroundColor set that black shows on every
    // launch/resize (part of the reported "screen stays black"). This is the
    // base colour of the app's default macOS-dark theme, so the pre-paint
    // window matches the UI that lands on top of it instead of flashing.
    backgroundColor: "#0d1117",
    ...(macTitlebar ? { titleBarStyle: "hiddenInset", trafficLightPosition: { x: 14, y: 15 } } : {}),
    icon: iconPath,
    webPreferences: {
      nodeIntegration: false,
      nodeIntegrationInSubFrames: false,
      preload: path.join(__dirname, "preload-main.js"),
      contextIsolation: true,
      disableDialogs: true,
      // (No allowFileAccessFromFileURLs: a file:// page could read any local file.)
      sandbox: false,
      webviewTag: true,
      additionalArguments: [`--hasNativeFrame=false`],
    },
  };
}

function getModalWindowOptions() {
  return {
    width: 960,
    height: 660,
    alwaysOnTop: true,
    resizable: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      disableDialogs: true,
      preload: path.join(__dirname, "preload-topmost.js"),
    },
  };
}

function getBadgeOptions() {
  return {
    fontColor: "#FFFFFF",
    font: "62px Microsoft Yahei",
    color: "#FF0000",
    radius: 48,
    updateBadgeEvent: "notificationCount",
    badgeDescription: "Unread Notifications",
    useSystemAccentTheme: true,
    invokeType: "handle",
    max: 99,
    fit: true,
    additionalFunc: (count) => {
      console.log(`Received ${count} new notifications!`);
    },
  };
}

module.exports = { getWindowOptions, getModalWindowOptions, getBadgeOptions };
