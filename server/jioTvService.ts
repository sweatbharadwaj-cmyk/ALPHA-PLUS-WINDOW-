import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import express from 'express';

// Native JioTV+ Android TV (com.jio.media.jiotvplus v6.0.10) protocol constants
const JIO_UA = 'okhttp/4.2.2';
const JIO_PLAY_UA = 'plaYtv/7.1.5 (Linux;Android 13) ExoPlayerLib/2.11.7';
const JIO_GROUP = 'tvYR7NSNn7rymo3F';
const JIO_TV_GROUP = '474537347347373';
const JIO_APPKEY = 'NzNiMDhlYzQyNjJm';
const JIO_APP_ID = 'com.jio.jiotvplus';
const JIO_VERSION_CODE = '6010';
const JIO_API_KEY = 'l7xx938b6684ee9e4bbe8831a9a682b8e19f';

const JIO_LANG_MAP: Record<number, string> = {
  1: 'Hindi',
  2: 'Marathi',
  3: 'Punjabi',
  4: 'Urdu',
  5: 'Bengali',
  6: 'English',
  7: 'Malayalam',
  8: 'Tamil',
  9: 'Gujarati',
  10: 'Odia',
  11: 'Telugu',
  12: 'Bhojpuri',
  13: 'Kannada',
  14: 'Assamese',
  15: 'Nepali',
  16: 'French',
  18: 'Haryanvi',
};

const JIO_CAT_MAP: Record<number, string> = {
  5: 'Entertainment',
  6: 'Movies',
  7: 'Kids',
  8: 'Sports',
  9: 'Lifestyle',
  10: 'Infotainment',
  12: 'News',
  13: 'Music',
  15: 'Devotional',
  16: 'Business',
  17: 'Educational',
  18: 'Shopping',
};

interface JioCreds {
  deviceId?: string;
  mobile?: string;
  accessToken?: string;
  refreshToken?: string;
  ssoToken?: string;
  uniqueId?: string;
  crm?: string;
  at?: number;
}

export interface JioChannelItem {
  id: string;
  jioId: string;
  number: number;
  name: string;
  language: string;
  category: string;
  isHd: boolean;
  logo: string;
  streamUrl: string;
}

const CRED_FILE = path.join(process.cwd(), '.data', 'jio-creds.json');
let creds: JioCreds | null = null;
let channelCache: { at: number; items: JioChannelItem[] } = { at: 0, items: [] };
const urlCache = new Map<string, { at: number; url: string; cookie: string; playbackToken: string }>();

function loadCreds(): JioCreds | null {
  if (creds) return creds;
  try {
    creds = JSON.parse(fs.readFileSync(CRED_FILE, 'utf8')) as JioCreds;
  } catch {
    creds = null;
  }
  return creds;
}

function saveCreds(next: JioCreds) {
  creds = next;
  try {
    fs.mkdirSync(path.dirname(CRED_FILE), { recursive: true });
    fs.writeFileSync(CRED_FILE, JSON.stringify(next), { mode: 0o600 });
  } catch {
    // non-fatal
  }
}

function getOrCreateDeviceId(): string {
  const c = loadCreds() || {};
  if (!c.deviceId) {
    c.deviceId = crypto.randomBytes(8).toString('hex');
    saveCreds(c);
  }
  return c.deviceId;
}

function isLoggedIn(): boolean {
  const c = loadCreds();
  return Boolean(c && c.accessToken && c.ssoToken);
}

function logoutJio() {
  const dev = getOrCreateDeviceId();
  saveCreds({ deviceId: dev });
  urlCache.clear();
}

function b64(s: string): string {
  return Buffer.from(s, 'utf8').toString('base64');
}

function encToken(obj: { u: string; c: string; p: string }): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

function decToken(s: string): { u: string; c: string; p: string } | null {
  try {
    return JSON.parse(Buffer.from(s, 'base64url').toString('utf8')) as {
      u: string;
      c: string;
      p: string;
    };
  } catch {
    return null;
  }
}

function isAllowedJioCdnUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host.endsWith('.jio.com') ||
      host.endsWith('.jio.in') ||
      host.endsWith('.jiocdn.net') ||
      host.endsWith('.akamaized.net') ||
      host.endsWith('.cloudfront.net') ||
      host.endsWith('.fastly.net')
    );
  } catch {
    return false;
  }
}

async function jfetch(url: string, opts: RequestInit = {}, ms = 16000): Promise<Response> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ac.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function sendOtp(number: string): Promise<{ ok: boolean; status: number; message: string }> {
  const num = String(number || '').replace(/\D/g, '').slice(-10);
  if (num.length !== 10) {
    return { ok: false, status: 400, message: 'Enter a valid 10-digit Jio mobile number.' };
  }
  try {
    const r = await jfetch(
      'https://jiotvapi.media.jio.com/userservice/apis/v1/loginotp/send',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': JIO_UA,
          appname: 'RJIL_JioTV',
          os: 'android',
          devicetype: 'phone',
          'x-api-key': JIO_API_KEY,
        },
        body: JSON.stringify({ number: b64(`+91${num}`) }),
      },
      12000
    );
    const text = await r.text();
    let j: Record<string, unknown> = {};
    try {
      j = JSON.parse(text) as Record<string, unknown>;
    } catch {
      // ignore non-json
    }
    if (r.ok) return { ok: true, status: 200, message: 'OTP sent to +91 ' + num };
    return {
      ok: false,
      status: r.status,
      message: String(j.message || j.errorMessage || `Jio refused OTP request (${r.status}).`),
    };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      message: err instanceof Error ? `Jio auth unreachable: ${err.message}` : 'Jio auth unreachable',
    };
  }
}

async function verifyOtp(
  number: string,
  otp: string
): Promise<{ ok: boolean; status: number; message: string }> {
  const num = String(number || '').replace(/\D/g, '').slice(-10);
  const cleanOtp = String(otp || '').trim();
  if (num.length !== 10 || cleanOtp.length < 4) {
    return { ok: false, status: 400, message: 'Enter your 10-digit Jio number and OTP.' };
  }
  const devId = getOrCreateDeviceId();
  try {
    const r = await jfetch(
      'https://jiotvapi.media.jio.com/userservice/apis/v1/loginotp/verify',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': JIO_UA,
          appname: 'RJIL_JioTV',
          os: 'android',
          devicetype: 'phone',
          'x-api-key': JIO_API_KEY,
        },
        body: JSON.stringify({
          number: b64(`+91${num}`),
          otp: cleanOtp,
          deviceInfo: {
            consumptionDeviceName: 'Alpha Plus TV',
            info: {
              type: 'android',
              platform: { name: 'Alpha Plus Android TV', version: '13' },
              androidId: devId,
            },
          },
        }),
      },
      12000
    );
    const text = await r.text();
    let j: {
      authToken?: string;
      refreshToken?: string;
      ssoToken?: string;
      message?: string;
      errorMessage?: string;
      sessionAttributes?: { user?: { unique?: string; subscriberId?: string } };
    } = {};
    try {
      j = JSON.parse(text);
    } catch {
      // ignore
    }
    if (!r.ok || !j.authToken) {
      return {
        ok: false,
        status: r.status || 400,
        message: j.message || j.errorMessage || 'Invalid or expired OTP.',
      };
    }
    const u = j.sessionAttributes?.user || {};
    saveCreds({
      ...(loadCreds() || {}),
      deviceId: devId,
      mobile: num,
      accessToken: j.authToken,
      refreshToken: j.refreshToken,
      ssoToken: j.ssoToken,
      uniqueId: u.unique,
      crm: u.subscriberId,
      at: Date.now(),
    });
    urlCache.clear();
    return { ok: true, status: 200, message: 'Signed in to JioTV+' };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      message: err instanceof Error ? `Jio OTP verify failed: ${err.message}` : 'Jio verify failed',
    };
  }
}

async function refreshJioToken(): Promise<boolean> {
  const c = loadCreds();
  if (!c?.refreshToken || !c.accessToken) return false;
  const devId = getOrCreateDeviceId();
  try {
    const r = await jfetch(
      'https://auth.media.jio.com/tokenservice/apis/v1/refreshtoken?langId=6',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': JIO_UA,
          accesstoken: c.accessToken,
          deviceid: devId,
          devicetype: 'phone',
          os: 'android',
          versioncode: '330',
          usergroup: JIO_GROUP,
          uniqueid: c.uniqueId || '',
          appkey: JIO_APPKEY,
        },
        body: JSON.stringify({
          appName: 'RJIL_JioTV',
          deviceId: devId,
          refreshToken: c.refreshToken,
        }),
      },
      10000
    );
    const j = (await r.json().catch(() => ({}))) as { authToken?: string; accessToken?: string };
    const nextTok = j.authToken || j.accessToken;
    if (r.ok && nextTok) {
      saveCreds({ ...c, accessToken: nextTok, at: Date.now() });
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

async function fetchJioChannels(forceRefresh = false): Promise<JioChannelItem[]> {
  if (!forceRefresh && channelCache.items.length > 0 && Date.now() - channelCache.at < 600000) {
    return channelCache.items;
  }
  const r = await jfetch(
    `https://jiotvapi.cdn.jio.com/apis/v3.0/getMobileChannelList/get/?langId=6&os=android&devicetype=phone&usertype=${JIO_GROUP}&version=330`,
    { headers: { 'User-Agent': JIO_UA } },
    10000
  );
  if (!r.ok) {
    if (channelCache.items.length > 0) return channelCache.items;
    throw new Error(`Jio channel list HTTP ${r.status}`);
  }
  const data = (await r.json()) as {
    result?: Array<{
      channel_id?: number | string;
      channel_name?: string;
      channelCategoryId?: number;
      channelLanguageId?: number;
      logoUrl?: string;
      isHD?: boolean;
    }>;
  };
  const raw = Array.isArray(data.result) ? data.result : [];
  const items: JioChannelItem[] = raw
    .filter((ch) => ch.channel_id && ch.channel_name)
    .map((ch, idx) => {
      const jioId = String(ch.channel_id);
      const name = String(ch.channel_name || `Channel ${idx + 1}`).trim();
      const logoFile = String(ch.logoUrl || '').replace(/^\/+/, '');
      return {
        id: `jio_${jioId}`,
        jioId,
        number: idx + 1,
        name,
        language: JIO_LANG_MAP[Number(ch.channelLanguageId)] || 'Hindi',
        category: JIO_CAT_MAP[Number(ch.channelCategoryId)] || 'Entertainment',
        isHd: Boolean(ch.isHD) || /\bHD\b/i.test(name),
        logo: logoFile ? `/api/jio/jtvimage/${encodeURIComponent(logoFile)}` : '',
        streamUrl: `/api/jio/live/${encodeURIComponent(jioId)}.m3u8`,
      };
    });
  if (items.length > 0) {
    channelCache = { at: Date.now(), items };
  }
  return items;
}

async function getJioStream(
  channelId: string,
  tryRefresh = true
): Promise<{ at: number; url: string; cookie: string; playbackToken: string }> {
  const hit = urlCache.get(channelId);
  if (hit && Date.now() - hit.at < 120000) return hit;

  const c = loadCreds();
  if (!c?.accessToken || !c?.ssoToken) {
    const err = new Error('Jio OTP sign-in required to stream official JioTV+ channels.');
    (err as Error & { code?: number }).code = 401;
    throw err;
  }

  const devId = getOrCreateDeviceId();
  const h: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': JIO_PLAY_UA,
    accept: 'application/json',
    os: 'android',
    devicetype: 'tv',
    versionCode: JIO_VERSION_CODE,
    usergroup: JIO_TV_GROUP,
    appKey: JIO_APPKEY,
    appId: JIO_APP_ID,
    srno: '230203173000',
    lbCookie: '1',
    ssotoken: c.ssoToken,
    uniqueid: c.uniqueId || '',
    unique: c.uniqueId || '',
    idamId: c.uniqueId || '',
    subscriberid: c.crm || '',
    crmid: c.crm || '',
    jioId: c.crm || '',
    deviceId: devId,
    deviceid: devId,
    channelid: String(channelId),
    channelId: String(channelId),
  };

  const r = await jfetch(
    'https://jiotvapi.media.jio.com/playback/apis/v1/geturl?langId=6',
    {
      method: 'POST',
      headers: h,
      body: JSON.stringify({
        channel_id: String(channelId),
        channelId: String(channelId),
        stream_type: 'Seek',
      }),
    },
    12000
  );

  if ((r.status === 419 || r.status === 401 || r.status === 403) && tryRefresh && (await refreshJioToken())) {
    return getJioStream(channelId, false);
  }

  const j = (await r.json().catch(() => ({}))) as {
    result?: string;
    message?: string;
    mpd?: { result?: string };
    hls?: { result?: string };
    bitrates?: { auto?: string };
    data?: { result?: string; playbackToken?: string };
  };
  const data = j.data || {};
  const url = j.result || j.mpd?.result || j.hls?.result || j.bitrates?.auto || data.result;
  if (!r.ok || !url) {
    const err = new Error(
      j.message || 'Jio did not return a stream for this channel (plan or session issue).'
    );
    (err as Error & { code?: number }).code = r.status === 200 ? 403 : r.status;
    throw err;
  }

  const m = /__hdnea__=[^&]+/.exec(url);
  const out = {
    at: Date.now(),
    url,
    cookie: m ? m[0] : '',
    playbackToken: data.playbackToken || '',
  };
  urlCache.set(channelId, out);
  return out;
}

async function fetchJioUpstream(
  u: string,
  cookie: string,
  range: string | undefined,
  pbt: string
): Promise<Response> {
  const h: Record<string, string> = { 'User-Agent': JIO_PLAY_UA };
  if (cookie) h.Cookie = cookie;
  if (range) h.Range = range;
  const c = loadCreds();
  if (c?.ssoToken) {
    const devId = getOrCreateDeviceId();
    h.ssotoken = c.ssoToken;
    h.uniqueid = c.uniqueId || '';
    h.crmid = c.crm || '';
    h.subscriberid = c.crm || '';
    h.deviceId = devId;
    h.srno = '230203173000';
    h.usergroup = JIO_TV_GROUP;
    h.appId = JIO_APP_ID;
    h.appKey = JIO_APPKEY;
    if (pbt) h.playbackToken = pbt;
  }
  return jfetch(u, { headers: h }, 18000);
}

function rewriteJioPlaylist(text: string, base: string, cookie: string, pbt: string): string {
  const abs = (u: string) => new URL(u, base).toString();
  const wrap = (u: string) => `/api/jio/seg?t=${encToken({ u: abs(u), c: cookie, p: pbt || '' })}`;
  return text
    .split(/\r?\n/)
    .map((line) => {
      if (!line.trim()) return line;
      if (line.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/g, (_, u: string) => `URI="${wrap(u)}"`);
      }
      return wrap(line.trim());
    })
    .join('\n');
}

export function createJioTvRouter(): express.Router {
  const router = express.Router();

  router.get('/status', (_req, res) => {
    const c = loadCreds();
    res.json({
      ok: true,
      loggedIn: isLoggedIn(),
      mobile: c?.mobile || '',
    });
  });

  router.post('/login/sendOTP', async (req, res) => {
    const result = await sendOtp(String(req.body?.number || ''));
    res.status(result.ok ? 200 : result.status).json(result);
  });

  router.post('/login/verifyOTP', async (req, res) => {
    const result = await verifyOtp(String(req.body?.number || ''), String(req.body?.otp || ''));
    res.status(result.ok ? 200 : result.status).json(result);
  });

  router.post('/logout', (_req, res) => {
    logoutJio();
    res.json({ ok: true });
  });

  router.get('/channels', async (req, res) => {
    const refresh = req.query.refresh === '1';
    const c = loadCreds();
    try {
      const items = await fetchJioChannels(refresh);
      res.json({
        ok: true,
        source: 'jio-android-tv-api',
        total: items.length,
        loggedIn: isLoggedIn(),
        mobile: c?.mobile || '',
        channels: items,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        loggedIn: isLoggedIn(),
        mobile: c?.mobile || '',
        error: err instanceof Error ? err.message : 'Unable to fetch JioTV channel catalog',
        channels: [],
      });
    }
  });

  router.get('/jtvimage/:logo(*)', async (req, res) => {
    const logo = String(req.params.logo || '').replace(/^\/+/, '');
    if (!logo || logo.includes('..')) {
      res.status(400).end();
      return;
    }
    try {
      const upstream = await fetchJioUpstream(
        `https://jiotvimages.cdn.jio.com/dare_images/images/${encodeURIComponent(logo).replace(/%2F/g, '/')}`,
        '',
        undefined,
        ''
      );
      res.status(upstream.status);
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      res.status(502).end();
    }
  });

  router.get('/live/:channelSpec', async (req, res) => {
    const match = /^(\d+)(?:\.m3u8)?$/i.exec(String(req.params.channelSpec || ''));
    if (!match) {
      res.status(400).json({ message: 'Invalid Jio channel ID' });
      return;
    }
    const id = match[1];
    try {
      const s = await getJioStream(id);
      const r = await fetchJioUpstream(s.url, s.cookie, undefined, s.playbackToken);
      if (!r.ok) {
        urlCache.delete(id);
        res.status(r.status).json({ message: `Jio stream refused (${r.status})` });
        return;
      }
      const text = await r.text();
      res.status(200);
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.setHeader('Cache-Control', 'no-store');
      res.send(rewriteJioPlaylist(text, r.url || s.url, s.cookie, s.playbackToken));
    } catch (err) {
      const code = (err as Error & { code?: number })?.code === 401 ? 401 : 502;
      res.status(code).json({
        message: err instanceof Error ? err.message : 'Jio stream connection error',
      });
    }
  });

  router.get('/seg', async (req, res) => {
    const tokenStr = typeof req.query.t === 'string' ? req.query.t : '';
    const t = decToken(tokenStr);
    if (!t || !isAllowedJioCdnUrl(t.u)) {
      res.status(400).json({ message: 'Invalid Jio segment target' });
      return;
    }
    try {
      const range = typeof req.headers.range === 'string' ? req.headers.range : undefined;
      const r = await fetchJioUpstream(t.u, t.c, range, t.p);
      const ct = r.headers.get('content-type') || '';
      if (/mpegurl/i.test(ct) || /\.m3u8(\?|$)/i.test(t.u)) {
        res.status(r.status);
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
        res.setHeader('Cache-Control', 'no-store');
        res.send(rewriteJioPlaylist(await r.text(), r.url || t.u, t.c, t.p));
        return;
      }
      res.status(r.status);
      res.setHeader('Content-Type', ct || 'video/mp2t');
      for (const k of ['content-length', 'content-range', 'accept-ranges']) {
        const v = r.headers.get(k);
        if (v) res.setHeader(k, v);
      }
      res.send(Buffer.from(await r.arrayBuffer()));
    } catch (err) {
      res.status(502).json({
        message: err instanceof Error ? err.message : 'Jio segment proxy error',
      });
    }
  });

  return router;
}
