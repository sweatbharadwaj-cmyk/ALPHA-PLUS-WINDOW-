// Native Jio TV client for Shwett Plus (no external exe).
// Talks directly to Jio's servers (the same API family the JioTV / JioTV+ apps use, see iptv/NOTES in the APK analysis):
//   channel list : jiotvapi.cdn.jio.com/apis/v3.0/getMobileChannelList
//   OTP login    : jiotvapi.media.jio.com/userservice/apis/v1/loginotp/{send,verify}
//   token refresh: auth.media.jio.com/tokenservice/apis/v1/refreshtoken
//   playback     : jiotvapi.media.jio.com/playback/apis/v1/geturl
// The user logs in with their own Jio number + OTP. Credentials are stored locally in userData/IPTV/jio-creds.json.
// No DRM/subscription is bypassed: channels the account is not entitled to are refused by Jio's server.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const UA = "okhttp/4.2.2";
const PLAY_UA = "plaYtv/7.1.5 (Linux;Android 13) ExoPlayerLib/2.11.7";
// Values taken from the decompiled Jio TV+ Android TV app (com.jio.media.jiotvplus v6.0.10):
//   J1/U5.java playback header map  — devicetype "tv", usergroup "474537347347373",
//                                     appId "com.jio.jiotvplus", appKey "NzNiMDhlYzQyNjJm"
//   config/AppBuildConfig.java      — API bases + versionCode 6010
const GROUP = "tvYR7NSNn7rymo3F";     // mobile usertype for the channel list (getMobileChannelList)
const TV_GROUP = "474537347347373";   // TV usergroup the app sends on playback
const APPKEY = "NzNiMDhlYzQyNjJm";
const APP_ID = "com.jio.jiotvplus";
const VERSION_CODE = "6010";

let credFile = "";
let creds = null;
let channelCache = { at: 0, list: null };
const urlCache = new Map(); // channelId -> { at, url, cookie }

function init(dataDir) {
  credFile = path.join(dataDir, "jio-creds.json");
  try { creds = JSON.parse(fs.readFileSync(credFile, "utf8")); } catch { creds = null; }
}
function saveCreds() {
  try { fs.mkdirSync(path.dirname(credFile), { recursive: true }); fs.writeFileSync(credFile, JSON.stringify(creds || {})); } catch { }
}
function deviceId() {
  if (!creds) creds = {};
  if (!creds.deviceId) creds.deviceId = crypto.randomBytes(8).toString("hex");
  return creds.deviceId;
}
function b64(s) { return Buffer.from(s).toString("base64"); }

async function jfetch(url, opts = {}, ms = 20000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ac.signal }); } finally { clearTimeout(t); }
}
async function retry(fn, n = 3) {
  let last;
  for (let i = 0; i < n; i++) {
    try { return await fn(); } catch (e) { last = e; await new Promise((r) => setTimeout(r, 400 * (i + 1))); }
  }
  throw last;
}

// ---------- login ----------
async function sendOtp(number) {
  const num = String(number || "").replace(/\D/g, "").slice(-10);
  if (num.length !== 10) return { ok: false, status: 400, message: "Enter a valid 10-digit Jio number." };
  const r = await retry(() => jfetch("https://jiotvapi.media.jio.com/userservice/apis/v1/loginotp/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": UA, appname: "RJIL_JioTV", os: "android", devicetype: "phone", "x-api-key": "l7xx938b6684ee9e4bbe8831a9a682b8e19f" },
    body: JSON.stringify({ number: b64("+91" + num) }),
  }));
  const text = await r.text();
  let j = {}; try { j = JSON.parse(text); } catch { }
  if (r.ok) return { ok: true, status: 200, message: "OTP sent" };
  return { ok: false, status: r.status, message: j.message || j.errorMessage || "Jio refused the OTP request (" + r.status + ")." };
}

async function verifyOtp(number, otp) {
  const num = String(number || "").replace(/\D/g, "").slice(-10);
  const r = await retry(() => jfetch("https://jiotvapi.media.jio.com/userservice/apis/v1/loginotp/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": UA, appname: "RJIL_JioTV", os: "android", devicetype: "phone", "x-api-key": "l7xx938b6684ee9e4bbe8831a9a682b8e19f" },
    body: JSON.stringify({
      number: b64("+91" + num), otp: String(otp || "").trim(),
      deviceInfo: { consumptionDeviceName: "Shwett Plus", info: { type: "android", platform: { name: "Shwett Plus", version: "13" }, androidId: deviceId() } },
    }),
  }));
  const text = await r.text();
  let j = {}; try { j = JSON.parse(text); } catch { }
  if (!r.ok || !j.authToken) return { ok: false, status: r.status || 400, message: j.message || j.errorMessage || "Invalid OTP." };
  const u = (j.sessionAttributes && j.sessionAttributes.user) || {};
  creds = { ...(creds || {}), mobile: num, accessToken: j.authToken, refreshToken: j.refreshToken, ssoToken: j.ssoToken, uniqueId: u.unique, crm: u.subscriberId, at: Date.now() };
  deviceId();
  saveCreds();
  urlCache.clear();
  return { ok: true, status: 200, message: "Logged in" };
}

async function refresh() {
  if (!creds || !creds.refreshToken) return false;
  try {
    const r = await jfetch("https://auth.media.jio.com/tokenservice/apis/v1/refreshtoken?langId=6", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": UA, accesstoken: creds.accessToken, deviceid: deviceId(), devicetype: "phone", os: "android", versioncode: "330", usergroup: GROUP, uniqueid: creds.uniqueId, appkey: APPKEY },
      body: JSON.stringify({ appName: "RJIL_JioTV", deviceId: deviceId(), refreshToken: creds.refreshToken }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.authToken) { creds.accessToken = j.authToken; creds.at = Date.now(); saveCreds(); return true; }
    if (r.ok && j.accessToken) { creds.accessToken = j.accessToken; creds.at = Date.now(); saveCreds(); return true; }
  } catch { }
  return false;
}
function loggedIn() { return !!(creds && creds.accessToken && creds.ssoToken); }
function logout() { creds = { deviceId: deviceId() }; saveCreds(); urlCache.clear(); }

// ---------- channels ----------
async function channels() {
  if (channelCache.list && Date.now() - channelCache.at < 600000) return channelCache.list;
  const r = await retry(() => jfetch("https://jiotvapi.cdn.jio.com/apis/v3.0/getMobileChannelList/get/?langId=6&os=android&devicetype=phone&usertype=" + GROUP + "&version=330", { headers: { "User-Agent": UA } }));
  if (!r.ok) { if (channelCache.list) return channelCache.list; throw new Error("channel list " + r.status); }
  const j = await r.json();
  channelCache = { at: Date.now(), list: j };
  return j;
}

// ---------- playback ----------
async function getStream(id, tryRefresh = true) {
  const hit = urlCache.get(id);
  if (hit && Date.now() - hit.at < 120000) return hit;
  if (!loggedIn()) { const e = new Error("login required"); e.code = 401; throw e; }
  // The Jio TV+ TV app sends this full header set on the playback request (J1/U5.java).
  const h = {
    "Content-Type": "application/json", "User-Agent": PLAY_UA, accept: "application/json",
    os: "android", devicetype: "tv", versionCode: VERSION_CODE, usergroup: TV_GROUP,
    appKey: APPKEY, appId: APP_ID, srno: "230203173000", lbCookie: "1",
    ssotoken: creds.ssoToken, uniqueid: creds.uniqueId, unique: creds.uniqueId, idamId: creds.uniqueId,
    subscriberid: creds.crm, crmid: creds.crm, jioId: creds.crm,
    deviceId: deviceId(), deviceid: deviceId(), channelid: String(id), channelId: String(id),
  };
  const r = await jfetch("https://jiotvapi.media.jio.com/playback/apis/v1/geturl?langId=6", {
    method: "POST", headers: h,
    body: JSON.stringify({ channel_id: String(id), channelId: String(id), stream_type: "Seek" }),
  });
  if ((r.status === 419 || r.status === 401 || r.status === 403) && tryRefresh && (await refresh())) return getStream(id, false);
  const j = await r.json().catch(() => ({}));
  const data = j.data || j;
  const url = j.result || (j.mpd && j.mpd.result) || (j.hls && j.hls.result) || (j.bitrates && j.bitrates.auto) || data.result;
  if (!r.ok || !url) {
    const e = new Error(j.message || "Jio did not give a stream for this channel (not in your plan, or login expired).");
    e.code = r.status === 200 ? 403 : r.status; throw e;
  }
  const m = /__hdnea__=[^&]+/.exec(url);
  // playbackToken from the response must ride on the playlist/key/segment requests (U5.java).
  const out = { at: Date.now(), url, cookie: m ? m[0] : "", playbackToken: data.playbackToken || "" };
  urlCache.set(id, out);
  return out;
}

function enc(o) { return Buffer.from(JSON.stringify(o)).toString("base64url"); }
function dec(s) { try { return JSON.parse(Buffer.from(s, "base64url").toString()); } catch { return null; } }

function rewritePlaylist(text, base, cookie, pbt) {
  const abs = (u) => new URL(u, base).toString();
  const wrap = (u) => "/jio/seg?t=" + enc({ u: abs(u), c: cookie, p: pbt || "" });
  return text.split(/\r?\n/).map((line) => {
    if (!line.trim()) return line;
    if (line.startsWith("#")) return line.replace(/URI="([^"]+)"/g, (_, u) => 'URI="' + wrap(u) + '"');
    return wrap(line.trim());
  }).join("\n");
}

async function fetchUpstream(u, cookie, range, pbt) {
  // Jio's CDN rejects key/segment requests that lack the app header profile (openstream-tv #57).
  const h = { "User-Agent": PLAY_UA };
  if (cookie) h.Cookie = cookie;
  if (range) h.Range = range;
  if (loggedIn()) {
    h.ssotoken = creds.ssoToken; h.uniqueid = creds.uniqueId; h.crmid = creds.crm;
    h.subscriberid = creds.crm; h.deviceId = deviceId(); h.srno = "230203173000";
    h.usergroup = TV_GROUP; h.appId = APP_ID; h.appKey = APPKEY;
    if (pbt) h.playbackToken = pbt;
  }
  return jfetch(u, { headers: h }, 25000);
}

// ---------- HTTP handler for /jio/* ----------
function send(res, code, obj) { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(obj)); }

async function handle(req, res, url, body) {
  const p = url.pathname.replace(/^\/jio/, "");
  try {
    if (p === "/channels") {
      const j = await channels();
      return send(res, 200, j.result || j);
    }
    if (p === "/status") return send(res, 200, { loggedIn: loggedIn(), mobile: creds && creds.mobile || "" });
    if (p === "/login/sendOTP" && req.method === "POST") {
      const r = await sendOtp(body.number);
      return send(res, r.ok ? 200 : r.status, { message: r.message });
    }
    if (p === "/login/verifyOTP" && req.method === "POST") {
      const r = await verifyOtp(body.number, body.otp);
      return send(res, r.ok ? 200 : r.status, { message: r.message });
    }
    if (p === "/logout") { logout(); return send(res, 200, { ok: true }); }
    if (p.startsWith("/jtvimage/")) {
      const r = await fetchUpstream("https://jiotvimages.cdn.jio.com/dare_images/images/" + encodeURIComponent(p.slice(10)));
      res.writeHead(r.status, { "Content-Type": r.headers.get("content-type") || "image/png", "Cache-Control": "max-age=86400" });
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    const live = /^\/live\/(\d+)(?:\.m3u8)?$/.exec(p);
    if (live) {
      const s = await getStream(live[1]);
      const r = await fetchUpstream(s.url, s.cookie, null, s.playbackToken);
      if (!r.ok) { urlCache.delete(live[1]); return send(res, r.status, { message: "Jio stream refused (" + r.status + ")" }); }
      const text = await r.text();
      res.writeHead(200, { "Content-Type": "application/vnd.apple.mpegurl", "Cache-Control": "no-store" });
      return res.end(rewritePlaylist(text, r.url || s.url, s.cookie, s.playbackToken));
    }
    if (p === "/seg") {
      const t = dec(url.searchParams.get("t") || "");
      if (!t || !/^https:\/\/[^/]*\.jio\.com\//.test(t.u) && !/^https:\/\/[^/]*\.(akamaized|jiocdn)\.net\//.test(t.u)) return send(res, 400, { message: "bad segment" });
      const r = await fetchUpstream(t.u, t.c, req.headers.range, t.p);
      const ct = r.headers.get("content-type") || "";
      if (/mpegurl/i.test(ct) || /\.m3u8(\?|$)/.test(t.u)) {
        res.writeHead(r.status, { "Content-Type": "application/vnd.apple.mpegurl", "Cache-Control": "no-store" });
        return res.end(rewritePlaylist(await r.text(), r.url || t.u, t.c, t.p));
      }
      const headers = { "Content-Type": ct || "video/mp2t" };
      for (const k of ["content-length", "content-range", "accept-ranges"]) { const v = r.headers.get(k); if (v) headers[k] = v; }
      res.writeHead(r.status, headers);
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    return send(res, 404, { message: "not found" });
  } catch (e) {
    return send(res, e.code === 401 ? 401 : 502, { message: e.code === 401 ? "Please login with your Jio number first." : "Jio server connection error: " + (e && e.message) });
  }
}

module.exports = { init, handle, loggedIn };
