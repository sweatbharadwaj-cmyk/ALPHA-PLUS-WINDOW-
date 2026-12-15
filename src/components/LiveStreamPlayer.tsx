import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import mpegts from 'mpegts.js';
import {
  Activity,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Cpu,
  Expand,
  Grid2x2,
  Headphones,
  Heart,
  History,
  Layers,
  Loader2,
  Lock,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Subtitles,
  Sun,
  Tv,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  setBackgroundKeepAlive,
  setScreenWakeLock,
  syncLockScreenMediaSession,
} from '../utils/mediaSession';
import {
  IMPLAYER_AUDIO_DELAYS,
  IMPLAYER_AUDIO_TRACKS,
  IMPLAYER_BUFFERS,
  IMPLAYER_DECODERS,
  IMPLAYER_QUALITIES,
  IMPLAYER_QUALITY_SHORT,
  IMPLAYER_RATIOS,
  IMPLAYER_STREAM_FORMATS,
  IMPLAYER_SUBTITLES,
  IMPLAYER_USER_AGENTS,
  ImPlayerDecoderId,
  ImPlayerQuality,
  classifyStreamUrlKind,
  cyclePreset,
  matchQualityToHlsLevel,
  resolveMxSwipeGesture,
} from '../utils/iptvLogic';
import {
  ImPlayerActiveEngine,
  ImPlayerAttemptSpec,
  ImPlayerTransportMode,
  buildImPlayerAttemptPlan,
  evaluateStallRecoveryAction,
  extractStreamHostKey,
  getHlsLiveProfile,
  getMpegtsBufferProfile,
  resolveImPlayerUaKey,
} from '../utils/implayerEngineLogic';
import { getNativeWindowsBridge } from '../utils/windowsNativeBridge';
import { CrystalTheme500, DEFAULT_CRYSTAL_THEME_500 } from '../utils/themeCatalog';

/** Remembers the fastest winning iMPlayer transport per host so subsequent channel zaps connect on attempt #1 (0ms wasted!) */
const hostTransportCache = new Map<string, ImPlayerTransportMode>();

export interface LiveStreamPlayerProps {
  title: string;
  subtitle?: string;
  streamUrl: string;
  fallbackUrl?: string;
  prefetchUrls?: string[];
  isLive?: boolean;
  aspectRatio?: string;
  onCycleAspect?: () => void;
  accent?: string;
  badgeText?: string;
  posterUrl?: string;
  channelNumber?: number;
  nowPlaying?: string;
  nextUp?: string;
  epgProgress?: number;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onPrevChannel?: () => void;
  onNextChannel?: () => void;
  onLastChannel?: () => void;
  onJumpChannelNumber?: (num: number) => void;
  hasLastChannel?: boolean;
  multiViewActive?: boolean;
  onToggleMultiView?: () => void;
  compactTile?: boolean;
  initialMuted?: boolean;
  showChannelWheel?: boolean;
  onToggleChannelWheel?: () => void;
  onHideChannelWheel?: () => void;
  onSwitchToVertical?: () => void;
  decoderMode?: ImPlayerDecoderId;
  onChangeDecoderMode?: (next: ImPlayerDecoderId) => void;
  defaultBufferMode?: string;
  defaultStreamFormat?: string;
  defaultUserAgent?: string;
  defaultQuality?: ImPlayerQuality;
  activeTheme?: CrystalTheme500;
  onToast?: (msg: string) => void;
  bottomOverlay?: React.ReactNode;
  channelIndexLabel?: string;
  onStreamDead?: () => void;
  onStreamAlive?: () => void;
}

type SettingsTab = 'epg' | 'engine' | 'audio';

/**
 * S.TV+ Pure iMPlayer Pro Dual-Core Engine (iMPlayer HLS-LL + iMPlayer MPEG-TS MSE + Native GPU):
 * - Zero ExoPlayer / Zero VLC — 100% native iMPlayer dual-core hardware MSE playback
 * - Active mid-stream zero-freeze watchdog + instant single-connection Xtream socket release
 * - Real live Audio/Subtitle/Quality switching, Last-Channel recall, & Multi-View support
 */
export const LiveStreamPlayer: React.FC<LiveStreamPlayerProps> = ({
  title,
  subtitle,
  streamUrl,
  fallbackUrl,
  isLive = true,
  aspectRatio = 'Stretch',
  onCycleAspect,
  badgeText = 'LIVE',
  posterUrl,
  channelNumber,
  nowPlaying,
  nextUp,
  epgProgress,
  isFavorite,
  onToggleFavorite,
  onPrevChannel,
  onNextChannel,
  onLastChannel,
  onJumpChannelNumber,
  hasLastChannel = false,
  multiViewActive = false,
  onToggleMultiView,
  compactTile = false,
  initialMuted = false,
  showChannelWheel = false,
  onToggleChannelWheel,
  onHideChannelWheel,
  onSwitchToVertical,
  decoderMode: externalDecoder,
  onChangeDecoderMode,
  defaultBufferMode,
  defaultStreamFormat,
  defaultUserAgent,
  defaultQuality = 'Auto (Best)',
  activeTheme = DEFAULT_CRYSTAL_THEME_500,
  onToast,
  bottomOverlay,
  channelIndexLabel,
  onStreamDead,
  onStreamAlive,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoSlotRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const mpegtsRef = useRef<mpegts.Player | null>(null);
  const sessionIdRef = useRef<string>(`imp_${Math.random().toString(36).slice(2, 10)}`);
  const zapSeqRef = useRef<number>(0);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(initialMuted);
  const [volume, setVolume] = useState(88);
  const [brightness, setBrightness] = useState(100);
  const [buffering, setBuffering] = useState(true);
  const [reconnectingNote, setReconnectingNote] = useState<string | null>(null);
  const [usingFallback, setUsingFallback] = useState(false);
  const [activeEngine, setActiveEngine] = useState<ImPlayerActiveEngine>('iMPlayer HLS');
  const [videoQuality, setVideoQuality] = useState<string>('');
  const [bufferHealthSec, setBufferHealthSec] = useState<number>(0);
  const [autoReconnect, setAutoReconnect] = useState<boolean>(true);
  const [showStatsHud, setShowStatsHud] = useState<boolean>(false);
  const [streamStats, setStreamStats] = useState<{
    width: number;
    height: number;
    bitrateKbps: number;
    droppedFrames: number;
    totalFrames: number;
  }>({ width: 0, height: 0, bitrateKbps: 0, droppedFrames: 0, totalFrames: 0 });
  const [digitBuffer, setDigitBuffer] = useState<string>('');
  const digitTimerRef = useRef<number | null>(null);
  const [liveAudioTracks, setLiveAudioTracks] = useState<{ id: number; name: string }[]>([]);
  const [activeAudioTrackIdx, setActiveAudioTrackIdx] = useState<number>(-1);
  const [liveSubTracks, setLiveSubTracks] = useState<{ id: number; name: string }[]>([]);
  const [activeSubTrackIdx, setActiveSubTrackIdx] = useState<number>(-1);
  const [liveQualityLevels, setLiveQualityLevels] = useState<{ id: number; label: string }[]>([]);
  const [activeLevelIdx, setActiveLevelIdx] = useState<number>(-1);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [isTheaterFs, setIsTheaterFs] = useState(false);
  const [bgPlay, setBgPlay] = useState(true);
  const [showHud, setShowHud] = useState(true);
  const [screenLocked, setScreenLocked] = useState(false);

  // iMPlayer Pro Settings Engine state (synced with Settings Hub defaults)
  const [localDecoder, setLocalDecoder] = useState<ImPlayerDecoderId>('HW+');
  const decoderId: ImPlayerDecoderId = externalDecoder ?? localDecoder;
  const [localRatio, setLocalRatio] = useState<string>(aspectRatio);
  const activeRatio = onCycleAspect ? aspectRatio : localRatio;
  const [bufferMode, setBufferMode] = useState<string>(defaultBufferMode || IMPLAYER_BUFFERS[0]);
  const [streamFormat, setStreamFormat] = useState<string>(defaultStreamFormat || IMPLAYER_STREAM_FORMATS[0]);
  const [userAgent, setUserAgent] = useState<string>(defaultUserAgent || IMPLAYER_USER_AGENTS[0]);
  const [selectedQuality, setSelectedQuality] = useState<ImPlayerQuality>(defaultQuality);
  const [audioTrack, setAudioTrack] = useState<string>(IMPLAYER_AUDIO_TRACKS[0]);
  const [audioDelay, setAudioDelay] = useState<string>('0ms');
  const [subtitleTrack, setSubtitleTrack] = useState<string>(IMPLAYER_SUBTITLES[0]);
  const [imSheetOpen, setImSheetOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('engine');

  const autoReconnectRef = useRef(autoReconnect);
  autoReconnectRef.current = autoReconnect;
  const selectedQualityRef = useRef(selectedQuality);
  selectedQualityRef.current = selectedQuality;
  const onStreamDeadRef = useRef(onStreamDead);
  onStreamDeadRef.current = onStreamDead;
  const onStreamAliveRef = useRef(onStreamAlive);
  onStreamAliveRef.current = onStreamAlive;

  const applyQualityPreset = (nextQ: ImPlayerQuality) => {
    setSelectedQuality(nextQ);
    if (hlsRef.current && hlsRef.current.levels && hlsRef.current.levels.length > 0) {
      const lvlPairs = hlsRef.current.levels.map((l, idx) => ({ idx, height: l.height || 0 }));
      const matched = matchQualityToHlsLevel(nextQ, lvlPairs);
      hlsRef.current.currentLevel = matched;
      setActiveLevelIdx(matched);
    } else if (nextQ === 'Auto (Best)') {
      setActiveLevelIdx(-1);
    }
    onToast?.(`iMPlayer Quality · ${nextQ}`);
  };

  const handleCycleQuality = () => {
    const nextQ = cyclePreset(IMPLAYER_QUALITIES, selectedQuality);
    applyQualityPreset(nextQ);
  };

  // Keep player synced if user updates global defaults in Settings Hub
  useEffect(() => {
    if (defaultBufferMode) setBufferMode(defaultBufferMode);
  }, [defaultBufferMode]);
  useEffect(() => {
    if (defaultStreamFormat) setStreamFormat(defaultStreamFormat);
  }, [defaultStreamFormat]);
  useEffect(() => {
    if (defaultUserAgent) setUserAgent(defaultUserAgent);
  }, [defaultUserAgent]);
  useEffect(() => {
    if (defaultQuality) setSelectedQuality(defaultQuality);
  }, [defaultQuality]);

  // Keep refs of mutable user audio/visual settings so fresh <video> instances inherit them seamlessly
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const speedRef = useRef(speed);
  speedRef.current = speed;

  // Gesture Overlay & Timers
  const [activeMeter, setActiveMeter] = useState<'brightness' | 'volume' | null>(null);
  const [gestureFlash, setGestureFlash] = useState<string | null>(null);
  const meterHideRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const wheelAutoHideRef = useRef<number | null>(null);
  const tapTimerRef = useRef<number | null>(null);
  const lastTapTimeRef = useRef<number>(0);

  const gestureRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    startBrightness: number;
    startVolume: number;
    kind: 'none' | 'brightness' | 'volume' | 'zap' | 'seek';
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startBrightness: 100,
    startVolume: 88,
    kind: 'none',
    moved: false,
  });

  const bumpHud = () => {
    if (screenLocked) return;
    setShowHud(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (!imSheetOpen && !showChannelWheel) {
      hideTimerRef.current = window.setTimeout(() => setShowHud(false), 3800);
    }
  };

  const resetWheelAutoHide = () => {
    if (wheelAutoHideRef.current) window.clearTimeout(wheelAutoHideRef.current);
    if (showChannelWheel && onHideChannelWheel) {
      wheelAutoHideRef.current = window.setTimeout(() => {
        onHideChannelWheel();
      }, 45000);
    }
  };

  const flashSideMeter = (kind: 'brightness' | 'volume') => {
    setActiveMeter(kind);
    if (meterHideRef.current) window.clearTimeout(meterHideRef.current);
    meterHideRef.current = window.setTimeout(() => setActiveMeter(null), 950);
  };

  const flashActionHint = (text: string) => {
    setGestureFlash(text);
    window.setTimeout(() => setGestureFlash((cur) => (cur === text ? null : cur)), 1000);
  };

  useEffect(() => {
    if (imSheetOpen) {
      setShowHud(true);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    } else {
      bumpHud();
    }
  }, [imSheetOpen, streamUrl]);

  useEffect(() => {
    resetWheelAutoHide();
    return () => {
      if (wheelAutoHideRef.current) window.clearTimeout(wheelAutoHideRef.current);
    };
  }, [showChannelWheel, streamUrl]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (meterHideRef.current) window.clearTimeout(meterHideRef.current);
      if (wheelAutoHideRef.current) window.clearTimeout(wheelAutoHideRef.current);
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setBackgroundKeepAlive(bgPlay && playing);
    setScreenWakeLock(playing);
    return () => {
      setScreenWakeLock(false);
    };
  }, [bgPlay, playing]);

  useEffect(() => {
    syncLockScreenMediaSession({
      title,
      artist: nowPlaying || subtitle || 'S.TV+ IPTV',
      artworkUrl: posterUrl,
      playing,
      onPlay: () => videoRef.current?.play().catch(() => {}),
      onPause: () => videoRef.current?.pause(),
      onPrev: onPrevChannel,
      onNext: onNextChannel,
      onSeekBackward: () => seekBy(-10),
      onSeekForward: () => seekBy(10),
    });
  }, [title, nowPlaying, subtitle, posterUrl, playing, onPrevChannel, onNextChannel]);

  // ==================== ZERO-FREEZE DUAL-CORE iMPlayer PRO ENGINE (HLS-LL + MPEG-TS MSE + GPU NATIVE) ====================
  // Fresh <video> per channel prevents Chrome MSE deadlocks; immediate server socket release prevents 1-connection Xtream lockouts;
  // active stall watchdog auto-nudges / reconnects / switches format so no channel gets stuck buffering!
  useEffect(() => {
    const slot = videoSlotRef.current;
    if (!slot || !streamUrl) return;

    let destroyed = false;
    let probeAbort: AbortController | null = null;
    let connectTimer: number | null = null;
    let stallMonitorInterval: number | null = null;
    let reconnectBackoffTimer: number | null = null;
    const isNativeElectron = Boolean(getNativeWindowsBridge());
    const uaKey = resolveImPlayerUaKey(userAgent);
    const sid = sessionIdRef.current;
    const prevZap = zapSeqRef.current;
    const zap = ++zapSeqRef.current;
    const hlsProfile = getHlsLiveProfile(bufferMode);
    const tsProfile = getMpegtsBufferProfile(bufferMode);

    // Proactively release any previous upstream Xtream connection before opening the next channel
    if (!isNativeElectron && prevZap > 0) {
      fetch(`/api/iptv/release?sid=${encodeURIComponent(sid)}&zap=${prevZap}`, {
        method: 'POST',
        keepalive: true,
      }).catch(() => {});
    }

    setCurrentTime(0);
    setDuration(0);
    setVideoQuality('');
    setBufferHealthSec(0);
    setReconnectingNote(null);
    setStreamStats({ width: 0, height: 0, bitrateKbps: 0, droppedFrames: 0, totalFrames: 0 });
    setLiveAudioTracks([]);
    setActiveAudioTrackIdx(-1);
    setLiveSubTracks([]);
    setActiveSubTrackIdx(-1);
    setLiveQualityLevels([]);
    setActiveLevelIdx(-1);
    setStreamError(null);
    setBuffering(true);
    setUsingFallback(false);

    let activeFirstFrameHook: (() => void) | null = null;
    const clearTimers = () => {
      if (connectTimer !== null) {
        window.clearTimeout(connectTimer);
        connectTimer = null;
      }
      if (stallMonitorInterval !== null) {
        window.clearInterval(stallMonitorInterval);
        stallMonitorInterval = null;
      }
      if (reconnectBackoffTimer !== null) {
        window.clearTimeout(reconnectBackoffTimer);
        reconnectBackoffTimer = null;
      }
    };

    const destroyCurrentVideo = () => {
      clearTimers();
      if (probeAbort) {
        probeAbort.abort();
        probeAbort = null;
      }
      if (hlsRef.current) {
        try {
          hlsRef.current.stopLoad();
          hlsRef.current.detachMedia();
          hlsRef.current.destroy();
        } catch {
          // ignore
        }
        hlsRef.current = null;
      }
      if (mpegtsRef.current) {
        try {
          mpegtsRef.current.pause();
          mpegtsRef.current.unload();
          mpegtsRef.current.detachMediaElement();
          mpegtsRef.current.destroy();
        } catch {
          // ignore
        }
        mpegtsRef.current = null;
      }
      if (videoRef.current) {
        const oldVid = videoRef.current;
        try {
          oldVid.pause();
          oldVid.removeAttribute('src');
          oldVid.srcObject = null;
        } catch {
          // ignore
        }
        oldVid.remove();
        videoRef.current = null;
      }
    };

    const updateQualityFromVideo = (v: HTMLVideoElement) => {
      const h = v.videoHeight;
      const w = v.videoWidth;
      if (h >= 2000) setVideoQuality('4K UHD');
      else if (h >= 1400) setVideoQuality('2K QHD');
      else if (h >= 1000) setVideoQuality('1080p HD');
      else if (h >= 680) setVideoQuality('720p HD');
      else if (h >= 400) setVideoQuality('480p');
      else if (h > 0) setVideoQuality(`${h}p`);
      if (w > 0 && h > 0) {
        const qApi = (v as HTMLVideoElement & {
          getVideoPlaybackQuality?: () => { droppedVideoFrames: number; totalVideoFrames: number };
        }).getVideoPlaybackQuality?.();
        setStreamStats((prev) => ({
          ...prev,
          width: w,
          height: h,
          droppedFrames: qApi?.droppedVideoFrames ?? prev.droppedFrames,
          totalFrames: qApi?.totalVideoFrames ?? prev.totalFrames,
        }));
      }
    };

    const computeBufferedAhead = (v: HTMLVideoElement): number => {
      try {
        for (let i = 0; i < v.buffered.length; i++) {
          const start = v.buffered.start(i);
          const end = v.buffered.end(i);
          if (v.currentTime >= start - 0.5 && v.currentTime <= end + 0.5) {
            return Math.max(0, Number((end - v.currentTime).toFixed(1)));
          }
        }
      } catch {
        // ignore
      }
      return 0;
    };

    const mountFreshVideo = (): HTMLVideoElement => {
      const v = document.createElement('video');
      v.playsInline = true;
      v.autoplay = true;
      v.muted = mutedRef.current;
      v.volume = Math.max(0, Math.min(1, volumeRef.current / 100));
      v.playbackRate = speedRef.current;
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      if (posterUrl) v.poster = posterUrl;
      v.className = 'w-full h-full object-fill';
      v.style.width = '100%';
      v.style.height = '100%';

      v.addEventListener('loadedmetadata', () => {
        if (!destroyed) updateQualityFromVideo(v);
      });
      v.addEventListener('resize', () => {
        if (!destroyed) updateQualityFromVideo(v);
      });
      v.addEventListener('loadeddata', () => {
        if (destroyed) return;
        if (connectTimer !== null) {
          window.clearTimeout(connectTimer);
          connectTimer = null;
        }
        activeFirstFrameHook?.();
        setBuffering(false);
        setReconnectingNote(null);
        setStreamError(null);
        updateQualityFromVideo(v);
      });
      v.addEventListener('canplay', () => {
        if (destroyed) return;
        if (connectTimer !== null) {
          window.clearTimeout(connectTimer);
          connectTimer = null;
        }
        setBuffering(false);
        setReconnectingNote(null);
      });
      v.addEventListener('playing', () => {
        if (destroyed) return;
        if (connectTimer !== null) {
          window.clearTimeout(connectTimer);
          connectTimer = null;
        }
        activeFirstFrameHook?.();
        setPlaying(true);
        setBuffering(false);
        setReconnectingNote(null);
        setStreamError(null);
        updateQualityFromVideo(v);
      });
      v.addEventListener('pause', () => {
        if (!destroyed) setPlaying(false);
      });
      v.addEventListener('waiting', () => {
        if (!destroyed) setBuffering(true);
      });
      v.addEventListener('timeupdate', () => {
        if (destroyed) return;
        setCurrentTime(v.currentTime);
        if (isFinite(v.duration)) setDuration(v.duration);
        setBufferHealthSec(computeBufferedAhead(v));
        if (v.currentTime > 0.05) {
          if (connectTimer !== null) {
            window.clearTimeout(connectTimer);
            connectTimer = null;
          }
          activeFirstFrameHook?.();
          setBuffering(false);
          setReconnectingNote(null);
          setStreamError(null);
          updateQualityFromVideo(v);
        }
      });

      slot.innerHTML = '';
      slot.appendChild(v);
      videoRef.current = v;
      return v;
    };

    const attemptAutoPlay = (v: HTMLVideoElement) => {
      if (destroyed) return;
      v.play().catch(() => {
        if (destroyed) return;
        v.muted = true;
        mutedRef.current = true;
        setMuted(true);
        v.play().catch(() => {});
      });
    };

    const runPipeline = async () => {
      let primaryKind = classifyStreamUrlKind(streamUrl);
      const hostKey = extractStreamHostKey(streamUrl);
      const cached = hostKey ? hostTransportCache.get(hostKey) : undefined;

      // Fast probe ONLY for extensionless unknown URLs when host isn't cached yet
      if (
        !isNativeElectron &&
        !cached &&
        primaryKind === 'unknown' &&
        /^https?:\/\//i.test(streamUrl) &&
        streamFormat === 'Auto (Smart)'
      ) {
        probeAbort = new AbortController();
        const probeTimer = window.setTimeout(() => probeAbort?.abort(), 2400);
        try {
          const res = await fetch(
            `/api/iptv/probe?url=${encodeURIComponent(streamUrl)}&ua=${uaKey}&sid=${sid}&zap=${zap}`,
            { signal: probeAbort.signal }
          );
          if (res.ok) {
            const info = (await res.json()) as { kind?: 'hls' | 'mpegts' | 'vod' | 'unknown' };
            if (info.kind && info.kind !== 'unknown') {
              primaryKind = info.kind;
            }
          }
        } catch {
          // Proceed straight to multi-core iMPlayer chain
        } finally {
          window.clearTimeout(probeTimer);
        }
      }

      if (destroyed) return;

      const hlsSupported = Hls.isSupported();
      const mpegtsSupported = mpegts.isSupported();
      const queue: ImPlayerAttemptSpec[] = buildImPlayerAttemptPlan({
        rawUrl: streamUrl,
        detectedKind: primaryKind,
        streamFormat,
        uaKey,
        sid,
        zap,
        isFallback: false,
        cachedTransport: cached,
        hlsSupported,
        mpegtsSupported,
        isNativeElectron,
      });

      if (fallbackUrl && fallbackUrl.trim() && fallbackUrl.trim() !== streamUrl.trim()) {
        const fbKind = classifyStreamUrlKind(fallbackUrl);
        const fbAttempts = buildImPlayerAttemptPlan({
          rawUrl: fallbackUrl,
          detectedKind: fbKind === 'unknown' ? 'hls' : fbKind,
          streamFormat,
          uaKey,
          sid,
          zap,
          isFallback: true,
          hlsSupported,
          mpegtsSupported,
          isNativeElectron,
        });
        for (const item of fbAttempts) {
          if (!queue.some((q) => q.engine === item.engine && q.url === item.url)) {
            queue.push(item);
          }
        }
      }

      let cursor = 0;
      let lastWorkingIdx = -1;
      let liveAutoReconnects = 0;
      let sawDefinitiveDeadHttp = false;
      let sawAnyLiveResponse = false;

      const tryAtIndex = (idx: number, reconnectDelayMs = 0, allowCodecFallback = false) => {
        if (destroyed) return;
        activeFirstFrameHook = null;
        destroyCurrentVideo();

        if (reconnectDelayMs > 0) {
          setBuffering(true);
          reconnectBackoffTimer = window.setTimeout(() => {
            tryAtIndex(idx, 0, allowCodecFallback);
          }, reconnectDelayMs);
          return;
        }

        // Skip automatic codecFallbackOnly FFmpeg stages ONLY when upstream gave a definitive dead HTTP code
        // (401/403/404/410) with zero 200 OK responses! If a stream IS alive or failed MSE/codec/timeout,
        // FFmpeg Remux & Universal automatically rescue HEVC/AC-3/MPEG-2/Xtream TS streams!
        let resolvedIdx = idx;
        while (
          resolvedIdx < queue.length &&
          queue[resolvedIdx].codecFallbackOnly &&
          !allowCodecFallback &&
          sawDefinitiveDeadHttp &&
          !sawAnyLiveResponse
        ) {
          resolvedIdx += 1;
        }

        if (resolvedIdx >= queue.length) {
          // Like Android iMPlayer: if this live channel was already working and Auto-Reconnect is ON,
          // seamlessly retry the last healthy engine before ever showing an error screen!
          if (isLive && autoReconnectRef.current && lastWorkingIdx >= 0 && liveAutoReconnects < 5) {
            liveAutoReconnects += 1;
            const waitMs = Math.min(900 * liveAutoReconnects, 3600);
            setReconnectingNote(`Reconnecting (${liveAutoReconnects}/5)…`);
            tryAtIndex(lastWorkingIdx, waitMs, true);
            return;
          }
          setBuffering(false);
          setReconnectingNote(null);
          if (lastWorkingIdx < 0 && sawDefinitiveDeadHttp && !sawAnyLiveResponse) {
            onStreamDeadRef.current?.();
          }
          setStreamError(
            'Channel offline on source server. Tap Next Channel, Retry, Audio Fix, or Universal.'
          );
          return;
        }

        cursor = resolvedIdx + 1;
        const spec = queue[resolvedIdx];
        const video = mountFreshVideo();

        setBuffering(true);
        setStreamError(null);
        setUsingFallback(spec.isFallback);
        setActiveEngine(spec.engine);

        let advanced = false;
        let hasStartedPlayback = false;
        let lastObservedTime = 0;
        let stalledSinceMs: number | null = null;
        let stallRecoveryCount = 0;

        const advanceOnce = (jumpToEngine?: 'iMPlayer Remux' | 'iMPlayer Universal') => {
          if (advanced || destroyed) return;
          advanced = true;
          activeFirstFrameHook = null;
          clearTimers();
          if (jumpToEngine) {
            const targetIdx = queue.findIndex((q, qIdx) => qIdx >= cursor && q.engine === jumpToEngine);
            if (targetIdx >= 0) {
              setReconnectingNote(`Switching to ${jumpToEngine}…`);
              tryAtIndex(targetIdx, 0, true);
              return;
            }
          }
          tryAtIndex(cursor, 0, false);
        };

        const markHostHealthy = () => {
          sawAnyLiveResponse = true;
          hasStartedPlayback = true;
          lastWorkingIdx = resolvedIdx;
          liveAutoReconnects = 0;
          stallRecoveryCount = 0;
          stalledSinceMs = null;
          setReconnectingNote(null);
          onStreamAliveRef.current?.();
          if (spec.hostKey) {
            hostTransportCache.set(spec.hostKey, spec.transport);
          }
        };

        activeFirstFrameHook = () => {
          if (!hasStartedPlayback) {
            markHostHealthy();
          }
        };

        // 2-Phase Smart Watchdog:
        // Phase 1 guards initial connect/manifest (dead 403/404/CORS fail in <300ms via error events!).
        // Phase 2 extends to 14s as soon as manifest/media-info arrives so 1–2MB first segments NEVER get killed!
        const armConnectWatchdog = (ms: number) => {
          if (connectTimer !== null) {
            window.clearTimeout(connectTimer);
            connectTimer = null;
          }
          connectTimer = window.setTimeout(() => {
            if (!destroyed && !hasStartedPlayback && video.readyState < 2 && video.currentTime === 0) {
              advanceOnce();
            }
          }, ms);
        };

        const initialWatchdogMs =
          spec.transport === 'direct-hls' && !isNativeElectron
            ? 5500
            : spec.engine === 'iMPlayer Universal'
            ? 18000
            : spec.engine === 'iMPlayer Remux'
            ? 14000
            : spec.engine === 'iMPlayer TS'
            ? 10500
            : 8500;
        armConnectWatchdog(initialWatchdogMs);

        // Active Zero-Freeze Mid-Stream Stall Watchdog (runs every 1.5s once started)
        stallMonitorInterval = window.setInterval(() => {
          if (destroyed || advanced || !hasStartedPlayback || video.paused) {
            stalledSinceMs = null;
            return;
          }
          const curT = video.currentTime;
          if (Math.abs(curT - lastObservedTime) > 0.08) {
            lastObservedTime = curT;
            stalledSinceMs = null;
            stallRecoveryCount = 0;
            return;
          }
          const now = Date.now();
          if (stalledSinceMs === null) {
            stalledSinceMs = now;
            return;
          }
          const stallSec = (now - stalledSinceMs) / 1000;
          const action = evaluateStallRecoveryAction({
            stallSeconds: stallSec,
            recoveryCount: stallRecoveryCount,
            isLive,
          });
          if (action === 'none') return;

          stalledSinceMs = now;
          stallRecoveryCount += 1;
          setBuffering(true);

          if (action === 'nudge') {
            // ONLY nudge inside an already-buffered range so we never seek into an empty gap
            let nudged = false;
            for (let b = 0; b < video.buffered.length; b++) {
              const bStart = video.buffered.start(b);
              const bEnd = video.buffered.end(b);
              if (bEnd > video.currentTime + 0.35) {
                const target = Math.max(bStart + 0.1, Math.min(video.currentTime + 0.5, bEnd - 0.4));
                if (target > video.currentTime + 0.05) {
                  video.currentTime = target;
                  nudged = true;
                  break;
                }
              }
            }
            if (!nudged && hlsRef.current && isLive) {
              hlsRef.current.startLoad(-1);
            }
            attemptAutoPlay(video);
          } else if (action === 'reconnect') {
            setReconnectingNote('Healing live buffer…');
            if (hlsRef.current) {
              hlsRef.current.startLoad(-1);
              attemptAutoPlay(video);
            } else if (mpegtsRef.current) {
              try {
                mpegtsRef.current.unload();
                mpegtsRef.current.load();
                attemptAutoPlay(video);
              } catch {
                advanceOnce();
              }
            } else {
              video.load();
              attemptAutoPlay(video);
            }
          } else {
            // Escalate cleanly: if live stream was working and Auto-Reconnect is ON, try next engine or loop back cleanly
            advanceOnce();
          }
        }, 1500);

        if (spec.engine === 'iMPlayer HLS' && hlsSupported) {
          let mediaRecoveries = 0;
          let networkRecoveries = 0;
          const isDirect = spec.transport === 'direct-hls' && !isNativeElectron;
          const hls = new Hls({
            enableWorker: true,
            lowLatencyMode: hlsProfile.lowLatencyMode,
            liveDurationInfinity: isLive,
            initialLiveManifestSize: 1,
            startLevel: -1,
            startFragPrefetch: true,
            maxBufferLength: hlsProfile.maxBufferLength,
            maxMaxBufferLength: hlsProfile.maxMaxBufferLength,
            maxBufferSize: 80 * 1000 * 1000,
            backBufferLength: hlsProfile.backBufferLength,
            maxBufferHole: 0.75,
            maxFragLookUpTolerance: 0.5,
            maxStarvationDelay: 4,
            highBufferWatchdogPeriod: 1,
            nudgeMaxRetry: 12,
            nudgeOffset: 0.2,
            appendErrorMaxRetry: 5,
            liveSyncDurationCount: hlsProfile.liveSyncDurationCount,
            liveMaxLatencyDurationCount: hlsProfile.liveMaxLatencyDurationCount,
            abrEwmaDefaultEstimate: 6_500_000,
            manifestLoadingTimeOut: isDirect ? 4500 : hlsProfile.manifestLoadingTimeOut,
            manifestLoadingMaxRetry: isDirect ? 0 : 1,
            manifestLoadingRetryDelay: 350,
            levelLoadingTimeOut: isDirect ? 5000 : hlsProfile.manifestLoadingTimeOut,
            levelLoadingMaxRetry: isDirect ? 0 : 1,
            levelLoadingRetryDelay: 350,
            fragLoadingTimeOut: hlsProfile.fragLoadingTimeOut,
            fragLoadingMaxRetry: isDirect ? 1 : hlsProfile.fragLoadingMaxRetry,
            fragLoadingRetryDelay: 450,
            capLevelToPlayerSize: false,
          });
          hlsRef.current = hls;
          hls.attachMedia(video);
          hls.on(Hls.Events.MEDIA_ATTACHED, () => {
            if (!destroyed) hls.loadSource(spec.url);
          });
          hls.on(Hls.Events.MANIFEST_PARSED, (_ev, data) => {
            if (destroyed) return;
            // Manifest succeeded (200 OK!) — extend Phase 2 watchdog to 14s so first 1–2MB segment downloads & decodes cleanly!
            sawAnyLiveResponse = true;
            if (!hasStartedPlayback) armConnectWatchdog(14000);
            const levels = (data.levels || []).map((lvl, lIdx) => ({
              id: lIdx,
              label: lvl.height ? `${lvl.height}p` : `Stream ${lIdx + 1}`,
            }));
            setLiveQualityLevels(levels);
            const desiredQ = selectedQualityRef.current;
            if (desiredQ !== 'Auto (Best)' && data.levels && data.levels.length > 1) {
              const matched = matchQualityToHlsLevel(
                desiredQ,
                data.levels.map((l, lIdx) => ({ idx: lIdx, height: l.height || 0 }))
              );
              hls.currentLevel = matched;
              setActiveLevelIdx(matched);
            } else {
              setActiveLevelIdx(hls.currentLevel);
            }
            attemptAutoPlay(video);
          });
          hls.on(Hls.Events.LEVEL_LOADED, () => {
            if (destroyed) return;
            sawAnyLiveResponse = true;
            if (!hasStartedPlayback) armConnectWatchdog(14000);
          });
          hls.on(Hls.Events.LEVEL_SWITCHED, (_ev, data) => {
            if (destroyed) return;
            const lvl = hls.levels?.[data.level];
            if (lvl?.bitrate) {
              setStreamStats((prev) => ({ ...prev, bitrateKbps: Math.round(lvl.bitrate / 1000) }));
            }
          });
          hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
            if (destroyed) return;
            const tracks = (hls.audioTracks || []).map((t, tIdx) => ({
              id: tIdx,
              name: t.name || t.lang || `Audio ${tIdx + 1}`,
            }));
            setLiveAudioTracks(tracks);
            setActiveAudioTrackIdx(hls.audioTrack);
          });
          hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => {
            if (destroyed) return;
            const subs = (hls.subtitleTracks || []).map((t, sIdx) => ({
              id: sIdx,
              name: t.name || t.lang || `CC ${sIdx + 1}`,
            }));
            setLiveSubTracks(subs);
            setActiveSubTrackIdx(hls.subtitleTrack);
          });
          hls.on(Hls.Events.FRAG_BUFFERED, (_ev, data) => {
            markHostHealthy();
            if (connectTimer !== null) {
              window.clearTimeout(connectTimer);
              connectTimer = null;
            }
            const statsObj = data?.stats;
            if (statsObj && statsObj.total > 0 && statsObj.loading) {
              const dtSec = Math.max(0.05, (statsObj.loading.end - statsObj.loading.start) / 1000);
              const kbps = Math.round((statsObj.total * 8) / dtSec / 1000);
              if (Number.isFinite(kbps) && kbps > 0 && kbps < 150000) {
                setStreamStats((prev) => ({ ...prev, bitrateKbps: kbps }));
              }
            }
            setBuffering(false);
            setStreamError(null);
            attemptAutoPlay(video);
          });
          hls.on(Hls.Events.ERROR, (_ev, data) => {
            if (!data.fatal) return;
            const httpCode = data.response?.code;
            if (httpCode === 401 || httpCode === 403 || httpCode === 404 || httpCode === 410) {
              sawDefinitiveDeadHttp = true;
              advanceOnce();
              return;
            }
            // Instant 0ms failover on format-mismatch / gateway error codes
            if (
              httpCode === 415 ||
              httpCode === 500 ||
              httpCode === 502 ||
              httpCode === 503 ||
              httpCode === 504
            ) {
              advanceOnce();
              return;
            }
            // Codec mismatch (AC-3 / E-AC3 / HEVC / demux error): swap codec once, then jump straight to FFmpeg Remux!
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              sawAnyLiveResponse = true;
              if (mediaRecoveries === 0) {
                mediaRecoveries += 1;
                hls.recoverMediaError();
                return;
              }
              if (mediaRecoveries === 1) {
                mediaRecoveries += 1;
                try {
                  hls.swapAudioCodec();
                } catch {
                  // ignore
                }
                hls.recoverMediaError();
                return;
              }
              advanceOnce('iMPlayer Remux');
              return;
            }
            // BEFORE first frame plays: fail over immediately (0ms) so CORS-blocked direct CDN switches to proxy in <120ms!
            // AFTER playback is live: tolerate up to 3 brief ISP glitches with smooth in-place reload.
            if (
              data.type === Hls.ErrorTypes.NETWORK_ERROR &&
              hasStartedPlayback &&
              networkRecoveries < 3
            ) {
              networkRecoveries += 1;
              setReconnectingNote(`Re-syncing (${networkRecoveries}/3)…`);
              hls.startLoad();
              return;
            }
            advanceOnce();
          });
          return;
        }

        const isMpegTsEngine =
          (spec.engine === 'iMPlayer TS' ||
            spec.engine === 'iMPlayer Remux' ||
            spec.engine === 'iMPlayer Universal') &&
          !spec.isMp4Remux &&
          mpegtsSupported;

        if (isMpegTsEngine) {
          let tsEofReconnects = 0;
          try {
            const player = mpegts.createPlayer(
              {
                type: 'mpegts',
                isLive,
                url: spec.url,
                cors: true,
              },
              {
                enableWorker: tsProfile.enableWorker,
                enableStashBuffer: tsProfile.enableStashBuffer,
                stashInitialSize: tsProfile.stashInitialSize,
                lazyLoad: tsProfile.lazyLoad,
                reuseRedirectedURL: true,
                liveBufferLatencyChasing: tsProfile.liveBufferLatencyChasing,
                liveBufferLatencyMaxLatency: tsProfile.liveBufferLatencyMaxLatency,
                liveBufferLatencyMinRemain: tsProfile.liveBufferLatencyMinRemain,
                autoCleanupSourceBuffer: tsProfile.autoCleanupSourceBuffer,
                autoCleanupMaxBackwardDuration: tsProfile.autoCleanupMaxBackwardDuration,
                autoCleanupMinBackwardDuration: tsProfile.autoCleanupMinBackwardDuration,
              }
            );
            mpegtsRef.current = player;
            player.attachMediaElement(video);
            player.on(
              mpegts.Events.ERROR,
              (errType: unknown, errDetail: unknown, errInfo?: { code?: number }) => {
                const detailStr = `${String(errType || '')} ${String(errDetail || '')}`.toLowerCase();
                const code = errInfo?.code;
                if (code === 401 || code === 403 || code === 404 || code === 410) {
                  sawDefinitiveDeadHttp = true;
                  advanceOnce();
                  return;
                }
                // If MSE rejects AC-3 / HEVC / codec in raw TS, escalate straight into FFmpeg Remux / Universal!
                if (
                  spec.engine === 'iMPlayer TS' &&
                  (detailStr.includes('media') || detailStr.includes('codec') || detailStr.includes('format'))
                ) {
                  sawAnyLiveResponse = true;
                  advanceOnce('iMPlayer Remux');
                  return;
                }
                if (spec.engine === 'iMPlayer Remux' && detailStr.includes('media')) {
                  sawAnyLiveResponse = true;
                  advanceOnce('iMPlayer Universal');
                  return;
                }
                advanceOnce();
              }
            );
            // CRITICAL: Live Xtream load-balancers rotate edge sockets periodically (LOADING_COMPLETE EOF).
            // Seamless in-place reload keeps live playback running forever without freezing!
            player.on(mpegts.Events.LOADING_COMPLETE, () => {
              if (!isLive || destroyed || advanced) return;
              if (autoReconnectRef.current && tsEofReconnects < 6) {
                tsEofReconnects += 1;
                setReconnectingNote('Refreshing live edge…');
                try {
                  player.unload();
                  player.load();
                  attemptAutoPlay(video);
                  return;
                } catch {
                  // fall through
                }
              }
              advanceOnce();
            });
            player.on(mpegts.Events.STATISTICS_INFO, (info: { speed?: number }) => {
              if (destroyed || !info || typeof info.speed !== 'number') return;
              const kbps = Math.round(info.speed * 8);
              if (kbps > 0 && kbps < 150000) {
                sawAnyLiveResponse = true;
                if (!hasStartedPlayback) armConnectWatchdog(14000);
                setStreamStats((prev) => ({ ...prev, bitrateKbps: kbps }));
              }
            });
            player.on(mpegts.Events.MEDIA_INFO, () => {
              markHostHealthy();
              tsEofReconnects = 0;
              if (connectTimer !== null) {
                window.clearTimeout(connectTimer);
                connectTimer = null;
              }
              setBuffering(false);
              setStreamError(null);
            });
            player.load();
            attemptAutoPlay(video);
          } catch {
            advanceOnce();
          }
          return;
        }

        // Native GPU HTML5 VOD / Safari HLS / FFmpeg Fragmented-MP4 Remux
        video.src = spec.url;
        const onErr = () => {
          advanceOnce();
        };
        const onReady = () => {
          markHostHealthy();
          if (connectTimer !== null) {
            window.clearTimeout(connectTimer);
            connectTimer = null;
          }
          setBuffering(false);
          setStreamError(null);
        };
        video.addEventListener('error', onErr, { once: true });
        video.addEventListener('loadeddata', onReady, { once: true });
        attemptAutoPlay(video);
      };

      tryAtIndex(0, 0);
    };

    void runPipeline();

    return () => {
      destroyed = true;
      destroyCurrentVideo();
    };
  }, [streamUrl, fallbackUrl, bufferMode, streamFormat, userAgent, isLive, reloadNonce]);

  // Windows Desktop iMPlayer Keyboard Remote Shortcuts (Up/Down Zap, 0-9 Channel Jump, L = Last, M = Mute, F = Fullscreen, I = Stats HUD)
  useEffect(() => {
    if (compactTile) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (isLive && onJumpChannelNumber && /^[0-9]$/.test(e.key) && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        setDigitBuffer((prev) => {
          const next = (prev + e.key).slice(-4);
          if (digitTimerRef.current) window.clearTimeout(digitTimerRef.current);
          digitTimerRef.current = window.setTimeout(() => {
            const num = Number(next);
            setDigitBuffer('');
            if (Number.isFinite(num) && num > 0) {
              onJumpChannelNumber(num);
            }
          }, 1150);
          return next;
        });
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        if (isLive && onNextChannel) {
          e.preventDefault();
          onNextChannel();
        }
      } else if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        if (isLive && onPrevChannel) {
          e.preventDefault();
          onPrevChannel();
        }
      } else if (e.key === 'l' || e.key === 'L') {
        if (hasLastChannel && onLastChannel) {
          e.preventDefault();
          onLastChannel();
        }
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        setShowStatsHud((s) => !s);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMute();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [compactTile, isLive, onNextChannel, onPrevChannel, hasLastChannel, onLastChannel, onJumpChannelNumber, muted, isTheaterFs]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
    bumpHud();
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    const next = !muted;
    v.muted = next;
    if (!next && volume === 0) {
      v.volume = 0.88;
      setVolume(88);
    }
    setMuted(next);
    bumpHud();
  };

  const applyVolumePct = (pct: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    const v = videoRef.current;
    if (v) {
      v.volume = clamped / 100;
      v.muted = clamped === 0;
    }
    setVolume(clamped);
    setMuted(clamped === 0);
  };

  const seekBy = (delta: number) => {
    const v = videoRef.current;
    if (!v || !isFinite(v.duration)) return;
    v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + delta));
    flashActionHint(delta > 0 ? `+${delta}s` : `${delta}s`);
    bumpHud();
  };

  const applyDecoder = (next: ImPlayerDecoderId) => {
    if (onChangeDecoderMode) onChangeDecoderMode(next);
    else setLocalDecoder(next);
    const label = IMPLAYER_DECODERS.find((d) => d.id === next)?.label || next;
    flashActionHint(`Decoder · ${next}`);
    onToast?.(`Player Decoder · ${label}`);
  };

  const applyAspect = (next: string) => {
    if (onCycleAspect) {
      // Advance until matching if externally controlled, or simply invoke cycle
      setLocalRatio(next);
      onCycleAspect();
    } else {
      setLocalRatio(next);
    }
    flashActionHint(`Ratio · ${next}`);
    onToast?.(`Aspect Ratio · ${next}`);
  };

  const handleCycleAspect = () => {
    if (onCycleAspect) {
      onCycleAspect();
    } else {
      const next = cyclePreset(IMPLAYER_RATIOS, activeRatio as (typeof IMPLAYER_RATIOS)[number]);
      setLocalRatio(next);
      flashActionHint(`Ratio · ${next}`);
      onToast?.(`Aspect Ratio · ${next}`);
    }
    bumpHud();
  };

  const applySpeed = (next: number) => {
    const v = videoRef.current;
    if (v) v.playbackRate = next;
    setSpeed(next);
    flashActionHint(`${next}x`);
  };

  const toggleNativePip = async () => {
    const v = videoRef.current as (HTMLVideoElement & {
      requestPictureInPicture?: () => Promise<unknown>;
    }) | null;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (v.requestPictureInPicture) {
        await v.requestPictureInPicture();
      }
    } catch {
      // Sandboxed iframe fallback
    }
    bumpHud();
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (isTheaterFs) {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      setIsTheaterFs(false);
    } else {
      setIsTheaterFs(true);
      el?.requestFullscreen?.().catch(() => {});
    }
    bumpHud();
  };

  // ==================== TOUCH / POINTER GESTURES + DOUBLE-TAP CHANNEL WHEEL TOGGLE ====================
  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (screenLocked) return;
    if (imSheetOpen) {
      setImSheetOpen(false);
      return;
    }
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    gestureRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX - rect.left,
      startY: e.clientY - rect.top,
      startBrightness: brightness,
      startVolume: volume,
      kind: 'none',
      moved: false,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId || screenLocked) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - rect.left - g.startX;
    const dy = e.clientY - rect.top - g.startY;
    const res = resolveMxSwipeGesture({
      dx,
      dy,
      startX: g.startX,
      containerWidth: rect.width,
      containerHeight: rect.height,
      isLive,
      startBrightness: g.startBrightness,
      startVolume: g.startVolume,
    });
    if (res.kind === 'none') return;
    g.moved = true;
    if (g.kind === 'none') g.kind = res.kind;

    if (g.kind === 'brightness' && typeof res.nextValue === 'number') {
      setBrightness(res.nextValue);
      flashSideMeter('brightness');
    } else if (g.kind === 'volume' && typeof res.nextValue === 'number') {
      applyVolumePct(res.nextValue);
      flashSideMeter('volume');
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent) => {
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;
    const rect = containerRef.current?.getBoundingClientRect();
    g.active = false;
    g.pointerId = null;

    if (!g.moved) {
      if (screenLocked) return;

      const now = Date.now();
      const sinceLast = now - lastTapTimeRef.current;

      if (sinceLast < 300) {
        // DOUBLE-TAP: cleanly toggle the bottom-corner 3D Channel Scrolling Wheel (show if hidden, hide if open)
        lastTapTimeRef.current = 0;
        if (tapTimerRef.current) {
          window.clearTimeout(tapTimerRef.current);
          tapTimerRef.current = null;
        }
        if (onToggleChannelWheel) {
          onToggleChannelWheel();
          flashActionHint(showChannelWheel ? 'Channels Hidden' : 'Channel Wheel');
        } else {
          toggleFullscreen();
        }
        return;
      }

      lastTapTimeRef.current = now;
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = window.setTimeout(() => {
        tapTimerRef.current = null;
        if (showHud && !imSheetOpen && !showChannelWheel) {
          setShowHud(false);
        } else {
          bumpHud();
        }
      }, 260);
      return;
    }

    if (rect && (g.kind === 'zap' || g.kind === 'seek')) {
      const dx = e.clientX - rect.left - g.startX;
      if (Math.abs(dx) >= 48) {
        if (g.kind === 'zap') {
          if (dx < 0) onNextChannel?.();
          else onPrevChannel?.();
        } else {
          seekBy(dx > 0 ? 10 : -10);
        }
      }
    }
  };

  const formatSec = (s: number) => {
    if (!isFinite(s) || s < 0) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  const videoFitStyle = (() => {
    switch (activeRatio) {
      case 'Stretch':
        return { className: 'w-full h-full object-fill', scale: 1 };
      case 'Fill':
        return { className: 'w-full h-full object-cover', scale: 1 };
      case 'Zoom 125%':
        return { className: 'w-full h-full object-cover', scale: 1.25 };
      case 'Zoom 150%':
        return { className: 'w-full h-full object-cover', scale: 1.5 };
      case '16:9':
        return { className: 'w-full aspect-video max-h-full object-fill', scale: 1 };
      case '4:3':
        return { className: 'h-full aspect-[4/3] max-h-full max-w-full object-fill', scale: 1 };
      default:
        return { className: 'w-full h-full object-contain', scale: 1 };
    }
  })();

  // Keep dynamically mounted fresh <video> synced with aspect-ratio class
  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.className = videoFitStyle.className;
    }
  }, [videoFitStyle.className, streamUrl, reloadNonce]);

  const streamFormatShort = streamFormat.includes('Universal')
    ? 'UNIV'
    : streamFormat.includes('Audio Fix')
    ? 'REMUX'
    : streamFormat.includes('Auto')
    ? 'AUTO'
    : streamFormat.includes('TS')
    ? 'MPEG-TS'
    : 'HLS';
  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 100;

  return (
    <div
      ref={containerRef}
      data-testid="implayer-mx-stage"
      data-wheel-open={showChannelWheel ? 'true' : 'false'}
      onMouseMove={bumpHud}
      style={{
        background: activeTheme.background,
        borderColor: isTheaterFs ? 'transparent' : activeTheme.panelBorder,
      }}
      className={`${
        isTheaterFs
          ? 'fixed inset-0 z-[80] rounded-none border-0'
          : 'relative w-full h-full rounded-[24px] border'
      } overflow-hidden shadow-[0_24px_56px_rgba(45,12,72,0.45)] flex items-center justify-center select-none`}
    >
      {/* Pure Full-Bleed Fresh-DOM Video Surface with MX Gestures & Double-Tap Wheel Toggle */}
      <div
        data-testid="implayer-gesture-surface"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        className="absolute inset-0 flex items-center justify-center touch-none cursor-pointer"
      >
        <div
          ref={videoSlotRef}
          data-testid="implayer-video-slot"
          className="w-full h-full flex items-center justify-center"
          style={{
            filter: `brightness(${brightness}%)`,
            transform: videoFitStyle.scale !== 1 ? `scale(${videoFitStyle.scale})` : undefined,
          }}
        />
      </div>

      {/* Feather-Light Transparent Buffering Orb + Auto-Reconnect Whisper Note */}
      {buffering && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2">
          <div
            style={{
              background: activeTheme.orbActive,
              border: `1.5px solid ${activeTheme.panelBorder}`,
              boxShadow: `0 12px 30px ${activeTheme.accentGlow}`,
            }}
            className="w-12 h-12 rounded-full flex items-center justify-center text-white backdrop-blur-xl"
          >
            <Loader2 className="w-5 h-5 animate-spin text-white" />
          </div>
          {reconnectingNote && (
            <div className="px-3 py-1 rounded-full bg-black/55 border border-white/25 backdrop-blur-md text-[10.5px] font-bold text-amber-200 tracking-wide">
              {reconnectingNote}
            </div>
          )}
        </div>
      )}

      {/* Clean Minimal Corner Index (e.g. 12 / 1323 — exact .md spec, zero cluttered banners!) */}
      {channelIndexLabel && !screenLocked && !compactTile && (
        <div
          data-testid="player-channel-index"
          className="pointer-events-none absolute top-3 right-3 z-25 px-2.5 py-1 rounded-xl bg-black/45 border border-white/25 backdrop-blur-md text-[10.5px] font-mono font-extrabold text-white/95 tabular-nums shadow-lg"
        >
          {channelIndexLabel}
        </div>
      )}

      {/* Keyboard Channel-Number Direct Jump HUD (like Android iMPlayer TV Remote) */}
      {digitBuffer && !screenLocked && (
        <div className="pointer-events-none absolute top-12 right-3 z-40 rounded-2xl px-4 py-2 bg-black/70 border border-amber-300/70 backdrop-blur-xl shadow-2xl">
          <div className="text-[9px] font-bold uppercase tracking-widest text-amber-200">Channel</div>
          <div className="text-2xl font-mono font-black text-white tabular-nums tracking-wider">
            {digitBuffer}
          </div>
        </div>
      )}

      {/* Toggleable iMPlayer Pro Stream Diagnostics HUD (Press 'I' or toggle in Settings) */}
      {showStatsHud && !screenLocked && !compactTile && (
        <div
          data-testid="implayer-stats-hud"
          onClick={(e) => e.stopPropagation()}
          className="absolute top-3 left-3 z-30 rounded-2xl px-3 py-2.5 text-[10px] font-mono text-white border shadow-xl max-w-[248px] space-y-1"
          style={{
            background: 'rgba(6, 10, 26, 0.72)',
            borderColor: activeTheme.panelBorder,
            backdropFilter: 'blur(14px)',
          }}
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-1">
            <span className="font-extrabold text-amber-300 flex items-center gap-1">
              <Activity className="w-3 h-3" /> iMPlayer Pro Stats
            </span>
            <button
              type="button"
              onClick={() => setShowStatsHud(false)}
              className="text-white/60 hover:text-white cursor-pointer"
              aria-label="Close stats"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-white/65">Engine</span>
            <span className="text-cyan-200 font-bold">{activeEngine}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-white/65">Video</span>
            <span className="text-white font-bold">
              {streamStats.width > 0 ? `${streamStats.width}×${streamStats.height}` : videoQuality || 'Detecting…'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-white/65">Bitrate</span>
            <span className="text-emerald-300 font-bold">
              {streamStats.bitrateKbps > 0
                ? streamStats.bitrateKbps >= 1000
                  ? `${(streamStats.bitrateKbps / 1000).toFixed(2)} Mbps`
                  : `${streamStats.bitrateKbps} kbps`
                : 'Live ABR'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-white/65">Buffer</span>
            <span className="text-amber-200 font-bold">{bufferHealthSec.toFixed(1)}s ({bufferMode.split(' ')[0]})</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-300 transition-all"
              style={{ width: `${Math.min(100, Math.max(8, (bufferHealthSec / 12) * 100))}%` }}
            />
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-white/65">Dropped</span>
            <span className={streamStats.droppedFrames > 25 ? 'text-rose-300 font-bold' : 'text-white/90'}>
              {streamStats.droppedFrames} / {streamStats.totalFrames}
            </span>
          </div>
        </div>
      )}

      {/* Compact Translucent Crystal Stream Recovery Overlay (Only if all auto-failover stages exhaust) */}
      {streamError && !buffering && !screenLocked && (
        <div
          data-testid="stream-recovery-overlay"
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-25 flex items-center justify-center p-4 pointer-events-auto"
        >
          <div
            className="rounded-3xl px-5 py-4 max-w-md w-full text-center space-y-3 border shadow-[0_20px_50px_rgba(45,12,72,0.52)]"
            style={{
              background: activeTheme.panelBg,
              borderColor: activeTheme.panelBorder,
              backdropFilter: 'blur(20px) saturate(180%)',
              WebkitBackdropFilter: 'blur(20px) saturate(180%)',
            }}
          >
            <div className="space-y-1">
              <div className="text-xs font-extrabold tracking-wide text-amber-200 truncate">
                {title}
              </div>
              <p className="text-[11px] font-medium text-white/80 leading-snug">
                {streamError}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStreamError(null);
                  setBuffering(true);
                  setReloadNonce((n) => n + 1);
                  onToast?.('Reconnecting stream…');
                }}
                aria-label="Retry stream"
                className="group flex flex-col items-center gap-1 cursor-pointer"
              >
                <span className="w-10 h-10 rounded-full vision-3d-orb-active flex items-center justify-center text-amber-100 transition-transform group-hover:scale-105">
                  <RefreshCw className="w-4 h-4" />
                </span>
                <span className="text-[9.5px] font-bold text-amber-100">Retry</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStreamFormat('FFmpeg Audio Fix');
                  setStreamError(null);
                  setBuffering(true);
                  onToast?.('iMPlayer FFmpeg Audio Fix (AC3 → AAC) Active');
                }}
                aria-label="Force FFmpeg Audio Fix"
                className="group flex flex-col items-center gap-1 cursor-pointer"
              >
                <span className="w-10 h-10 rounded-full vision-3d-orb flex items-center justify-center text-emerald-200 transition-transform group-hover:scale-105">
                  <Headphones className="w-4 h-4" />
                </span>
                <span className="text-[9.5px] font-bold text-emerald-200">Audio Fix</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStreamFormat('FFmpeg Universal');
                  setStreamError(null);
                  setBuffering(true);
                  onToast?.('iMPlayer Universal Mode (H.265/HEVC → H.264+AAC) Active');
                }}
                aria-label="Force FFmpeg Universal Mode"
                className="group flex flex-col items-center gap-1 cursor-pointer"
              >
                <span className="w-10 h-10 rounded-full vision-3d-orb flex items-center justify-center text-cyan-200 transition-transform group-hover:scale-105">
                  <Sparkles className="w-4 h-4" />
                </span>
                <span className="text-[9.5px] font-bold text-cyan-200">Universal</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextFmt = cyclePreset(
                    IMPLAYER_STREAM_FORMATS,
                    streamFormat as (typeof IMPLAYER_STREAM_FORMATS)[number]
                  );
                  setStreamFormat(nextFmt);
                  setStreamError(null);
                  setBuffering(true);
                  onToast?.(`Format · ${nextFmt}`);
                }}
                aria-label="Switch stream format"
                className="group flex flex-col items-center gap-1 cursor-pointer"
              >
                <span className="w-10 h-10 rounded-full vision-3d-orb flex items-center justify-center text-amber-200 transition-transform group-hover:scale-105">
                  <Cpu className="w-4 h-4" />
                </span>
                <span className="text-[9.5px] font-bold text-white/85">{streamFormatShort}</span>
              </button>

              {onNextChannel && (
                <button
                  type="button"
                  onClick={() => {
                    setStreamError(null);
                    onNextChannel();
                  }}
                  aria-label="Next channel"
                  className="group flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-10 h-10 rounded-full vision-3d-orb flex items-center justify-center text-white transition-transform group-hover:scale-105">
                    <ChevronRight className="w-4 h-4" />
                  </span>
                  <span className="text-[9.5px] font-bold text-white/85">Next</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MX Player Left-Side Transparent Vertical Brightness Bar */}
      {activeMeter === 'brightness' && !screenLocked && (
        <div
          data-testid="mx-brightness-pill"
          className="pointer-events-none mx-side-pill absolute left-4 top-1/2 -translate-y-1/2 z-40 w-9 py-3 rounded-full flex flex-col items-center gap-2"
        >
          <Sun className="w-4 h-4 text-amber-300 mx-icon-shadow" />
          <div className="relative w-1.5 h-24 rounded-full bg-white/20 overflow-hidden">
            <div
              className="absolute bottom-0 inset-x-0 rounded-full bg-gradient-to-t from-amber-500 via-amber-300 to-yellow-100"
              style={{ height: `${Math.round(((brightness - 30) / 110) * 100)}%` }}
            />
          </div>
          <span className="text-[10px] font-mono font-extrabold text-amber-200 tabular-nums mx-icon-shadow">
            {brightness}%
          </span>
        </div>
      )}

      {/* MX Player Right-Side Transparent Vertical Volume Bar */}
      {activeMeter === 'volume' && !screenLocked && (
        <div
          data-testid="mx-volume-pill"
          className="pointer-events-none mx-side-pill absolute right-4 top-1/2 -translate-y-1/2 z-40 w-9 py-3 rounded-full flex flex-col items-center gap-2"
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-rose-300 mx-icon-shadow" />
          ) : (
            <Volume2 className="w-4 h-4 text-cyan-300 mx-icon-shadow" />
          )}
          <div className="relative w-1.5 h-24 rounded-full bg-white/20 overflow-hidden">
            <div
              className="absolute bottom-0 inset-x-0 rounded-full neon-progress-fill"
              style={{ height: `${muted ? 0 : volume}%` }}
            />
          </div>
          <span className="text-[10px] font-mono font-extrabold text-cyan-200 tabular-nums mx-icon-shadow">
            {muted ? 0 : volume}%
          </span>
        </div>
      )}

      {/* Whisper-Light Text-Only Gesture Feedback (Positioned below unmute orb so they NEVER overlap!) */}
      {gestureFlash && !screenLocked && (
        <div
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-40 mx-icon-shadow transition-all ${
            muted && playing && !buffering ? 'top-16' : 'top-5'
          }`}
        >
          <span className="text-xs sm:text-sm font-extrabold tracking-wide text-white">
            {gestureFlash}
          </span>
        </div>
      )}

      {/* Screen Locked: Single Round 3D Unlock Orb at Bottom-Left (ZERO capsule pill!) */}
      {screenLocked && (
        <div
          data-testid="mx-lock-overlay"
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-50 flex items-end justify-start p-3.5"
        >
          <button
            type="button"
            onClick={() => {
              setScreenLocked(false);
              setShowHud(true);
              onToast?.('Screen Unlocked');
            }}
            aria-label="Unlock screen"
            title="Unlock screen"
            className="w-10 h-10 rounded-full vision-3d-orb-active text-white flex items-center justify-center cursor-pointer"
          >
            <Unlock className="w-4 h-4 mx-icon-shadow" />
          </button>
        </div>
      )}

      {/* 1-Tap Round Transparent Unmute Orb (Matches YouTube Pro — ZERO capsule pill!) */}
      {!screenLocked && muted && playing && !buffering && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleMute();
            }}
            aria-label="Unmute stream audio"
            title="Tap for Sound"
            className="w-10 h-10 rounded-full vision-3d-orb-active text-white flex items-center justify-center cursor-pointer"
          >
            <Volume2 className="w-4 h-4 mx-icon-shadow" />
          </button>
        </div>
      )}

      {/* ==================== UNIFIED TRANSPARENT PLAYER SETTINGS SHEET (EPG · ENGINE · AUDIO) ==================== */}
      {!screenLocked && imSheetOpen && (
        <div
          data-testid="implayer-settings-sheet"
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-[68px] right-2.5 sm:right-3.5 z-40 w-[290px] sm:w-[332px] max-h-[76%] overflow-y-auto crystal-scroll rounded-3xl p-3.5 text-white border shadow-[0_24px_56px_rgba(45,12,72,0.52)]"
          style={{
            background: activeTheme.panelBg,
            borderColor: activeTheme.panelBorder,
            backdropFilter: 'blur(20px) saturate(185%)',
            WebkitBackdropFilter: 'blur(20px) saturate(185%)',
          }}
        >
          {/* Sheet Header + Round Close Orb */}
          <div className="flex items-center justify-between pb-2.5 border-b border-white/15">
            <div className="min-w-0">
              <div className="text-xs font-extrabold tracking-wide text-white truncate">
                {title}
              </div>
              <div className="text-[10px] font-semibold text-amber-200/90 tabular-nums">
                {typeof channelNumber === 'number' ? `CH ${String(channelNumber).padStart(2, '0')} · ` : ''}
                {activeEngine}
                {videoQuality ? ` · ${videoQuality}` : ''} · {decoderId} · {activeRatio}
                {usingFallback ? ' · Mirror' : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setImSheetOpen(false)}
              aria-label="Close player settings"
              className="w-8 h-8 rounded-full vision-3d-orb flex items-center justify-center text-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 3 Round Transparent Tab Orbs inside Settings (EPG · Engine · Audio) */}
          <div className="mt-2.5 flex items-center justify-around gap-2 pb-2.5 border-b border-white/15">
            {(
              [
                { id: 'epg', label: 'EPG Guide', icon: <Tv className="w-3.5 h-3.5" /> },
                { id: 'engine', label: 'Video', icon: <Cpu className="w-3.5 h-3.5" /> },
                { id: 'audio', label: 'Audio/CC', icon: <Headphones className="w-3.5 h-3.5" /> },
              ] as const
            ).map((tab) => {
              const active = settingsTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSettingsTab(tab.id)}
                  aria-pressed={active}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                      active ? 'vision-3d-orb-active text-white' : 'vision-3d-orb text-white/85'
                    }`}
                  >
                    {tab.icon}
                  </span>
                  <span
                    className={`text-[10px] font-bold ${
                      active ? 'text-amber-200' : 'text-white/75'
                    }`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: EPG PROGRAM GUIDE & CHANNEL INFO (Moved cleanly out of main video stage!) */}
          {settingsTab === 'epg' && (
            <div className="mt-3 space-y-2.5 text-xs">
              <div className="rounded-2xl bg-white/8 border border-white/15 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  <span>Now Playing</span>
                  <span className="text-rose-300">{badgeText}</span>
                </div>
                <div className="text-xs font-extrabold text-white leading-snug">
                  {nowPlaying || title}
                </div>
                {subtitle && (
                  <div className="text-[10.5px] font-medium text-white/70">{subtitle}</div>
                )}
                {typeof epgProgress === 'number' && (
                  <div className="pt-1">
                    <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full rounded-full neon-progress-fill"
                        style={{ width: `${Math.max(5, Math.min(100, epgProgress))}%` }}
                      />
                    </div>
                  </div>
                )}
                {nextUp && (
                  <div className="pt-1 text-[10.5px] font-semibold text-cyan-200/90">
                    Next Up: {nextUp}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setAutoReconnect((v) => !v);
                    onToast?.(!autoReconnect ? 'iMPlayer Auto-Reconnect ON' : 'Auto-Reconnect OFF');
                  }}
                  className="w-full px-2.5 py-2 rounded-xl hover:bg-white/10 flex items-center justify-between cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Live Auto-Reconnect</span>
                  </span>
                  <span className="font-mono text-[11px] font-bold text-emerald-300">
                    {autoReconnect ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowStatsHud((s) => !s);
                    onToast?.(!showStatsHud ? 'iMPlayer Stats HUD ON' : 'Stats HUD OFF');
                  }}
                  className="w-full px-2.5 py-2 rounded-xl hover:bg-white/10 flex items-center justify-between cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <Activity className="w-3.5 h-3.5 text-amber-300" />
                    <span>Stream Stats HUD (Key: I)</span>
                  </span>
                  <span className="font-mono text-[11px] font-bold text-amber-200">
                    {showStatsHud ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setBgPlay((b) => !b);
                    onToast?.(!bgPlay ? 'Background Lock-Play ON' : 'Background Lock-Play OFF');
                  }}
                  className="w-full px-2.5 py-2 rounded-xl hover:bg-white/10 flex items-center justify-between cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <Headphones className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Background Lock-Play</span>
                  </span>
                  <span className="font-mono text-[11px] font-bold text-amber-300">
                    {bgPlay ? 'ON' : 'OFF'}
                  </span>
                </button>

                {onSwitchToVertical && (
                  <button
                    type="button"
                    onClick={() => {
                      setImSheetOpen(false);
                      onSwitchToVertical();
                    }}
                    className="w-full px-2.5 py-2 rounded-xl hover:bg-white/10 flex items-center justify-between cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <Grid2x2 className="w-3.5 h-3.5 text-cyan-300" />
                      <span>3D Channel Grid View</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-white/70" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: VIDEO DECODER, ASPECT RATIO, BUFFER, FORMAT & USER-AGENT */}
          {settingsTab === 'engine' && (
            <div className="mt-3 space-y-3 text-[11px]">
              {/* Hardware / Software Decoder */}
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-200 mb-1.5">
                  Decoder Engine
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {IMPLAYER_DECODERS.map((dec) => {
                    const active = decoderId === dec.id;
                    return (
                      <button
                        key={dec.id}
                        type="button"
                        onClick={() => applyDecoder(dec.id)}
                        className={`w-12 h-12 mx-auto rounded-full font-mono text-[11px] font-extrabold flex items-center justify-center cursor-pointer ${
                          active ? 'vision-3d-orb-active text-white' : 'vision-3d-orb text-white/85'
                        }`}
                      >
                        {dec.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Aspect Ratio */}
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-200 mb-1.5">
                  Aspect Ratio ({activeRatio})
                </div>
                <div className="space-y-0.5">
                  {IMPLAYER_RATIOS.map((r) => {
                    const active = activeRatio === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => applyAspect(r)}
                        className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                          active ? 'bg-white/20 text-amber-200 font-bold' : 'hover:bg-white/10 text-white/85'
                        }`}
                      >
                        <span>{r}</span>
                        {active && <Check className="w-3.5 h-3.5 text-amber-300" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Anti-Freeze Buffer Mode */}
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-200 mb-1.5">
                  iMPlayer Anti-Freeze Buffer
                </div>
                <div className="space-y-0.5">
                  {IMPLAYER_BUFFERS.map((mode) => {
                    const active = bufferMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          setBufferMode(mode);
                          onToast?.(`Buffer · ${mode}`);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between cursor-pointer ${
                          active ? 'bg-white/20 text-amber-200 font-bold' : 'hover:bg-white/10 text-white/85'
                        }`}
                      >
                        <span>{mode}</span>
                        {active && <Check className="w-3.5 h-3.5 text-amber-300" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Stream Quality Selector (Always includes 4K 2160p & 2K 1440p + Live HLS ABR levels) */}
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-200 mb-1.5">
                  Stream Quality ({IMPLAYER_QUALITY_SHORT[selectedQuality]})
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {IMPLAYER_QUALITIES.map((q) => {
                    const active = selectedQuality === q;
                    return (
                      <button
                        key={q}
                        type="button"
                        onClick={() => applyQualityPreset(q)}
                        className={`px-2.5 py-1.5 rounded-xl text-[10.5px] flex items-center justify-between cursor-pointer ${
                          active
                            ? 'bg-white/25 text-amber-200 font-bold border border-amber-300/60'
                            : 'bg-white/8 text-white/85 hover:bg-white/15 border border-transparent'
                        }`}
                      >
                        <span>{q}</span>
                        {active && <Check className="w-3 h-3 text-amber-300 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {liveQualityLevels.length > 1 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {liveQualityLevels.map((lvl) => (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => {
                          if (hlsRef.current) hlsRef.current.currentLevel = lvl.id;
                          setActiveLevelIdx(lvl.id);
                          onToast?.(`HLS Track · ${lvl.label}`);
                        }}
                        className={`px-2 py-0.5 rounded-lg text-[9.5px] cursor-pointer ${
                          activeLevelIdx === lvl.id
                            ? 'bg-cyan-400/30 text-cyan-100 font-bold'
                            : 'bg-white/8 text-white/75 hover:bg-white/15'
                        }`}
                      >
                        {lvl.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Stream Format & iMPlayer Identity */}
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/15">
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase text-cyan-200">Format</div>
                  {IMPLAYER_STREAM_FORMATS.map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => {
                        setStreamFormat(fmt);
                        onToast?.(`iMPlayer Format · ${fmt}`);
                      }}
                      className={`w-full px-2 py-1 rounded-xl text-left text-[10.5px] cursor-pointer ${
                        streamFormat === fmt ? 'bg-white/20 text-amber-200 font-bold' : 'hover:bg-white/10 text-white/80'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase text-cyan-200">iMPlayer ID</div>
                  {IMPLAYER_USER_AGENTS.map((ua) => (
                    <button
                      key={ua}
                      type="button"
                      onClick={() => {
                        setUserAgent(ua);
                        onToast?.(`iMPlayer Profile · ${ua}`);
                      }}
                      className={`w-full px-2 py-1 rounded-xl text-left text-[10.5px] truncate cursor-pointer ${
                        userAgent === ua ? 'bg-white/20 text-amber-200 font-bold' : 'hover:bg-white/10 text-white/80'
                      }`}
                    >
                      {ua.replace(/^iMPlayer\/[\d.]+\s*/, 'iMPlayer ')}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: AUDIO TRACK (REAL HLS MULTI-AUDIO + FALLBACK), AUDIO DELAY, SUBTITLES & VOD SPEED */}
          {settingsTab === 'audio' && (
            <div className="mt-3 space-y-3 text-[11px]">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-200 mb-1">
                  Audio Track {liveAudioTracks.length > 0 ? `(${liveAudioTracks.length} Live)` : ''}
                </div>
                <div className="space-y-0.5">
                  {liveAudioTracks.length > 0
                    ? liveAudioTracks.map((tr) => {
                        const active = activeAudioTrackIdx === tr.id;
                        return (
                          <button
                            key={tr.id}
                            type="button"
                            onClick={() => {
                              if (hlsRef.current) hlsRef.current.audioTrack = tr.id;
                              setActiveAudioTrackIdx(tr.id);
                              onToast?.(`Audio · ${tr.name}`);
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between cursor-pointer ${
                              active ? 'bg-white/20 text-amber-200 font-bold' : 'hover:bg-white/10 text-white/85'
                            }`}
                          >
                            <span>{tr.name}</span>
                            {active && <Check className="w-3.5 h-3.5 text-amber-300" />}
                          </button>
                        );
                      })
                    : IMPLAYER_AUDIO_TRACKS.map((tr) => {
                        const active = audioTrack === tr;
                        return (
                          <button
                            key={tr}
                            type="button"
                            onClick={() => {
                              setAudioTrack(tr);
                              onToast?.(`Audio · ${tr}`);
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between cursor-pointer ${
                              active ? 'bg-white/20 text-amber-200 font-bold' : 'hover:bg-white/10 text-white/85'
                            }`}
                          >
                            <span>{tr}</span>
                            {active && <Check className="w-3.5 h-3.5 text-amber-300" />}
                          </button>
                        );
                      })}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-200 mb-1.5">
                  Audio Sync Delay
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {IMPLAYER_AUDIO_DELAYS.map((d) => {
                    const active = audioDelay === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setAudioDelay(d);
                          onToast?.(`Audio Delay · ${d}`);
                        }}
                        className={`w-11 h-11 mx-auto rounded-full font-mono text-[9.5px] font-extrabold flex items-center justify-center cursor-pointer tabular-nums ${
                          active ? 'vision-3d-orb-active text-white' : 'vision-3d-orb text-white/85'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-200 mb-1">
                  Subtitles / CC {liveSubTracks.length > 0 ? `(${liveSubTracks.length} Live)` : ''}
                </div>
                <div className="space-y-0.5">
                  {liveSubTracks.length > 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (hlsRef.current) hlsRef.current.subtitleTrack = -1;
                          setActiveSubTrackIdx(-1);
                          onToast?.('Subtitles · Off');
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between cursor-pointer ${
                          activeSubTrackIdx === -1 ? 'bg-white/20 text-amber-200 font-bold' : 'hover:bg-white/10 text-white/85'
                        }`}
                      >
                        <span>Off</span>
                        {activeSubTrackIdx === -1 && <Check className="w-3.5 h-3.5 text-amber-300" />}
                      </button>
                      {liveSubTracks.map((sub) => {
                        const active = activeSubTrackIdx === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              if (hlsRef.current) hlsRef.current.subtitleTrack = sub.id;
                              setActiveSubTrackIdx(sub.id);
                              onToast?.(`Subtitles · ${sub.name}`);
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between cursor-pointer ${
                              active ? 'bg-white/20 text-amber-200 font-bold' : 'hover:bg-white/10 text-white/85'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Subtitles className="w-3.5 h-3.5 text-emerald-300" />
                              <span>{sub.name}</span>
                            </span>
                            {active && <Check className="w-3.5 h-3.5 text-amber-300" />}
                          </button>
                        );
                      })}
                    </>
                  ) : (
                    IMPLAYER_SUBTITLES.map((sub) => {
                      const active = subtitleTrack === sub;
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => {
                            setSubtitleTrack(sub);
                            onToast?.(`Subtitles · ${sub}`);
                          }}
                          className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between cursor-pointer ${
                            active ? 'bg-white/20 text-amber-200 font-bold' : 'hover:bg-white/10 text-white/85'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Subtitles className="w-3.5 h-3.5 text-emerald-300" />
                            <span>{sub}</span>
                          </span>
                          {active && <Check className="w-3.5 h-3.5 text-amber-300" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {!isLive && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-200 mb-1.5">
                    Playback Speed
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[0.75, 1, 1.25, 1.5, 2].map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => applySpeed(sp)}
                        className={`w-10 h-10 mx-auto rounded-full font-mono text-[10px] font-extrabold flex items-center justify-center cursor-pointer ${
                          speed === sp ? 'vision-3d-orb-active text-white' : 'vision-3d-orb text-white/85'
                        }`}
                      >
                        {sp}x
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== FULL-WIDTH BOTTOM 9-COIN CURVED CHANNEL WHEEL (EXACT HOME GOLDEN 3D GEOMETRY!) ==================== */}
      {/* Anchored tight at the bottom edge (1 Center Coin + 4 Left Tilted + 4 Right Tilted + Faceted Hexagonal Pill) */}
      {!screenLocked && showChannelWheel && bottomOverlay && (
        <div
          data-testid="bottom-corner-channel-wheel"
          onClick={(e) => {
            e.stopPropagation();
            resetWheelAutoHide();
          }}
          onPointerDown={() => resetWheelAutoHide()}
          className="absolute inset-x-0 bottom-0 z-30 h-[152px] sm:h-[178px] px-1 sm:px-3 pt-1 pb-1.5 overflow-visible"
          style={{
            background:
              'linear-gradient(180deg, transparent 0%, rgba(8,10,24,0.34) 38%, rgba(6,8,20,0.72) 100%)',
          }}
        >
          {bottomOverlay}
        </div>
      )}

      {/* ==================== PURE YOUTUBE-PRO TRANSPARENT ROUND-ORB BOTTOM HUD (ZERO TOP BOX · ZERO CAPSULES!) ==================== */}
      {!screenLocked && !showChannelWheel && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute inset-x-0 bottom-0 z-20 px-2.5 sm:px-4 pt-6 pb-2 sm:pb-3 flex flex-col gap-1.5 transition-opacity duration-200 ${
            showHud ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          style={{
            background:
              'linear-gradient(180deg, transparent 0%, rgba(65,18,95,0.18) 45%, rgba(65,18,95,0.48) 100%)',
          }}
        >
          {/* Ultra-Slim Neon Progress / Live Strip (Direct over video — ZERO backing box!) */}
          <div className="flex items-center gap-2 mx-icon-shadow">
            <span className="text-[10.5px] font-bold text-white/95 truncate max-w-[44%]">
              {title}
            </span>

            <div className="relative flex-1 flex items-center h-3.5">
              <div className="w-full h-[3px] rounded-full bg-white/30 relative">
                <div
                  className="h-full rounded-full neon-progress-fill transition-[width] duration-100"
                  style={{ width: isLive ? '100%' : `${progressPercent}%` }}
                />
                <span
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full neon-progress-thumb pointer-events-none"
                  style={{ left: isLive ? '100%' : `${progressPercent}%` }}
                  aria-hidden="true"
                />
              </div>
              {!isLive && duration > 0 && (
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={0.5}
                  value={currentTime}
                  onChange={(e) => {
                    const v = videoRef.current;
                    if (v) v.currentTime = Number(e.target.value);
                  }}
                  aria-label="Seek timeline"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              )}
            </div>

            {isLive ? (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-extrabold text-white/95 shrink-0">
                <span className="text-cyan-200/95 hidden sm:inline">
                  {activeEngine}
                  {videoQuality ? ` · ${videoQuality}` : ''}
                  {bufferHealthSec > 0 ? ` · ${bufferHealthSec.toFixed(1)}s` : ''}
                </span>
                <span className="inline-flex items-center gap-1 text-rose-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                  <span>LIVE</span>
                </span>
              </span>
            ) : (
              <span className="text-[10px] font-mono font-semibold text-white/95 tabular-nums shrink-0">
                {formatSec(currentTime)} / {formatSec(duration)}
              </span>
            )}
          </div>

          {/* 3-ZONE 100% ROUND TRANSPARENT CRYSTAL ORBS (iMPlayer PRO HUD) */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-2 text-white">
            {/* LEFT WING: Lock · Favorite · Mute · Last Channel · Grid */}
            <div className="flex items-center justify-start gap-1.5 min-w-0">
              {!compactTile && (
                <button
                  type="button"
                  onClick={() => {
                    setScreenLocked(true);
                    setImSheetOpen(false);
                    onToast?.('Screen Locked');
                  }}
                  aria-label="Lock screen"
                  title="Lock screen"
                  className="w-8 h-8 sm:w-9 sm:h-9 vision-3d-orb flex items-center justify-center text-white cursor-pointer shrink-0"
                >
                  <Lock className="w-3.5 h-3.5 mx-icon-shadow" />
                </button>
              )}

              {onToggleFavorite && !compactTile && (
                <button
                  type="button"
                  onClick={onToggleFavorite}
                  aria-label={isFavorite ? 'Remove channel from favorites' : 'Add channel to favorites'}
                  title={isFavorite ? 'Favorited' : 'Favorite'}
                  className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer shrink-0 ${
                    isFavorite ? 'vision-3d-orb-active text-rose-300' : 'vision-3d-orb text-white'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 mx-icon-shadow ${
                      isFavorite ? 'fill-rose-400 text-rose-300' : ''
                    }`}
                  />
                </button>
              )}

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute' : 'Mute'}
                title={muted ? 'Unmute (M)' : 'Mute (M)'}
                className="w-8 h-8 sm:w-9 sm:h-9 vision-3d-orb flex items-center justify-center text-white cursor-pointer shrink-0"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-200 mx-icon-shadow" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-cyan-200 mx-icon-shadow" />
                )}
              </button>

              {hasLastChannel && onLastChannel && !compactTile && (
                <button
                  type="button"
                  onClick={onLastChannel}
                  aria-label="Recall last channel"
                  title="Last Channel (L)"
                  className="w-8 h-8 sm:w-9 sm:h-9 vision-3d-orb flex items-center justify-center text-amber-200 cursor-pointer shrink-0"
                >
                  <History className="w-3.5 h-3.5 mx-icon-shadow" />
                </button>
              )}

              {onSwitchToVertical && !compactTile && (
                <button
                  type="button"
                  onClick={onSwitchToVertical}
                  aria-label="Switch to Vertical channel view"
                  title="3D Channel Grid"
                  className="hidden sm:flex w-9 h-9 vision-3d-orb items-center justify-center text-white cursor-pointer shrink-0"
                >
                  <Grid2x2 className="w-3.5 h-3.5 text-cyan-200 mx-icon-shadow" />
                </button>
              )}
            </div>

            {/* DEAD-CENTER TRANSPORT: Prev · Play/Pause · Next */}
            <div className="flex items-center justify-center gap-1.5 sm:gap-2 shrink-0">
              {isLive && onPrevChannel ? (
                <button
                  type="button"
                  onClick={onPrevChannel}
                  aria-label="Previous channel"
                  title="Previous Channel (Down)"
                  className="w-8 h-8 sm:w-9 sm:h-9 vision-3d-orb flex items-center justify-center text-white cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 mx-icon-shadow" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => seekBy(-10)}
                  aria-label="Rewind 10 seconds"
                  title="-10s"
                  className="w-8 h-8 sm:w-9 sm:h-9 vision-3d-orb flex items-center justify-center text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 mx-icon-shadow" />
                </button>
              )}

              <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? 'Pause playback' : 'Play stream'}
                className="w-10 h-10 sm:w-11 sm:h-11 vision-3d-orb-active flex items-center justify-center text-white cursor-pointer"
              >
                {playing ? (
                  <Pause className="w-[18px] h-[18px] fill-current mx-icon-shadow" />
                ) : (
                  <Play className="w-[18px] h-[18px] fill-current ml-0.5 mx-icon-shadow" />
                )}
              </button>

              {isLive && onNextChannel ? (
                <button
                  type="button"
                  onClick={onNextChannel}
                  aria-label="Next channel"
                  title="Next Channel (Up)"
                  className="w-8 h-8 sm:w-9 sm:h-9 vision-3d-orb flex items-center justify-center text-white cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4 mx-icon-shadow" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => seekBy(10)}
                  aria-label="Forward 10 seconds"
                  title="+10s"
                  className="w-8 h-8 sm:w-9 sm:h-9 vision-3d-orb flex items-center justify-center text-white cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5 mx-icon-shadow" />
                </button>
              )}
            </div>

            {/* RIGHT WING: Multi-View · Corner Channel Wheel · Settings (iMPlayer Engine/EPG/Audio) · Ratio · PiP · Fullscreen */}
            <div className="flex items-center justify-end gap-1.5 min-w-0">
              {onToggleMultiView && !compactTile && (
                <button
                  type="button"
                  onClick={onToggleMultiView}
                  aria-label={multiViewActive ? 'Exit iMPlayer Multi-View' : 'Open iMPlayer Multi-View Split'}
                  title="iMPlayer Multi-View (2 Channels)"
                  className={`hidden sm:flex w-9 h-9 items-center justify-center cursor-pointer shrink-0 ${
                    multiViewActive ? 'vision-3d-orb-active text-amber-200' : 'vision-3d-orb text-white'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5 mx-icon-shadow" />
                </button>
              )}

              {onToggleChannelWheel && !compactTile && (
                <button
                  type="button"
                  onClick={onToggleChannelWheel}
                  aria-label={showChannelWheel ? 'Hide 3D channel wheel' : 'Show 3D channel wheel'}
                  title="Channel Wheel (or Double-Tap video)"
                  className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer shrink-0 ${
                    showChannelWheel ? 'vision-3d-orb-active text-amber-200' : 'vision-3d-orb text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 mx-icon-shadow" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setImSheetOpen((o) => !o)}
                aria-label="iMPlayer settings"
                title="iMPlayer Settings (EPG, Engine, Format, Buffer, Audio, Subtitles)"
                className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer shrink-0 ${
                  imSheetOpen ? 'vision-3d-orb-active text-amber-200' : 'vision-3d-orb text-white'
                }`}
              >
                <Settings className="w-3.5 h-3.5 mx-icon-shadow" />
              </button>

              {!compactTile && (
                <button
                  type="button"
                  onClick={handleCycleQuality}
                  aria-label={`Cycle quality (${selectedQuality})`}
                  title={`Quality: ${selectedQuality} (Auto · 4K · 2K · 1080p · 720p · 480p)`}
                  className={`hidden sm:flex h-9 px-2.5 rounded-full items-center justify-center font-mono text-[10px] font-black tracking-tight cursor-pointer shrink-0 ${
                    selectedQuality === '4K (2160p)' || selectedQuality === '2K (1440p)'
                      ? 'vision-3d-orb-active text-amber-200'
                      : 'vision-3d-orb text-white'
                  }`}
                >
                  {IMPLAYER_QUALITY_SHORT[selectedQuality]}
                </button>
              )}

              {!compactTile && (
                <button
                  type="button"
                  onClick={handleCycleAspect}
                  aria-label={`Cycle aspect ratio (${activeRatio})`}
                  title={`Aspect: ${activeRatio} (Default: Stretch)`}
                  className="hidden sm:flex w-9 h-9 vision-3d-orb items-center justify-center text-white cursor-pointer shrink-0"
                >
                  <Expand className="w-3.5 h-3.5 mx-icon-shadow" />
                </button>
              )}

              {!compactTile && (
                <button
                  type="button"
                  onClick={toggleNativePip}
                  aria-label="Picture-in-Picture"
                  title="Picture-in-Picture"
                  className="hidden md:flex w-9 h-9 vision-3d-orb items-center justify-center text-white cursor-pointer shrink-0"
                >
                  <PictureInPicture2 className="w-3.5 h-3.5 mx-icon-shadow" />
                </button>
              )}

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isTheaterFs ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isTheaterFs ? 'Exit Fullscreen' : 'Fullscreen'}
                className="w-8 h-8 sm:w-9 sm:h-9 vision-3d-orb flex items-center justify-center text-white cursor-pointer shrink-0"
              >
                {isTheaterFs ? (
                  <Minimize className="w-3.5 h-3.5 mx-icon-shadow" />
                ) : (
                  <Maximize className="w-3.5 h-3.5 mx-icon-shadow" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
