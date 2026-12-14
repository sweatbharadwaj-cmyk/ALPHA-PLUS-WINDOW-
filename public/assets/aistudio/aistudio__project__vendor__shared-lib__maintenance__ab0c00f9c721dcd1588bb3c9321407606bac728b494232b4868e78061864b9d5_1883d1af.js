// Self-maintenance: the things that made the app slow or broken "after a few days".
//
//  * Cache bloat   - each account keeps a web cache + V8 "Code Cache" that only ever grows (WhatsApp alone
//                    reached ~380 MB of code cache, the whole profile 2 GB). Over-sized caches are deleted at
//                    start-up, BEFORE any page opens them. Logins (cookies, IndexedDB, localStorage) are never touched.
//  * Log bloat     - renderer.log / diagnostics.log grew without limit. Rotated at 3 MB.
//  * Crash loops   - if the previous run did not exit cleanly several times in a row, the caches are cleared and the
//                    GPU is put in safe (software) mode for a while, so the app starts instead of crashing again.
//  * Stale state   - a leftover Chromium lock file from a killed run is removed when no Shwett Plus is running.
//
// Everything is wrapped in try/catch: maintenance must never stop the app from starting.
const fs = require("fs");
const path = require("path");

const MB = 1024 * 1024;
const CACHE_DIRS = ["Code Cache", "GPUCache", "DawnCache", "DawnGraphiteCache", "DawnWebGPUCache", path.join("Service Worker", "CacheStorage"), path.join("Service Worker", "ScriptCache")];

function dirSize(dir, cap = Infinity) {
  let total = 0;
  const stack = [dir];
  while (stack.length && total < cap) {
    const cur = stack.pop();
    let entries;
    try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const p = path.join(cur, e.name);
      try {
        if (e.isDirectory()) stack.push(p);
        else total += fs.statSync(p).size;
      } catch { /* vanished */ }
    }
  }
  return total;
}

function rmDir(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 2, retryDelay: 100 }); return true; } catch { return false; }
}

function rotateLog(file, maxBytes = 3 * MB) {
  try {
    const st = fs.statSync(file);
    if (st.size <= maxBytes) return false;
    try { fs.rmSync(file + ".1", { force: true }); } catch { }
    fs.renameSync(file, file + ".1");
    return true;
  } catch { return false; }
}

/** Runs once at start-up, before the app is ready (no page has opened any cache yet). */
function runStartup(userData, log = () => { }) {
  const out = { rotated: [], cleared: [], freedMb: 0, crashLoop: false };
  try {
    // 1) logs
    for (const f of ["renderer.log", "diagnostics.log", "crash.log"]) if (rotateLog(path.join(userData, f))) out.rotated.push(f);

    // 2) was the previous run clean? (written by markCleanExit())
    const stateFile = path.join(userData, "run-state.json");
    let state = { starts: [] };
    try { state = JSON.parse(fs.readFileSync(stateFile, "utf8")); } catch { }
    const now = Date.now();
    const unclean = state.cleanExit === false;
    state.starts = (state.starts || []).filter((t) => now - t < 60 * 60 * 1000);
    if (unclean) state.starts.push(now); else state.starts = [];
    out.crashLoop = state.starts.length >= 3;                       // 3 unclean runs within an hour
    state.cleanExit = false;                                         // set to true again on a normal quit
    try { fs.writeFileSync(stateFile, JSON.stringify(state)); } catch { }

    // 3) caches: delete the over-sized ones (always in a crash loop; otherwise at most every 2 days)
    const lastFile = path.join(userData, "maintenance.json");
    let last = {};
    try { last = JSON.parse(fs.readFileSync(lastFile, "utf8")); } catch { }
    const due = out.crashLoop || !last.lastRun || now - last.lastRun > 2 * 24 * 3600 * 1000;
    if (due) {
      const root = path.join(userData, "Partitions");
      let parts = [];
      try {
        for (const group of fs.readdirSync(root, { withFileTypes: true })) {
          if (!group.isDirectory()) continue;
          const gdir = path.join(root, group.name);
          // "services" holds one folder per account; the others (mm-ai, sidebar) ARE a partition
          const kids = fs.readdirSync(gdir, { withFileTypes: true }).filter((d) => d.isDirectory());
          if (kids.some((k) => CACHE_DIRS.includes(k.name) || k.name === "Cache")) parts.push(gdir);
          else for (const k of kids) parts.push(path.join(gdir, k.name));
        }
      } catch { }
      for (const part of parts) {
        const targets = [];
        for (const c of CACHE_DIRS) targets.push(path.join(part, c));
        targets.push(path.join(part, "Cache"));
        for (const t of targets) {
          if (!fs.existsSync(t)) continue;
          const size = dirSize(t, 400 * MB);
          // a cache is only worth keeping while it is modest; crash loop = clear everything
          const limit = t.endsWith("Code Cache") ? 120 * MB : t.endsWith(path.sep + "Cache") ? 150 * MB : 60 * MB;
          if (out.crashLoop || size > limit) {
            if (rmDir(t)) { out.cleared.push(path.relative(root, t)); out.freedMb += Math.round(size / MB); }
          }
        }
      }
      try { fs.writeFileSync(lastFile, JSON.stringify({ lastRun: now, freedMb: out.freedMb })); } catch { }
    }

    // 4) crash loop: GPU safe mode for a while (the existing GPU fallback file already understands this)
    if (out.crashLoop) {
      try {
        const gf = path.join(userData, "gpu-fallback-v2.json");
        let g = {};
        try { g = JSON.parse(fs.readFileSync(gf, "utf8")); } catch { }
        g.deaths = (g.deaths || []).concat([new Date().toISOString(), new Date().toISOString(), new Date().toISOString()]);
        fs.writeFileSync(gf, JSON.stringify(g));
      } catch { }
    }
    log("maintenance", `rotated=${out.rotated.join(",") || "-"} cleared=${out.cleared.length} freed=${out.freedMb}MB crashLoop=${out.crashLoop}`);
  } catch (err) {
    try { log("maintenance", "failed: " + (err && err.message)); } catch { }
  }
  return out;
}

/** Call on every normal quit, after storage has been flushed. */
function markCleanExit(userData) {
  try {
    const stateFile = path.join(userData, "run-state.json");
    let state = {};
    try { state = JSON.parse(fs.readFileSync(stateFile, "utf8")); } catch { }
    state.cleanExit = true;
    fs.writeFileSync(stateFile, JSON.stringify(state));
  } catch { }
}

/** While running: rotate logs once a day (they are open for appending, so only rename when big). */
function startPeriodic(userData) {
  const t = setInterval(() => {
    for (const f of ["renderer.log", "diagnostics.log", "crash.log"]) rotateLog(path.join(userData, f), 6 * MB);
  }, 6 * 3600 * 1000);
  if (t.unref) t.unref();
}


// ── Stuck-instance recovery ─────────────────────────────────────────────────────────────────────────────────
// The running instance writes a heartbeat file every 5 s. A new launch that cannot get the single-instance lock
// reads it: if the heartbeat is stale (the main process is hung) or the instance has been "quitting" for too long
// (a window-less zombie), that instance is killed and this launch starts normally. Before this, a hung or
// half-quit copy silently swallowed every later launch and the app looked "gone".
const { execFile } = require("child_process");
function hbFile(userData) { return path.join(userData, "heartbeat.json"); }
let hbState = { quitting: false };
function writeHeartbeat(userData) {
  try { fs.writeFileSync(hbFile(userData), JSON.stringify({ pid: process.pid, t: Date.now(), quitting: hbState.quitting ? (hbState.quittingSince || Date.now()) : 0 })); } catch { }
}
function startHeartbeat(userData) {
  writeHeartbeat(userData);
  const t = setInterval(() => writeHeartbeat(userData), 5000);
  if (t.unref) t.unref();
}
function markQuitting(userData) {
  if (!hbState.quitting) { hbState.quitting = true; hbState.quittingSince = Date.now(); }
  writeHeartbeat(userData);
}
/** Called by a launch that lost the single-instance lock. Returns true if it killed a stuck instance. */
function recoverFromStuckInstance(userData, log = () => { }) {
  try {
    const hb = JSON.parse(fs.readFileSync(hbFile(userData), "utf8"));
    if (!hb || !hb.pid || hb.pid === process.pid) return false;
    const stale = Date.now() - hb.t > 25000;
    const stuckQuit = hb.quitting && Date.now() - hb.quitting > 15000;
    if (!stale && !stuckQuit) return false;
    log("recover", `killing stuck instance pid ${hb.pid} (${stale ? "no heartbeat" : "stuck quitting"})`);
    try { execFile("taskkill", ["/F", "/T", "/PID", String(hb.pid)], () => { }); } catch { }
    return true;
  } catch { return false; }
}

module.exports = { runStartup, markCleanExit, startPeriodic, dirSize, startHeartbeat, markQuitting, recoverFromStuckInstance };
