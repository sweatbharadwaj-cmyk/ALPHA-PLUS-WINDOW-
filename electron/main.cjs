/**
 * Shwett Plus — S.TV+ Native Windows Desktop Main Process (Electron)
 *
 * Runs 100% natively on Windows 10/11 directly from local bundled files (dist/index.html)
 * with ZERO localhost web server required!
 *
 * Capabilities:
 * - Native Windows <webview> partitions (persist:ott_*, persist:music_*, persist:msg_*, persist:jiotv_official)
 *   so JioHotstar, Netflix, Prime Video, YouTube, WhatsApp, Telegram, and JioTV Web run directly INSIDE the app window.
 * - Native Windows Folder Picker (dialog.showOpenDialog) + direct local NTFS disk media scanner (fs) via IPC.
 * - Live Windows OS hardware telemetry (CPU & RAM) via Node os module.
 * - Hardware GPU acceleration & Windows taskbar integration.
 */
const { app, BrowserWindow, dialog, ipcMain, session, shell } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const DESKTOP_CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const VIDEO_EXTS = new Set(['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v', 'ts', 'ogv']);
const AUDIO_EXTS = new Set(['mp3', 'flac', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'wma']);

let mainWindow = null;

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

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 620,
    title: 'Alpha + — Made by Shwett Kumar',
    backgroundColor: '#05091a',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: false,
      webSecurity: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Load directly from local dist/index.html — ZERO localhost server needed in Windows Desktop mode!
  const distIndex = path.join(__dirname, '..', 'dist', 'index.html');
  if (fs.existsSync(distIndex)) {
    void mainWindow.loadFile(distIndex);
  } else {
    void mainWindow.loadURL(process.env.SHWETT_DEV_URL || 'http://localhost:3000');
  }

  // Keep external http(s) links safe
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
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
        ? 'Select Windows Video Folder — Shwett Plus'
        : 'Select Windows Music Folder — Shwett Plus',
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
  return {
    platform: process.platform,
    arch: process.arch,
    release: os.release(),
    hostname: os.hostname(),
    cpuCount: cpus.length,
    cpuModel: cpus[0]?.model || 'Windows CPU',
    ramTotalGb: Number((totalMem / 1024 ** 3).toFixed(1)),
    ramUsedGb: Number((usedMem / 1024 ** 3).toFixed(1)),
    ramPct: totalMem > 0 ? Math.round((usedMem / totalMem) * 100) : 0,
  };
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

ipcMain.handle('shwett:open-external', async (_event, rawUrl) => {
  if (typeof rawUrl === 'string' && /^https:\/\//i.test(rawUrl)) {
    await shell.openExternal(rawUrl);
    return true;
  }
  return false;
});

// Enable smooth Windows D3D11 / HEVC hardware GPU video decoding & high-throughput media playback
app.commandLine.appendSwitch(
  'enable-features',
  'VaapiVideoDecoder,PlatformHEVCDecoderSupport,D3D11VideoDecoder,HardwareAcceleratedVideoDecoding'
);
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const IMPLAYER_DESKTOP_UA = 'iMPlayer/3.8.2 (Windows NT 10.0; Win64; x64; ShwettPlus)';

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

  // Strip Electron token so Google & YouTube Sign-In never reject the embedded browser
  contents.setUserAgent(DESKTOP_CHROME_UA);

  contents.setWindowOpenHandler(({ url }) => {
    if (isGoogleOrYouTubeAuthUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          backgroundColor: '#05091a',
          webPreferences: {
            partition: 'persist:yt',
            contextIsolation: true,
            nodeIntegration: false,
          },
        },
      };
    }
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });
});

app.whenReady().then(() => {
  try {
    session.fromPartition('persist:yt').setUserAgent(DESKTOP_CHROME_UA);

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
