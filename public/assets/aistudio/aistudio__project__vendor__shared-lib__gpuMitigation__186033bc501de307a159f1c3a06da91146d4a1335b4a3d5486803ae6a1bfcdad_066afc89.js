// Decides what to do about repeated GPU-process deaths.
//
// Split out of shellMain.js so the escalation can be tested without Electron:
// this is the code that decides whether a real user's machine drops to software
// compositing, and getting the threshold or the pruning wrong is not something
// that shows up until it is already in the field.
//
// Background is in the "GPU crash self-heal" block in libs/shellMain.js. Short
// version: we pass --disable-gpu-process-crash-limit so Chromium can no longer
// kill the app when its GPU fallback ladder runs out, which means we have to
// provide the degradation Chromium stops doing.
"use strict";

// A week is long enough that a machine which crashes once a day still escalates,
// and short enough that a machine fixed by a driver update returns to hardware
// on its own without anyone touching a support ticket.
const DEATH_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
// Six is comfortably above "the GPU hiccupped once" and well below the counts
// the bad machines show (10-16 in a single day).
const DEATHS_BEFORE_SOFTWARE = 6;
// Keeps a machine stuck in a respawn loop from growing the file without bound.
// Only the tail matters: the threshold counts, it does not read history.
const MAX_STORED = 50;

/**
 * Parse the persisted state, tolerating everything we might find on disk.
 * @param {string|null|undefined} raw contents of gpu-fallback.json
 * @returns {{deaths: string[], launchFailed: boolean, forceSoftwareAt: string|null}}
 */
function parseState(raw) {
  const empty = { deaths: [], launchFailed: false, forceSoftwareAt: null };
  if (typeof raw !== "string" || !raw.trim()) return empty;
  let parsed;
  try {
    // Strip a leading BOM: JSON.parse throws on one, and a silently swallowed
    // parse error would disable the safety net without a trace. Our own writer
    // never emits one, but anything editing the file by hand does (PowerShell's
    // Set-Content defaults to UTF8-BOM).
    parsed = JSON.parse(raw.replace(/^﻿/, ""));
  } catch {
    return empty;
  }
  if (!parsed || typeof parsed !== "object") return empty;
  return {
    // 4.0.4 wrote {disableGpuSandbox, at, reason}. Read `at` as a single death
    // so a machine upgrading from it keeps its history instead of starting over.
    deaths: Array.isArray(parsed.deaths)
      ? parsed.deaths.filter((t) => typeof t === "string")
      : typeof parsed.at === "string"
        ? [parsed.at]
        : [],
    launchFailed: parsed.launchFailed === true || parsed.reason === "launch-failed",
    forceSoftwareAt: typeof parsed.forceSoftwareAt === "string" ? parsed.forceSoftwareAt : null,
  };
}

/**
 * What to do on this launch, given the history.
 * @returns {{recentDeaths: string[], launchFailed: boolean, softwareFallback: boolean}}
 */
function plan(raw, now = Date.now()) {
  const state = parseState(raw);
  const cutoff = now - DEATH_WINDOW_MS;
  const recentDeaths = state.deaths.filter((t) => {
    const ms = Date.parse(t);
    return Number.isFinite(ms) && ms > cutoff;
  });
  const forcedAt = Date.parse(state.forceSoftwareAt);
  const forced = Number.isFinite(forcedAt) && forcedAt > cutoff;
  return {
    recentDeaths,
    launchFailed: state.launchFailed,
    forceSoftwareAt: forced ? state.forceSoftwareAt : null,
    // Pruning is what makes this self-correcting: once we are on software the
    // deaths stop, the array ages out, and hardware is retried a week later.
    // The forced flag ages out on the same clock.
    softwareFallback: forced || recentDeaths.length >= DEATHS_BEFORE_SOFTWARE,
  };
}

/**
 * The GPU process cannot be created at all — not dying, never starting.
 *
 * This is a different failure from a watchdog kill and it needs a different
 * answer. `--disable-gpu-process-crash-limit` tells Chromium never to give up,
 * which is right when the process dies and can be restarted, but when
 * CreateProcess itself fails (SBOX_ERROR_CREATE_PROCESS / error_code=18) the
 * retry succeeds at nothing and Chromium spins: measured at ~175 launch
 * attempts per second, 7028 in forty seconds, indefinitely. Worse, Electron does
 * NOT emit child-process-gone for a launch failure — only for a process that
 * started and then died — so the ordinary death recorder never sees any of it.
 *
 * So the caller watches for a missing GPU process directly and calls this, which
 * pins the next launch to software compositing. It expires on the same window as
 * everything else, so a machine that recovers gets hardware back on its own.
 */
function markGpuUnusable(current, now = Date.now()) {
  const at = new Date(now).toISOString();
  current.forceSoftwareAt = at;
  current.softwareFallback = true;
  return {
    deaths: current.recentDeaths.slice(-MAX_STORED),
    launchFailed: current.launchFailed,
    forceSoftwareAt: at,
    lastReason: "gpu-process-unusable",
  };
}

/**
 * Fold one GPU death into the plan and return the object to persist.
 * Mutates `current.recentDeaths` so the running process keeps an accurate count
 * without re-reading the file on every death.
 */
function recordDeath(current, details, now = Date.now()) {
  const reason = (details && details.reason) || "unknown";
  if (reason === "launch-failed") current.launchFailed = true;
  current.recentDeaths.push(new Date(now).toISOString());
  return {
    deaths: current.recentDeaths.slice(-MAX_STORED),
    launchFailed: current.launchFailed,
    forceSoftwareAt: current.forceSoftwareAt || null,
    lastReason: reason,
    lastExitCode: details ? details.exitCode : undefined,
  };
}

module.exports = {
  parseState,
  plan,
  recordDeath,
  markGpuUnusable,
  DEATH_WINDOW_MS,
  DEATHS_BEFORE_SOFTWARE,
  MAX_STORED,
};
