import {
  classifyStreamUrlKind,
  getXtreamHlsFallbackUrl,
  getXtreamTsSiblingUrl,
  StreamUrlKind,
} from './iptvLogic';

export type ImPlayerActiveEngine =
  | 'iMPlayer HLS'
  | 'iMPlayer TS'
  | 'iMPlayer Native'
  | 'iMPlayer Remux'
  | 'iMPlayer Universal';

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
  /** True when the output container is Fragmented MP4 (VOD/MKV remux played via native <video>) */
  isMp4Remux?: boolean;
  /** True when this FFmpeg step should only run for HTTP-200 codec/media errors, never on dead 403/404 streams */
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
      // Anti-Freeze Balanced (default): snappy 5.5s manifest timeout + deep 26s anti-freeze buffer & 6x frag retry
      return {
        lowLatencyMode: false,
        maxBufferLength: 26,
        maxMaxBufferLength: 60,
        backBufferLength: 14,
        liveSyncDurationCount: 3,
        liveMaxLatencyDurationCount: 10,
        manifestLoadingTimeOut: 5500,
        fragLoadingTimeOut: 13000,
        manifestLoadingMaxRetry: 6,
        levelLoadingMaxRetry: 6,
        fragLoadingMaxRetry: 6,
      };
  }
}

export function getMpegtsBufferProfile(bufferMode: string): MpegtsLiveProfile {
  switch (bufferMode) {
    case 'Low Latency':
      return {
        enableWorker: true,
        enableStashBuffer: true,
        stashInitialSize: 192 * 1024, // 192 KB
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
        stashInitialSize: 256 * 1024, // 256 KB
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
        stashInitialSize: 640 * 1024, // 640 KB anti-freeze cushion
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
      // Anti-Freeze Balanced: 384 KB stash buffer eliminates live MPEG-TS micro-stutter
      return {
        enableWorker: true,
        enableStashBuffer: true,
        stashInitialSize: 384 * 1024, // 384 KB
        lazyLoad: false,
        liveBufferLatencyChasing: true,
        liveBufferLatencyMaxLatency: 7.5,
        liveBufferLatencyMinRemain: 2.0,
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: 22,
        autoCleanupMinBackwardDuration: 10,
      };
  }
}

export type StallRecoveryAction = 'none' | 'nudge' | 'reconnect' | 'failover';

/**
 * Mid-stream freeze detector: escalates smoothly from live-edge nudge -> stream reload -> engine/format failover
 * so no IPTV channel stays stuck spinning on a frozen frame.
 */
export function evaluateStallRecoveryAction(params: {
  stallSeconds: number;
  recoveryCount: number;
  isLive: boolean;
}): StallRecoveryAction {
  const threshold = params.isLive ? 4.2 : 6.0;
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

export function buildFfmpegRemuxUrl(opts: {
  rawUrl: string;
  mode: 'remux' | 'universal';
  out: 'ts' | 'mp4';
  uaKey: string;
  sid: string;
  zap: number;
}): string {
  return `/api/iptv/remux?url=${encodeURIComponent(opts.rawUrl)}&mode=${opts.mode}&out=${opts.out}&ua=${opts.uaKey}&sid=${opts.sid}&zap=${opts.zap}`;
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
}

/**
 * Builds an ultra-fast, deduplicated multi-engine failover plan for iMPlayer Pro:
 * - Public HTTPS HLS streams connect DIRECTLY to CDN edge FIRST (<250ms, zero proxy bottleneck!)
 *   and fall through to proxy-hls in <120ms if CORS is absent.
 * - HTTP Xtream / MPEG-TS streams connect straight to zero-zombie proxy-ts + HLS sibling.
 * - FFmpeg Audio-Fix (AC3/EAC3 -> AAC) & Universal (HEVC -> H.264) are triggered ONLY on live codec/MKV
 *   issues or explicit user choice — NEVER wasting 25+ seconds spawning FFmpeg on dead 403/404 links!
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
  } = opts;
  const detectedKind = opts.detectedKind ?? classifyStreamUrlKind(rawUrl);

  const list: ImPlayerAttemptSpec[] = [];
  const isHttp = /^http:\/\//i.test(rawUrl);
  const isHttps = /^https:\/\//i.test(rawUrl);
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
    if (!list.some((x) => x.engine === spec.engine && x.url === spec.url)) {
      list.push(spec);
    }
  };

  const addFfmpegRemux = (targetUrl: string, out: 'ts' | 'mp4' = 'ts', codecFallbackOnly = true) => {
    if (isNativeElectron || targetUrl.startsWith('/api/')) return;
    if (out === 'ts' && !mpegtsSupported) return;
    pushUnique({
      engine: 'iMPlayer Remux',
      transport: 'ffmpeg-remux',
      hostKey,
      url: buildFfmpegRemuxUrl({ rawUrl: targetUrl, mode: 'remux', out, uaKey, sid, zap }),
      isFallback,
      label: 'iMPlayer FFmpeg Audio Fix',
      uaKey,
      isMp4Remux: out === 'mp4',
      codecFallbackOnly,
    });
  };

  const addFfmpegUniversal = (targetUrl: string, out: 'ts' | 'mp4' = 'ts', codecFallbackOnly = true) => {
    if (isNativeElectron || targetUrl.startsWith('/api/')) return;
    if (out === 'ts' && !mpegtsSupported) return;
    pushUnique({
      engine: 'iMPlayer Universal',
      transport: 'ffmpeg-universal',
      hostKey,
      url: buildFfmpegRemuxUrl({ rawUrl: targetUrl, mode: 'universal', out, uaKey, sid, zap }),
      isFallback,
      label: 'iMPlayer FFmpeg Universal (H.264+AAC)',
      uaKey,
      isMp4Remux: out === 'mp4',
      codecFallbackOnly,
    });
  };

  // Same-origin local routes load directly without double-proxying
  if (rawUrl.startsWith('/api/')) {
    pushUnique({
      engine: hlsSupported ? 'iMPlayer HLS' : 'iMPlayer Native',
      transport: 'proxy-hls',
      hostKey: 'local-api',
      url: rawUrl,
      isFallback,
      label: 'iMPlayer Local Engine',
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
        engine: 'iMPlayer Native',
        transport: 'direct-vod',
        hostKey,
        url: rawUrl,
        isFallback,
        label: 'iMPlayer Direct VOD',
        uaKey,
      });
    }
    if (!isNativeElectron) {
      pushUnique({
        engine: 'iMPlayer Native',
        transport: 'proxy-vod',
        hostKey,
        url: proxyBin(rawUrl),
        isFallback,
        label: 'iMPlayer Proxy VOD',
        uaKey,
      });
      addFfmpegRemux(rawUrl, 'mp4', true);
      addFfmpegUniversal(rawUrl, 'mp4', true);
    }
    return list;
  }

  const tsTarget = tsSibling || rawUrl;

  const addTsPrimary = (ua = uaKey, label = 'iMPlayer TS Engine') => {
    if (!mpegtsSupported) return;
    if (isNativeElectron) {
      pushUnique({
        engine: 'iMPlayer TS',
        transport: 'direct-ts',
        hostKey,
        url: tsTarget,
        isFallback,
        label: 'iMPlayer Direct TS',
        uaKey: ua,
      });
    } else {
      pushUnique({
        engine: 'iMPlayer TS',
        transport: 'proxy-ts',
        hostKey,
        url: proxyBin(tsTarget, ua),
        isFallback,
        label,
        uaKey: ua,
      });
    }
  };

  const addHlsPrimary = (ua = uaKey, label = 'iMPlayer HLS Engine') => {
    if (hlsSupported) {
      if (isNativeElectron) {
        pushUnique({
          engine: 'iMPlayer HLS',
          transport: 'direct-hls',
          hostKey,
          url: hlsSibling,
          isFallback,
          label: 'iMPlayer Direct HLS',
          uaKey: ua,
        });
      } else {
        // DIRECT-CDN-FIRST for public HTTPS HLS streams (Akamai/CloudFront/etc. with CORS=*):
        // Streams straight from nearest edge in ~100ms at 100Mbps with ZERO proxy buffering!
        // If CORS is absent, browser fails in <120ms and falls right through to proxy-hls.
        const preferDirectFirst =
          isHttps &&
          !rawUrl.includes('/api/radio/') &&
          cachedTransport !== 'proxy-hls';

        if (preferDirectFirst) {
          pushUnique({
            engine: 'iMPlayer HLS',
            transport: 'direct-hls',
            hostKey,
            url: rawUrl,
            isFallback,
            label: 'iMPlayer Direct CDN',
            uaKey: ua,
          });
        }
        pushUnique({
          engine: 'iMPlayer HLS',
          transport: 'proxy-hls',
          hostKey,
          url: rawUrl.includes('/api/radio/hls') ? rawUrl : proxyHls(hlsSibling, ua),
          isFallback,
          label,
          uaKey: ua,
        });
        if (!preferDirectFirst && isHttps && !rawUrl.includes('/api/radio/')) {
          pushUnique({
            engine: 'iMPlayer HLS',
            transport: 'direct-hls',
            hostKey,
            url: rawUrl,
            isFallback,
            label: 'iMPlayer Direct CDN',
            uaKey: ua,
          });
        }
      }
    } else {
      pushUnique({
        engine: 'iMPlayer Native',
        transport: isHttp && !isNativeElectron ? 'proxy-hls' : 'direct-hls',
        hostKey,
        url: isHttp && !isNativeElectron ? proxyHls(hlsSibling, ua) : hlsSibling,
        isFallback,
        label: 'iMPlayer Native HLS',
        uaKey: ua,
      });
    }
  };

  if (forceUniversal) {
    addFfmpegUniversal(tsTarget, 'ts', false);
    addFfmpegRemux(tsTarget, 'ts', false);
    addHlsPrimary(uaKey, 'iMPlayer HLS Fallback');
    addTsPrimary(uaKey, 'iMPlayer TS Fallback');
    return list;
  }

  if (forceRemux) {
    addFfmpegRemux(tsTarget, 'ts', false);
    addFfmpegUniversal(tsTarget, 'ts', false);
    addTsPrimary(uaKey, 'iMPlayer TS Fallback');
    addHlsPrimary(uaKey, 'iMPlayer HLS Fallback');
    return list;
  }

  if (forceTs) {
    addTsPrimary(uaKey, 'iMPlayer TS Engine');
    addHlsPrimary(uaKey, 'iMPlayer HLS Fallback');
    if (!isNativeElectron) {
      addFfmpegRemux(tsTarget, 'ts', true);
      addFfmpegUniversal(tsTarget, 'ts', true);
    }
    return list;
  }

  if (forceHls) {
    addHlsPrimary(uaKey, 'iMPlayer HLS Engine');
    if (tsSibling) addTsPrimary(uaKey, 'iMPlayer TS Fallback');
    if (!isNativeElectron) {
      addFfmpegRemux(hlsSibling, 'ts', true);
      addFfmpegUniversal(hlsSibling, 'ts', true);
    }
    return list;
  }

  // Smart Auto ordering: respect winning cached host transport OR detected kind,
  // pair cross-format Xtream sibling, and keep FFmpeg Remux/Universal ready for HTTP-200 codec errors!
  const preferTsFirst =
    detectedKind === 'mpegts' ||
    cachedTransport === 'proxy-ts' ||
    cachedTransport === 'direct-ts';

  const preferRemuxFirst = cachedTransport === 'ffmpeg-remux';
  const preferUniversalFirst = cachedTransport === 'ffmpeg-universal';

  if (preferUniversalFirst && !isNativeElectron) {
    addFfmpegUniversal(tsTarget, 'ts', false);
    addFfmpegRemux(tsTarget, 'ts', false);
    addHlsPrimary(uaKey, 'iMPlayer HLS Fallback');
    addTsPrimary(uaKey, 'iMPlayer TS Fallback');
    return list;
  }

  if (preferRemuxFirst && !isNativeElectron) {
    addFfmpegRemux(tsTarget, 'ts', false);
    addHlsPrimary(uaKey, 'iMPlayer HLS Sibling');
    addTsPrimary(uaKey, 'iMPlayer TS Sibling');
    addFfmpegUniversal(tsTarget, 'ts', true);
    return list;
  }

  if (preferTsFirst) {
    addTsPrimary(uaKey, 'iMPlayer TS Engine');
    addHlsPrimary(uaKey, 'iMPlayer HLS Sibling');
    if (!isNativeElectron) {
      addTsPrimary(altUa, 'iMPlayer TS Alt-ID');
      addFfmpegRemux(tsTarget, 'ts', true);
      addFfmpegUniversal(tsTarget, 'ts', true);
    }
  } else {
    addHlsPrimary(uaKey, 'iMPlayer HLS Engine');
    // Only add TS sibling when URL actually has an Xtream TS sibling or is an HTTP/unknown live stream
    if (tsSibling || detectedKind === 'unknown' || isHttp) {
      addTsPrimary(uaKey, 'iMPlayer TS Sibling');
    }
    if (!isNativeElectron) {
      addFfmpegRemux(rawUrl, 'ts', true);
      addFfmpegUniversal(rawUrl, 'ts', true);
    }
  }

  return list;
}
