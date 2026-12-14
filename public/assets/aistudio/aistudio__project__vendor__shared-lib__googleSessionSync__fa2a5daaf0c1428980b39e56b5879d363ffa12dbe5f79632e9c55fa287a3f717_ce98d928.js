// Single Google sign-in across every tab.
//
// Each service tab has its own cookie partition (persist:/services/<id>) so you
// can keep separate accounts per service. The downside: a Google login in one
// tab doesn't help another — you'd re-enter your email/password on Gmail,
// YouTube, and every "Sign in with Google" (Jagran, X, …) separately.
//
// This mirrors ONLY the Google login cookies (accounts.google.com + .google.com
// + .youtube.com) across all service partitions. Sign in to Google once and
// every tab — and every third-party "Sign in with Google" — sees that account.
// It's the app's own sessions and Electron's cookies API: no reading of the
// user's real browser, no DPAPI, nothing a virus scanner would flag.
const { session } = require("electron");

const GOOGLE_DOMAIN = /(^|\.)(google\.[a-z.]+|google\.co\.[a-z]+|youtube\.com|youtube-nocookie\.com)$/i;
// The cookies that actually carry the signed-in session.
const AUTH_COOKIE = /^(SID|HSID|SSID|APISID|SAPISID|LSID|NID|OSID|SIDCC|LOGIN_INFO|ACCOUNT_CHOOSER|__Secure-(1|3)PSID|__Secure-(1|3)PAPISID|__Secure-(1|3)PSIDTS|__Secure-(1|3)PSIDCC|__Secure-OSID|__Secure-ENID|__Host-GAPS|__Host-(1|3)PLSID|__Host-GAPS)$/;

const partitions = new Map(); // partition string -> Session
const lastLogin = new Map();  // partition -> last seen SID value
const LOGIN_COOKIE = /^SID$/; // one stable cookie = one comparable value
let syncing = false;          // true while WE write, so our writes don't re-trigger
let timer = null;
let lastSrc = null;
let log = () => {};

function setLogger(fn) { if (typeof fn === "function") log = fn; }

async function readGoogleCookies(ses) {
  let all = [];
  try { all = await ses.cookies.get({}); } catch { return []; }
  return all.filter((c) => GOOGLE_DOMAIN.test(c.domain));
}

async function writeCookies(ses, cookies) {
  const SAME = { strict: "strict", lax: "lax", no_restriction: "no_restriction", unspecified: "unspecified" };
  for (const c of cookies) {
    const host = c.domain.replace(/^\./, "");
    const details = {
      url: `https://${host}${c.path || "/"}`,
      name: c.name, value: c.value, path: c.path || "/",
      secure: !!c.secure, httpOnly: !!c.httpOnly,
      sameSite: SAME[c.sameSite] || "unspecified",
    };
    // __Host- cookies must have NO domain; others keep their (possibly dot) domain.
    if (c.domain.startsWith(".") && !/^__Host-/.test(c.name)) details.domain = c.domain;
    if (!c.session && c.expirationDate) details.expirationDate = c.expirationDate;
    try { await ses.cookies.set(details); } catch { /* skip odd cookie */ }
  }
}

async function sidOf(ses) {
  try { const l = await ses.cookies.get({ domain: ".google.com", name: "SID" }); return (l[0] || {}).value || ""; } catch { return ""; }
}

// Does this session currently hold a signed-in Google session?
async function hasLogin(ses) {
  try {
    const list = await ses.cookies.get({ domain: ".google.com" });
    return list.some((c) => c.name === "SID" || c.name === "__Secure-1PSID");
  } catch { return false; }
}

// Copy the Google cookies from `src` into every other registered partition.
async function propagate(srcPartition) {
  const src = partitions.get(srcPartition);
  if (!src || syncing) return;
  syncing = true;
  try {
    const cookies = await readGoogleCookies(src);
    if (!cookies.length) return;
    let targets = 0;
    const srcSid = (cookies.find((c) => c.name === "SID") || {}).value || "";
    for (const [part, ses] of partitions) {
      if (part === srcPartition) continue;
      if (srcSid && (await sidOf(ses)) === srcSid) continue; // already signed in with this account
      await writeCookies(ses, cookies);
      lastLogin.set(part, srcSid);
      targets++;
    }
    if (targets) log(`google-sync: pushed ${cookies.length} cookies from ${srcPartition} to ${targets} tab(s)`);
  } catch (err) {
    log(`google-sync error: ${err && err.message}`);
  } finally {
    // Ignore the change events our own writes just produced.
    setTimeout(() => { syncing = false; }, 800);
  }
}

function schedule(srcPartition) {
  lastSrc = srcPartition;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { timer = null; propagate(lastSrc); }, 2000);
}

// Register a service partition's session and start watching its Google cookies.
function register(partition, ses) {
  if (!partition || !ses || partitions.has(partition)) return;
  partitions.set(partition, ses);
  try {
    ses.cookies.on("changed", (_e, cookie, cause, removed) => {
      if (syncing || removed) return;
      // Only a real sign-in/sign-out: Google rotates many cookies on every
      // request (SIDCC, PSIDTS…); reacting to those rewrote every tab's cookies
      // every few seconds — the app got laggy.
      if (!GOOGLE_DOMAIN.test(cookie.domain) || !LOGIN_COOKIE.test(cookie.name)) return;
      if (lastLogin.get(partition) === cookie.value) return;
      lastLogin.set(partition, cookie.value);
      schedule(partition);
    });
  } catch { /* ignore */ }
  // Seed the newcomer: if any existing tab is already signed in, copy that login
  // into this fresh partition so the new tab starts logged in.
  (async () => {
    try {
      if (await hasLogin(ses)) return; // already has a login
      for (const [part, other] of partitions) {
        if (part === partition) continue;
        if (await hasLogin(other)) { await seedInto(part, partition); return; }
      }
    } catch { /* ignore */ }
  })();
}

async function seedInto(srcPartition, dstPartition) {
  const src = partitions.get(srcPartition), dst = partitions.get(dstPartition);
  if (!src || !dst) return;
  syncing = true;
  try {
    const cookies = await readGoogleCookies(src);
    if (cookies.length) { await writeCookies(dst, cookies); log(`google-sync: seeded ${cookies.length} cookies into ${dstPartition}`); }
  } catch { /* ignore */ } finally { setTimeout(() => { syncing = false; }, 800); }
}

module.exports = { register, setLogger, _propagate: propagate, _hasLogin: hasLogin };
