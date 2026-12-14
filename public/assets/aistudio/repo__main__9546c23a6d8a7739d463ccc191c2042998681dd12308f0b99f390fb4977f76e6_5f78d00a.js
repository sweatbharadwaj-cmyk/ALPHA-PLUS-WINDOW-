// Prevent EPIPE crashes when app is launched without a console or pipe closes
if (process.stdout) {
  if (process.stdout.on) process.stdout.on("error", () => { });
  try {
    const origWrite = process.stdout.write.bind(process.stdout);
    process.stdout.write = function (...args) {
      try { return origWrite(...args); } catch { return false; }
    };
  } catch { }
}
if (process.stderr) {
  if (process.stderr.on) process.stderr.on("error", () => { });
  try {
    const origWrite = process.stderr.write.bind(process.stderr);
    process.stderr.write = function (...args) {
      try { return origWrite(...args); } catch { return false; }
    };
  } catch { }
}

process.on("unhandledRejection", (reason) => {
  try {
    const { app } = require("electron");
    if (app && app.isReady()) require("fs").appendFileSync(require("path").join(app.getPath("userData"), "crash.log"), `[REJECTION] ${(reason && reason.stack) || reason}\n`);
  } catch { /* ignore */ }
});

process.on("uncaughtException", (err) => {
  if (err && (err.code === "EPIPE" || (err.message && err.message.includes("EPIPE")))) {
    return; // harmless broken stdout/stderr pipe on Windows GUI launch
  }
  const { app } = require("electron");
  if (!app || !app.isReady()) {
    try {
      require("electron").dialog.showErrorBox(
        "Shwett Plus failed to start",
        (err && err.stack) || String(err)
      );
    } catch { /* dialog unavailable this early; fall through to exit */ }
    process.exit(1);
  } else {
    try {
      const fs = require("fs");
      const path = require("path");
      const crashFile = path.join(app.getPath("userData"), "crash.log");
      fs.appendFileSync(crashFile, `[UNCAUGHT] ${(err && err.stack) || err}\n`);
    } catch { /* ignore */ }
  }
});

// The app was renamed "Shwet Messenger" → "Shwett Plus". Electron derives the
// data folder from the product name, so without this every login, tab and
// the lock PIN would be left behind in the old folder.
try {
  const { app } = require("electron");
  const path = require("path");
  app.setPath("userData", path.join(app.getPath("appData"), "Shwet Messenger"));
} catch { /* not fatal: Electron falls back to the default folder */ }

const config = require("./config.js");

// Crash reporting must never brick the app: if the module fails to resolve in a
// packaged build (e.g. a transitive dep wasn't bundled), degrade to no-Sentry
// instead of throwing an uncaught exception at main-process startup.
try {
  const Sentry = require("@sentry/electron/main");
  // Only a real install reports. An unpackaged run is a developer machine —
  // scripts/run.mjs, a VM harness, anything driven from the repo — and its
  // crashes are usually deliberate. Without this guard those land in the same
  // project as the field data and skew it: a GPU-kill test run on 2026-08-23
  // put 7 events into production tagged `Electron@38.8.6` (the harness has no
  // app version, so Sentry fell back to Electron's own), which is exactly the
  // kind of phantom release that makes a crash-rate comparison untrustworthy.
  // MM_SENTRY_FORCE=1 opts a dev run back in when you are testing the reporting
  // itself.
  const { app } = require("electron");
  // Guard on a configured DSN — a brand with __SENTRY_DNS__ empty (Sentry off)
  // must not call init (it would throw or silently swallow events).
  if (!config.__SENTRY_DNS__) {
    console.log("Sentry disabled: no DSN configured");
  } else if (app.isPackaged || process.env.MM_SENTRY_FORCE === "1") {
    Sentry.init({ dsn: config.__SENTRY_DNS__ });
  } else {
    console.log("Sentry disabled: unpackaged run (set MM_SENTRY_FORCE=1 to override)");
  }
} catch (err) {
  console.error("Sentry init skipped:", err && err.message);
}

const { app } = require("electron");
// (Removed 2026-10-15: renderer-process-limit=3, 256MB V8 heap cap, process-per-site,
// disable-site-isolation — they crammed every service into 3 starved renderers and
// caused WhatsApp/Telegram crashes, 1-minute loads and sign-outs.)

const { startShell } = require("shared-lib/shellMain.js");

// S.TV+ modules (IPTV, Jio TV, Radio & Music, S.TV) served locally; the hub opens them as normal tabs.
try {
  const electronApi = require("electron");
  electronApi.app.whenReady().then(() => {
    try { console.log("IPTV: starting server on port", require("./iptv/server.js").start(electronApi)); } catch (e) { console.error("IPTV module failed:", e && e.message); }
  });
} catch (e) { console.error("IPTV module skipped:", e && e.message); }

startShell({
  appDir: __dirname,
  config,
  // guestMedia: chat guests get getUserMedia (calls, voice messages) — pairs
  // with the webcam/microphone DeviceCapabilities added in appxManifestCreated.js.
  features: { bundledHub: true, guestMedia: true },
});
