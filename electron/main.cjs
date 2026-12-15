/**
 * Alpha + (Shwett Plus) — Native Windows Desktop Main Process (Electron)
 *
 * 100% Standalone Native Desktop Application:
 * - ZERO localhost server in packaged builds — loads directly from bundled dist/index.html.
 * - 100% In-App Containment — Netflix, Amazon Prime Video, JioHotstar, JioTV, YouTube,
 *   Spotify, WhatsApp, Telegram, Discord, X, etc. all run strictly INSIDE the application
 *   window via persistent isolated <webview partition="persist:*"> sessions.
 *   NO external browser (Chrome/Edge) is ever launched!
 * - Real Windows hardware telemetry (CPU%, RAM GB/%, Drive free GB/%) & native cache clear.
 * - Native Windows Folder Picker + direct NTFS disk media scanner via IPC.
 * - Rainbow Crystal application icon & Widevine/DRM + hardware GPU video decoding.
 */
const { app, BrowserWindow, dialog, ipcMain, session } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const DESKTOP_CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const VIDEO_EXTS = new Set(['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v', 'ts', 'ogv']);
const AUDIO_EXTS = new Set(['mp3', 'flac', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'wma']);

const ALLOWED_WEBVIEW_PERMISSIONS = new Set([
  'media',
  'mediaKeySystem',
  'fullscreen',
  'notifications',
  'clipboard-read',
  'clipboard-sanitized-write',
  'pointerLock',
  'audioCapture',
  'videoCapture',
]);

let mainWindow = null;
let prevCpuTotals = null;

function resolveAppIconPath() {
  const candidates = [
    path.join(__dirname, '..', 'public', 'icon.ico'),
    path.join(__dirname, '..', 'public', 'icon.png'),
    path.join(__dirname, '..', 'dist', 'icon.ico'),
    path.join(__dirname, '..', 'dist', 'icon.png'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function isInAppAuthPopupUrl(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return (
      host.includes('accounts.google.') ||
      host.includes('appleid.apple.') ||
      host.includes('login.microsoftonline.') ||
      host.includes('login.live.') ||
      host.includes('oauth') ||
      host.includes('auth.') ||
      host.includes('signin') ||
      host.includes('login.') ||
      host.endsWith('.firebaseapp.com') ||
      host.endsWith('.facebook.com') ||
      host.endsWith('.amazon.com') ||
      host.endsWith('.amazon.in') ||
      host.endsWith('.netflix.com') ||
      host.endsWith('.hotstar.com') ||
      host.endsWith('.jio.com')
    );
  } catch {
    return false;
  }
}

function isGoogleOrYouTubeAuthUrl(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtu.be' ||
      host === 'accounts.google.com' ||
      host.endsWith('.google.com') ||
      host.endsWith('.googleapis.com') ||
      host.endsWith('.firebaseapp.com')
    );
  } catch {
    return false;
  }
}

function sampleCpuPercent() {
  try {
    const cpus = os.cpus() || [];
    let idle = 0;
    let total = 0;
    for (const cpu of cpus) {
      const t = cpu.times;
      idle += t.idle;
      total += t.user + t.nice + t.sys + t.irq + t.idle;
    }
    if (!prevCpuTotals) {
      prevCpuTotals = { idle, total };
      return Math.max(1, Math.min(99, Math.round(((total - idle) / Math.max(1, total)) * 100)));
    }
    const idleDiff = idle - prevCpuTotals.idle;
    const totalDiff = total - prevCpuTotals.total;
    prevCpuTotals = { idle, total };
    if (totalDiff <= 0) return 5;
    return Math.max(1, Math.min(99, Math.round((1 - idleDiff / totalDiff) * 100)));
  } catch {
    return 0;
  }
}

function sampleDriveStorage() {
  try {
    const targetPath = process.platform === 'win32' ? 'C:\\' : os.homedir();
    if (typeof fs.statfsSync === 'function') {
      const st = fs.statfsSync(targetPath);
      const totalBytes = Number(st.blocks) * Number(st.bsize);
      const freeBytes = Number(st.bavail) * Number(st.bsize);
      if (totalBytes > 0) {
        const usedPct = Math.round(((totalBytes - freeBytes) / totalBytes) * 100);
        const freeGb = Number((freeBytes / 1024 ** 3).toFixed(1));
        return { storagePct: Math.max(0, Math.min(100, usedPct)), storageFreeGb: freeGb };
      }
    }
  } catch {
    // Non-fatal on older runtimes
  }
  return {};
}

function isSupportedExt(filename, kind) {
  const idx = filename.lastIndexOf('.');
  if (idx < 0 || idx === filename.length - 1) return false;
  const ext = filename.slice(idx + 1).toLowerCase();
  return kind === 'video' ? VIDEO_EXTS.has(ext) : AUDIO_EXTS.has(ext);
}

function scanDirectoryRecursive(rootDir, kind, maxItems = 450, maxDepth = 4) {
  const results = [];

  function walk(dir, depth) {
    if (depth > maxDepth || results.length >= maxItems) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (results.length >= maxItems) break;
      if (entry.name.startsWith('.')) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath, depth + 1);
      } else if (entry.isFile() && isSupportedExt(entry.name, kind)) {
        try {
          const stat = fs.statSync(fullPath);
          const ext = path.extname(entry.name).replace(/^\./, '').toUpperCase();
          results.push({
            id: `win_${Buffer.from(fullPath).toString('base64url').slice(0, 28)}`,
            name: entry.name.replace(/\.[^.]+$/, ''),
            folder: path.basename(path.dirname(fullPath)) || 'Windows',
            ext,
            size: stat.size,
            modifiedAt: stat.mtimeMs || Date.now(),
            kind,
            streamUrl: pathToFileURL(fullPath).href,
            path: fullPath,
            source: 'windows-disk',
          });
        } catch {
          // skip unreadable file
        }
      }
    }
  }

  walk(rootDir, 0);
  return results;
}

function configureMediaPermissions(ses) {
  if (!ses || ses.__alphaPermissionsConfigured) return;
  ses.__alphaPermissionsConfigured = true;
  try {
    ses.setUserAgent(DESKTOP_CHROME_UA);
    ses.setPermissionRequestHandler((_webContents, permission, callback) => {
      callback(ALLOWED_WEBVIEW_PERMISSIONS.has(permission));
    });
    ses.setPermissionCheckHandler((_webContents, permission) => {
      return ALLOWED_WEBVIEW_PERMISSIONS.has(permission);
    });
  } catch {
    // Non-fatal
  }
}

function createMainWindow() {
  const iconPath = resolveAppIconPath();

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 620,
    title: 'Alpha + — Made by Shwett Kumar',
    icon: iconPath,
    backgroundColor: '#481232',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: false,
      webSecurity: true,
      plugins: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Load strictly from bundled local dist/index.html (ZERO localhost in packaged desktop builds!)
  const distIndex = path.join(__dirname, '..', 'dist', 'index.html');
  if (app.isPackaged || fs.existsSync(distIndex)) {
    void mainWindow.loadFile(distIndex);
  } else if (process.env.SHWETT_DEV_URL) {
    void mainWindow.loadURL(process.env.SHWETT_DEV_URL);
  } else {
    void mainWindow.loadFile(distIndex);
  }

  // 100% In-App Containment: NEVER kick user out to Chrome/Edge external browser!
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url) && isInAppAuthPopupUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          parent: mainWindow || undefined,
          width: 520,
          height: 680,
          icon: iconPath,
          autoHideMenuBar: true,
          backgroundColor: '#481232',
          webPreferences: {
            partition: 'persist:yt',
            contextIsolation: true,
            nodeIntegration: false,
          },
        },
      };
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ==================== NATIVE WINDOWS IPC HANDLERS (ZERO LOCALHOST!) ====================
ipcMain.handle('shwett:pick-folder', async (_event, kind) => {
  const safeKind = kind === 'audio' ? 'audio' : 'video';
  if (!mainWindow) return { canceled: true, folder: '', items: [] };
  const result = await dialog.showOpenDialog(mainWindow, {
    title:
      safeKind === 'video'
        ? 'Select Windows Video Folder — Alpha +'
        : 'Select Windows Music Folder — Alpha +',
    properties: ['openDirectory'],
  });
  if (result.canceled || !result.filePaths?.[0]) {
    return { canceled: true, folder: '', items: [] };
  }
  const folderPath = result.filePaths[0];
  const items = scanDirectoryRecursive(folderPath, safeKind);
  return { canceled: false, folder: folderPath, items };
});

ipcMain.handle('shwett:scan-default-media', async (_event, kind) => {
  const safeKind = kind === 'audio' ? 'audio' : 'video';
  const home = os.homedir();
  const candidates =
    safeKind === 'video'
      ? [path.join(home, 'Videos'), path.join(home, 'Downloads')]
      : [path.join(home, 'Music'), path.join(home, 'Downloads')];

  const items = [];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) {
      items.push(...scanDirectoryRecursive(dir, safeKind, 180, 3));
    }
  }
  return { ok: true, items };
});

ipcMain.handle('shwett:system-stats', async () => {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = Math.max(0, totalMem - freeMem);
  const cpus = os.cpus() || [];
  const totalGb = Number((totalMem / 1024 ** 3).toFixed(1));
  const usedGb = Number((usedMem / 1024 ** 3).toFixed(1));
  const freeGb = Number((freeMem / 1024 ** 3).toFixed(1));
  const storage = sampleDriveStorage();
  return {
    platform: process.platform,
    arch: process.arch,
    release: os.release(),
    hostname: os.hostname(),
    cpuCount: cpus.length,
    cpuModel: cpus[0]?.model || 'Windows CPU',
    cpuPct: sampleCpuPercent(),
    ramTotalGb: totalGb,
    ramUsedGb: usedGb,
    totalMemGb: totalGb,
    freeMemGb: freeGb,
    ramPct: totalMem > 0 ? Math.round((usedMem / totalMem) * 100) : 0,
    ...storage,
  };
});

ipcMain.handle('shwett:clear-cache', async () => {
  try {
    await session.defaultSession.clearCache();
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('shwett:window-control', async (_event, action) => {
  if (!mainWindow) return false;
  if (action === 'minimize') mainWindow.minimize();
  else if (action === 'maximize') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  } else if (action === 'fullscreen') {
    mainWindow.setFullScreen(!mainWindow.isFullScreen());
  } else if (action === 'close') {
    mainWindow.close();
  }
  return true;
});

// Keep everything strictly in-app (never escape to external browser)
ipcMain.handle('shwett:open-external', async () => false);

// Native Windows Residential-IP Xtream Codes Connector (works in packaged .exe with ZERO localhost server & ZERO cloud IP blocks!)
ipcMain.handle('shwett:xtream-connect', async (_event, payload) => {
  const rawServer = typeof payload?.server === 'string' ? payload.server.trim() : '';
  const username = typeof payload?.username === 'string' ? payload.username.trim() : '';
  const password = typeof payload?.password === 'string' ? payload.password.trim() : '';
  const format = payload?.format === 'ts' ? 'ts' : 'm3u8';

  if (!rawServer || !username || !password) {
    return { ok: false, error: 'Server URL, username, and password are required' };
  }

  let cleaned = rawServer
    .replace(/\s+/g, '')
    .replace(/[?#].*$/, '')
    .replace(/\/(?:player_api|get|panel_api|portal|xmltv)\.php.*$/i, '')
    .replace(/\/(?:c|stalker_portal|live|movie|series)\/?$/i, '')
    .replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(cleaned)) cleaned = `http://${cleaned}`;

  let parsedBase;
  try {
    parsedBase = new URL(cleaned);
    if (parsedBase.protocol !== 'http:' && parsedBase.protocol !== 'https:') {
      return { ok: false, error: 'Server URL must use http:// or https://' };
    }
    const host = parsedBase.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '169.254.169.254') {
      return { ok: false, error: 'Blocked host' };
    }
  } catch {
    return { ok: false, error: 'Invalid Xtream Server URL' };
  }

  const candidates = [cleaned];
  const pathTrim = parsedBase.pathname.replace(/\/+$/, '');
  if (parsedBase.protocol === 'http:') {
    candidates.push(
      !parsedBase.port || parsedBase.port === '80' || parsedBase.port === '443'
        ? `https://${parsedBase.hostname}${pathTrim}`
        : `https://${parsedBase.host}${pathTrim}`
    );
  } else {
    candidates.push(
      !parsedBase.port || parsedBase.port === '443' || parsedBase.port === '80'
        ? `http://${parsedBase.hostname}${pathTrim}`
        : `http://${parsedBase.host}${pathTrim}`
    );
  }

  const uas = ['IPTVSmartersPro', DESKTOP_CHROME_UA, 'TiviMate/4.7.0 (Linux; Android 13)', 'VLC/3.0.20 LibVLC/3.0.20'];
  const parseJsonLoose = (txt) => {
    const t = String(txt || '').replace(/^\uFEFF+/, '').trim();
    if (!t) return null;
    try {
      return JSON.parse(t);
    } catch {
      const i1 = t.indexOf('{');
      const i2 = t.indexOf('[');
      const start = i1 === -1 ? i2 : i2 === -1 ? i1 : Math.min(i1, i2);
      if (start >= 0) {
        const end = t.lastIndexOf(t[start] === '[' ? ']' : '}');
        if (end > start) {
          try {
            return JSON.parse(t.slice(start, end + 1));
          } catch {
            return null;
          }
        }
      }
      return null;
    }
  };

  const fetchWithUa = async (url, preferredUa, timeoutMs = 25000) => {
    const order = preferredUa ? [preferredUa, ...uas.filter((u) => u !== preferredUa)] : uas;
    for (const ua of order) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          signal: ctrl.signal,
          headers: { 'User-Agent': ua, Accept: 'application/json, text/plain, */*' },
        });
        clearTimeout(timer);
        const text = await res.text();
        if (res.ok && text.trim()) return { ok: true, text, ua };
        if (text.includes('user_info')) return { ok: true, text, ua };
      } catch {
        clearTimeout(timer);
      }
    }
    return { ok: false, text: '', ua: order[0] };
  };

  const uEnc = encodeURIComponent(username);
  const pEnc = encodeURIComponent(password);
  let activeServer = cleaned;
  let winUa = uas[0];
  let auth = null;

  for (const cand of candidates) {
    const authRes = await fetchWithUa(`${cand}/player_api.php?username=${uEnc}&password=${pEnc}`, undefined, 18000);
    if (authRes.ok) {
      const json = parseJsonLoose(authRes.text);
      if (json && typeof json === 'object') {
        auth = json;
        activeServer = cand;
        winUa = authRes.ua;
        break;
      }
    }
  }

  if (!auth) {
    return { ok: false, error: 'Unable to reach Xtream server. Check Server URL/port and internet connection.' };
  }
  if (auth.user_info && String(auth.user_info.auth ?? '1') === '0') {
    return { ok: false, error: 'Invalid Xtream username or password.' };
  }

  const baseApi = `${activeServer}/player_api.php?username=${uEnc}&password=${pEnc}`;
  const getJson = async (action, tMs = 45000) => {
    const r = await fetchWithUa(`${baseApi}&action=${action}`, winUa, tMs);
    return r.ok ? parseJsonLoose(r.text) : null;
  };

  const [liveCats, vodCats, serCats, liveRaw, vodRaw, serRaw] = await Promise.all([
    getJson('get_live_categories', 20000),
    getJson('get_vod_categories', 20000),
    getJson('get_series_categories', 20000),
    getJson('get_live_streams', 45000),
    getJson('get_vod_streams', 45000),
    getJson('get_series', 45000),
  ]);

  const toCatMap = (arr) => {
    const m = new Map();
    if (Array.isArray(arr)) {
      for (const c of arr) {
        if (c && c.category_id != null && c.category_name) {
          m.set(String(c.category_id), String(c.category_name).trim());
        }
      }
    }
    return m;
  };
  const liveMap = toCatMap(liveCats);
  const vodMap = toCatMap(vodCats);
  const serMap = toCatMap(serCats);
  const safeLogo = (v) => (typeof v === 'string' && /^https?:\/\//i.test(v.trim()) ? v.trim() : undefined);
  const ext = format === 'ts' ? 'ts' : 'm3u8';

  const live = Array.isArray(liveRaw)
    ? liveRaw.slice(0, 6000).map((it, idx) => {
        const sid = String(it?.stream_id ?? idx + 1).replace(/[^a-zA-Z0-9_-]/g, '');
        const cid = it?.category_id != null ? String(it.category_id) : '0';
        return {
          id: `xt_live_${sid}`,
          number: Number(it?.num) || idx + 1,
          name: String(it?.name || `Live ${idx + 1}`).trim(),
          categoryId: cid,
          category: liveMap.get(cid) || 'Live TV',
          logoUrl: safeLogo(it?.stream_icon),
          streamUrl: `${activeServer}/live/${uEnc}/${pEnc}/${sid}.${ext}`,
          fallbackUrl:
            ext === 'ts'
              ? `${activeServer}/live/${uEnc}/${pEnc}/${sid}.m3u8`
              : `${activeServer}/live/${uEnc}/${pEnc}/${sid}.ts`,
        };
      })
    : [];

  const movies = Array.isArray(vodRaw)
    ? vodRaw.slice(0, 3000).map((it, idx) => {
        const sid = String(it?.stream_id ?? idx + 1).replace(/[^a-zA-Z0-9_-]/g, '');
        const cid = it?.category_id != null ? String(it.category_id) : '0';
        const cExt = typeof it?.container_extension === 'string' && /^[a-z0-9]{2,5}$/i.test(it.container_extension) ? it.container_extension : 'mp4';
        return {
          id: `xt_vod_${sid}`,
          number: idx + 1,
          name: String(it?.name || `Movie ${idx + 1}`).trim(),
          categoryId: cid,
          category: vodMap.get(cid) || 'Movies',
          logoUrl: safeLogo(it?.stream_icon),
          streamUrl: `${activeServer}/movie/${uEnc}/${pEnc}/${sid}.${cExt}`,
          fallbackUrl: `${activeServer}/movie/${uEnc}/${pEnc}/${sid}.mp4`,
          container: cExt,
        };
      })
    : [];

  const series = Array.isArray(serRaw)
    ? serRaw.slice(0, 2000).map((it, idx) => {
        const sid = String(it?.series_id ?? idx + 1).replace(/[^a-zA-Z0-9_-]/g, '');
        const cid = it?.category_id != null ? String(it.category_id) : '0';
        return {
          id: `xt_ser_${sid}`,
          seriesId: sid,
          number: idx + 1,
          name: String(it?.name || `Series ${idx + 1}`).trim(),
          categoryId: cid,
          category: serMap.get(cid) || 'Series',
          logoUrl: safeLogo(it?.cover),
          streamUrl: `${activeServer}/series/${uEnc}/${pEnc}/${sid}.${ext}`,
        };
      })
    : [];

  return {
    ok: true,
    accountInfo: {
      status: String(auth.user_info?.status || 'Active'),
      expDate: auth.user_info?.exp_date || null,
      maxConnections: auth.user_info?.max_connections || null,
      activeCons: auth.user_info?.active_cons || null,
    },
    totals: { live: live.length, movies: movies.length, series: series.length },
    live,
    movies,
    series,
  };
});

// Enable smooth Windows D3D11 / HEVC hardware GPU video decoding & high-throughput media playback
app.commandLine.appendSwitch(
  'enable-features',
  'VaapiVideoDecoder,PlatformHEVCDecoderSupport,D3D11VideoDecoder,HardwareAcceleratedVideoDecoding'
);
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const IMPLAYER_DESKTOP_UA = 'iMPlayer/3.8.2 (Windows NT 10.0; Win64; x64; AlphaPlus)';

function isDirectIptvMediaUrl(rawUrl) {
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return false;
  if (isGoogleOrYouTubeAuthUrl(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl);
    const h = parsed.hostname.toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1' || h.endsWith('.firebaseio.com') || h.endsWith('.gstatic.com')) {
      return false;
    }
    const p = parsed.pathname.toLowerCase();
    return (
      /\.(m3u8?|ts|mp4|mkv|aac|mp3|flv|webm)(?:$|\?)/i.test(p) ||
      /\/(live|movie|series|hls|stream|play)\//i.test(p) ||
      Boolean(parsed.port && parsed.port !== '80' && parsed.port !== '443')
    );
  } catch {
    return false;
  }
}

app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() !== 'webview') return;

  // Strip Electron token & grant Widevine/DRM + media permissions on this partition
  contents.setUserAgent(DESKTOP_CHROME_UA);
  configureMediaPermissions(contents.session);

  const iconPath = resolveAppIconPath();

  // 100% In-App Containment for ALL embedded OTT/Music/Messaging webviews:
  // - Auth popups (Google/Netflix/Amazon/JioHotstar/WhatsApp/Telegram) open in an in-app modal child window sharing the EXACT same session!
  // - All other links navigate directly INSIDE the same <webview> — ZERO external browser launches!
  contents.setWindowOpenHandler(({ url }) => {
    if (!/^https?:\/\//i.test(url)) {
      return { action: 'deny' };
    }
    if (isInAppAuthPopupUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          parent: mainWindow || undefined,
          width: 540,
          height: 700,
          icon: iconPath,
          autoHideMenuBar: true,
          backgroundColor: '#481232',
          webPreferences: {
            session: contents.session,
            contextIsolation: true,
            nodeIntegration: false,
          },
        },
      };
    }
    // Load regular target="_blank" links directly inside the same in-app <webview>
    void contents.loadURL(url).catch(() => {});
    return { action: 'deny' };
  });
});

app.whenReady().then(() => {
  try {
    configureMediaPermissions(session.defaultSession);
    configureMediaPermissions(session.fromPartition('persist:yt'));

    // Direct Windows iMPlayer Stream Accelerator:
    // Injects clean iMPlayer User-Agent & CORS headers on direct Xtream/M3U streams so Windows .exe plays at full speed with zero 403/CORS blocks!
    session.defaultSession.webRequest.onBeforeSendHeaders(
      { urls: ['http://*/*', 'https://*/*'] },
      (details, callback) => {
        const headers = { ...details.requestHeaders };
        if (isDirectIptvMediaUrl(details.url)) {
          headers['User-Agent'] = IMPLAYER_DESKTOP_UA;
          delete headers.Origin;
          delete headers.origin;
        }
        callback({ requestHeaders: headers });
      }
    );

    session.defaultSession.webRequest.onHeadersReceived(
      { urls: ['http://*/*', 'https://*/*'] },
      (details, callback) => {
        if (isDirectIptvMediaUrl(details.url)) {
          const responseHeaders = { ...(details.responseHeaders || {}) };
          for (const key of Object.keys(responseHeaders)) {
            if (key.toLowerCase() === 'access-control-allow-origin') {
              delete responseHeaders[key];
            }
          }
          responseHeaders['Access-Control-Allow-Origin'] = ['*'];
          responseHeaders['Access-Control-Allow-Headers'] = ['*'];
          callback({ responseHeaders });
          return;
        }
        callback({ responseHeaders: details.responseHeaders });
      }
    );
  } catch {
    // ignore
  }
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
