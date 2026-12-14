import {
  classifyStreamUrlKind,
  getXtreamHlsFallbackUrl,
  getXtreamTsSiblingUrl,
  StreamUrlKind,
} from './iptvLogic';

export type ImPlayerActiveEngine = 'iMPlayer HLS' | 'iMPlayer TS' | 'iMPlayer Native';

export type ImPlayerTransportMode =
  | 'direct-hls'
  | 'proxy-hls'
  | 'direct-ts'
  | 'proxy-ts'
  | 'direct-vod'
  | 'proxy-vod';

export interface ImPlayerAttemptSpec {
  engine: ImPlayerActiveEngine;
  transport: ImPlayerTransportMode;
  hostKey: string;
  url: string;
  isFallback: boolean;
  label: string;
  uaKey: string;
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
}

export interface MpegtsLiveProfile {
  enableWorker: boolean;
  enableStashBuffer: boolean;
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
        maxMaxBufferLength: 14,
        backBufferLength: 6,
        liveSyncDurationCount: 1.5,
        liveMaxLatencyDurationCount: 4,
        manifestLoadingTimeOut: 6500,
        fragLoadingTimeOut: 8500,
      };
    case 'Small (1.5s)':
      return {
        lowLatencyMode: false,
        maxBufferLength: 8,
        maxMaxBufferLength: 18,
        backBufferLength: 8,
        liveSyncDurationCount: 2,
        liveMaxLatencyDurationCount: 5,
        manifestLoadingTimeOut: 7500,
        fragLoadingTimeOut: 9500,
      };
    case 'Big (8s)':
      return {
        lowLatencyMode: false,
        maxBufferLength: 22,
        maxMaxBufferLength: 45,
        backBufferLength: 14,
        liveSyncDurationCount: 3,
        liveMaxLatencyDurationCount: 8,
        manifestLoadingTimeOut: 9500,
        fragLoadingTimeOut: 12500,
      };
    case 'Extra Big (15s)':
      return {
        lowLatencyMode: false,
        maxBufferLength: 36,
        maxMaxBufferLength: 70,
        backBufferLength: 20,
        liveSyncDurationCount: 4,
        liveMaxLatencyDurationCount: 12,
        manifestLoadingTimeOut: 11000,
        fragLoadingTimeOut: 15000,
      };
    default:
      return {
        lowLatencyMode: false,
        maxBufferLength: 12,
        maxMaxBufferLength: 26,
        backBufferLength: 10,
        liveSyncDurationCount: 2.2,
        liveMaxLatencyDurationCount: 6,
        manifestLoadingTimeOut: 8000,
        fragLoadingTimeOut: 10500,
      };
  }
}

export function getMpegtsBufferProfile(bufferMode: string): MpegtsLiveProfile {
  switch (bufferMode) {
    case 'Low Latency':
      return {
        enableWorker: true,
        enableStashBuffer: true,
        stashInitialSize: 160,
        lazyLoad: false,
        liveBufferLatencyChasing: true,
        liveBufferLatencyMaxLatency: 3.5,
        liveBufferLatencyMinRemain: 0.8,
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: 12,
        autoCleanupMinBackwardDuration: 6,
      };
    case 'Small (1.5s)':
      return {
        enableWorker: true,
        enableStashBuffer: true,
        stashInitialSize: 256,
        lazyLoad: false,
        liveBufferLatencyChasing: true,
        liveBufferLatencyMaxLatency: 4.5,
        liveBufferLatencyMinRemain: 1.0,
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: 14,
        autoCleanupMinBackwardDuration: 7,
      };
    case 'Big (8s)':
      return {
        enableWorker: true,
        enableStashBuffer: true,
        stashInitialSize: 512,
        lazyLoad: false,
        liveBufferLatencyChasing: false,
        liveBufferLatencyMaxLatency: 10.0,
        liveBufferLatencyMinRemain: 2.5,
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: 22,
        autoCleanupMinBackwardDuration: 10,
      };
    case 'Extra Big (15s)':
      return {
        enableWorker: true,
        enableStashBuffer: true,
        stashInitialSize: 768,
        lazyLoad: false,
        liveBufferLatencyChasing: false,
        liveBufferLatencyMaxLatency: 16.0,
        liveBufferLatencyMinRemain: 4.0,
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: 30,
        autoCleanupMinBackwardDuration: 14,
      };
    default:
      return {
        enableWorker: true,
        enableStashBuffer: true,
        stashInitialSize: 320,
        lazyLoad: false,
        liveBufferLatencyChasing: true,
        liveBufferLatencyMaxLatency: 5.0,
        liveBufferLatencyMinRemain: 1.2,
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: 16,
        autoCleanupMinBackwardDuration: 8,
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
 * Builds an ordered, deduplicated multi-engine failover plan for iMPlayer Pro.
 * Automatically pairs HLS (.m3u8) + raw MPEG-TS (.ts) + direct Electron streaming + alternate iMPlayer UA
 * so Xtream Codes & M3U channels connect on the first try and never stay dead on format mismatch.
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
  const hlsSibling = getXtreamHlsFallbackUrl(rawUrl);
  const tsSibling = getXtreamTsSiblingUrl(rawUrl);

  const pushUnique = (spec: ImPlayerAttemptSpec) => {
    if (!list.some((x) => x.engine === spec.engine && x.url === spec.url)) {
      list.push(spec);
    }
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

  // VOD movies / episodes (MP4 / MKV / WebM)
  if (detectedKind === 'vod' && !forceHls) {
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
        pushUnique({
          engine: 'iMPlayer HLS',
          transport: 'proxy-hls',
          hostKey,
          url: rawUrl.includes('/api/radio/hls') ? rawUrl : proxyHls(hlsSibling, ua),
          isFallback,
          label,
          uaKey: ua,
        });
        if (isHttps && !rawUrl.includes('/api/radio/')) {
          pushUnique({
            engine: 'iMPlayer HLS',
            transport: 'direct-hls',
            hostKey,
            url: rawUrl,
            isFallback,
            label: 'iMPlayer Direct HLS',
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

  if (forceTs) {
    addTsPrimary(uaKey, 'iMPlayer TS Engine');
    addHlsPrimary(uaKey, 'iMPlayer HLS Fallback');
    if (!isNativeElectron) addTsPrimary(altUa, 'iMPlayer TS Alt-ID');
    return list;
  }

  if (forceHls) {
    addHlsPrimary(uaKey, 'iMPlayer HLS Engine');
    addTsPrimary(uaKey, 'iMPlayer TS Fallback');
    if (!isNativeElectron) addHlsPrimary(altUa, 'iMPlayer HLS Alt-ID');
    return list;
  }

  // Smart Auto ordering: respect winning cached host transport OR detected kind, then always pair cross-format fallback!
  const preferTsFirst =
    detectedKind === 'mpegts' ||
    cachedTransport === 'proxy-ts' ||
    cachedTransport === 'direct-ts';

  if (preferTsFirst) {
    addTsPrimary(uaKey, 'iMPlayer TS Engine');
    addHlsPrimary(uaKey, 'iMPlayer HLS Sibling');
    if (!isNativeElectron) addTsPrimary(altUa, 'iMPlayer TS Alt-ID');
  } else {
    addHlsPrimary(uaKey, 'iMPlayer HLS Engine');
    if (tsSibling || detectedKind === 'unknown' || isHttp) {
      addTsPrimary(uaKey, 'iMPlayer TS Sibling');
    }
    if (!isNativeElectron) addHlsPrimary(altUa, 'iMPlayer HLS Alt-ID');
  }

  return list;
}
