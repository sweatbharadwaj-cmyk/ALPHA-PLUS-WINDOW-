// User problem-report sender — hand-rolled Sentry envelope, deliberately NOT
// the Sentry SDK (no background init, no automatic capture, no sessions —
// the app's "no telemetry until you press Send" claim stays literally true).
//
// One POST per user-initiated report; the diagnostics.log tail rides along as
// an attachment. With no DSN configured, send() reports {ok:false, reason:
// "no-endpoint"} and the UI falls back to copy-report + mailto.

const diag = require("./diag.js");

// Sentry DSN for MultiMail: "https://<key>@<host>/<projectId>".
// Empty string = sending disabled (dialog falls back to copy & email).
// Same Sentry org/project the hub renderer already reports to (main.tsx).
const SENTRY_DSN = "https://fd9607d34be4426fea7200fdb6ad6a01@o4509916301623296.ingest.de.sentry.io/4510430862049360";

const LOG_TAIL_BYTES = 60_000;

function parseDsn(dsn) {
  const m = /^https:\/\/([a-f0-9]+)@([^/]+)\/(\d+)$/.exec(String(dsn || "").trim());
  if (!m) return null;
  return { key: m[1], host: m[2], projectId: m[3] };
}

function uuidHex() {
  const b = require("crypto").randomBytes(16);
  return b.toString("hex");
}

/**
 * @param {{ message: string, email?: string, tags?: Record<string,string>, appVersion: string, appSlug: string }} p
 * @returns {Promise<{ok: boolean, reason?: string}>}
 */
async function send(p) {
  const dsn = parseDsn(SENTRY_DSN);
  if (!dsn) return { ok: false, reason: "no-endpoint" };
  try {
    const eventId = uuidHex();
    const release = `${p.appSlug || "multimail"}@${p.appVersion || "0.0.0"}`;
    const event = {
      event_id: eventId,
      timestamp: Date.now() / 1000,
      platform: "other",
      level: "info",
      logger: "user-report",
      release,
      message: { formatted: String(p.message || "").slice(0, 8000) },
      tags: {
        kind: "user-report",
        os: process.platform,
        arch: process.arch,
        ...(p.tags || {}),
      },
      ...(p.email ? { user: { email: String(p.email).slice(0, 200) } } : {}),
    };
    const eventJson = JSON.stringify(event);
    const logTail = diag.tail(LOG_TAIL_BYTES);
    const logBuf = Buffer.from(logTail, "utf8");
    const head = JSON.stringify({ event_id: eventId });
    const body = Buffer.concat([
      Buffer.from(head + "\n"),
      Buffer.from(JSON.stringify({ type: "event", length: Buffer.byteLength(eventJson) }) + "\n"),
      Buffer.from(eventJson + "\n"),
      Buffer.from(JSON.stringify({ type: "attachment", length: logBuf.length, filename: "diagnostics.log", content_type: "text/plain" }) + "\n"),
      logBuf,
      Buffer.from("\n"),
    ]);
    const url = `https://${dsn.host}/api/${dsn.projectId}/envelope/`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=${release}, sentry_key=${dsn.key}`,
      },
      body,
      signal: AbortSignal.timeout(15_000),
    });
    const ok = res.status < 300;
    diag.log("report", ok ? `sent ${eventId}` : `send failed: HTTP ${res.status}`);
    return ok ? { ok: true } : { ok: false, reason: `http-${res.status}` };
  } catch (err) {
    diag.log("report", `send failed: ${err && err.message ? err.message : err}`);
    return { ok: false, reason: "network" };
  }
}

module.exports = { send };
