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
