const { app } = require("electron");
const path = require("path");
const fs = require("fs");

function getSettingsPath() {
  return path.join(app.getPath("userData"), "settings.json");
}

// ---- Main window geometry ---------------------------------------------------
// All values are DIP (device-independent px) — Electron's screen.workArea is
// DIP too, so this is DPI-safe by construction (150% scaling just means the
// same DIP box is drawn with more physical pixels).
//
// The paywall / What's New cards are 1060 wide × ~620 high plus chrome, and
// their CTAs must never be clipped — so the window content area must be at
// least MIN_W × MIN_H whenever the display allows it. On the other end, huge
// (4K/ultrawide) displays must NOT get an enormous window: sizing is a share of
// the work area but capped at MAX_W × MAX_H.
const WIN_MIN_W = 1120, WIN_MIN_H = 720;    // paywall/What's New fully visible
const WIN_MAX_W = 1600, WIN_MAX_H = 1000;   // never larger than this by default
const WIN_SHARE_W = 0.72, WIN_SHARE_H = 0.82;

/** Default geometry for a first run: a share of the primary work area,
 *  clamped to [MIN, MAX] and to the work area itself, centered. */
function defaultWindowGeometry() {
  let wa = { x: 0, y: 0, width: 1920, height: 1080 };
  try { wa = require("electron").screen.getPrimaryDisplay().workArea; } catch { /* pre-ready / tests */ }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const width  = clamp(Math.round(wa.width  * WIN_SHARE_W), Math.min(WIN_MIN_W, wa.width),  Math.min(WIN_MAX_W, wa.width));
  const height = clamp(Math.round(wa.height * WIN_SHARE_H), Math.min(WIN_MIN_H, wa.height), Math.min(WIN_MAX_H, wa.height));
  return {
    width, height,
    x: wa.x + Math.round((wa.width  - width)  / 2),
    y: wa.y + Math.round((wa.height - height) / 2),
  };
}

/** Is a saved rectangle still (mostly) on one of the current displays? */
function boundsVisible(b) {
  try {
    const { screen } = require("electron");
    return screen.getAllDisplays().some((d) => {
      const a = d.workArea;
      const ix = Math.max(0, Math.min(b.x + b.width,  a.x + a.width)  - Math.max(b.x, a.x));
      const iy = Math.max(0, Math.min(b.y + b.height, a.y + a.height) - Math.max(b.y, a.y));
      return ix >= Math.min(200, b.width) && iy >= Math.min(120, b.height);
    });
  } catch { return true; }
}

/**
 * Geometry for the main window: the user's last size/position when it is
 * still valid for the current monitors, else the computed default. The saved
 * size is respected (no forced minimum on restore) — only clamped to the work
 * area it lands on so it can never overflow a smaller display. `maximized` is
 * restored too.
 */
function loadSettings() {
  const def = defaultWindowGeometry();
  let data = {};
  try { data = JSON.parse(fs.readFileSync(getSettingsPath(), "utf8")); } catch { /* first run */ }
  const out = { ...data, ...def, maximized: !!data.maximized };
  const hasSaved = Number.isFinite(data.width) && Number.isFinite(data.height);
  if (!hasSaved) return out;

  const b = { x: Number(data.x), y: Number(data.y), width: Math.round(data.width), height: Math.round(data.height) };
  const hasPos = Number.isFinite(b.x) && Number.isFinite(b.y);
  // Work area of the display the saved rect belongs to (or the primary).
  let wa = { x: 0, y: 0, width: 1920, height: 1080 };
  try {
    const { screen } = require("electron");
    wa = (hasPos ? screen.getDisplayMatching(b) : screen.getPrimaryDisplay()).workArea;
  } catch { /* ignore */ }
  out.width  = Math.max(600, Math.min(b.width,  wa.width));
  out.height = Math.max(400, Math.min(b.height, wa.height));
  if (hasPos && boundsVisible({ ...b, width: out.width, height: out.height })) {
    // keep the position but nudge it fully inside its display
    out.x = Math.min(Math.max(b.x, wa.x), wa.x + wa.width  - out.width);
    out.y = Math.min(Math.max(b.y, wa.y), wa.y + wa.height - out.height);
  } else {
    out.x = wa.x + Math.round((wa.width  - out.width)  / 2);
    out.y = wa.y + Math.round((wa.height - out.height) / 2);
  }
  return out;
}

function saveSettings(settings) {
  try {
    let current = {};
    try {
      current = JSON.parse(fs.readFileSync(getSettingsPath(), "utf8"));
    } catch (e) {}
    const updated = { ...current, ...settings };
    fs.writeFileSync(getSettingsPath(), JSON.stringify(updated, null, 2), "utf8");
  } catch (e) {
    console.error("Failed to save settings:", e);
  }
}

function getCachedLocale() {
  try {
    const data = JSON.parse(fs.readFileSync(getSettingsPath(), "utf8"));
    return data.locale || null;
  } catch (e) {
    return null;
  }
}

function saveCachedLocale(locale) {
  saveSettings({ locale });
}

function transformCustomUrl(customUrl) {
  try {
    const url = new URL(customUrl);
    const code = url.searchParams.get("code");
    const callbackUrl = decodeURIComponent(url.searchParams.get("url"));
    const callbackUrlObj = new URL(callbackUrl);
    callbackUrlObj.searchParams.set("code", code);
    return callbackUrlObj.toString();
  } catch (error) {
    // silent fail
  }
}

module.exports = {
  loadSettings,
  saveSettings,
  getCachedLocale,
  saveCachedLocale,
  transformCustomUrl,
};
