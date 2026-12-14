// Open a link in the system browser — and cope when the OS cannot.
//
// shell.openExternal REJECTS on Windows when no application is associated with
// the URL's scheme (ERROR_NO_ASSOCIATION, 0x483: no default browser, or a
// broken association). Until 2026-08-28 that rejection was unhandled: the click
// did nothing, the log filled with "Failed to open: …" (293 events / 30 days in
// Sentry, one support case: "je peux pas cliquer sur l'icône Twitch"). Now the
// link falls back to an in-app window so it still opens, and the failure is a
// single breadcrumb instead of a crash report.
//
// Pure module: callers inject `shell`, the in-app opener and the logger so this
// can be tested without Electron.

const ALLOWED = new Set(["http:", "https:", "mailto:"]);

/** Only what a mail link legitimately is — never file:, ms-settings:, custom handlers. */
function isAllowedUrl(u) {
  try { return ALLOWED.has(new URL(u).protocol); } catch { return false; }
}

/**
 * @param {string} url
 * @param {{ shell: { openExternal(url: string): Promise<void> },
 *           openInApp?: (url: string) => void,
 *           log?: (line: string) => void }} deps
 * @returns {Promise<"external" | "in-app" | "rejected" | "failed">}
 */
async function openExternalSafe(url, deps) {
  const log = deps.log || (() => {});
  if (!isAllowedUrl(url)) return "rejected";
  try {
    await deps.shell.openExternal(url);
    return "external";
  } catch (err) {
    const msg = String((err && err.message) || err);
    // mailto: has no in-app equivalent; report and stop.
    const canFallBack = /^https?:/i.test(url) && !!deps.openInApp;
    log(`openExternal failed (${msg.slice(0, 160)}) — ${canFallBack ? "opening in-app" : "no fallback"}: ${url.slice(0, 200)}`);
    if (!canFallBack) return "failed";
    try { deps.openInApp(url); return "in-app"; } catch (e2) {
      log(`in-app fallback failed too: ${String((e2 && e2.message) || e2).slice(0, 160)}`);
      return "failed";
    }
  }
}

module.exports = { openExternalSafe, isAllowedUrl };
