import type { TvChannel } from '../data/stvCatalog';

export type IptvBrowseSection = 'MOVIES' | 'LIVE' | 'SERIES' | 'RADIO' | 'FAV' | 'RECENT';
export type IptvBrowseOrientation = 'vertical' | 'horizontal';

export interface WheelSlotTransform {
  wrappedOffset: number;
  absOffset: number;
  x: number;
  y: number;
  scale: number;
  rotateY: number;
  rotateX: number;
  opacity: number;
  zIndex: number;
  isCenter: boolean;
}

export interface HorizontalWheelMathOptions {
  orbSize: number;
  stageWidth: number;
  portrait: boolean;
  velocity?: number;
  itemCount: number;
}

export const IMPLAYER_RATIOS = [
  'Stretch',
  'Fill',
  'Fit',
  'Zoom 125%',
  'Zoom 150%',
  '16:9',
  '4:3',
] as const;

export type ImPlayerRatio = (typeof IMPLAYER_RATIOS)[number];

export const IMPLAYER_QUALITIES = [
  'Auto (Best)',
  '4K (2160p)',
  '2K (1440p)',
  '1080p (FHD)',
  '720p (HD)',
  '480p (SD)',
] as const;

export type ImPlayerQuality = (typeof IMPLAYER_QUALITIES)[number];

export const IMPLAYER_QUALITY_SHORT: Record<ImPlayerQuality, string> = {
  'Auto (Best)': 'AUTO',
  '4K (2160p)': '4K',
  '2K (1440p)': '2K',
  '1080p (FHD)': '1080p',
  '720p (HD)': '720p',
  '480p (SD)': '480p',
};

export const IMPLAYER_QUALITY_TARGET_HEIGHT: Record<ImPlayerQuality, number | null> = {
  'Auto (Best)': null,
  '4K (2160p)': 2160,
  '2K (1440p)': 1440,
  '1080p (FHD)': 1080,
  '720p (HD)': 720,
  '480p (SD)': 480,
};

export function matchQualityToHlsLevel(
  quality: ImPlayerQuality,
  levels: readonly { idx: number; height: number }[]
): number {
  const targetH = IMPLAYER_QUALITY_TARGET_HEIGHT[quality];
  if (targetH === null || levels.length === 0) return -1;
  let bestIdx = levels[0].idx;
  let bestDiff = Math.abs(levels[0].height - targetH);
  for (const lvl of levels) {
    const diff = Math.abs(lvl.height - targetH);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = lvl.idx;
    }
  }
  return bestIdx;
}

export const IMPLAYER_DECODERS = [
  { id: 'HW+', label: 'iMPlayer HW+ (GPU Zero-Copy)', short: 'HW+' },
  { id: 'HW', label: 'iMPlayer HW (Direct Media)', short: 'HW' },
  { id: 'SW', label: 'iMPlayer Safe (Compat)', short: 'SW' },
] as const;

export type ImPlayerDecoderId = (typeof IMPLAYER_DECODERS)[number]['id'];

export const IMPLAYER_BUFFERS = [
  'Anti-Freeze Balanced',
  'Low Latency',
  'Small (1.5s)',
  'Big (8s)',
  'Extra Big (15s)',
] as const;

export const IMPLAYER_STREAM_FORMATS = [
  'Auto (Smart)',
  'MPEG-TS (.ts)',
  'HLS (.m3u8)',
  'FFmpeg Audio Fix',
  'FFmpeg Universal',
] as const;

export const IMPLAYER_USER_AGENTS = [
  'iMPlayer/3.8 (Windows Desktop)',
  'iMPlayer/3.8 (Android TV)',
  'iMPlayer/3.8 (Pro Engine)',
  'IPTVSmartersPro/4.0',
] as const;

export const IMPLAYER_AUDIO_DELAYS = ['-100ms', '-50ms', '0ms', '+50ms', '+100ms', '+200ms'] as const;

export const IMPLAYER_AUDIO_TRACKS = [
  'Hindi · AAC Stereo',
  'English · Dolby 5.1',
  'Original · PCM',
] as const;

export const IMPLAYER_SUBTITLES = ['Off', 'English CC', 'Hindi (हिन्दी)'] as const;

export type IptvLuxuryThemeId =
  | 'midnight-royal'
  | 'royal-sapphire'
  | 'emerald-velvet'
  | 'imperial-amethyst'
  | 'crimson-velvet'
  | 'champagne-slate';

export interface IptvLuxuryTheme {
  id: IptvLuxuryThemeId;
  name: string;
  swatch: string;
  accent: string;
  background: string;
}

export const IPTV_LUXURY_THEMES: readonly IptvLuxuryTheme[] = [
  {
    id: 'midnight-royal',
    name: 'Midnight Royal',
    swatch: 'linear-gradient(135deg, #1e1b4b, #312e81, #0f172a)',
    accent: '#f5c542',
    background:
      'radial-gradient(ellipse 80% 65% at 50% 18%, #282468 0%, #14163b 48%, #090b1f 100%)',
  },
  {
    id: 'royal-sapphire',
    name: 'Royal Sapphire',
    swatch: 'linear-gradient(135deg, #0369a1, #1d4ed8, #0c1738)',
    accent: '#38bdf8',
    background:
      'radial-gradient(ellipse 80% 65% at 50% 20%, #0e5a9e 0%, #152f6e 50%, #08122b 100%)',
  },
  {
    id: 'emerald-velvet',
    name: 'Emerald Velvet',
    swatch: 'linear-gradient(135deg, #065f46, #0f766e, #062824)',
    accent: '#34d399',
    background:
      'radial-gradient(ellipse 80% 65% at 50% 20%, #0b5d4c 0%, #0a3b38 50%, #051c1d 100%)',
  },
  {
    id: 'imperial-amethyst',
    name: 'Imperial Plum',
    swatch: 'linear-gradient(135deg, #6b21a8, #86198f, #1e1035)',
    accent: '#e879f9',
    background:
      'radial-gradient(ellipse 80% 65% at 50% 20%, #5b1d82 0%, #311252 50%, #140826 100%)',
  },
  {
    id: 'crimson-velvet',
    name: 'Velvet Ruby',
    swatch: 'linear-gradient(135deg, #9f1239, #581c36, #1a0912)',
    accent: '#fb7185',
    background:
      'radial-gradient(ellipse 80% 65% at 50% 20%, #6e1635 0%, #3b0e24 50%, #170611 100%)',
  },
  {
    id: 'champagne-slate',
    name: 'Champagne Slate',
    swatch: 'linear-gradient(135deg, #334155, #475569, #0f172a)',
    accent: '#fde047',
    background:
      'radial-gradient(ellipse 80% 65% at 50% 20%, #374158 0%, #1e2638 50%, #0d121d 100%)',
  },
] as const;

export interface XtreamAccount {
  id: string;
  name: string;
  server: string;
  username: string;
  password: string;
  streamFormat: 'm3u8' | 'ts';
  addedAt: number;
}

export interface ParsedXtreamValidation {
  ok: boolean;
  error?: string;
  normalizedServer?: string;
  m3uPlaylistUrl?: string;
  playerApiUrl?: string;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function wrapIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return ((index % length) + length) % length;
}

export function shortestWheelDelta(fromIdx: number, toIdx: number, length: number): number {
  if (length <= 1) return 0;
  const cur = wrapIndex(fromIdx, length);
  const dst = wrapIndex(toIdx, length);
  let d = wrapIndex(dst - cur, length);
  if (d > length / 2) d -= length;
  return d;
}

export function stepWheelIndex(currentIdx: number, delta: number, length: number): number {
  if (length <= 0) return 0;
  return wrapIndex(currentIdx + delta, length);
}

/**
 * Exact S.TV+ 360° Open-Wing Horizontal 3D CoverFlow math matching HomeWheel3D.tsx.
 * Center orb (a = 0) faces dead straight; flanking wings fan outward with symmetric 3D slant.
 */
export function computeHorizontalWheelSlot(
  index: number,
  renderPos: number,
  opts: HorizontalWheelMathOptions
): WheelSlotTransform {
  const n = Math.max(1, opts.itemCount);
  let u = index - renderPos;
  if (n > 2) {
    u -= n * Math.round(u / n);
  }
  const a = Math.abs(u);
  const sign = u < 0 ? -1 : 1;

  const edgePad = Math.max(8, Math.round(opts.stageWidth * 0.015));
  const s0 = 1.0;
  const s1 = opts.portrait ? 0.78 : 0.80;
  const scaleStep = opts.portrait ? 0.11 : 0.095;
  const s4Est = Math.max(0.46, s1 - scaleStep * 3);
  const outerProjHalf = 0.5 * opts.orbSize * s4Est * 0.48;

  const screenHalfBudget = Math.max(opts.orbSize * 0.72, opts.stageWidth * 0.5 - edgePad - outerProjHalf);
  const halfBudget = Math.min(screenHalfBudget, opts.orbSize * (opts.portrait ? 1.35 : 2.35));

  const f1 = halfBudget * (opts.portrait ? 0.46 : 0.34);
  const restBudget = Math.max(opts.orbSize * 0.38, halfBudget - f1);
  const w2 = restBudget * 0.42;
  const w3 = restBudget * 0.33;
  const w4 = restBudget * 0.25;

  const xL =
    a <= 1
      ? f1 * a
      : a <= 2
      ? f1 + w2 * (a - 1)
      : a <= 3
      ? f1 + w2 + w3 * (a - 2)
      : f1 + w2 + w3 + w4 * clamp(a - 3, 0, 2.2);

  const baseScale = a < 1 ? s0 + (s1 - s0) * a : Math.max(0.46, s1 - scaleStep * (a - 1));
  const vel = opts.velocity ?? 0;
  const velSquash = 1 - Math.min(Math.abs(vel) * 0.008, 0.04);
  const scale = baseScale * velSquash;

  const turnDeg = a < 1 ? 36 * Math.pow(a, 0.72) : Math.min(60, 36 + 7.5 * (a - 1));
  const lean = clamp(-vel * 2.4, -8, 8);
  const rotateY = -sign * turnDeg + lean * Math.min(1, a);
  const rotateX = 2.0 + Math.min(2.4, a * 0.7);
  const y = -Math.min(10, a * a * 1.1);

  const maxVisible = opts.portrait ? 3.2 : 4.6;
  const baseAlpha = a < 1 ? 1 - 0.03 * a : Math.max(0.62, 0.97 - 0.08 * (a - 1));
  const edgeFade = a > maxVisible - 0.8 ? clamp((maxVisible - a) / 0.8, 0, 1) : 1;
  const wrapFade = n > 2 ? clamp((n / 2 - a + 0.35) / 0.55, 0, 1) : 1;
  const opacity = clamp(baseAlpha * edgeFade * wrapFade, 0, 1);

  return {
    wrappedOffset: u === 0 ? 0 : u,
    absOffset: a,
    x: xL === 0 ? 0 : sign * xL,
    y: y === 0 ? 0 : y,
    scale,
    rotateY: rotateY === 0 ? 0 : rotateY,
    rotateX,
    opacity,
    zIndex: Math.round(200 - a * 26),
    isCenter: a < 0.35,
  };
}

/**
 * Vertical 3D cylindrical drum slot calculation for S.TV / IPTV scrolling:
 * - Center 2 rows (|rowDelta| <= 0.55) sit dead-straight facing forward (rotateX = 0, scale = 1, opacity = 1)
 * - Upper rows (rowDelta < -0.55) tilt smoothly backward upward (+rotateX)
 * - Lower rows (rowDelta > +0.55) tilt smoothly backward downward (-rotateX)
 */
export function computeVerticalWheelSlot(
  rowDeltaFromCenter: number,
  maxRowsVisible = 3.5
): { scale: number; rotateX: number; opacity: number; isCenterBand: boolean } {
  const a = Math.abs(rowDeltaFromCenter);
  const centerBandRadius = 0.62;
  if (a <= centerBandRadius) {
    return { scale: 1, rotateX: 0, opacity: 1, isCenterBand: true };
  }
  const excess = a - centerBandRadius;
  const sign = rowDeltaFromCenter < 0 ? -1 : 1;
  const scale = clamp(1 - excess * 0.085, 0.74, 1);
  const rawRotX = clamp(-sign * excess * 20.5, -36, 36);
  const rotateX = rawRotX === 0 ? 0 : rawRotX;
  const opacity = clamp(1 - excess / Math.max(1.8, maxRowsVisible * 0.95), 0.48, 1);
  return { scale, rotateX, opacity, isCenterBand: false };
}

export type MxGestureKind = 'none' | 'brightness' | 'volume' | 'zap' | 'seek';

export interface MxGestureResult {
  kind: MxGestureKind;
  nextValue?: number;
  direction?: -1 | 1;
}

/**
 * MX Player touch/pointer gesture resolver:
 * - Left half vertical drag -> Brightness (30%..140%)
 * - Right half vertical drag -> Volume (0..100%)
 * - Horizontal swipe -> Channel Zap (Live) or Seek +/-10s (VOD)
 */
export function resolveMxSwipeGesture(params: {
  dx: number;
  dy: number;
  startX: number;
  containerWidth: number;
  containerHeight: number;
  isLive: boolean;
  startBrightness: number;
  startVolume: number;
}): MxGestureResult {
  const { dx, dy, startX, containerWidth, containerHeight, isLive, startBrightness, startVolume } = params;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < 14 && absY < 14) {
    return { kind: 'none' };
  }

  if (absY >= absX) {
    const h = Math.max(120, containerHeight);
    const deltaPct = (-dy / (h * 0.55)) * 100;
    const isLeftSide = startX < containerWidth * 0.5;
    if (isLeftSide) {
      return {
        kind: 'brightness',
        nextValue: Math.round(clamp(startBrightness + deltaPct, 30, 140)),
      };
    }
    return {
      kind: 'volume',
      nextValue: Math.round(clamp(startVolume + deltaPct, 0, 100)),
    };
  }

  const direction: -1 | 1 = dx > 0 ? 1 : -1;
  return {
    kind: isLive ? 'zap' : 'seek',
    direction,
  };
}

export function cyclePreset<T>(list: readonly T[], current: T): T {
  const idx = list.indexOf(current);
  return list[(idx + 1) % list.length];
}

export function extractXtreamFromPastedUrl(raw: string): {
  server: string;
  username?: string;
  password?: string;
} {
  const trimmed = raw.trim();
  if (!/[?&]username=/i.test(trimmed)) {
    return { server: raw };
  }
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
    const parsed = new URL(withProto);
    const u = parsed.searchParams.get('username')?.trim() || undefined;
    const p = parsed.searchParams.get('password')?.trim() || undefined;
    const basePath = parsed.pathname
      .replace(/\/(?:player_api|get|panel_api|portal|xmltv)\.php.*$/i, '')
      .replace(/\/+$/, '');
    return {
      server: `${parsed.protocol}//${parsed.host}${basePath}`,
      username: u,
      password: p,
    };
  } catch {
    return { server: raw };
  }
}

export function validateXtreamCredentials(
  serverRaw: string,
  usernameRaw: string,
  passwordRaw: string,
  streamFormat: 'm3u8' | 'ts' = 'm3u8'
): ParsedXtreamValidation {
  const extracted = extractXtreamFromPastedUrl(serverRaw);
  let server = extracted.server
    .trim()
    .replace(/\s+/g, '')
    .replace(/[?#].*$/, '')
    .replace(/\/(?:player_api|get|panel_api|portal|xmltv)\.php.*$/i, '')
    .replace(/\/(?:c|stalker_portal|live|movie|series)\/?$/i, '')
    .replace(/\/+$/, '');
  const username = (usernameRaw.trim() || extracted.username || '').trim();
  const password = (passwordRaw.trim() || extracted.password || '').trim();

  if (!server) {
    return { ok: false, error: 'Enter your Xtream Server URL (e.g. http://server.com:8080)' };
  }

  // Allow users to paste host:port or domain.tld without typing http://, while rejecting plain invalid strings like "not-a-url"
  if (!/^https?:\/\//i.test(server)) {
    if (/^[a-z0-9.-]+\.[a-z]{2,}(:\d{1,5})?(\/.*)?$/i.test(server) || /^\d{1,3}(\.\d{1,3}){3}(:\d{1,5})?$/.test(server)) {
      server = `http://${server}`;
    } else {
      return { ok: false, error: 'Server URL must start with http:// or https://' };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(server);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
      return { ok: false, error: 'Server URL must be a valid http:// or https:// address' };
    }
  } catch {
    return { ok: false, error: 'Server URL must be a valid http:// or https:// address' };
  }

  const normalizedServer = `${parsed.protocol}//${parsed.host}${parsed.pathname.replace(/\/+$/, '')}`;

  if (!username) {
    return { ok: false, error: 'Enter your Xtream Username / TV ID' };
  }
  if (!password) {
    return { ok: false, error: 'Enter your Xtream Password' };
  }

  const encUser = encodeURIComponent(username);
  const encPass = encodeURIComponent(password);
  const out = streamFormat === 'ts' ? 'ts' : 'm3u8';

  return {
    ok: true,
    normalizedServer,
    playerApiUrl: `${normalizedServer}/player_api.php?username=${encUser}&password=${encPass}`,
    m3uPlaylistUrl: `${normalizedServer}/get.php?username=${encUser}&password=${encPass}&type=m3u_plus&output=${out}`,
  };
}

/**
 * If an Xtream Live URL ends in .ts or is extensionless (/live/u/p/123 or /u/p/123),
 * return its HLS .m3u8 sibling so the player can seamlessly stream it via hls.js.
 */
export function getXtreamHlsFallbackUrl(streamUrl: string): string {
  const trimmed = streamUrl.trim();
  if (/\/live\/[^/]+\/[^/]+\/\d+\.ts(\?.*)?$/i.test(trimmed)) {
    return trimmed.replace(/\.ts(\?.*)?$/i, '.m3u8$1');
  }
  if (/^https?:\/\/[^/]+\/live\/[^/]+\/[^/]+\/\d+(\?.*)?$/i.test(trimmed)) {
    return trimmed.replace(/(\/\d+)(\?.*)?$/i, '$1.m3u8$2');
  }
  if (/^https?:\/\/[^/]+\/[^/]+\/[^/]+\/\d+(\?.*)?$/i.test(trimmed)) {
    return trimmed.replace(/^((?:https?:\/\/[^/]+))\/([^/]+)\/([^/]+)\/(\d+)(\?.*)?$/i, '$1/live/$2/$3/$4.m3u8$5');
  }
  return trimmed;
}

/**
 * Return the raw MPEG-TS (.ts) sibling for an Xtream HLS live stream URL so mpegts.js
 * can play streams whose providers disable HLS (.m3u8) and only serve raw TS.
 */
export function getXtreamTsSiblingUrl(streamUrl: string): string | null {
  const trimmed = streamUrl.trim();
  if (/\/live\/[^/]+\/[^/]+\/\d+\.m3u8(\?.*)?$/i.test(trimmed)) {
    return trimmed.replace(/\.m3u8(\?.*)?$/i, '.ts$1');
  }
  if (/\/live\/[^/]+\/[^/]+\/\d+\.ts(\?.*)?$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^https?:\/\/[^/]+\/live\/[^/]+\/[^/]+\/\d+(\?.*)?$/i.test(trimmed)) {
    return trimmed.replace(/(\/\d+)(\?.*)?$/i, '$1.ts$2');
  }
  if (/^https?:\/\/[^/]+\/[^/]+\/[^/]+\/\d+(\?.*)?$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export type StreamUrlKind = 'hls' | 'mpegts' | 'vod' | 'unknown';

/**
 * Classifies a live/VOD IPTV URL into hls, mpegts, vod, or unknown (extensionless Xtream/M3U).
 */
export function classifyStreamUrlKind(url: string): StreamUrlKind {
  const u = url.trim().toLowerCase();
  if (!u) return 'unknown';
  if (/\.m3u8?(?:$|\?|#)/i.test(u) || u.includes('/api/radio/hls') || u.includes('/api/iptv/hls') || /[?&]output=m3u8/i.test(u)) {
    return 'hls';
  }
  if (/\.ts(?:$|\?|#)/i.test(u) || /[?&]output=ts/i.test(u)) {
    return 'mpegts';
  }
  if (/\.(mp4|mkv|webm|mov|m4v|avi)(?:$|\?|#)/i.test(u) || /\/movie\//i.test(u)) {
    return 'vod';
  }
  return 'unknown';
}

/**
 * Rewrites every playlist URI & segment URI inside an #EXTM3U manifest to go through
 * our SSRF-safe proxy while preserving nested sub-playlists (even extensionless ones
 * immediately following #EXT-X-STREAM-INF or inside #EXT-X-MEDIA).
 */
export function rewriteHlsManifestLines(
  manifestText: string,
  baseUrl: string,
  uaPreset?: string
): string {
  const uaSuffix = uaPreset ? `&ua=${encodeURIComponent(uaPreset)}` : '';

  const toProxyEndpoint = (resolvedUrl: string, forcePlaylist: boolean): string => {
    try {
      const u = new URL(resolvedUrl);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    } catch {
      return '';
    }
    const isNestedPlaylist =
      forcePlaylist ||
      /\.m3u8?(?:$|\?)/i.test(resolvedUrl) ||
      /\/playlist(?:$|\?)/i.test(resolvedUrl);
    const route = isNestedPlaylist ? '/api/radio/hls' : '/api/radio/stream';
    return `${route}?url=${encodeURIComponent(resolvedUrl)}${uaSuffix}`;
  };

  const lines = manifestText.split(/\r?\n/);
  let nextLineIsVariantPlaylist = false;

  return lines
    .map((rawLine) => {
      const line = rawLine.trim();
      if (!line) return rawLine;

      if (line.startsWith('#')) {
        if (line.startsWith('#EXT-X-STREAM-INF')) {
          nextLineIsVariantPlaylist = true;
          return rawLine;
        }
        const isMediaPlaylistTag =
          line.startsWith('#EXT-X-MEDIA') || line.startsWith('#EXT-X-I-FRAME-STREAM-INF');
        // Rewrite URI="..." inside #EXT-X-KEY, #EXT-X-MAP, #EXT-X-MEDIA, #EXT-X-I-FRAME-STREAM-INF
        return rawLine.replace(/URI="([^"]+)"/gi, (_m, uriVal: string) => {
          try {
            const abs = new URL(uriVal, baseUrl).toString();
            const proxied = toProxyEndpoint(abs, isMediaPlaylistTag);
            return proxied ? `URI="${proxied}"` : '';
          } catch {
            return '';
          }
        });
      }

      const forcePlaylist = nextLineIsVariantPlaylist;
      nextLineIsVariantPlaylist = false;
      try {
        const abs = new URL(line, baseUrl).toString();
        const proxied = toProxyEndpoint(abs, forcePlaylist);
        return proxied || '';
      } catch {
        return '';
      }
    })
    .join('\n');
}

/**
 * Classifies an M3U entry into live, movie, or series using URL path & group metadata.
 */
export function inferIptvMediaKind(group: string, url: string): 'live' | 'movie' | 'series' {
  const g = group.toLowerCase();
  const u = url.toLowerCase();
  if (/\/series\//.test(u) || /\b(series|web\s*series|seasons?|episodes?|tv\s*shows?)\b/.test(g)) {
    return 'series';
  }
  if (
    /\/movie\//.test(u) ||
    /\.(mp4|mkv|avi|mov)(\?|$)/.test(u) ||
    /\b(vod|movies?|films?|cinema|bollywood|hollywood)\b/.test(g)
  ) {
    return 'movie';
  }
  return 'live';
}

function deriveChannelNameFromUrl(url: string, fallbackIdx = 0): string {
  try {
    const parsed = new URL(url);
    const segs = parsed.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    const lastSeg = segs[segs.length - 1] || '';
    const cleaned = decodeURIComponent(lastSeg)
      .replace(/\.(m3u8?|mp4|mkv|ts|mpd|flv|avi|mov)$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    if (cleaned && !/^(index|playlist|master|mono|live|stream|chunklist)$/i.test(cleaned)) {
      return cleaned.slice(0, 48);
    }
    const prevSeg = segs.length >= 2 ? decodeURIComponent(segs[segs.length - 2]).replace(/[_-]+/g, ' ').trim() : '';
    if (prevSeg && !/^(live|hls|stream|streams|tv)$/i.test(prevSeg)) {
      return `${prevSeg} · Live`.slice(0, 48);
    }
    return `${parsed.hostname.replace(/^www\./i, '')} Live`;
  } catch {
    return `IPTV Stream ${fallbackIdx + 1}`;
  }
}

/**
 * Parses standard #EXTM3U / #EXTINF playlists, HLS media/master playlists,
 * or bare direct stream URLs into TvChannel entries.
 */
export function parseIptvM3uText(
  text: string,
  fallbackStreamUrl: string,
  sourceUrl?: string
): TvChannel[] {
  const cleanText = text.replace(/^\uFEFF/, '').trim();
  const accents = ['#f59e0b', '#06b6d4', '#ec4899', '#22c55e', '#a855f7', '#3b82f6'];

  // 1. If the fetched body is an HLS media/master stream manifest (#EXT-X-TARGETDURATION / #EXT-X-STREAM-INF),
  // treat the pasted URL itself as a single live/VOD channel rather than returning 0 or segment chunks!
  if (
    /#EXT-X-(?:TARGETDURATION|MEDIA-SEQUENCE|STREAM-INF|INDEPENDENT-SEGMENTS|MAP)/i.test(cleanText)
  ) {
    const resolvedStream =
      (sourceUrl && /^https?:\/\//i.test(sourceUrl.trim()) && sourceUrl.trim()) ||
      (fallbackStreamUrl && /^https?:\/\//i.test(fallbackStreamUrl.trim()) && fallbackStreamUrl.trim()) ||
      '';
    if (resolvedStream) {
      const name = deriveChannelNameFromUrl(resolvedStream, 0);
      const mediaKind = inferIptvMediaKind('Custom Stream', resolvedStream);
      return [
        {
          id: `m3u_0_${name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'hls'}`,
          number: 500,
          name,
          language: 'Custom M3U',
          category: 'Custom Streams',
          source: 'IPTV',
          hd: /4k|uhd|fhd|hd|1080/i.test(`${name} ${resolvedStream}`),
          nowPlaying: `Custom Stream · ${mediaKind === 'movie' ? 'VOD Movie' : mediaKind === 'series' ? 'Series' : 'Live HLS'}`,
          nextUp: mediaKind === 'live' ? 'Live Stream' : 'On Demand',
          progress: 50,
          accent: accents[0],
          streamUrl: resolvedStream,
          fallbackUrl: getXtreamHlsFallbackUrl(resolvedStream),
          mediaKind,
        },
      ];
    }
  }

  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const channels: TvChannel[] = [];
  let pendingName = '';
  let pendingGroup = 'Custom Streams';
  let pendingLogo: string | undefined;

  const resolveStreamLine = (rawLine: string): string | null => {
    if (/^https?:\/\//i.test(rawLine)) return rawLine;
    if (sourceUrl && /^https?:\/\//i.test(sourceUrl) && !rawLine.startsWith('#') && !/^[a-z]+:/i.test(rawLine)) {
      try {
        const abs = new URL(rawLine, sourceUrl).toString();
        if (/^https?:\/\//i.test(abs)) return abs;
      } catch {
        return null;
      }
    }
    return null;
  };

  for (const line of lines) {
    if (line.startsWith('#EXTINF')) {
      const groupMatch = line.match(/group-title="([^"]+)"/i);
      const logoMatch = line.match(/tvg-logo="([^"]+)"/i);
      const commaIdx = line.lastIndexOf(',');
      pendingGroup = groupMatch?.[1]?.trim() || 'Custom Streams';
      const rawLogo = logoMatch?.[1]?.trim();
      pendingLogo = rawLogo && /^https?:\/\//i.test(rawLogo) ? rawLogo : undefined;
      pendingName = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : '';
      continue;
    }

    if (!line.startsWith('#')) {
      const streamUrl = resolveStreamLine(line);
      if (!streamUrl) continue;
      const idx = channels.length;
      const name = pendingName || deriveChannelNameFromUrl(streamUrl, idx);
      const mediaKind = inferIptvMediaKind(pendingGroup, streamUrl);
      const hlsFallback = getXtreamHlsFallbackUrl(streamUrl);
      channels.push({
        id: `m3u_${idx}_${name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'ch'}`,
        number: 500 + idx,
        name,
        language: pendingGroup,
        category: pendingGroup,
        source: 'IPTV',
        hd: /4k|uhd|fhd|hd|1080/i.test(name),
        nowPlaying: `${pendingGroup} · ${mediaKind === 'movie' ? 'VOD Movie' : mediaKind === 'series' ? 'Series' : 'Live Stream'}`,
        nextUp: mediaKind === 'live' ? 'Next Program' : 'On Demand',
        progress: 45,
        accent: accents[idx % accents.length],
        streamUrl,
        fallbackUrl: fallbackStreamUrl || hlsFallback,
        logoUrl: pendingLogo,
        mediaKind,
      });
      pendingName = '';
      pendingGroup = 'Custom Streams';
      pendingLogo = undefined;
    }
  }

  // 2. Fallback: single direct http(s) stream URL (even without #EXTM3U body)
  if (channels.length === 0) {
    const directCandidate =
      (sourceUrl && /^https?:\/\//i.test(sourceUrl.trim()) && sourceUrl.trim()) ||
      (/^https?:\/\//i.test(cleanText) && !cleanText.includes('\n') ? cleanText : '');
    if (directCandidate) {
      const name = deriveChannelNameFromUrl(directCandidate, 0);
      const mediaKind = inferIptvMediaKind('Custom Streams', directCandidate);
      channels.push({
        id: `m3u_0_${name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'direct'}`,
        number: 500,
        name,
        language: 'Custom M3U',
        category: 'Custom Streams',
        source: 'IPTV',
        hd: /4k|uhd|fhd|hd|1080/i.test(`${name} ${directCandidate}`),
        nowPlaying: `Custom Stream · ${mediaKind === 'movie' ? 'VOD Movie' : 'Live Stream'}`,
        nextUp: 'Live Stream',
        progress: 50,
        accent: accents[0],
        streamUrl: directCandidate,
        fallbackUrl: fallbackStreamUrl || getXtreamHlsFallbackUrl(directCandidate),
        mediaKind,
      });
    }
  }

  return channels;
}

export function pushRecentChannel(recents: string[], channelId: string, max = 18): string[] {
  const filtered = recents.filter((id) => id !== channelId);
  return [channelId, ...filtered].slice(0, max);
}

export type IptvCategoryGroup = 'india' | 'english' | 'regional' | 'bhakti' | 'other' | 'adult';

export interface CanonicalIptvCategoryMeta {
  id: string;
  label: string;
  shortLabel: string;
  group: IptvCategoryGroup;
  accent: string;
}

/**
 * Exact canonical IPTV category ordering:
 * 1. India 4K & Hindi Entertainment (+ Pakistan Hindi/Urdu Entertainment ONLY)
 * 2. India Movies
 * 3. India Sports
 * 4. India News
 * 5. India Kids
 * 6. India Documentary & Infotainment
 * 7. Hindi Music
 * 8. English (Entertainment -> Movies -> Sports -> News -> Doc & Music)
 * 9. Indian Regional (Bhojpuri -> Haryanvi -> Punjabi -> Marathi -> Bengali -> Gujarati -> Tamil -> Telugu -> Kannada -> Malayalam -> Odia & NE)
 * 10. Indian Bhakti & Devotional
 * 11. International / Other
 */
export const CANONICAL_IPTV_CATEGORIES: readonly CanonicalIptvCategoryMeta[] = [
  { id: 'india-entertainment', label: 'India Entertainment', shortLabel: 'IN Ent', group: 'india', accent: '#f59e0b' },
  { id: 'india-movies', label: 'India Movies', shortLabel: 'IN Mov', group: 'india', accent: '#ef4444' },
  { id: 'india-sports', label: 'India Sports', shortLabel: 'IN Spt', group: 'india', accent: '#10b981' },
  { id: 'india-news', label: 'India News', shortLabel: 'IN News', group: 'india', accent: '#f97316' },
  { id: 'india-kids', label: 'India Kids', shortLabel: 'IN Kids', group: 'india', accent: '#ec4899' },
  { id: 'india-documentary', label: 'India Documentary', shortLabel: 'IN Doc', group: 'india', accent: '#06b6d4' },
  { id: 'hindi-music', label: 'Hindi Music', shortLabel: 'Music', group: 'india', accent: '#a855f7' },
  { id: 'english-entertainment', label: 'English Entertainment', shortLabel: 'EN Ent', group: 'english', accent: '#38bdf8' },
  { id: 'english-movies', label: 'English Movies', shortLabel: 'EN Mov', group: 'english', accent: '#6366f1' },
  { id: 'english-sports', label: 'English Sports', shortLabel: 'EN Spt', group: 'english', accent: '#22c55e' },
  { id: 'english-news', label: 'English News', shortLabel: 'EN News', group: 'english', accent: '#0ea5e9' },
  { id: 'english-doc-music', label: 'English Doc & Music', shortLabel: 'EN Doc', group: 'english', accent: '#8b5cf6' },
  { id: 'bhojpuri', label: 'Bhojpuri', shortLabel: 'Bhojpuri', group: 'regional', accent: '#14b8a6' },
  { id: 'haryanvi', label: 'Haryanvi', shortLabel: 'Haryanvi', group: 'regional', accent: '#84cc16' },
  { id: 'punjabi', label: 'Punjabi', shortLabel: 'Punjabi', group: 'regional', accent: '#f97316' },
  { id: 'marathi', label: 'Marathi', shortLabel: 'Marathi', group: 'regional', accent: '#ea580c' },
  { id: 'bengali', label: 'Bengali', shortLabel: 'Bengali', group: 'regional', accent: '#e11d48' },
  { id: 'gujarati', label: 'Gujarati', shortLabel: 'Gujarati', group: 'regional', accent: '#eab308' },
  { id: 'tamil', label: 'Tamil', shortLabel: 'Tamil', group: 'regional', accent: '#dc2626' },
  { id: 'telugu', label: 'Telugu', shortLabel: 'Telugu', group: 'regional', accent: '#0284c7' },
  { id: 'kannada', label: 'Kannada', shortLabel: 'Kannada', group: 'regional', accent: '#ca8a04' },
  { id: 'malayalam', label: 'Malayalam', shortLabel: 'Malayalam', group: 'regional', accent: '#059669' },
  { id: 'odia-northeast', label: 'Odia & Northeast', shortLabel: 'Odia/NE', group: 'regional', accent: '#d946ef' },
  { id: 'bhakti', label: 'Bhakti & Devotional', shortLabel: 'Bhakti', group: 'bhakti', accent: '#f59e0b' },
  { id: 'international', label: 'International', shortLabel: 'World', group: 'other', accent: '#64748b' },
  { id: 'adult', label: 'Adult (18+)', shortLabel: 'Adult 18+', group: 'adult', accent: '#f43f5e' },
] as const;

const CATEGORY_RANK_MAP = new Map<string, number>(
  CANONICAL_IPTV_CATEGORIES.map((c, idx) => [c.id, idx])
);

const CATEGORY_META_MAP = new Map<string, CanonicalIptvCategoryMeta>(
  CANONICAL_IPTV_CATEGORIES.map((c) => [c.id, c])
);

const ADULT_CONTENT_REGEX =
  /(?:^|[\s|:/[\]()\-_.])(xxx|18\+|21\+|adult|adults|for\s*adults|adults?\s*only|porn|porno|pornhub|xvideos|xhamster|xnxx|brazzers|playboy|hustler|blue\s*hustler|penthouse|dorcel|vivid\s*tv|redlight|red\s*light|pinko|private\s*tv|sextreme|sex\s*tv|erotic|erotica|erox|eroxxx|bangbros|naughty\s*america|onlyfans|babes\s*tv|jasmin\s*tv|centoxcento|venice\s*tv|strip\s*tv|nsfw|kamasutra|blue\s*film|desi\s*xxx|indian\s*xxx|hot\s*18|xxl\s*tv|sct\s*tv|extasy|exotica|lust\s*tv|playgirl|penthouse\s*gold|vivid\s*red|brazzers\s*tv|reality\s*kings|fake\s*taxi|spankbang|chaturbate|cam4|milf|hentai|softcore|hardcore|uncensored\s*18)(?:$|[\s|:/[\]()\-_.])/i;

/**
 * Strictly detects Adult / XXX / 18+ channels across name, category, and language so they
 * NEVER leak into Entertainment, Movies, Series, or Regional buckets.
 */
export function isAdultIptvChannel(
  ch: Pick<TvChannel, 'name' | 'category' | 'language'>
): boolean {
  const combined = `${ch.name || ''} ${ch.category || ''} ${ch.language || ''}`;
  return ADULT_CONTENT_REGEX.test(combined);
}

/**
 * Classifies any IPTV / JioTV / S.TV channel into its exact canonical bucket:
 * - Priority 0: Adult (18+) -> strictly isolated at VERY LAST slot & hidden when Parental Control is ON
 * - India 4K & Hindi Entertainment (includes Pakistan Hindi/Urdu Entertainment dramas ONLY)
 * - India Movies -> India Sports -> India News -> India Kids -> India Documentary -> Hindi Music
 * - English (Entertainment -> Movies -> Sports -> News -> Doc & Music)
 * - Regional: Bhojpuri -> Haryanvi -> Punjabi -> Marathi -> Bengali -> Gujarati -> Tamil -> Telugu -> Kannada -> Malayalam -> Odia/NE
 * - Bhakti & Devotional -> International -> Adult (18+)
 */
export function classifyIptvChannelCategory(ch: Pick<TvChannel, 'name' | 'category' | 'language'>): string {
  // 0. Adult / XXX / 18+ MUST be checked FIRST so it NEVER leaks into India Entertainment or Movies!
  if (isAdultIptvChannel(ch)) {
    return 'adult';
  }

  const name = (ch.name || '').toLowerCase();
  const cat = (ch.category || '').toLowerCase();
  const lang = (ch.language || '').toLowerCase();
  const text = `${name} ${cat} ${lang}`;

  // 1. Bhakti & Devotional (highest specificity — must precede regional/hindi catch-alls)
  if (
    /\b(bhakti|devotional|aastha|sanskar|satsang|sadhna|ishwar|shraddha|svbc|ttd|jinvani|arihant|darshan\s*24|vedic|divya|shubh\s*tv|peace\s*tv|hare\s*krishna|spiritual|bhajan|kirtan|god\s*tv|qtv|madani)\b/.test(
      text
    )
  ) {
    return 'bhakti';
  }

  // 2. Indian Regional Languages (exact priority: Bhojpuri -> Haryanvi -> Punjabi -> others)
  if (/\b(bhojpuri|biskope|filamchi|big\s*ganga|oscar\s*movies|dabangg\s*tv|b4u\s*bhojpuri)\b/.test(text)) {
    return 'bhojpuri';
  }
  if (/\b(haryanvi|haryana|ragni|stage\s*haryanvi)\b/.test(text)) {
    return 'haryanvi';
  }
  if (/\b(punjabi|punjab|ptc\s*punjabi|ptc\s*chak|9x\s*tashan|tashan|mh1|pitaara|chardikla|7x\s*punjabi|zee\s*punjabi|brit\s*asia)\b/.test(text)) {
    return 'punjabi';
  }
  if (/\b(marathi|pravah|jhakaas|fakt\s*marathi|abp\s*majha|zee\s*marathi|colors\s*marathi|sony\s*marathi|saam\s*tv|lokshahi)\b/.test(text)) {
    return 'marathi';
  }
  if (/\b(bengali|bangla|jalsha|sony\s*aath|abp\s*ananda|sangeet\s*bangla|rupashi|akash\s*aath|enterr10\s*bangla)\b/.test(text)) {
    return 'bengali';
  }
  if (/\b(gujarati|gujarat|zee\s*24\s*kalak|sandesh\s*news|vtv\s*gujarati|gstv)\b/.test(text)) {
    return 'gujarati';
  }
  if (/\b(tamil|sun\s*tv|star\s*vijay|vijay\s*tv|ktv|jaya\s*tv|polimer|kalaignar|7s\s*music|puthiya\s*thalaimurai|thanthi|adithya)\b/.test(text)) {
    return 'tamil';
  }
  if (/\b(telugu|star\s*maa|maa\s*tv|gemini\s*tv|etv\s*telugu|etv\s*andhra|ntv\s*telugu|tv9\s*telugu|sakshi|abn\s*andhra)\b/.test(text)) {
    return 'telugu';
  }
  if (/\b(kannada|suvarna|udaya\s*tv|public\s*tv|kasthuri|sirikannada)\b/.test(text)) {
    return 'kannada';
  }
  if (/\b(malayalam|asianet|mazhavil|manorama|surya\s*tv|flowers\s*tv|kairali|amrita\s*tv|keralam|24\s*news\s*malayalam|mathrubhumi)\b/.test(text)) {
    return 'malayalam';
  }
  if (/\b(odia|oriya|tarang|sarthak|kalinga|kanak\s*news|assam|assamese|prag\s*news|dy365|rong|ramdhenu|manipuri|northeast|ne\s*live|kashmir|gulistan)\b/.test(text)) {
    return 'odia-northeast';
  }

  // 3. Pakistan channels: ONLY Hindi/Urdu Entertainment goes into India Entertainment; Pak news/sports go to International
  const isPakistan =
    /\b(pk|pak|pakistan|pakistani|urdu|hum\s*tv|hum\s*sitaray|hum\s*masala|ary\s*digital|ary\s*zindagi|geo\s*entertainment|har\s*pal\s*geo|geo\s*kahani|green\s*entertainment|express\s*entertainment|urdu\s*1|a[\s-]?plus|bol\s*entertainment|ptv\s*home|aan\s*tv|aur\s*life|see\s*tv|play\s*entertainment|tv\s*one)\b/.test(
      text
    );
  if (isPakistan) {
    const isPakNewsOrSports =
      /\b(news|samachar|sports|cricket|ptv\s*sports|geo\s*super|a\s*sports|ten\s*sports\s*pk|ary\s*news|geo\s*news|samaa|dunya|dawn|express\s*news|92\s*news|bol\s*news|gnn|hum\s*news)\b/.test(
        text
      );
    if (isPakNewsOrSports) {
      return 'international';
    }
    // Pakistan Hindi/Urdu Drama & Entertainment joins India Entertainment as requested
    return 'india-entertainment';
  }

  // Detect explicit English / UK / US / Global markers vs Indian / Hindi markers
  const isExplicitIndian =
    /\b(in|ind|india|indian|hindi|desi|bollywood|bharat|dd\s*|doordarshan|star\s*plus|star\s*bharat|star\s*gold|star\s*sports|star\s*utsav|sony\s*sab|sony\s*set|sony\s*pal|sony\s*max|sony\s*wah|sony\s*ten|sony\s*sports|sony\s*yay|zee\s*tv|zee\s*cinema|zee\s*bollywood|zee\s*classic|zee\s*anmol|zee\s*action|zee\s*news|colors\s*tv|colors\s*hd|colors\s*rishtey|colors\s*cineplex|&tv|&pictures|&xplor|and\s*tv|and\s*pictures|dangal|shemaroo|goldmines|b4u|9xm|9x\s*jalwa|mastiii|zoom|zing|showbox|epicon|epic\s*tv|aaj\s*tak|abp\s*news|ndtv|news18|india\s*tv|india\s*today|republic|times\s*now|wion|cnbc\s*awaaz|news\s*24|news\s*nation|tv9|bharat\s*24|sports\s*18|jiocinema|jio\s*tv|utv|bindass|hungama|gubbare|yrf|etv\s*beats|music\s*india|insync)\b/.test(
      text
    );

  const isExplicitEnglish =
    /\b(english|eng|uk|usa|us|hollywood|bbc|cnn|sky\s*news|sky\s*sports|al\s*jazeera|dw\s*news|euronews|france\s*24|fox\s*news|fox\s*sports|bloomberg|cna|nhk|hbo|star\s*movies|sony\s*pix|movies\s*now|mnx|mn\+|romedy|colors\s*infinity|star\s*world|zee\s*cafe|comedy\s*central|axn|warner|cinemax|paramount|amc|bt\s*sport|tnt\s*sports|espn|bein|dazn|premier\s*league|nba|nfl|ufc|f1|clubbing\s*tv|deluxe\s*music|vh1)\b/.test(
      text
    ) && !/\b(hindi|india\s*today|ndtv\s*india|aaj\s*tak|abp|dd\s*news)\b/.test(text);

  // Special case: Indian English-language national news like India Today / WION / Times Now / Republic World -> India News
  const isIndianEnglishNews =
    /\b(india\s*today|wion|times\s*now|republic\s*tv|republic\s*world|cnn\s*news18|ndtv\s*24x7|mirror\s*now|et\s*now|cnbc\s*tv18|dd\s*india)\b/.test(
      text
    );
  if (isIndianEnglishNews) {
    return 'india-news';
  }

  // 4. Kids
  if (/\b(kids?|cartoon|pogo|nick|nickelodeon|sonic|hungama|disney|super\s*hungama|discovery\s*kids|sony\s*yay|gubbare|chintu|baby\s*tv|boomerang|cbeebies)\b/.test(text)) {
    return isExplicitEnglish && !isExplicitIndian ? 'english-doc-music' : 'india-kids';
  }

  // 5. Documentary & Infotainment
  if (/\b(doc|documentary|infotainment|discovery|nat\s*geo|national\s*geographic|history\s*tv|history\s*channel|animal\s*planet|tlc|sony\s*bbc\s*earth|bbc\s*earth|epic\s*tv|travel\s*xp|science|wildlife|investigation\s*discovery|smithsonian)\b/.test(text)) {
    return isExplicitEnglish && !isExplicitIndian ? 'english-doc-music' : 'india-documentary';
  }

  // 6. Sports (Indian Sports vs English Sports)
  if (/\b(sports?|cricket|ipl|willow|star\s*sports|sony\s*sports|sony\s*ten|sony\s*six|sports\s*18|dd\s*sports|ten\s*sports|eurosport|sky\s*sports|bt\s*sport|tnt\s*sports|espn|fox\s*sports|bein|dazn|football|f1|ufc|wwe|nba|nfl|golf|tennis)\b/.test(text)) {
    if (isExplicitEnglish && !/\b(star\s*sports|sony\s*sports|sony\s*ten|sports\s*18|dd\s*sports|cricket|ipl|willow|india|hindi)\b/.test(text)) {
      return 'english-sports';
    }
    return 'india-sports';
  }

  // 7. News (Indian News vs English News)
  if (/\b(news|samachar|aaj\s*tak|abp|ndtv|news18|india\s*tv|zee\s*news|dd\s*news|news\s*24|news\s*nation|republic|bharat\s*express|india\s*daily|khabar|cnbc\s*awaaz|bbc\s*world|cnn|al\s*jazeera|sky\s*news|dw\s*news|euronews|france\s*24|bloomberg|fox\s*news)\b/.test(text)) {
    if (isExplicitEnglish && !isExplicitIndian) {
      return 'english-news';
    }
    return 'india-news';
  }

  // 8. Movies (Indian Movies vs English Movies)
  if (/\b(movies?|cinema|films?|bollywood|hollywood|star\s*gold|sony\s*max|sony\s*wah|zee\s*cinema|zee\s*action|zee\s*classic|zee\s*bollywood|colors\s*cineplex|rishtey\s*cineplex|&pictures|and\s*pictures|&xplor|b4u\s*movies|b4u\s*kadak|goldmines|utv\s*movies|utv\s*action|manoranjan|dhamaal|maha\s*movie|hbo|star\s*movies|sony\s*pix|movies\s*now|mnx|mn\+|romedy|cinemax|paramount)\b/.test(text)) {
    if (isExplicitEnglish && !isExplicitIndian) {
      return 'english-movies';
    }
    return 'india-movies';
  }

  // 9. Music (Hindi Music vs English Music)
  if (/\b(music|songs?|gaane|9xm|9x\s*jalwa|mastiii|zoom|zing|mtv|showbox|b4u\s*music|yrf\s*music|etv\s*beats|e24|insync|vh1|clubbing\s*tv|deluxe\s*music|radio)\b/.test(text)) {
    if (isExplicitEnglish && !isExplicitIndian) {
      return 'english-doc-music';
    }
    return 'hindi-music';
  }

  // 10. Entertainment (India Entertainment vs English Entertainment)
  if (isExplicitEnglish && !isExplicitIndian) {
    return 'english-entertainment';
  }
  if (
    isExplicitIndian ||
    /\b(entertain|gec|drama|general|4k|uhd|fhd|hd|live\s*tv|star|sony|zee|colors|sab|set|dangal|shemaroo|&tv|dd\s*national|ishara|nazara|big\s*magic)\b/.test(
      text
    )
  ) {
    return 'india-entertainment';
  }

  return 'international';
}

export function getCanonicalCategoryMeta(categoryId: string): CanonicalIptvCategoryMeta {
  return (
    CATEGORY_META_MAP.get(categoryId) ?? {
      id: 'international',
      label: 'International',
      shortLabel: 'World',
      group: 'other',
      accent: '#64748b',
    }
  );
}

function getChannelQualityScore(ch: Pick<TvChannel, 'name' | 'hd'>): number {
  const n = (ch.name || '').toLowerCase();
  if (/\b(8k|4k|uhd|2160p?)\b/.test(n)) return 3;
  if (/\b(fhd|1080p?)\b/.test(n)) return 2;
  if (ch.hd || /\b(hd|720p?)\b/.test(n)) return 1;
  return 0;
}

/**
 * Sorts channels strictly in the user's canonical order:
 * India Entertainment (+ Pak Hindi Ent) -> India Movies -> India Sports -> India News ->
 * India Kids -> India Documentary -> Hindi Music -> English (Ent/Movies/Sports/News/Doc) ->
 * Regional (Bhojpuri -> Haryanvi -> Punjabi -> other Indian regional) -> Bhakti -> International.
 * Within each category, 4K / UHD channels appear first!
 */
export function sortChannelsByCanonicalOrder(channels: TvChannel[]): TvChannel[] {
  return channels
    .map((ch, originalIndex) => {
      const catId = classifyIptvChannelCategory(ch);
      const rank = CATEGORY_RANK_MAP.get(catId) ?? 999;
      const quality = getChannelQualityScore(ch);
      return { ch, rank, quality, originalIndex };
    })
    .sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      if (a.quality !== b.quality) return b.quality - a.quality;
      return a.originalIndex - b.originalIndex;
    })
    .map((entry) => entry.ch);
}

export interface OrderedIptvCategory {
  id: string;
  label: string;
  shortLabel: string;
  count: number;
  group: IptvCategoryGroup;
  accent: string;
}

/**
 * Extracts all populated canonical categories in exact canonical priority order
 * (India -> English -> Regional [Bhojpuri, Haryanvi, Punjabi, ...] -> Bhakti -> International).
 */
export function extractOrderedCategories(channels: TvChannel[]): OrderedIptvCategory[] {
  const counts = new Map<string, number>();
  for (const ch of channels) {
    const id = classifyIptvChannelCategory(ch);
    counts.set(id, (counts.get(id) || 0) + 1);
  }
  return CANONICAL_IPTV_CATEGORIES.filter((meta) => (counts.get(meta.id) || 0) > 0).map((meta) => ({
    ...meta,
    count: counts.get(meta.id) || 0,
  }));
}

export function extractChannelCategories(channels: TvChannel[], max = 24): string[] {
  const counts = new Map<string, number>();
  for (const ch of channels) {
    const cat = ch.category?.trim();
    if (!cat) continue;
    counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([name]) => name);
}

export interface IptvCatalogStats {
  total: number;
  visible: number;
  live: number;
  movies: number;
  series: number;
  adult: number;
}

/**
 * Computes exact Live TV, Movies, Series, and Adult (18+) channel counts for the Pro Settings Dashboard.
 */
export function computeIptvCatalogStats(
  channels: TvChannel[],
  parentalLocked = true
): IptvCatalogStats {
  let live = 0;
  let movies = 0;
  let series = 0;
  let adult = 0;
  const hasExplicitKinds = channels.some((c) => Boolean(c.mediaKind));

  for (const ch of channels) {
    const isAdult = isAdultIptvChannel(ch);
    if (isAdult) {
      adult += 1;
      if (parentalLocked) continue;
    }
    if (ch.mediaKind === 'series') {
      series += 1;
    } else if (
      ch.mediaKind === 'movie' ||
      (!hasExplicitKinds &&
        (ch.category.toLowerCase().includes('movie') ||
          ch.category.toLowerCase().includes('cinema')))
    ) {
      movies += 1;
    } else {
      live += 1;
    }
  }

  return {
    total: channels.length,
    visible: parentalLocked ? channels.length - adult : channels.length,
    live,
    movies,
    series,
    adult,
  };
}

export function filterIptvChannels(params: {
  allChannels: TvChannel[];
  section: IptvBrowseSection;
  query: string;
  favorites: string[];
  recents: string[];
  categoryFilter?: string;
  parentalLocked?: boolean;
}): TvChannel[] {
  const {
    allChannels,
    section,
    query,
    favorites,
    recents,
    categoryFilter,
    parentalLocked = true,
  } = params;
  const q = query.trim().toLowerCase();

  // Strictly hide all Adult / XXX / 18+ channels whenever Parental Control is locked
  const safeChannels = parentalLocked
    ? allChannels.filter((c) => !isAdultIptvChannel(c))
    : allChannels;
  const hasExplicitKinds = safeChannels.some((c) => Boolean(c.mediaKind));

  let list = safeChannels;
  if (section === 'FAV') {
    const favSet = new Set(favorites);
    list = safeChannels.filter((c) => favSet.has(c.id));
  } else if (section === 'RECENT') {
    const byId = new Map(safeChannels.map((c) => [c.id, c]));
    list = recents.map((id) => byId.get(id)).filter((c): c is TvChannel => Boolean(c));
  } else if (section === 'RADIO') {
    list = safeChannels.filter(
      (c) => c.category.toLowerCase().includes('music') || c.category.toLowerCase().includes('radio')
    );
  } else if (section === 'SERIES') {
    list = hasExplicitKinds
      ? safeChannels.filter((c) => c.mediaKind === 'series')
      : safeChannels.filter(
          (c) =>
            c.category.toLowerCase().includes('entertain') ||
            c.category.toLowerCase().includes('drama') ||
            c.category.toLowerCase().includes('series')
        );
  } else if (section === 'MOVIES') {
    if (hasExplicitKinds) {
      list = safeChannels.filter((c) => c.mediaKind === 'movie');
    } else {
      list = safeChannels.filter(
        (c) => c.category.toLowerCase().includes('movie') || c.category.toLowerCase().includes('cinema')
      );
      if (list.length === 0) list = safeChannels;
    }
  } else if (section === 'LIVE') {
    if (hasExplicitKinds) {
      list = safeChannels.filter((c) => c.mediaKind !== 'movie' && c.mediaKind !== 'series');
    }
  }

  if (categoryFilter && categoryFilter !== 'ALL') {
    const target = categoryFilter.toLowerCase();
    const isCanonicalId = CATEGORY_META_MAP.has(target);
    list = isCanonicalId
      ? list.filter((c) => classifyIptvChannelCategory(c) === target)
      : list.filter((c) => c.category.toLowerCase() === target);
  }

  if (q) {
    list = list.filter((c) => {
      const meta = getCanonicalCategoryMeta(classifyIptvChannelCategory(c));
      return (
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.language.toLowerCase().includes(q) ||
        c.nowPlaying.toLowerCase().includes(q) ||
        meta.label.toLowerCase().includes(q)
      );
    });
  }

  // Keep Recent order chronological; sort all other sections strictly India -> English -> Regional -> Bhakti -> World -> Adult (last!)
  return section === 'RECENT' ? list : sortChannelsByCanonicalOrder(list);
}

/**
 * Determines whether IPTV has any configured catalog or active account so reload/rehydration
 * never bounces a logged-in Xtream user back to the empty login screen.
 */
export function hasAnyIptvCatalog(params: {
  customChannelsCount: number;
  xtreamAccountsCount: number;
  hasXtreamMeta: boolean;
}): boolean {
  return (
    params.customChannelsCount > 0 ||
    params.xtreamAccountsCount > 0 ||
    params.hasXtreamMeta
  );
}

/**
 * Merges custom M3U / direct-link channels (without xtreamAccountId) seamlessly alongside
 * server-backed Xtream portal items so pasted M3U links never disappear when an Xtream account is active.
 */
export function mergeIptvBrowseChannels(params: {
  isXtreamServerBrowse: boolean;
  xtreamQueryItems: TvChannel[];
  localFilteredChannels: TvChannel[];
}): TvChannel[] {
  const { isXtreamServerBrowse, xtreamQueryItems, localFilteredChannels } = params;
  if (!isXtreamServerBrowse) {
    return localFilteredChannels;
  }
  const m3uAndCustom = localFilteredChannels.filter((c) => !c.xtreamAccountId);
  if (xtreamQueryItems.length === 0) {
    return m3uAndCustom;
  }
  if (m3uAndCustom.length === 0) {
    return xtreamQueryItems;
  }
  const seen = new Set<string>();
  const merged: TvChannel[] = [];
  for (const ch of [...m3uAndCustom, ...xtreamQueryItems]) {
    if (!seen.has(ch.id)) {
      seen.add(ch.id);
      merged.push(ch);
    }
  }
  return merged;
}

export type DrawerSectionTab =
  | 'CONTROLS'
  | 'IPTV'
  | 'YTTV'
  | 'RADIO'
  | 'OFFLINE'
  | 'JIOTV'
  | 'SOTT_MUSIC';

/**
 * Resolves the section-appropriate initial Menu tab so opening Menu in any mode
 * presents controls tailored to that section first.
 */
export function resolveMenuTabForMode(mode: string): DrawerSectionTab {
  switch (mode) {
    case 'IPTV':
    case 'STV':
      return 'IPTV';
    case 'YTTV':
      return 'YTTV';
    case 'RADIO':
      return 'RADIO';
    case 'JIOTV':
      return 'JIOTV';
    case 'SOTT':
    case 'SMUSIC':
      return 'SOTT_MUSIC';
    case 'OFFVIDEO':
    case 'OFFMUSIC':
      return 'OFFLINE';
    default:
      return 'CONTROLS';
  }
}
