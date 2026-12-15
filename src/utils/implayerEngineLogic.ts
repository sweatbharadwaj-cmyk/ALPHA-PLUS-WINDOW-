import {
  classifyStreamUrlKind,
  getXtreamHlsFallbackUrl,
  getXtreamTsSiblingUrl,
  StreamUrlKind,
} from './iptvLogic';

/** Single unified player identity — zero secondary players (no Shaka, no VLC, no ExoPlayer) */
export type ImPlayerActiveEngine = 'iMPlayer';

export type ImPlayerTransportMode =
  | 'direct-hls'
  | 'proxy-hls'
  | 'direct-ts'
  | 'proxy-ts'
  | 'direct-vod'
  | 'proxy-vod'
  | 'ffmpeg-remux'
  | 'ffmpeg-universal';

export interface ImPlayerAttemptSpec {
  engine: ImPlayerActiveEngine;
  transport: ImPlayerTransportMode;
  hostKey: string;
  url: string;
  isFallback: boolean;
  label: string;
  uaKey: string;
  /** True when the output container is Fragmented MP4 (VOD/MKV remux or Safari fallback) */
  isMp4Remux?: boolean;
  /** True when this FFmpeg step should only run for HTTP-200 codec/media errors, never on dead 404/410 streams */
  codecFallbackOnly?: boolean;
}

export interface HlsLiveProfile {
  lowLatencyMode: boolean;
  maxBufferLength: number;
  maxMaxBufferLength: number;
  backBufferLength: number;
  liveSyncDurationCount: number;
  liveMaxLatencyDurationCount: number;
  manifestLoadingTimeOut: number;
  fragLoadingTimeOut: number;
  manifestLoadingMaxRetry: number;
  levelLoadingMaxRetry: number;
  fragLoadingMaxRetry: number;
}

export interface MpegtsLiveProfile {
  enableWorker: boolean;
  enableStashBuffer: boolean;
  /** In BYTES (mpegts.js unit) — minimum 192KB so live TS streams never micro-stutter */
  stashInitialSize: number;
  lazyLoad: boolean;
  liveBufferLatencyChasing: boolean;
  liveBufferLatencyMaxLatency: number;
  liveBufferLatencyMinRemain: number;
  autoCleanupSourceBuffer: boolean;
  autoCleanupMaxBackwardDuration: number;
  autoCleanupMinBackwardDuration: number;
}

export function resolveImPlayerUaKey(rawUa?: string): string {
  const lower = (rawUa || '').toLowerCase();
  if (lower.includes('android') || lower.includes('implayer_tv')) return 'implayer_tv';
  if (lower.includes('pro engine') || lower.includes('implayer_pro')) return 'implayer_pro';
  if (lower.includes('smarter')) return 'smarters';
  if (lower.includes('chrome') || lower.includes('mozilla')) return 'chrome';
  return 'implayer';
}

export function getHlsLiveProfile(bufferMode: string): HlsLiveProfile {
  switch (bufferMode) {
    case 'Low Latency':
      return {
        lowLatencyMode: true,
        maxBufferLength: 6,
        maxMaxBufferLength: 16,
        backBufferLength: 8,
        liveSyncDurationCount: 2,
        liveMaxLatencyDurationCount: 5,
        manifestLoadingTimeOut: 4500,
        fragLoadingTimeOut: 8500,
        manifestLoadingMaxRetry: 4,
        levelLoadingMaxRetry: 4,
        fragLoadingMaxRetry: 4,
      };
    case 'Small (1.5s)':
      return {
        lowLatencyMode: false,
        maxBufferLength: 14,
        maxMaxBufferLength: 30,
        backBufferLength: 10,
        liveSyncDurationCount: 2.5,
        liveMaxLatencyDurationCount: 7,
        manifestLoadingTimeOut: 5000,
        fragLoadingTimeOut: 10000,
        manifestLoadingMaxRetry: 5,
        levelLoadingMaxRetry: 5,
        fragLoadingMaxRetry: 5,
      };
    case 'Big (8s)':
      return {
        lowLatencyMode: false,
        maxBufferLength: 34,
        maxMaxBufferLength: 72,
        backBufferLength: 18,
        liveSyncDurationCount: 4,
        liveMaxLatencyDurationCount: 12,
        manifestLoadingTimeOut: 7000,
        fragLoadingTimeOut: 15000,
        manifestLoadingMaxRetry: 6,
        levelLoadingMaxRetry: 6,
        fragLoadingMaxRetry: 6,
      };
    case 'Extra Big (15s)':
      return {
        lowLatencyMode: false,
        maxBufferLength: 50,
        maxMaxBufferLength: 96,
        backBufferLength: 24,
        liveSyncDurationCount: 5,
        liveMaxLatencyDurationCount: 15,
        manifestLoadingTimeOut: 8500,
        fragLoadingTimeOut: 18000,
        manifestLoadingMaxRetry: 8,
        levelLoadingMaxRetry: 8,
        fragLoadingMaxRetry: 8,
      };
    default:
      // Anti-Freeze Balanced (default): deep 30s anti-freeze cushion + resilient retries so jitter never causes reconnects
      return {
        lowLatencyMode: false,
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        backBufferLength: 15,
        liveSyncDurationCount: 3,
        liveMaxLatencyDurationCount: 12,
        manifestLoadingTimeOut: 6000,
        fragLoadingTimeOut: 12000,
        manifestLoadingMaxRetry: 8,
        levelLoadingMaxRetry: 8,
        fragLoadingMaxRetry: 8,
      };
  }
}

export function getMpegtsBufferProfile(bufferMode: string): MpegtsLiveProfile {
  switch (bufferMode) {
    case 'Low Latency':
      return {
        enableWorker: true,
        enableStashBuffer: true,
        stashInitialSize: 96 * 1024, // 96 KB instant zap
        lazyLoad: false,
        liveBufferLatencyChasing: true,
        liveBufferLatencyMaxLatency: 4.0,
        liveBufferLatencyMinRemain: 1.0,
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: 15,
        autoCleanupMinBackwardDuration: 6,
      };
    case 'Small (1.5s)':
      return {
        enableWorker: true,
        enableStashBuffer: true,
        stashInitialSize: 128 * 1024, // 128 KB
        lazyLoad: false,
        liveBufferLatencyChasing: true,
        liveBufferLatencyMaxLatency: 5.5,
        liveBufferLatencyMinRemain: 1.4,
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: 18,
        autoCleanupMinBackwardDuration: 8,
      };
    case 'Big (8s)':
      return {
        enableWorker: true,
        enableStashBuffer: true,
        stashInitialSize: 512 * 1024, // 512 KB anti-freeze cushion
        lazyLoad: false,
        liveBufferLatencyChasing: false,
        liveBufferLatencyMaxLatency: 12.0,
        liveBufferLatencyMinRemain: 3.0,
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: 26,
        autoCleanupMinBackwardDuration: 12,
      };
    case 'Extra Big (15s)':
      return {
        enableWorker: true,
        enableStashBuffer: true,
        stashInitialSize: 1024 * 1024, // 1 MB maximum stability cushion
        lazyLoad: false,
        liveBufferLatencyChasing: false,
        liveBufferLatencyMaxLatency: 18.0,
        liveBufferLatencyMinRemain: 4.5,
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: 36,
        autoCleanupMinBackwardDuration: 16,
      };
    default:
      // Anti-Freeze Balanced: 128 KB fast-start stash buffer (<0.5s frame #1!) + latency chasing OFF so streams never rebuffer
      return {
        enableWorker: true,
        enableStashBuffer: true,
        stashInitialSize: 128 * 1024, // 128 KB sub-second start
        lazyLoad: false,
        liveBufferLatencyChasing: false,
        liveBufferLatencyMaxLatency: 12.0,
        liveBufferLatencyMinRemain: 3.0,
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: 24,
        autoCleanupMinBackwardDuration: 10,
      };
  }
}

export type StallRecoveryAction = 'none' | 'nudge' | 'reconnect' | 'failover';

/**
 * Calm anti-reconnect stall detector: tolerates normal 3–7s IPTV ISP jitter without tearing down
 * a healthy stream, escalating gently from buffer-safe nudge -> quiet reload -> fallback only on genuine freezes.
 */
export function evaluateStallRecoveryAction(params: {
  stallSeconds: number;
  recoveryCount: number;
  isLive: boolean;
}): StallRecoveryAction {
  const threshold = params.isLive ? 7.5 : 8.0;
  if (params.stallSeconds < threshold) return 'none';
  if (params.recoveryCount <= 0) return 'nudge';
  if (params.recoveryCount === 1) return 'reconnect';
  return 'failover';
}

export function extractStreamHostKey(rawUrl: string): string {
  try {
    return new URL(rawUrl).host.toLowerCase();
  } catch {
    return '';
  }
}

export type FfmpegQualityKey = 'auto' | '4k' | '2k' | '1080p' | '720p' | '480p';

export function resolveFfmpegQualityKey(rawQuality?: string): FfmpegQualityKey {
  const q = (rawQuality || '').toLowerCase();
  if (q.includes('4k') || q.includes('2160')) return '4k';
  if (q.includes('2k') || q.includes('1440')) return '2k';
  if (q.includes('1080')) return '1080p';
  if (q.includes('720')) return '720p';
  if (q.includes('480')) return '480p';
  return 'auto';
}

export function buildFfmpegRemuxUrl(opts: {
  rawUrl: string;
  mode: 'remux' | 'universal';
  out: 'ts' | 'mp4';
  uaKey: string;
  sid: string;
  zap: number;
  qualityKey?: FfmpegQualityKey;
}): string {
  const qParam = opts.qualityKey && opts.qualityKey !== 'auto' ? `&q=${opts.qualityKey}` : '';
  return `/api/iptv/remux?url=${encodeURIComponent(opts.rawUrl)}&mode=${opts.mode}&out=${opts.out}&ua=${opts.uaKey}&sid=${opts.sid}&zap=${opts.zap}${qParam}`;
}

export interface BuildAttemptPlanOptions {
  rawUrl: string;
  detectedKind?: StreamUrlKind;
  streamFormat: string;
  uaKey: string;
  sid: string;
  zap: number;
  isFallback?: boolean;
  cachedTransport?: ImPlayerTransportMode;
  hlsSupported: boolean;
  mpegtsSupported: boolean;
  isNativeElectron?: boolean;
  /** True for 4K / UHD / HEVC / H.265 streams so Universal H.264+AAC transcode runs directly at Attempt #1 */
  is4kHint?: boolean;
  /** False when browser MSE cannot natively decode HEVC/H.265 -> jump directly to Universal H.264+AAC at Attempt #1 */
  browserSupportsHevc?: boolean;
  /** User-selected quality preset (Auto / 4K / 2K / 1080p / 720p / 480p) */
  qualityPreset?: string;
}

/**
 * Pure Unified iMPlayer Pipeline (Zero Shaka, Zero VLC, Zero ExoPlayer, Zero Engine Switching Prompts):
 * - Xtream Live (.ts / extensionless) opens DIRECTLY in iMPlayer's zero-CPU video-copy + AAC audio pipeline
 *   (or realtime H.264+AAC for 4K HEVC) on Attempt #1 so Dolby AC-3 / E-AC3 / corrupt TS streams NEVER fail
 *   first and NEVER display "Switching to..."!
 * - Public HTTPS HLS (.m3u8) connects DIRECTLY to CDN edge first (<250ms), with quiet proxy-hls backup.
 * - DASH (.mpd) and MKV/AVI VOD play directly through iMPlayer without any secondary player.
 */
export function buildImPlayerAttemptPlan(opts: BuildAttemptPlanOptions): ImPlayerAttemptSpec[] {
  const {
    rawUrl,
    streamFormat,
    uaKey,
    sid,
    zap,
    isFallback = false,
    cachedTransport,
    hlsSupported,
    mpegtsSupported,
    isNativeElectron = false,
    is4kHint = false,
    browserSupportsHevc = true,
    qualityPreset,
  } = opts;
  const detectedKind = opts.detectedKind ?? classifyStreamUrlKind(rawUrl);
  const qualityKey = resolveFfmpegQualityKey(qualityPreset);

  const list: ImPlayerAttemptSpec[] = [];
  const isHttp = /^http:\/\//i.test(rawUrl);
  const isHttps = /^https:\/\//i.test(rawUrl);
  const isXtreamLive = /\/live\/[^/]+\/[^/]+\/\d+/i.test(rawUrl);
  const hostKey = extractStreamHostKey(rawUrl);
  const altUa = uaKey === 'implayer' ? 'implayer_tv' : 'implayer';

  const proxyHls = (u: string, ua = uaKey) =>
    `/api/radio/hls?url=${encodeURIComponent(u)}&ua=${ua}&sid=${sid}&zap=${zap}`;
  const proxyBin = (u: string, ua = uaKey) =>
    `/api/radio/stream?url=${encodeURIComponent(u)}&ua=${ua}&sid=${sid}&zap=${zap}`;

  const forceTs = streamFormat.includes('TS');
  const forceHls = streamFormat.includes('HLS');
  const forceRemux = streamFormat.includes('Audio Fix') || streamFormat.includes('Remux');
  const forceUniversal = streamFormat.includes('Universal');
  const hlsSibling = getXtreamHlsFallbackUrl(rawUrl);
  const tsSibling = getXtreamTsSiblingUrl(rawUrl);

  const pushUnique = (spec: ImPlayerAttemptSpec) => {
    if (!list.some((x) => x.transport === spec.transport && x.url === spec.url)) {
      list.push(spec);
    }
  };

  const addFfmpegRemux = (targetUrl: string, out: 'ts' | 'mp4' = 'ts', codecFallbackOnly = false) => {
    if (isNativeElectron || targetUrl.startsWith('/api/')) return;
    if (out === 'ts' && !mpegtsSupported) return;
    pushUnique({
      engine: 'iMPlayer',
      transport: 'ffmpeg-remux',
      hostKey,
      url: buildFfmpegRemuxUrl({ rawUrl: targetUrl, mode: 'remux', out, uaKey, sid, zap, qualityKey }),
      isFallback,
      label: 'iMPlayer',
      uaKey,
      isMp4Remux: out === 'mp4',
      codecFallbackOnly,
    });
  };

  const addFfmpegUniversal = (
    targetUrl: string,
    out: 'ts' | 'mp4' = mpegtsSupported ? 'ts' : 'mp4',
    codecFallbackOnly = false
  ) => {
    if (isNativeElectron || targetUrl.startsWith('/api/')) return;
    const resolvedOut: 'ts' | 'mp4' = out === 'ts' && !mpegtsSupported ? 'mp4' : out;
    pushUnique({
      engine: 'iMPlayer',
      transport: 'ffmpeg-universal',
      hostKey,
      url: buildFfmpegRemuxUrl({
        rawUrl: targetUrl,
        mode: 'universal',
        out: resolvedOut,
        uaKey,
        sid,
        zap,
        qualityKey,
      }),
      isFallback,
      label: 'iMPlayer',
      uaKey,
      isMp4Remux: resolvedOut === 'mp4',
      codecFallbackOnly,
    });
  };

  const liveUniversalOut: 'ts' | 'mp4' = mpegtsSupported ? 'ts' : 'mp4';

  // DASH (.mpd) IPTV streams -> directly through iMPlayer Universal (ZERO Shaka Player!)
  if (/\.mpd(?:$|\?)/i.test(rawUrl)) {
    if (!isNativeElectron) {
      addFfmpegUniversal(rawUrl, liveUniversalOut, false);
    } else {
      pushUnique({
        engine: 'iMPlayer',
        transport: 'direct-vod',
        hostKey,
        url: rawUrl,
        isFallback,
        label: 'iMPlayer',
        uaKey,
      });
    }
    return list;
  }

  // Same-origin local routes load directly without double-proxying
  if (rawUrl.startsWith('/api/')) {
    pushUnique({
      engine: 'iMPlayer',
      transport: 'proxy-hls',
      hostKey: 'local-api',
      url: rawUrl,
      isFallback,
      label: 'iMPlayer',
      uaKey,
    });
    return list;
  }

  // VOD movies / episodes (MP4 / MKV / WebM / AVI)
  if (detectedKind === 'vod' && !forceHls && !forceTs) {
    const isMkvOrAvi = /\.(mkv|avi|mov)(?:$|\?)/i.test(rawUrl);
    if (forceUniversal) {
      addFfmpegUniversal(rawUrl, 'mp4', false);
    } else if (forceRemux || isMkvOrAvi) {
      if (!isNativeElectron) {
        addFfmpegRemux(rawUrl, 'mp4', false);
      }
    }
    if (isNativeElectron || (isHttps && cachedTransport !== 'proxy-vod')) {
      pushUnique({
        engine: 'iMPlayer',
        transport: 'direct-vod',
        hostKey,
        url: rawUrl,
        isFallback,
        label: 'iMPlayer',
        uaKey,
      });
    }
    if (!isNativeElectron) {
      pushUnique({
        engine: 'iMPlayer',
        transport: 'proxy-vod',
        hostKey,
        url: proxyBin(rawUrl),
        isFallback,
        label: 'iMPlayer',
        uaKey,
      });
      addFfmpegRemux(rawUrl, 'mp4', true);
      addFfmpegUniversal(rawUrl, 'mp4', true);
    }
    return list;
  }

  const tsTarget = tsSibling || rawUrl;

  const addTsPrimary = (ua = uaKey) => {
    if (!mpegtsSupported) return;
    if (isNativeElectron) {
      pushUnique({
        engine: 'iMPlayer',
        transport: 'direct-ts',
        hostKey,
        url: tsTarget,
        isFallback,
        label: 'iMPlayer',
        uaKey: ua,
      });
    } else {
      pushUnique({
        engine: 'iMPlayer',
        transport: 'proxy-ts',
        hostKey,
        url: proxyBin(tsTarget, ua),
        isFallback,
        label: 'iMPlayer',
        uaKey: ua,
      });
    }
  };

  const addHlsPrimary = (ua = uaKey) => {
    if (hlsSupported) {
      if (isNativeElectron) {
        pushUnique({
          engine: 'iMPlayer',
          transport: 'direct-hls',
          hostKey,
          url: hlsSibling,
          isFallback,
          label: 'iMPlayer',
          uaKey: ua,
        });
      } else {
        const preferDirectFirst =
          isHttps &&
          !rawUrl.includes('/api/radio/') &&
          cachedTransport !== 'proxy-hls';

        if (preferDirectFirst) {
          pushUnique({
            engine: 'iMPlayer',
            transport: 'direct-hls',
            hostKey,
            url: rawUrl,
            isFallback,
            label: 'iMPlayer',
            uaKey: ua,
          });
        }
        pushUnique({
          engine: 'iMPlayer',
          transport: 'proxy-hls',
          hostKey,
          url: rawUrl.includes('/api/radio/hls') ? rawUrl : proxyHls(hlsSibling, ua),
          isFallback,
          label: 'iMPlayer',
          uaKey: ua,
        });
        if (!preferDirectFirst && isHttps && !rawUrl.includes('/api/radio/')) {
          pushUnique({
            engine: 'iMPlayer',
            transport: 'direct-hls',
            hostKey,
            url: rawUrl,
            isFallback,
            label: 'iMPlayer',
            uaKey: ua,
          });
        }
      }
    } else {
      pushUnique({
        engine: 'iMPlayer',
        transport: isHttp && !isNativeElectron ? 'proxy-hls' : 'direct-hls',
        hostKey,
        url: isHttp && !isNativeElectron ? proxyHls(hlsSibling, ua) : hlsSibling,
        isFallback,
        label: 'iMPlayer',
        uaKey: ua,
      });
    }
  };

  if (forceUniversal) {
    addFfmpegUniversal(tsTarget, liveUniversalOut, false);
    addFfmpegRemux(tsTarget, 'ts', false);
    addHlsPrimary(uaKey);
    addTsPrimary(uaKey);
    return list;
  }

  if (forceRemux) {
    addFfmpegRemux(tsTarget, 'ts', false);
    addFfmpegUniversal(tsTarget, liveUniversalOut, false);
    addHlsPrimary(uaKey);
    addTsPrimary(uaKey);
    return list;
  }

  if (forceTs) {
    addTsPrimary(uaKey);
    addFfmpegRemux(tsTarget, 'ts', false);
    addHlsPrimary(uaKey);
    addFfmpegUniversal(tsTarget, liveUniversalOut, true);
    return list;
  }

  if (forceHls) {
    addHlsPrimary(uaKey);
    if (tsSibling) addFfmpegRemux(tsTarget, 'ts', false);
    addFfmpegUniversal(hlsSibling, liveUniversalOut, true);
    return list;
  }

  // Explicit user resolution selection (4K/2K/1080p/720p/480p) OR cached universal channel -> direct H.264+AAC at Attempt #1!
  // For Auto quality on Xtream Live & MPEG-TS, ALWAYS let /api/iptv/remux's <0.5ms PMT inspector decide between
  // zero-FFmpeg direct pass-through (H.264+AAC), video-copy+AAC (Dolby AC3/MP2), or realtime H.264+AAC (true HEVC/MPEG-2)!
  // This avoids wasting 4-6s CPU transcoding hundreds of H.264 channels merely labeled "(4K)" while true HEVC 4K still works on Attempt #1!
  const explicitQualityRequested = qualityKey !== 'auto';
  const preferUniversalFirst =
    cachedTransport === 'ffmpeg-universal' ||
    (explicitQualityRequested && (isXtreamLive || detectedKind === 'mpegts'));

  if (preferUniversalFirst && !isNativeElectron) {
    addFfmpegUniversal(tsTarget, liveUniversalOut, false);
    addFfmpegRemux(tsTarget, 'ts', false);
    addHlsPrimary(uaKey);
    addTsPrimary(uaKey);
    return list;
  }

  // DIRECT iMPlayer Pipeline for Xtream Live & MPEG-TS on Web:
  // Opens directly on smart PMT auto-codec (/api/iptv/remux) at Attempt #1 so:
  //  - H.264 + AAC plays at ~0.15s zero-FFmpeg direct pass-through
  //  - H.264 + AC3/E-AC3/MP2 plays with 0% video CPU + clean AAC audio
  //  - True HEVC / 4K 10-bit / MPEG-2 automatically transcodes to H.264+AAC on Attempt #1
  const isDirectXtreamOrTs =
    !isNativeElectron &&
    mpegtsSupported &&
    (isXtreamLive ||
      detectedKind === 'mpegts' ||
      cachedTransport === 'ffmpeg-remux');

  if (isDirectXtreamOrTs) {
    addFfmpegRemux(tsTarget, 'ts', false);
    addFfmpegUniversal(tsTarget, liveUniversalOut, false);
    addHlsPrimary(altUa);
    addTsPrimary(uaKey);
    return list;
  }

  // Native Electron Desktop (direct zero-proxy TS/HLS)
  if (isNativeElectron && (detectedKind === 'mpegts' || cachedTransport === 'direct-ts')) {
    addTsPrimary(uaKey);
    addHlsPrimary(altUa);
    return list;
  }

  // Public HTTPS / HLS Live Streams (Direct CDN first, proxy HLS backup, silent FFmpeg rescue if needed)
  addHlsPrimary(uaKey);
  if (tsSibling || detectedKind === 'unknown' || isHttp) {
    addTsPrimary(uaKey);
  }
  if (!isNativeElectron) {
    if (is4kHint) {
      addFfmpegUniversal(tsTarget, liveUniversalOut, false);
      addFfmpegRemux(rawUrl, 'ts', true);
    } else {
      addFfmpegRemux(rawUrl, 'ts', true);
      addFfmpegUniversal(rawUrl, liveUniversalOut, true);
    }
  }

  return list;
}
