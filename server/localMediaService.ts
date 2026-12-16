import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import express from 'express';

const VIDEO_EXTS = new Set(['.mp4', '.mkv', '.webm', '.mov', '.avi', '.m4v', '.ts', '.ogv']);
const AUDIO_EXTS = new Set(['.mp3', '.flac', '.wav', '.m4a', '.aac', '.ogg', '.opus', '.wma']);
const SUBTITLE_EXTS = new Set(['.vtt', '.srt']);

const MIME_MAP: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.ts': 'video/mp2t',
  '.ogv': 'video/ogg',
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
  '.wma': 'audio/x-ms-wma',
  '.vtt': 'text/vtt; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
};

const BLOCKED_ROOT_PREFIXES = [
  '/etc',
  '/proc',
  '/sys',
  '/dev',
  '/boot',
  '/var/run',
  'c:\\windows',
  'c:\\programdata',
];

export interface LocalMediaEntry {
  id: string;
  name: string;
  path: string;
  folder: string;
  ext: string;
  size: number;
  modifiedAt: number;
  kind: 'video' | 'audio';
  streamUrl: string;
}

const approvedRoots = new Set<string>();

function isPathBlocked(resolved: string): boolean {
  const normalized = resolved.toLowerCase();
  if (normalized.includes(`${path.sep}.ssh`) || normalized.includes(`${path.sep}.gnupg`)) {
    return true;
  }
  return BLOCKED_ROOT_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(prefix + path.sep)
  );
}

function getDefaultMediaFolders(): Array<{ label: string; path: string; exists: boolean; kind: 'video' | 'audio' | 'both' }> {
  const home = os.homedir();
  const candidates: Array<{ label: string; dir: string; kind: 'video' | 'audio' | 'both' }> = [
    { label: 'Videos', dir: path.join(home, 'Videos'), kind: 'video' },
    { label: 'Music', dir: path.join(home, 'Music'), kind: 'audio' },
    { label: 'Downloads', dir: path.join(home, 'Downloads'), kind: 'both' },
    { label: 'Desktop', dir: path.join(home, 'Desktop'), kind: 'both' },
  ];

  const results: Array<{ label: string; path: string; exists: boolean; kind: 'video' | 'audio' | 'both' }> = [];
  for (const c of candidates) {
    const resolved = path.resolve(c.dir);
    let exists = false;
    try {
      exists = fs.existsSync(resolved) && fs.statSync(resolved).isDirectory();
    } catch {
      exists = false;
    }
    if (exists && !isPathBlocked(resolved)) {
      approvedRoots.add(resolved);
    }
    results.push({ label: c.label, path: resolved, exists, kind: c.kind });
  }
  return results;
}

function scanDirectoryRecursive(
  rootDir: string,
  kind: 'video' | 'audio',
  maxFiles = 500,
  maxDepth = 4
): LocalMediaEntry[] {
  const allowedExts = kind === 'video' ? VIDEO_EXTS : AUDIO_EXTS;
  const results: LocalMediaEntry[] = [];

  function walk(currentDir: string, depth: number) {
    if (depth > maxDepth || results.length >= maxFiles) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (results.length >= maxFiles) break;
      if (entry.name.startsWith('.')) continue;
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '$RECYCLE.BIN' || entry.name === 'System Volume Information') {
          continue;
        }
        walk(fullPath, depth + 1);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (!allowedExts.has(ext)) continue;
        try {
          const stat = fs.statSync(fullPath);
          results.push({
            id: `local_${Buffer.from(fullPath, 'utf8').toString('base64url').slice(0, 32)}`,
            name: entry.name.replace(/\.[^.]+$/, ''),
            path: fullPath,
            folder: path.basename(currentDir) || rootDir,
            ext: ext.replace('.', '').toUpperCase(),
            size: stat.size,
            modifiedAt: stat.mtimeMs,
            kind,
            streamUrl: `/api/local-media/stream?p=${encodeURIComponent(fullPath)}`,
          });
        } catch {
          // Skip unreadable file
        }
      }
    }
  }

  walk(rootDir, 0);
  return results.sort((a, b) => b.modifiedAt - a.modifiedAt);
}

function isFileInsideApprovedRoot(targetPath: string): { ok: boolean; realPath?: string } {
  if (!targetPath) return { ok: false };
  try {
    const resolved = path.resolve(targetPath);
    if (isPathBlocked(resolved)) return { ok: false };
    const realPath = fs.realpathSync(resolved);
    if (isPathBlocked(realPath)) return { ok: false };

    const ext = path.extname(realPath).toLowerCase();
    if (!VIDEO_EXTS.has(ext) && !AUDIO_EXTS.has(ext) && !SUBTITLE_EXTS.has(ext)) {
      return { ok: false };
    }

    for (const root of approvedRoots) {
      try {
        const realRoot = fs.realpathSync(root);
        if (realPath.startsWith(realRoot + path.sep)) {
          return { ok: true, realPath };
        }
      } catch {
        // Ignore stale root
      }
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

export function createLocalMediaRouter(): express.Router {
  getDefaultMediaFolders();
  const router = express.Router();

  router.get('/defaults', (_req, res) => {
    const folders = getDefaultMediaFolders();
    res.json({
      ok: true,
      platform: os.platform(),
      homeDir: os.homedir(),
      folders,
    });
  });

  router.post('/scan', (req, res) => {
    const rawFolder = typeof req.body?.folder === 'string' ? req.body.folder.trim() : '';
    const kind: 'video' | 'audio' = req.body?.type === 'audio' ? 'audio' : 'video';

    if (!rawFolder || rawFolder.length > 600) {
      res.status(400).json({ ok: false, error: 'Provide a valid folder path to scan.', items: [] });
      return;
    }

    const resolved = path.resolve(rawFolder);
    if (isPathBlocked(resolved)) {
      res.status(403).json({ ok: false, error: 'System directory cannot be scanned.', items: [] });
      return;
    }

    try {
      if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
        res.status(404).json({
          ok: false,
          error: `Folder not found on this host: ${resolved}`,
          items: [],
        });
        return;
      }
      approvedRoots.add(resolved);
      const items = scanDirectoryRecursive(resolved, kind);
      res.json({
        ok: true,
        folder: resolved,
        kind,
        total: items.length,
        items,
      });
    } catch {
      res.status(500).json({ ok: false, error: 'Unable to scan that folder.', items: [] });
    }
  });

  router.get('/stream', (req, res) => {
    const rawPath = typeof req.query.p === 'string' ? req.query.p : '';
    const check = isFileInsideApprovedRoot(rawPath);
    if (!check.ok || !check.realPath) {
      res.status(403).json({ error: 'File is outside approved media folders or unsupported type.' });
      return;
    }

    try {
      const stat = fs.statSync(check.realPath);
      const total = stat.size;
      const ext = path.extname(check.realPath).toLowerCase();
      const contentType = MIME_MAP[ext] || 'application/octet-stream';
      const range = req.headers.range;

      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
        if (!match) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), total - 1) : Math.min(start + 2 * 1024 * 1024 - 1, total - 1);
        if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Length', String(end - start + 1));
        res.setHeader('Content-Type', contentType);
        fs.createReadStream(check.realPath, { start, end }).pipe(res);
        return;
      }

      res.status(200);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Length', String(total));
      res.setHeader('Content-Type', contentType);
      fs.createReadStream(check.realPath).pipe(res);
    } catch {
      res.status(404).end();
    }
  });

  router.get('/remux', (req, res) => {
    const rawPath = typeof req.query.p === 'string' ? req.query.p : '';
    const check = isFileInsideApprovedRoot(rawPath);
    if (!check.ok || !check.realPath) {
      res.status(403).json({ error: 'File is outside approved media folders or unsupported type.' });
      return;
    }

    const args = [
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      check.realPath,
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-crf',
      '22',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ac',
      '2',
      '-movflags',
      'frag_keyframe+empty_moov+default_base_moof',
      '-f',
      'mp4',
      'pipe:1',
    ];

    res.status(200);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Cache-Control', 'no-store');

    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let hasEnded = false;

    child.stdout.pipe(res);
    child.on('error', () => {
      if (!hasEnded && !res.headersSent) {
        hasEnded = true;
        res.status(500).json({ error: 'FFmpeg remux unavailable' });
      }
    });
    child.on('close', () => {
      hasEnded = true;
      if (!res.writableEnded) res.end();
    });
    res.on('close', () => {
      if (!hasEnded) {
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
      }
    });
  });

  return router;
}
