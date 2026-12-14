// Phase 3 (MIGRATION_PLAN.md §5-C): serve the bundled hub UI for the app's own
// hub origin, on the DEFAULT session only, passing every other request through
// to the network untouched.
//
// Why this shape is load-bearing:
// - The window still loads https://<hub-host>/ — so the ORIGIN never changes.
//   Supabase session, installedServices, the limits ladder, legacy cookies and
//   the Paddle domain whitelist all stay valid in place. (Options that change
//   the origin are permanently ruled out — plan §5 option B.)
// - Only requests whose host matches the brand's hub host are served locally;
//   Supabase, Paddle CDN + overlay, offers.getbloc.app, GA4, Sentry, avatars
//   etc. pass through via net.fetch(..., {bypassCustomProtocolHandlers: true}).
// - Kill switch (plan §6 P3.4): settings.json {"remoteHub": true} or env
//   MM_REMOTE_HUB=1 skips registration entirely → behavior identical to the
//   shipped remote-loading app.
const path = require("path");
const fsp = require("fs/promises");
const { session, net } = require("electron");
const logger = require("./logger.js");
const settingsManager = require("./settingsManager.js");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".map": "application/json",
};

/**
 * Register the interception. Call after app.whenReady(), before loadURL.
 * @returns {boolean} true when the bundled hub is active.
 */
function enableBundledHub({ hubUrl, bundleDir }) {
  if (process.env.MM_REMOTE_HUB === "1" || settingsManager.get("remoteHub") === true) {
    logger.log("bundledHub: kill switch active — using remote hub");
    return false;
  }

  let hubHost;
  try {
    hubHost = new URL(hubUrl).host;
  } catch (err) {
    logger.error("bundledHub: invalid hubUrl, using remote hub", err);
    return false;
  }

  const root = path.resolve(bundleDir);
  const indexPath = path.join(root, "index.html");
  const fsSync = require("fs");
  if (!fsSync.existsSync(indexPath)) {
    logger.error(`bundledHub: ${indexPath} missing — using remote hub`);
    return false;
  }

  const passthrough = (request) => {
    // For TOP-LEVEL NAVIGATIONS, let the browser follow 3xx redirects itself
    // (redirect:"manual" returns the redirect as-is). net.fetch's default
    // redirect:"follow" chases redirects INTERNALLY and returns the final body
    // under the ORIGINAL url — so cross-domain OAuth hops collapse onto the wrong
    // origin: e.g. supabase authorize → Google, whose relative "/v3/signin/…"
    // then resolves against supabase.co → {"error":"requested path is invalid"}.
    // Subresource/API requests keep "follow" (they rely on it and rarely redirect).
    const isNavigation = request.headers.get("sec-fetch-mode") === "navigate";
    return net.fetch(request, {
      bypassCustomProtocolHandlers: true,
      redirect: isNavigation ? "manual" : "follow",
    });
  };

  session.defaultSession.protocol.handle("https", async (request) => {
    let url;
    try {
      url = new URL(request.url);
    } catch {
      return passthrough(request);
    }

    // Everything that is not a same-host page GET goes to the real network.
    if (url.host !== hubHost || (request.method && request.method !== "GET" && request.method !== "HEAD")) {
      return passthrough(request);
    }

    try {
      let filePath = path.normalize(path.join(root, decodeURIComponent(url.pathname)));
      if (!filePath.startsWith(root)) {
        // Path traversal attempt — serve the SPA shell, never the filesystem.
        filePath = indexPath;
      }

      // Sync stat: Electron's asar-patched fs.promises.stat rejects a second,
      // internal promise for a missing path, which surfaced as an unhandled
      // "ENOENT … stat" rejection (3 per launch in diagnostics.log) even
      // though this call was wrapped in try/catch.
      let stat = null;
      try {
        stat = fsSync.statSync(filePath, { throwIfNoEntry: false }) || null;
      } catch {}
      if (!stat || stat.isDirectory()) {
        const ext = path.extname(url.pathname);
        if (ext && ext !== ".html") {
          // A real asset that we don't have — likely a stale hash from an old
          // remote-era HTML in HTTP cache. Let the network try (harmless offline).
          return passthrough(request);
        }
        filePath = indexPath; // SPA route (/upsell, /premium-success, /auth, …)
      }

      const body = await fsp.readFile(filePath);
      return new Response(body, {
        status: 200,
        headers: {
          "content-type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
          "cache-control": "no-cache",
          "x-bundled-hub": "1",
        },
      });
    } catch (err) {
      logger.error("bundledHub: serve failed, passing through", err);
      return passthrough(request);
    }
  });

  logger.log(`bundledHub: serving ${hubHost} from ${root}`);
  return true;
}

module.exports = { enableBundledHub };
