// Diagnostics log — append-only file in userData, attached to user problem
// reports (see reportSender.js). Modeled on the cleaner-app pattern:
//   * NOTHING ever leaves the device by itself — this file is only read when
//     the user explicitly sends a report (and they see the exact content).
//   * Size-rotated (512 KB → keep newest 256 KB) so it can run forever.
//   * Never throws — a diagnostics helper must not be able to crash the app.
//
// Because MultiMail handles mail, lines are SCRUBBED ON WRITE (not on send):
// email addresses and token-looking strings never reach the disk.

const fs = require("fs");
const path = require("path");

const MAX_BYTES = 512_000;
const KEEP_BYTES = 256_000;
/** Cap on forwarded renderer errors per run — an error loop can't flood the log. */
const FRONTEND_BUDGET = 25;

let filePath = null;
let frontendCount = 0;

/** Redact PII / secrets before anything is written. */
function scrub(text) {
  return String(text)
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
    .replace(/(bearer\s+|token[=:]\s*|key[=:]\s*)[A-Za-z0-9._-]{16,}/gi, "$1[token]")
    .replace(/eyJ[A-Za-z0-9._-]{20,}/g, "[jwt]"); // raw JWTs (three base64url parts)
}

function rotateIfNeeded() {
  try {
    const st = fs.statSync(filePath);
    if (st.size <= MAX_BYTES) return;
    const buf = fs.readFileSync(filePath);
    const keep = buf.slice(buf.length - KEEP_BYTES);
    // Cut at the first newline so we never keep half a line.
    const nl = keep.indexOf(10);
    fs.writeFileSync(filePath, "[rotated]\n" + keep.slice(nl >= 0 ? nl + 1 : 0));
  } catch { /* never throw */ }
}

function log(scope, msg) {
  if (!filePath) return;
  try {
    const line = `[${Math.floor(Date.now() / 1000)}][pid ${process.pid}][${scope}] ${scrub(msg).slice(0, 4000)}\n`;
    fs.appendFileSync(filePath, line);
    rotateIfNeeded();
  } catch { /* never throw */ }
}

/** Renderer-forwarded errors — budgeted so a loop can't flood the log. */
function logFrontend(msg) {
  if (frontendCount >= FRONTEND_BUDGET) return;
  frontendCount++;
  log("frontend", String(msg).slice(0, 2000) + (frontendCount === FRONTEND_BUDGET ? " [frontend budget reached]" : ""));
}

/** Last `bytes` of the log — this exact text is previewed AND sent. */
function tail(bytes = 60_000) {
  if (!filePath) return "";
  try {
    const st = fs.statSync(filePath);
    const fd = fs.openSync(filePath, "r");
    const start = Math.max(0, st.size - bytes);
    const buf = Buffer.alloc(st.size - start);
    fs.readSync(fd, buf, 0, buf.length, start);
    fs.closeSync(fd);
    return buf.toString("utf8");
  } catch {
    return "";
  }
}

function init(userDataDir, version, app) {
  try {
    filePath = path.join(userDataDir, "diagnostics.log");
    log("app", `start v${version} (${process.platform} ${process.arch}, electron ${process.versions.electron})`);
    process.on("uncaughtException", (err) => {
      if (err && (err.code === "EPIPE" || (err.message && err.message.includes("EPIPE")))) return;
      log("crash", `uncaughtException: ${err && err.stack ? err.stack.split("\n").slice(0, 6).join(" | ") : err}`);
    });
    process.on("unhandledRejection", (reason) => {
      if (reason && (reason.code === "EPIPE" || (reason.message && reason.message.includes("EPIPE")))) return;
      log("crash", `unhandledRejection: ${reason && reason.stack ? reason.stack.split("\n").slice(0, 6).join(" | ") : reason}`);
    });
    if (app && app.on) {
      app.on("render-process-gone", (_e, wc, details) => {
        log("crash", `render-process-gone: ${details.reason} (exitCode ${details.exitCode}) url=${wc && !wc.isDestroyed() ? wc.getURL() : "?"}`);
      });
      app.on("child-process-gone", (_e, details) => {
        if (details.reason !== "clean-exit") log("crash", `child-process-gone: ${details.type} ${details.reason} (exitCode ${details.exitCode})`);
      });
    }
  } catch { /* never throw */ }
}

module.exports = { init, log, logFrontend, tail };
