// IPTVnator (MIT, https://github.com/4gray/iptvnator) embedded in Shwett Plus.
//
// The real IPTVnator browser app (Angular PWA) and its own web-backend (the CORS / playlist /
// Xtream / Stalker proxy it ships for self-hosting) are bundled under iptv/iptvnator/:
//     web/       the built PWA            (nx build web --configuration=pwa)
//     backend/   main.cjs (+ node_modules) (nx build web-backend)
// This module serves the PWA on 127.0.0.1:5078 and forwards  /api/*  to the backend child process
// (127.0.0.1:5079) exactly like IPTVnator's own nginx config does (the /api prefix is stripped).
const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const PORT = 5078;
const BACKEND_PORT = 5079;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".webp": "image/webp",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".wasm": "application/wasm", ".map": "application/json", ".txt": "text/plain",
};
const NO_STORE = new Set(["/ngsw.json", "/ngsw-worker.js", "/assets/app-config.js", "/index.html", "/"]);

let server = null;
let backend = null;
let electron = null;

function baseDir() {
  const cands = [path.join(process.resourcesPath || "", "iptv", "iptvnator"), path.join(__dirname, "iptvnator")];
  return cands.find((c) => { try { return fs.existsSync(path.join(c, "web", "index.html")); } catch { return false; } }) || null;
}

function startBackend(dir) {
  const main = path.resolve(path.join(dir, "backend", "main.cjs"));
  if (!fs.existsSync(main)) return;
  const env = {
    ...process.env, PORT: String(BACKEND_PORT), BACKEND_URL: "/api", CLIENT_URL: "http://127.0.0.1:" + PORT,
    IPTVNATOR_MAX_DOCUMENT_MB: "64", NODE_ENV: "production",
  };
  delete env.IPTVNATOR_STORAGE; // stateless: playlists live in the browser's IndexedDB, no native SQLite needed
  delete env.ELECTRON_RUN_AS_NODE;
  try {
    const log = (tag, buf) => {
      const text = String(buf || "").trim();
      if (text) console.log("IPTVnator backend[" + tag + "]: " + text.split(/\r?\n/).slice(0, 8).join(" | "));
    };
    if (electron && electron.utilityProcess && typeof electron.utilityProcess.fork === "function") {
      // utilityProcess works even with the runAsNode fuse turned off in the packaged app.
      backend = electron.utilityProcess.fork(main, [], { env, stdio: "ignore", serviceName: "IPTVnator backend" });
      backend.on("exit", () => { backend = null; });
    } else {
      // Keep stdout/stderr as pipes: a silently swallowed crash here is what made the IPTV
      // tab fall back to the basic player with no visible reason.
      backend = spawn(process.execPath, [main], { cwd: path.dirname(main), env: { ...env, ELECTRON_RUN_AS_NODE: "1" }, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
      if (backend.stdout) backend.stdout.on("data", (d) => log("out", d));
      if (backend.stderr) backend.stderr.on("data", (d) => log("err", d));
      backend.on("exit", (code) => { console.log("IPTVnator backend exited with code " + code); backend = null; });
    }
  } catch (e) { console.error("IPTVnator backend failed:", e && e.message); }
}

function proxyApi(req, res, url, attempt = 0) {
  const target = url.pathname.replace(/^\/api/, "") || "/";
  const up = http.request({ host: "127.0.0.1", port: BACKEND_PORT, method: req.method, path: target + url.search,
    headers: { ...req.headers, host: "127.0.0.1:" + BACKEND_PORT } }, (r) => { res.writeHead(r.statusCode || 502, r.headers); r.pipe(res); });
  up.on("error", () => {
    // The browser backend is a separate process and needs a moment on first launch;
    // retry briefly before telling the UI it is still starting.
    if (attempt < 20 && !res.headersSent && (req.method === "GET" || req.method === "HEAD")) {
      setTimeout(() => proxyApi(req, res, url, attempt + 1), 500);
      return;
    }
    if (!res.headersSent) res.writeHead(502, { "Content-Type": "text/plain" });
    res.end("IPTVnator backend is starting…");
  });
  req.pipe(up);
}

function serveStatic(webRoot, req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/assets/app-config.js") {
    res.writeHead(200, { "Content-Type": MIME[".js"], "Cache-Control": "no-store" });
    return res.end("window.__IPTVNATOR_CONFIG__ = " + JSON.stringify({ BACKEND_URL: "/api" }) + ";\n");
  }
  let file = path.normalize(path.join(webRoot, rel === "/" ? "/index.html" : rel));
  if (!file.startsWith(webRoot)) { res.writeHead(403); return res.end(); }
  const send = (f) => {
    const ext = path.extname(f).toLowerCase();
    const h = { "Content-Type": MIME[ext] || "application/octet-stream" };
    if (NO_STORE.has(rel) || /ngsw/.test(rel)) h["Cache-Control"] = "no-store";
    fs.readFile(f, (err, data) => { if (err) { res.writeHead(404); return res.end("Not found"); } res.writeHead(200, h); res.end(data); });
  };
  fs.stat(file, (err, st) => {
    if (!err && st.isFile()) return send(file);
    if (/\.[a-z0-9]{2,5}$/i.test(rel)) { res.writeHead(404); return res.end("Not found"); } // missing asset, not an app route
    send(path.join(webRoot, "index.html")); // SPA route
  });
}

function start(electronApi) {
  if (server) return PORT;
  electron = electronApi || null;
  const dir = baseDir();
  if (!dir) { console.warn("IPTVnator bundle not found (iptv/iptvnator/web) — the IPTV tab will fall back to the basic player."); return 0; }
  const webRoot = path.join(dir, "web");
  startBackend(dir);
  server = http.createServer((req, res) => {
    const host = String(req.headers.host || "");
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) { res.writeHead(403); return res.end(); }
    let url; try { url = new URL(req.url, "http://127.0.0.1"); } catch { res.writeHead(400); return res.end(); }
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return proxyApi(req, res, url);
    return serveStatic(webRoot, req, res, url);
  });
  server.on("error", (e) => console.error("IPTVnator server error:", e && e.message));
  server.listen(PORT, "127.0.0.1", () => console.log("IPTVnator: listening on 127.0.0.1:" + PORT));
  try { electron && electron.app && electron.app.on("will-quit", stop); } catch { /* standalone test */ }
  return PORT;
}

function stop() {
  if (backend) { try { backend.kill(); } catch { } backend = null; }
  if (server) { try { server.close(); } catch { } server = null; }
}

module.exports = { start, stop, PORT };
