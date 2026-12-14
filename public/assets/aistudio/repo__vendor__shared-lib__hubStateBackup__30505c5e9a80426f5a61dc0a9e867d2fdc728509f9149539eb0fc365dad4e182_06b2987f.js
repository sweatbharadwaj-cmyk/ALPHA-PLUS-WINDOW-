// Phase 1 (MIGRATION_PLAN.md §6): durable backup of the hub's localStorage mirror.
//
// The hub pushes every localStorage key to main via eApi:syncLocalStorage
// (in-memory only, until now). This module persists that mirror to
// <userData>/hub-state.json so the sign-in state has a disk-level safety net
// independent of Chromium's origin storage.
//
// Invariants (decision §5.1.9):
// - Written before any cleanup may run: cleanup code must consult
//   safeToCleanup() and no-op until a backup landed this session.
// - Additive and non-authoritative: never deletes entries it saw before;
//   restore only fills keys that are absent in the renderer.
// - Raw renderer values: record() must be called with the argument as sent by
//   the renderer, BEFORE manager.syncLocalStorage() coerces types.
const fs = require("fs");
const path = require("path");
const { app } = require("electron");
const logger = require("./logger.js");

const FILE_NAME = "hub-state.json";
const DEBOUNCE_MS = 1500;
const VERSION = 1;

let entries = {};
let origin = null;
let timer = null;
let writtenThisSession = false;
let initialized = false;

function filePath() {
  return path.join(app.getPath("userData"), FILE_NAME);
}

function loadExisting() {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath(), "utf8"));
    if (parsed && parsed.version === VERSION && parsed.entries && typeof parsed.entries === "object") {
      return parsed;
    }
  } catch (err) {
    // Missing file is normal on first run; corrupt file must never crash the app.
  }
  return null;
}

/** Call once, with the brand's hub URL. Carries forward the previous backup so a
 *  session where the hub never loads cannot degrade the file. */
function init(appUrl) {
  if (initialized) return;
  initialized = true;
  try {
    origin = new URL(appUrl).origin;
  } catch {
    origin = String(appUrl || "");
  }
  const existing = loadExisting();
  if (existing) entries = { ...existing.entries };
  app.on("will-quit", flushSync);
}

/** Accepts the raw eApi syncLocalStorage payload: {key, value} or a bulk object. */
function record(arg) {
  if (!arg || typeof arg !== "object") return;
  if (arg.key) {
    entries[arg.key] = arg.value;
  } else if (!Array.isArray(arg)) {
    Object.assign(entries, arg);
  } else {
    return;
  }
  clearTimeout(timer);
  timer = setTimeout(flushSync, DEBOUNCE_MS);
}

function flushSync() {
  clearTimeout(timer);
  timer = null;
  if (!initialized || Object.keys(entries).length === 0) return;
  const payload = JSON.stringify({ version: VERSION, origin, savedAt: new Date().toISOString(), entries }, null, 2);
  const target = filePath();
  const tmp = `${target}.tmp`;
  try {
    fs.writeFileSync(tmp, payload);
    fs.renameSync(tmp, target); // atomic on same volume
    writtenThisSession = true;
  } catch (err) {
    logger.error("hub-state backup write failed:", err);
    try { fs.unlinkSync(tmp); } catch {}
  }
}

/** Gate for any state-deleting cleanup (plan §6 P1.3 / §5.1.9):
 *  only proceed when this session produced a backup AND the mirror holds a
 *  parseable, non-empty installedServices. */
function safeToCleanup(localStorageState) {
  if (!writtenThisSession) return false;
  try {
    const services = JSON.parse((localStorageState && localStorageState.installedServices) || "null");
    return Array.isArray(services) && services.length > 0;
  } catch {
    return false;
  }
}

/** Full backup for the renderer-side restore lever (values as raw strings). */
function getBackup() {
  return { version: VERSION, origin, entries: { ...entries } };
}

// Test hook — not used by production code.
function _resetForTests() {
  entries = {}; origin = null; timer = null; writtenThisSession = false; initialized = false;
}

module.exports = { init, record, flushSync, safeToCleanup, getBackup, _resetForTests };
