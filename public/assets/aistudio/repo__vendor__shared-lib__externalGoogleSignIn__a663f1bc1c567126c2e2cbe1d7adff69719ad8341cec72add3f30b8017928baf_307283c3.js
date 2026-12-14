// Google refuses to sign in inside embedded app windows ("This browser or app
// may not be secure") however the app disguises itself. So, like desktop apps
// that send you to the browser to log in, the Google sign-in itself happens in
// a real Microsoft Edge (or Chrome) window. Once the user is signed in there,
// the Google session cookies are copied into the app's own session for that
// tab, and the site's "Sign in with Google" continues inside the app with the
// account already signed in (account chooser / consent only).
//
// The browser runs with its OWN profile folder owned by this app — the user's
// normal Edge profile, passwords and cookies are never touched or read.
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const BROWSERS = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  path.join(process.env.LOCALAPPDATA || "", "Microsoft\\Edge\\Application\\msedge.exe"),
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  path.join(process.env.LOCALAPPDATA || "", "Google\\Chrome\\Application\\chrome.exe"),
  "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe",
];

function findBrowser() {
  if (process.platform !== "win32") return null;
  return BROWSERS.find((p) => { try { return p && fs.statSync(p).isFile(); } catch { return false; } }) || null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GOOGLE_COOKIE_DOMAIN = /(^|\.)(google\.[a-z.]+|youtube\.com)$/i;
const DONE_HOST = "myaccount.google.com";

// Pages where Google asks for the email/password (or shows its "not secure"
// refusal). Account chooser / consent with an existing session are fine in-app.
function isGoogleCredentialPage(url) {
  try {
    const u = new URL(url);
    if (!/^accounts\.google\.[a-z.]+$/i.test(u.hostname)) return false;
    return /^\/(v3\/)?signin\/(v2\/)?(identifier|rejected|challenge)|^\/ServiceLogin|^\/InteractiveLogin|^\/AddSession/i.test(u.pathname);
  } catch { return false; }
}
function isGoogleRejectedPage(url) {
  try { const u = new URL(url); return /^accounts\.google\./i.test(u.hostname) && /signin\/rejected/i.test(u.pathname); } catch { return false; }
}

async function cdp(wsUrl, method, params = {}) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const t = setTimeout(() => { try { ws.close(); } catch { } reject(new Error("cdp timeout")); }, 15000);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (ev) => {
      let msg; try { msg = JSON.parse(String(ev.data)); } catch { return; }
      if (msg.id !== 1) return;
      clearTimeout(t);
      try { ws.close(); } catch { }
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("cdp socket error")); };
  });
}

let running = null;

/**
 * Opens Google sign-in in the external browser and resolves, once the user is
 * signed in, with { cookies, userAgent }. Resolves null when no supported
 * browser is installed; rejects when the user closes the window.
 * @param {{ profileDir: string, fresh?: boolean }} opts
 */
function signInWithBrowser(opts) {
  if (running) return running;
  const exe = findBrowser();
  if (!exe) return Promise.resolve(null);
  running = (async () => {
    const dir = opts.profileDir;
    if (opts.fresh) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { } }
    fs.mkdirSync(dir, { recursive: true });
    const portFile = path.join(dir, "DevToolsActivePort");
    try { fs.rmSync(portFile, { force: true }); } catch { }
    const startUrl = "https://accounts.google.com/ServiceLogin?continue=" + encodeURIComponent(`https://${DONE_HOST}/`);
    const child = spawn(exe, [
      `--user-data-dir=${dir}`, "--remote-debugging-port=0", "--no-first-run", "--no-default-browser-check",
      "--disable-sync", `--app=${startUrl}`, "--window-size=520,760",
    ], { detached: false, stdio: "ignore", windowsHide: false });
    let exited = false;
    child.on("exit", () => { exited = true; });
    child.on("error", () => { exited = true; });

    let port = 0;
    for (let i = 0; i < 150 && !port && !exited; i++) {
      await sleep(200);
      try { port = Number(fs.readFileSync(portFile, "utf8").split(/\r?\n/)[0]) || 0; } catch { }
    }
    if (!port) throw new Error(exited ? "cancelled" : "browser did not start");
    const base = `http://127.0.0.1:${port}`;
    // Watch the window's address only (no debugger attached to the page),
    // until Google lands on the account page = signed in.
    const deadline = Date.now() + 10 * 60 * 1000;
    let signedIn = false, closedCount = 0;
    while (Date.now() < deadline) {
      await sleep(1000);
      let list;
      try { list = await (await fetch(`${base}/json/list`)).json(); } catch { list = null; }
      if (!list) { if (exited || ++closedCount > 3) throw new Error("cancelled"); continue; }
      const pages = list.filter((t) => t.type === "page");
      if (!pages.length) { if (++closedCount > 3) throw new Error("cancelled"); continue; }
      closedCount = 0;
      if (pages.some((t) => { try { return new URL(t.url).hostname === DONE_HOST; } catch { return false; } })) { signedIn = true; break; }
    }
    if (!signedIn) throw new Error("timeout");
    const version = await (await fetch(`${base}/json/version`)).json();
    const { cookies } = await cdp(version.webSocketDebuggerUrl, "Storage.getCookies");
    try { await cdp(version.webSocketDebuggerUrl, "Browser.close"); } catch { }
    setTimeout(() => { try { if (!exited) child.kill(); } catch { } if (opts.fresh) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { } } }, 3000);
    return { cookies: (cookies || []).filter((c) => GOOGLE_COOKIE_DOMAIN.test(c.domain) && !c.partitionKey), userAgent: version["User-Agent"] || "" };
  })().finally(() => { running = null; });
  return running;
}

/** Copies the browser's Google cookies into an Electron session. */
async function importCookies(ses, cookies) {
  const SAME = { Strict: "strict", Lax: "lax", None: "no_restriction" };
  let ok = 0;
  for (const c of cookies) {
    const host = c.domain.replace(/^\./, "");
    const details = {
      url: `https://${host}${c.path || "/"}`, name: c.name, value: c.value, path: c.path || "/",
      secure: !!c.secure, httpOnly: !!c.httpOnly, sameSite: SAME[c.sameSite] || "unspecified",
    };
    if (c.domain.startsWith(".") && !c.name.startsWith("__Host-")) details.domain = c.domain;
    if (!c.session && c.expires > 0) details.expirationDate = c.expires;
    try { await ses.cookies.set(details); ok++; } catch { /* skip odd cookie */ }
  }
  try { await ses.cookies.flushStore(); } catch { }
  return ok;
}

async function hasGoogleSession(ses) {
  try {
    const list = await ses.cookies.get({ url: "https://accounts.google.com/" });
    return list.some((c) => c.name === "SID" || c.name === "__Secure-1PSID");
  } catch { return false; }
}

// Shown in the in-app sign-in window while the user signs in in the browser.
const WAITING_PAGE = "data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html><meta charset="utf-8"><title>Google साइन-इन</title>
<body style="margin:0;height:100vh;display:grid;place-items:center;font-family:'Segoe UI','Nirmala UI',sans-serif;background:linear-gradient(160deg,#0b1a2e,#12092a);color:#eaf8ff">
<div style="text-align:center;max-width:360px;padding:28px;border-radius:22px;background:rgba(255,255,255,.07);border:1px solid rgba(0,242,254,.45);box-shadow:0 0 30px rgba(0,242,254,.25)">
<div style="width:54px;height:54px;margin:0 auto 14px;border-radius:50%;border:3px solid rgba(0,242,254,.25);border-top-color:#00f2fe;animation:s 1s linear infinite"></div>
<h2 style="margin:0 0 8px;font-size:19px">Edge में Google साइन-इन करें</h2>
<p style="margin:0;opacity:.85;font-size:14px;line-height:1.5">एक सुरक्षित ब्राउज़र विंडो खुली है। वहाँ अपना Google अकाउंट चुनें / लॉग इन करें — फिर आप अपने-आप यहाँ लॉग इन हो जाएँगे।</p>
</div><style>@keyframes s{to{transform:rotate(360deg)}}</style></body>`);

module.exports = { findBrowser, signInWithBrowser, importCookies, hasGoogleSession, isGoogleCredentialPage, isGoogleRejectedPage, WAITING_PAGE };
