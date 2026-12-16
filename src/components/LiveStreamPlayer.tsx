import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import mpegts from 'mpegts.js';
import {
  Activity,
  ArrowLeft,
  Cast,
  Check,
  ChevronRight,
  Columns2,
  Cpu,
  Expand,
  Grid2x2,
  Headphones,
  Heart,
  History,
  Layers,
  ListVideo,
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
  Search,
  Settings,
  ShieldCheck,
  SkipBack,
  SkipForward,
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
import { CrystalOrbButton, CrystalRoundPill } from './CrystalOrbButton';

/** Remembers the fastest winning native transport per host (NEVER caches slow FFmpeg transcode at host level!) */
const hostTransportCache = new Map<string, ImPlayerTransportMode>();
/** Per-URL cache specifically for streams that genuinely needed FFmpeg Remux / Universal (e.g. 4K HEVC / AC3) */
const urlTransportCache = new Map<string, ImPlayerTransportMode>();

let cachedHevcMseSupport: boolean | null = null;
function detectBrowserHevcSupport(): boolean {
  if (cachedHevcMseSupport !== null) return cachedHevcMseSupport;
  try {
    if (typeof MediaSource !== 'undefined' && typeof MediaSource.isTypeSupported === 'function') {
      cachedHevcMseSupport =
        MediaSource.isTypeSupported('video/mp4; codecs="hvc1.1.6.L120.90"') ||
        MediaSource.isTypeSupported('video/mp4; codecs="hev1.1.6.L120.90"');
      return cachedHevcMseSupport;
    }
  } catch {
    // ignore
  }
  cachedHevcMseSupport = false;
  return false;
}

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
  /** IPTVnator-style in-player slide-over channel & category drawer */
  drawerChannels?: Array<{
    id: string;
    number: number;
    name: string;
    category: string;
    logoUrl?: string;
    accent?: string;
    mediaKind?: 'live' | 'movie' | 'series';
  }>;
  activeChannelId?: string | null;
  drawerTotalCount?: number;
  drawerQuery?: string;
  onDrawerQueryChange?: (q: string) => void;
  drawerCategories?: Array<{ id: string; name: string; count: number }>;
  drawerCategoryId?: string;
  onDrawerCategoryChange?: (catId: string) => void;
  onSelectDrawerChannel?: (channelId: string) => void;
  hasMoreDrawerChannels?: boolean;
  onLoadMoreDrawerChannels?: () => void;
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
  drawerChannels,
  activeChannelId,
  drawerTotalCount,
  drawerQuery = '',
  onDrawerQueryChange,
  drawerCategories,
  drawerCategoryId = 'ALL',
  onDrawerCategoryChange,
  onSelectDrawerChannel,
  hasMoreDrawerChannels = false,
  onLoadMoreDrawerChannels,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoSlotRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const mpegtsRef = useRef<mpegts.Player | null>(null);
  const sessionIdRef = useRef<string>(`imp_${Math.random().toString(36).slice(2, 10)}`);
  const zapSeqRef = useRef<number>(0);
  const userPausedRef = useRef<boolean>(false);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(initialMuted);
  const [volume, setVolume] = useState(88);
  const [brightness, setBrightness] = useState(100);
  const [buffering, setBuffering] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);
  const activeEngine = 'iMPlayer';
  const activeTransportRef = useRef<ImPlayerTransportMode>('ffmpeg-remux');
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
  const streamFormat = 'Auto (Smart)';
  const [userAgent, setUserAgent] = useState<string>(defaultUserAgent || IMPLAYER_USER_AGENTS[0]);
  const [selectedQuality, setSelectedQuality] = useState<ImPlayerQuality>(defaultQuality);
  const [audioTrack, setAudioTrack] = useState<string>(IMPLAYER_AUDIO_TRACKS[0]);
  const [audioDelay, setAudioDelay] = useState<string>('0ms');
  const [subtitleTrack, setSubtitleTrack] = useState<string>(IMPLAYER_SUBTITLES[0]);
  const [imSheetOpen, setImSheetOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('engine');
  const [guideDrawerOpen, setGuideDrawerOpen] = useState(false);
  const [drawerSearchOpen, setDrawerSearchOpen] = useState(false);
  const drawerScrollRef = useRef<HTMLDivElement | null>(null);
  const drawerRafRef = useRef<number | null>(null);
  const [drawerScrollTop, setDrawerScrollTop] = useState(0);
  const [drawerViewportH, setDrawerViewportH] = useState(520);

  useEffect(() => {
    if (!guideDrawerOpen) return;
    const el = drawerScrollRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientHeight > 0) setDrawerViewportH(el.clientHeight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (drawerRafRef.current !== null) {
        cancelAnimationFrame(drawerRafRef.current);
        drawerRafRef.current = null;
      }
    };
  }, [guideDrawerOpen]);

  const handleDrawerVirtualScroll = () => {
    if (drawerRafRef.current !== null) return;
    drawerRafRef.current = requestAnimationFrame(() => {
      drawerRafRef.current = null;
      const el = drawerScrollRef.current;
      if (!el) return;
      setDrawerScrollTop(el.scrollTop);
      if (
        hasMoreDrawerChannels &&
        onLoadMoreDrawerChannels &&
        el.scrollTop + el.clientHeight >= el.scrollHeight - 420
      ) {
        onLoadMoreDrawerChannels();
      }
    });
  };

  const autoReconnectRef = useRef(autoReconnect);
  autoReconnectRef.current = autoReconnect;
  const selectedQualityRef = useRef(selectedQuality);
  selectedQualityRef.current = selectedQuality;
  const onStreamDeadRef = useRef(onStreamDead);
  onStreamDeadRef.current = onStreamDead;
  const onStreamAliveRef = useRef(onStreamAlive);
  onStreamAliveRef.current = onStreamAlive;

  const lastZapReleaseAtRef = useRef<number>(0);

  const applyQualityPreset = (nextQ: ImPlayerQuality) => {
    selectedQualityRef.current = nextQ;
    setSelectedQuality(nextQ);

    let switchedTrackLabel = '';

    // 1. Multi-bitrate HLS: immediately switch current, next, and load level!
    if (hlsRef.current && hlsRef.current.levels && hlsRef.current.levels.length > 1) {
      const lvlPairs = hlsRef.current.levels.map((l, idx) => ({ idx, height: l.height || 0 }));
      const matched = matchQualityToHlsLevel(nextQ, lvlPairs);
      hlsRef.current.currentLevel = matched;
      hlsRef.current.nextLevel = matched;
      hlsRef.current.loadLevel = matched;
      setActiveLevelIdx(matched);
      if (matched >= 0 && hlsRef.current.levels[matched]?.height) {
        switchedTrackLabel = `${hlsRef.current.levels[matched].height}p`;
      }
    } else if (nextQ === 'Auto (Best)') {
      setActiveLevelIdx(-1);
    }

    // 2. Active iMPlayer remux/universal stream: reload cleanly with the exact requested resolution target (4k/2k/1080p/720p/480p or back to Auto)
    const isServerStream =
      activeTransportRef.current === 'ffmpeg-universal' ||
      activeTransportRef.current === 'ffmpeg-remux';
    if (isServerStream && (nextQ !== 'Auto (Best)' || activeTransportRef.current === 'ffmpeg-universal')) {
      setBuffering(true);
      setReloadNonce((n) => n + 1);
      flashActionHint(`Quality · ${IMPLAYER_QUALITY_SHORT[nextQ]}`);
      onToast?.(`iMPlayer Quality · ${nextQ}`);
      return;
    }

    // 3. Single-bitrate native streams: engage GPU Crystal Super-Resolution on 4K / 2K with ZERO buffering!
    const isEnhanced = !switchedTrackLabel && (nextQ === '4K (2160p)' || nextQ === '2K (1440p)');
    const note = switchedTrackLabel
      ? `iMPlayer Quality · ${nextQ} (${switchedTrackLabel})`
      : isEnhanced
      ? `iMPlayer Quality · ${nextQ} Crystal Sharpness ON`
      : `iMPlayer Quality · ${nextQ}`;
    flashActionHint(IMPLAYER_QUALITY_SHORT[nextQ]);
    onToast?.(note);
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
      onPlay: () => {
        userPausedRef.current = false;
        videoRef.current?.play().catch(() => {});
      },
      onPause: () => {
        userPausedRef.current = true;
        videoRef.current?.pause();
        try {
          mpegtsRef.current?.pause();
        } catch {
          // ignore
        }
      },
      onPrev: onPrevChannel,
      onNext: onNextChannel,
      onSeekBackward: () => seekBy(-10),
      onSeekForward: () => seekBy(10),
    });
  }, [title, nowPlaying, subtitle, posterUrl, playing, onPrevChannel, onNextChannel]);

  // ==================== ZERO-FREEZE UNIFIED iMPlayer ENGINE ====================
  useEffect(() => {
    const slot = videoSlotRef.current;
    if (!slot || !streamUrl) return;

    userPausedRef.current = false;
    let destroyed = false;
    let probeAbort: AbortController | null = null;
    let connectTimer: number | null = null;
    let waitingDebounceTimer: number | null = null;
    let stallMonitorInterval: number | null = null;
    let reconnectBackoffTimer: number | null = null;
    let activeZapSeq = 0;
    const isNativeElectron = Boolean(getNativeWindowsBridge());
    const uaKey = resolveImPlayerUaKey(userAgent);
    const sid = sessionIdRef.current;
    const prevZap = zapSeqRef.current;
    const zap = ++zapSeqRef.current;
    activeZapSeq = zap;
    const hlsProfile = getHlsLiveProfile(bufferMode);
    const tsProfile = getMpegtsBufferProfile(bufferMode);
    const is4kChannel = /\b(4k|uhd|2160p?|hevc|h\.?265)\b/i.test(title);

    setCurrentTime(0);
    setDuration(0);
    setVideoQuality('');
    setBufferHealthSec(0);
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
    const clearWaitingDebounce = () => {
      if (waitingDebounceTimer !== null) {
        window.clearTimeout(waitingDebounceTimer);
        waitingDebounceTimer = null;
      }
    };
    const clearTimers = () => {
      if (connectTimer !== null) {
        window.clearTimeout(connectTimer);
        connectTimer = null;
      }
      clearWaitingDebounce();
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
        clearWaitingDebounce();
        if (connectTimer !== null) {
          window.clearTimeout(connectTimer);
          connectTimer = null;
        }
        activeFirstFrameHook?.();
        setBuffering(false);
        setStreamError(null);
        updateQualityFromVideo(v);
      });
      v.addEventListener('canplay', () => {
        if (destroyed) return;
        clearWaitingDebounce();
        if (connectTimer !== null) {
          window.clearTimeout(connectTimer);
          connectTimer = null;
        }
        setBuffering(false);
      });
      v.addEventListener('canplaythrough', () => {
        if (destroyed) return;
        clearWaitingDebounce();
        setBuffering(false);
      });
      v.addEventListener('playing', () => {
        if (destroyed) return;
        // Ironclad Pause guard: NEVER let MSE/mpegts auto-resume a user-paused channel!
        if (userPausedRef.current) {
          v.pause();
          try {
            mpegtsRef.current?.pause();
          } catch {
            // ignore
          }
          setPlaying(false);
          setBuffering(false);
          return;
        }
        clearWaitingDebounce();
        if (connectTimer !== null) {
          window.clearTimeout(connectTimer);
          connectTimer = null;
        }
        activeFirstFrameHook?.();
        setPlaying(true);
        setBuffering(false);
        setStreamError(null);
        updateQualityFromVideo(v);
      });
      v.addEventListener('pause', () => {
        if (!destroyed) {
          clearWaitingDebounce();
          setPlaying(false);
        }
      });
      v.addEventListener('waiting', () => {
        if (destroyed) return;
        // If playback hasn't started yet, show buffering immediately
        if (v.currentTime <= 0.1) {
          setBuffering(true);
          return;
        }
        // Instant timestamp discontinuity gap-hop: if MSE already buffered a range slightly ahead, hop over the micro-hole seamlessly!
        try {
          for (let b = 0; b < v.buffered.length; b++) {
            const bStart = v.buffered.start(b);
            const bEnd = v.buffered.end(b);
            if (bStart > v.currentTime + 0.05 && bStart - v.currentTime <= 4.0 && bEnd > bStart + 0.25) {
              v.currentTime = bStart + 0.05;
              return;
            }
          }
        } catch {
          // ignore
        }
        // Debounce brief MSE micro-waits (450ms) so the spinner never flashes on 50ms segment boundaries
        clearWaitingDebounce();
        waitingDebounceTimer = window.setTimeout(() => {
          waitingDebounceTimer = null;
          if (!destroyed && !v.paused && v.readyState < 3) {
            setBuffering(true);
          }
        }, 450);
      });
      v.addEventListener('timeupdate', () => {
        if (destroyed) return;
        setCurrentTime(v.currentTime);
        if (isFinite(v.duration)) setDuration(v.duration);
        setBufferHealthSec(computeBufferedAhead(v));
        if (v.currentTime > 0.05) {
          clearWaitingDebounce();
          if (connectTimer !== null) {
            window.clearTimeout(connectTimer);
            connectTimer = null;
          }
          activeFirstFrameHook?.();
          setBuffering(false);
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
      if (destroyed || userPausedRef.current) return;
      v.play().catch(() => {
        if (destroyed || userPausedRef.current) return;
        v.muted = true;
        mutedRef.current = true;
        setMuted(true);
        v.play().catch(() => {});
      });
    };

    const runPipeline = async () => {
      const isXtreamPath = /\/(?:live|movie|series)\/[^/]+\/[^/]+\/\d+/i.test(streamUrl);
      // Single-Connection (maxConnections: 1) Ultra-Fast Zap Handshake:
      // Wait cleanly for server to finish killing the previous channel's FFmpeg & upstream TCP socket,
      // AND guarantee a brief ~200ms panel slot-release window even when unmount sendBeacon fired 1ms earlier!
      if (!isNativeElectron && prevZap > 0) {
        try {
          const relRes = await Promise.race([
            fetch(`/api/iptv/release?sid=${encodeURIComponent(sid)}&zap=${prevZap}`, {
              method: 'POST',
              keepalive: true,
            }).then((r) => (r.ok ? (r.json() as Promise<{ released?: number }>) : null)),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 180)),
          ]);
          if (isXtreamPath) {
            const elapsedSinceRelease = Date.now() - lastZapReleaseAtRef.current;
            const needWaitMs =
              relRes && (relRes.released ?? 0) > 0
                ? 200
                : Math.max(0, 200 - elapsedSinceRelease);
            if (needWaitMs > 15) {
              await new Promise((resolve) => setTimeout(resolve, needWaitMs));
            }
          }
        } catch {
          // ignore
        }
      }
      if (destroyed) return;

      let primaryKind = classifyStreamUrlKind(streamUrl);
      const hostKey = extractStreamHostKey(streamUrl);
      const cachedUrlTransport = urlTransportCache.get(streamUrl);
      const cached = cachedUrlTransport ?? (hostKey ? hostTransportCache.get(hostKey) : undefined);

      // Fast probe ONLY for extensionless non-Xtream URLs when host isn't cached yet
      if (
        !isNativeElectron &&
        !isXtreamPath &&
        !cached &&
        primaryKind === 'unknown' &&
        /^https?:\/\//i.test(streamUrl) &&
        streamFormat === 'Auto (Smart)'
      ) {
        probeAbort = new AbortController();
        const probeTimer = window.setTimeout(() => probeAbort?.abort(), 2200);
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
          // Proceed straight to iMPlayer pipeline
        } finally {
          window.clearTimeout(probeTimer);
        }
      }

      if (destroyed) return;

      const hlsSupported = Hls.isSupported();
      const mpegtsSupported = mpegts.isSupported();
      const browserSupportsHevc = detectBrowserHevcSupport();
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
        is4kHint: is4kChannel,
        browserSupportsHevc,
        qualityPreset: selectedQualityRef.current,
      });

      // Only append fallbackUrl if it is a genuinely different mirror (not just the .ts/.m3u8 sibling already in queue!)
      const stripMediaExt = (u: string) => u.trim().replace(/\.(?:ts|m3u8|m3u)(?=$|\?)/i, '');
      const hasDistinctFallback =
        Boolean(fallbackUrl && fallbackUrl.trim()) &&
        stripMediaExt(fallbackUrl!) !== stripMediaExt(streamUrl);

      if (hasDistinctFallback && fallbackUrl) {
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
          is4kHint: is4kChannel,
          browserSupportsHevc,
          qualityPreset: selectedQualityRef.current,
        });
        for (const item of fbAttempts) {
          if (!queue.some((q) => q.transport === item.transport && q.url === item.url)) {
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

        // Only skip codecFallbackOnly FFmpeg stages if the URL explicitly returned 404/410 (Not Found/Gone)
        // NEVER skip on 403/5xx/codec errors so FFmpeg Universal (fMP4 H.264+AAC) rescues every real channel!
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
          // Quietly keep trying the last healthy iMPlayer stream if Auto-Reconnect is ON (no nagging banner!)
          if (isLive && autoReconnectRef.current && lastWorkingIdx >= 0 && liveAutoReconnects < 4) {
            liveAutoReconnects += 1;
            const waitMs = Math.min(1200 * liveAutoReconnects, 4000);
            tryAtIndex(lastWorkingIdx, waitMs, true);
            return;
          }
          setBuffering(false);
          setStreamError('Stream did not respond in time. Tap Retry to reconnect in iMPlayer.');
          return;
        }

        cursor = resolvedIdx + 1;
        const baseSpec = queue[resolvedIdx];
        // Give every attempt its own monotonic zap seq so releasing a failed attempt NEVER races and kills the next attempt!
        const attemptZap = resolvedIdx === 0 ? zap : ++zapSeqRef.current;
        activeZapSeq = attemptZap;
        const attemptUrl = baseSpec.url.includes('&zap=')
          ? baseSpec.url.replace(/([?&]zap=)\d+/, `$1${attemptZap}`)
          : baseSpec.url;
        const spec: ImPlayerAttemptSpec =
          attemptUrl === baseSpec.url ? baseSpec : { ...baseSpec, url: attemptUrl };
        const video = mountFreshVideo();

        activeTransportRef.current = spec.transport;
        setBuffering(true);
        setStreamError(null);
        setUsingFallback(spec.isFallback);

        let advanced = false;
        let hasStartedPlayback = false;
        let phase2Extended = false;
        let lastObservedTime = 0;
        let stalledSinceMs: number | null = null;
        let stallRecoveryCount = 0;
        const isXtreamStream = /\/(?:live|movie|series)\/[^/]+\/[^/]+\/\d+/i.test(streamUrl);

        const releaseCurrentZapSlot = () => {
          if (!isNativeElectron && isXtreamStream) {
            fetch(`/api/iptv/release?sid=${encodeURIComponent(sid)}&zap=${attemptZap}`, {
              method: 'POST',
              keepalive: true,
            }).catch(() => {});
          }
        };

        const advanceOnce = (jumpToTransport?: 'ffmpeg-remux' | 'ffmpeg-universal') => {
          if (advanced || destroyed) return;
          advanced = true;
          activeFirstFrameHook = null;
          clearTimers();
          releaseCurrentZapSlot();
          const failoverPause = isXtreamStream ? 220 : 0;
          const nextIdx = cursor;
          const prevBase = spec.url.replace(/\?.*$/, '');
          const nextBase = queue[nextIdx]?.url.replace(/\?.*$/, '') || '';
          if (queue[nextIdx]?.isFallback || (nextBase && nextBase !== prevBase)) {
            sawDefinitiveDeadHttp = false;
          }
          if (jumpToTransport) {
            const targetIdx = queue.findIndex((q, qIdx) => qIdx >= cursor && q.transport === jumpToTransport);
            if (targetIdx >= 0) {
              tryAtIndex(targetIdx, failoverPause, true);
              return;
            }
          }
          tryAtIndex(cursor, failoverPause, false);
        };

        const markHostHealthy = () => {
          sawAnyLiveResponse = true;
          hasStartedPlayback = true;
          lastWorkingIdx = resolvedIdx;
          liveAutoReconnects = 0;
          stallRecoveryCount = 0;
          stalledSinceMs = null;
          clearWaitingDebounce();
          onStreamAliveRef.current?.();
          // Cache zero-CPU remux & native transports at host level so subsequent channels start on Attempt #1 instantly;
          // cache CPU-heavy universal transcode per-URL only.
          if (spec.transport === 'ffmpeg-universal') {
            urlTransportCache.set(streamUrl, spec.transport);
          } else if (spec.hostKey) {
            hostTransportCache.set(spec.hostKey, spec.transport);
          }
        };

        activeFirstFrameHook = () => {
          if (!hasStartedPlayback) {
            markHostHealthy();
          }
        };

        // 2-Phase Smart Watchdog (Responsive & NEVER resets in an infinite loop!)
        const armConnectWatchdog = (ms: number) => {
          if (connectTimer !== null) {
            window.clearTimeout(connectTimer);
            connectTimer = null;
          }
          connectTimer = window.setTimeout(() => {
            if (!destroyed && !hasStartedPlayback && video.readyState < 2 && video.currentTime === 0) {
              advanceOnce(is4kChannel && spec.transport !== 'ffmpeg-universal' ? 'ffmpeg-universal' : undefined);
            }
          }, ms);
        };

        const extendPhase2WatchdogOnce = (ms: number) => {
          if (phase2Extended || hasStartedPlayback || destroyed) return;
          phase2Extended = true;
          armConnectWatchdog(ms);
        };

        const initialWatchdogMs =
          spec.transport === 'direct-hls' && !isNativeElectron
            ? 3200
            : spec.transport === 'ffmpeg-universal'
            ? 14500
            : spec.transport === 'ffmpeg-remux'
            ? is4kChannel
              ? 12000
              : 9500
            : spec.transport === 'proxy-ts' || spec.transport === 'direct-ts'
            ? 6800
            : 5200;
        armConnectWatchdog(initialWatchdogMs);

        // Calm Zero-Reconnect Mid-Stream Stall Watchdog + 4K HEVC Rescue (runs every 1.0s)
        stallMonitorInterval = window.setInterval(() => {
          if (destroyed || advanced || !hasStartedPlayback || video.paused) {
            stalledSinceMs = null;
            return;
          }
          // 4K / HEVC Black-Screen Rescue: audio/clock advances (>1.2s) while videoWidth is 0 -> silently re-open with H.264!
          if (
            video.currentTime > 1.2 &&
            video.videoWidth === 0 &&
            spec.transport !== 'ffmpeg-universal' &&
            !isNativeElectron
          ) {
            advanceOnce('ffmpeg-universal');
            return;
          }
          const curT = video.currentTime;
          if (Math.abs(curT - lastObservedTime) > 0.05) {
            lastObservedTime = curT;
            stalledSinceMs = null;
            stallRecoveryCount = 0;
            clearWaitingDebounce();
            setBuffering(false);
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

          // Check actual buffered frames ahead BEFORE ever disturbing a live connection
          let bufferAhead = 0;
          let nudged = false;
          for (let b = 0; b < video.buffered.length; b++) {
            const bStart = video.buffered.start(b);
            const bEnd = video.buffered.end(b);
            if (bEnd > video.currentTime) {
              bufferAhead = Math.max(bufferAhead, bEnd - video.currentTime);
            }
            if (!nudged && bEnd > video.currentTime + 0.35) {
              const target = Math.max(bStart + 0.1, Math.min(video.currentTime + 0.5, bEnd - 0.35));
              if (target > video.currentTime + 0.05) {
                try {
                  video.currentTime = target;
                  nudged = true;
                } catch {
                  // ignore
                }
              }
            }
          }

          if (action === 'nudge' || bufferAhead >= 0.35) {
            if (!nudged && hlsRef.current && isLive) {
              hlsRef.current.startLoad(-1);
            }
            attemptAutoPlay(video);
            return;
          }

          setBuffering(true);
          if (action === 'reconnect') {
            if (hlsRef.current) {
              hlsRef.current.startLoad(-1);
              attemptAutoPlay(video);
            } else if (mpegtsRef.current) {
              // Release Xtream 1-connection slot cleanly FIRST, wait 280ms, then reload silently!
              const activeTs = mpegtsRef.current;
              releaseCurrentZapSlot();
              try {
                activeTs.unload();
              } catch {
                // ignore
              }
              reconnectBackoffTimer = window.setTimeout(() => {
                if (destroyed || advanced || mpegtsRef.current !== activeTs) return;
                try {
                  activeTs.load();
                  attemptAutoPlay(video);
                } catch {
                  advanceOnce();
                }
              }, isXtreamStream ? 280 : 120);
            } else {
              video.load();
              attemptAutoPlay(video);
            }
          } else {
            advanceOnce();
          }
        }, 1000);

        const isHlsTransport =
          (spec.transport === 'direct-hls' || spec.transport === 'proxy-hls') && hlsSupported;

        if (isHlsTransport) {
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
            maxBufferSize: 90 * 1000 * 1000,
            backBufferLength: hlsProfile.backBufferLength,
            maxBufferHole: 1.0,
            maxFragLookUpTolerance: 0.5,
            maxStarvationDelay: 4,
            highBufferWatchdogPeriod: 1,
            nudgeMaxRetry: 15,
            nudgeOffset: 0.25,
            appendErrorMaxRetry: 6,
            liveSyncDurationCount: hlsProfile.liveSyncDurationCount,
            liveMaxLatencyDurationCount: hlsProfile.liveMaxLatencyDurationCount,
            abrEwmaDefaultEstimate: 5_500_000,
            manifestLoadingTimeOut: isDirect ? 4500 : hlsProfile.manifestLoadingTimeOut,
            manifestLoadingMaxRetry: isDirect ? 0 : 1,
            manifestLoadingRetryDelay: 350,
            levelLoadingTimeOut: isDirect ? 5000 : hlsProfile.manifestLoadingTimeOut,
            levelLoadingMaxRetry: isDirect ? 1 : hlsProfile.levelLoadingMaxRetry,
            levelLoadingRetryDelay: 350,
            fragLoadingTimeOut: hlsProfile.fragLoadingTimeOut,
            fragLoadingMaxRetry: isDirect ? 1 : hlsProfile.fragLoadingMaxRetry,
            fragLoadingRetryDelay: 300,
            capLevelToPlayerSize: false,
          });
          hlsRef.current = hls;
          hls.attachMedia(video);
          hls.on(Hls.Events.MEDIA_ATTACHED, () => {
            if (!destroyed) hls.loadSource(spec.url);
          });
          hls.on(Hls.Events.MANIFEST_PARSED, (_ev, data) => {
            if (destroyed) return;
            sawAnyLiveResponse = true;
            extendPhase2WatchdogOnce(is4kChannel ? 3200 : 7500);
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
            extendPhase2WatchdogOnce(is4kChannel ? 3200 : 7500);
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
            // CRITICAL: Only auto-play on first buffer — NEVER override a user's Pause!
            if (!hasStartedPlayback && !userPausedRef.current) {
              attemptAutoPlay(video);
            }
          });
          hls.on(Hls.Events.ERROR, (_ev, data) => {
            if (!data.fatal) return;
            const httpCode = data.response?.code;
            if (httpCode === 404 || httpCode === 410) {
              sawDefinitiveDeadHttp = true;
              advanceOnce();
              return;
            }
            if (
              httpCode === 401 ||
              httpCode === 403 ||
              httpCode === 415 ||
              httpCode === 500 ||
              httpCode === 502 ||
              httpCode === 503 ||
              httpCode === 504
            ) {
              advanceOnce();
              return;
            }
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              sawAnyLiveResponse = true;
              if (mediaRecoveries === 0 && !is4kChannel) {
                mediaRecoveries += 1;
                hls.recoverMediaError();
                return;
              }
              advanceOnce(is4kChannel ? 'ffmpeg-universal' : 'ffmpeg-remux');
              return;
            }
            if (
              data.type === Hls.ErrorTypes.NETWORK_ERROR &&
              hasStartedPlayback &&
              networkRecoveries < 4
            ) {
              networkRecoveries += 1;
              hls.startLoad();
              return;
            }
            advanceOnce();
          });
          return;
        }

        const isMpegTsTransport =
          (spec.transport === 'direct-ts' ||
            spec.transport === 'proxy-ts' ||
            spec.transport === 'ffmpeg-remux' ||
            spec.transport === 'ffmpeg-universal') &&
          !spec.isMp4Remux &&
          mpegtsSupported;

        if (isMpegTsTransport) {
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
                if (code === 404 || code === 410) {
                  sawDefinitiveDeadHttp = true;
                  advanceOnce();
                  return;
                }
                if (code === 401 || code === 403) {
                  advanceOnce();
                  return;
                }
                // Silent internal codec escalation inside iMPlayer (ZERO visible player switching!)
                if (
                  (spec.transport === 'proxy-ts' || spec.transport === 'direct-ts') &&
                  (detailStr.includes('media') || detailStr.includes('codec') || detailStr.includes('format'))
                ) {
                  sawAnyLiveResponse = true;
                  advanceOnce(is4kChannel ? 'ffmpeg-universal' : 'ffmpeg-remux');
                  return;
                }
                if (spec.transport === 'ffmpeg-remux' && detailStr.includes('media')) {
                  sawAnyLiveResponse = true;
                  advanceOnce('ffmpeg-universal');
                  return;
                }
                advanceOnce();
              }
            );
            // Server keepalive already absorbs upstream Xtream socket drops; if an edge still closes cleanly,
            // release the slot first and quietly resume after 320ms without flashing "Reconnecting".
            player.on(mpegts.Events.LOADING_COMPLETE, () => {
              if (!isLive || destroyed || advanced || userPausedRef.current) return;
              if (autoReconnectRef.current && hasStartedPlayback && tsEofReconnects < 6) {
                tsEofReconnects += 1;
                releaseCurrentZapSlot();
                try {
                  player.unload();
                } catch {
                  // ignore
                }
                reconnectBackoffTimer = window.setTimeout(() => {
                  if (destroyed || advanced || userPausedRef.current || mpegtsRef.current !== player) return;
                  try {
                    player.load();
                    attemptAutoPlay(video);
                  } catch {
                    advanceOnce();
                  }
                }, isXtreamStream ? 320 : 150);
                return;
              }
              advanceOnce();
            });
            player.on(mpegts.Events.STATISTICS_INFO, (info: { speed?: number }) => {
              if (destroyed || !info || typeof info.speed !== 'number') return;
              const kbps = Math.round(info.speed * 8);
              if (kbps > 0 && kbps < 150000) {
                sawAnyLiveResponse = true;
                extendPhase2WatchdogOnce(
                  spec.transport === 'ffmpeg-universal' ? 13000 : is4kChannel ? 11000 : 8500
                );
                setStreamStats((prev) => ({ ...prev, bitrateKbps: kbps }));
              }
            });
            player.on(
              mpegts.Events.MEDIA_INFO,
              (info?: { hasVideo?: boolean; hasAudio?: boolean; videoCodec?: string }) => {
                if (destroyed || advanced) return;
                sawAnyLiveResponse = true;
                tsEofReconnects = 0;
                const vCodec = String(info?.videoCodec || '').toLowerCase();
                // Escalate at 0ms if Chrome MSE cannot decode HEVC (on non-HEVC browser) OR H.264 10-bit/4:2:2/4:4:4 profiles!
                const unsupportedH264Profile =
                  vCodec.startsWith('avc1.6e') || // High 10 (10-bit H.264)
                  vCodec.startsWith('avc1.7a') || // High 4:2:2
                  vCodec.startsWith('avc1.f4'); // High 4:4:4
                const unsupportedHevc = !browserSupportsHevc && (vCodec.includes('hev') || vCodec.includes('hvc'));
                if (
                  spec.transport !== 'ffmpeg-universal' &&
                  !isNativeElectron &&
                  (unsupportedHevc || unsupportedH264Profile || (info?.hasVideo === false && info?.hasAudio === false))
                ) {
                  advanceOnce('ffmpeg-universal');
                  return;
                }
                // Wait for real decoded video frames (playing / timeupdate) before clearing connectTimer,
                // so a silent unplayable codec can NEVER hang forever!
                extendPhase2WatchdogOnce(is4kChannel ? 9000 : 6000);
                attemptAutoPlay(video);
              }
            );
            player.load();
            attemptAutoPlay(video);
          } catch {
            advanceOnce();
          }
          return;
        }

        // Direct GPU HTML5 VOD / Safari HLS / Fragmented-MP4
        video.src = spec.url;
        const onErr = () => {
          advanceOnce();
        };
        const onReady = () => {
          markHostHealthy();
          clearWaitingDebounce();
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
      // Zero-delay parallel upstream release the exact microsecond the user switches channels!
      if (!isNativeElectron && sid) {
        lastZapReleaseAtRef.current = Date.now();
        const relUrl = `/api/iptv/release?sid=${encodeURIComponent(sid)}&zap=${activeZapSeq || zap}`;
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          try {
            navigator.sendBeacon(relUrl);
          } catch {
            fetch(relUrl, { method: 'POST', keepalive: true }).catch(() => {});
          }
        } else {
          fetch(relUrl, { method: 'POST', keepalive: true }).catch(() => {});
        }
      }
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
      } else if (e.key === 'g' || e.key === 'G') {
        if (drawerChannels && drawerChannels.length > 0) {
          e.preventDefault();
          setGuideDrawerOpen((open) => !open);
        }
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
  }, [compactTile, isLive, onNextChannel, onPrevChannel, hasLastChannel, onLastChannel, onJumpChannelNumber, muted, isTheaterFs, drawerChannels]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      userPausedRef.current = false;
      // On live channels, if user paused for >8s, snap smoothly back to the live edge on resume
      if (isLive && v.buffered.length > 0) {
        try {
          const bEnd = v.buffered.end(v.buffered.length - 1);
          const bStart = v.buffered.start(v.buffered.length - 1);
          if (bEnd - v.currentTime > 8) {
            v.currentTime = Math.max(bStart, bEnd - 0.6);
          }
        } catch {
          // ignore
        }
      }
      try {
        mpegtsRef.current?.play();
      } catch {
        // ignore
      }
      v.play().catch(() => {});
      setPlaying(true);
    } else {
      userPausedRef.current = true;
      v.pause();
      try {
        mpegtsRef.current?.pause();
      } catch {
        // ignore
      }
      setPlaying(false);
      setBuffering(false);
    }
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
    if (!v) return;
    if (isFinite(v.duration) && v.duration > 0) {
      v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + delta));
      flashActionHint(delta > 0 ? `+${delta}s` : `${delta}s`);
    } else if (v.buffered.length > 0) {
      const bStart = v.buffered.start(0);
      const bEnd = v.buffered.end(v.buffered.length - 1);
      const clamped = Math.max(bStart + 0.1, Math.min(bEnd - 0.3, v.currentTime + delta));
      if (Math.abs(clamped - v.currentTime) > 0.2) {
        v.currentTime = clamped;
        flashActionHint(delta > 0 ? `+${delta}s` : `${delta}s`);
      } else {
        flashActionHint(delta > 0 ? 'Live Edge' : 'Live Buffer Start');
      }
    }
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

  // M3UAndroid-style Remote Cast / DLNA / AirPlay trigger (real Remote Playback API)
  const handleCastRemote = async () => {
    const v = videoRef.current as (HTMLVideoElement & {
      remote?: { prompt?: () => Promise<void> };
      webkitShowPlaybackTargetPicker?: () => void;
    }) | null;
    if (!v) return;
    try {
      if (v.remote && typeof v.remote.prompt === 'function') {
        await v.remote.prompt();
        return;
      }
      if (typeof v.webkitShowPlaybackTargetPicker === 'function') {
        v.webkitShowPlaybackTargetPicker();
        return;
      }
      onToast?.('Cast / DLNA requires Chrome Cast or AirPlay on this device');
    } catch {
      onToast?.('No Cast / DLNA receivers found on local network');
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

      // DOUBLE-TAP / DOUBLE-CLICK: Summon (or toggle) the Home-Style 3D Horizontal Channel Wheel!
      if (sinceLast < 320) {
        lastTapTimeRef.current = 0;
        if (tapTimerRef.current) {
          window.clearTimeout(tapTimerRef.current);
          tapTimerRef.current = null;
        }
        if (onToggleChannelWheel) {
          onToggleChannelWheel();
          flashActionHint(showChannelWheel ? 'Wheel Hidden' : '3D Channel Wheel');
        } else {
          toggleFullscreen();
        }
        return;
      }

      lastTapTimeRef.current = now;
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
      // SINGLE-TAP: If the 3D Wheel is open, 1 tap on the video IMMEDIATELY hides the wheel!
      // Otherwise 1 tap cleanly toggles the crystal HUD controls.
      tapTimerRef.current = window.setTimeout(() => {
        tapTimerRef.current = null;
        if (showChannelWheel && onHideChannelWheel) {
          onHideChannelWheel();
          return;
        }
        if (showHud && !imSheetOpen) {
          setShowHud(false);
        } else {
          bumpHud();
        }
      }, 240);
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
      {/* Hardware GPU 4K / 2K Unsharp-Mask Crystal Super-Resolution SVG Filters */}
      <svg aria-hidden="true" className="absolute w-0 h-0 pointer-events-none">
        <defs>
          <filter id="implayer-sr-4k" colorInterpolationFilters="sRGB">
            <feConvolveMatrix
              order="3"
              kernelMatrix="0 -0.35 0 -0.35 2.4 -0.35 0 -0.35 0"
              preserveAlpha="true"
            />
          </filter>
          <filter id="implayer-sr-2k" colorInterpolationFilters="sRGB">
            <feConvolveMatrix
              order="3"
              kernelMatrix="0 -0.2 0 -0.2 1.8 -0.2 0 -0.2 0"
              preserveAlpha="true"
            />
          </filter>
        </defs>
      </svg>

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
            filter:
              selectedQuality === '4K (2160p)'
                ? `url(#implayer-sr-4k) brightness(${brightness}%) contrast(1.06) saturate(1.07)`
                : selectedQuality === '2K (1440p)'
                ? `url(#implayer-sr-2k) brightness(${brightness}%) contrast(1.03) saturate(1.04)`
                : `brightness(${brightness}%)`,
            transform: videoFitStyle.scale !== 1 ? `scale(${videoFitStyle.scale})` : undefined,
          }}
        />
      </div>

      {/* Clean Silent Pure-Transparent Water-Drop Buffering Orb */}
      {buffering && !screenLocked && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div
            style={{
              background:
                'radial-gradient(circle at 30% 24%, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.05) 44%, rgba(255,255,255,0.01) 72%, rgba(255,255,255,0.16) 100%)',
              border: '1.25px solid rgba(255,255,255,0.68)',
              boxShadow:
                '0 10px 24px -6px rgba(0,0,0,0.45), inset 0 2px 4px rgba(255,255,255,0.75), inset 0 -3px 6px rgba(0,0,0,0.2)',
              backdropFilter: 'blur(5px) saturate(145%)',
              WebkitBackdropFilter: 'blur(5px) saturate(145%)',
            }}
            className="w-12 h-12 rounded-full flex items-center justify-center text-white"
          >
            <Loader2 className="w-5 h-5 animate-spin text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]" />
          </div>
        </div>
      )}

      {/* ==================== 100% FULLY TRANSPARENT FLOATING VERTICAL SIDE CHANNEL LIST (60FPS VIRTUALIZED 14K+) ==================== */}
      {/* ZERO background card, ZERO opaque backdrop, ONLY clean floating channels straight over live video! */}
      {!screenLocked && !compactTile && guideDrawerOpen && drawerChannels && (() => {
        const ROW_H = 54;
        const totalLoaded = drawerChannels.length;
        const totalHeight = totalLoaded * ROW_H + (hasMoreDrawerChannels ? 52 : 8);
        const startIdx = Math.max(0, Math.floor(drawerScrollTop / ROW_H) - 6);
        const endIdx = Math.min(
          totalLoaded - 1,
          Math.ceil((drawerScrollTop + drawerViewportH) / ROW_H) + 6
        );
        const visibleRows: number[] = [];
        for (let i = startIdx; i <= endIdx; i++) visibleRows.push(i);

        return (
          <aside
            data-testid="iptv-player-guide-drawer"
            onClick={(e) => e.stopPropagation()}
            className="absolute top-2 right-2 bottom-20 z-45 w-[270px] sm:w-[330px] max-w-[82vw] flex flex-col overflow-hidden pointer-events-auto"
            style={{ background: 'transparent' }}
          >
            {/* Minimal Floating Water-Drop Controls (Zero Opaque Header Box!) */}
            <div className="px-2 py-1.5 flex items-center justify-end gap-2 shrink-0">
              <span
                className="mr-auto text-[11px] font-extrabold text-white/95 tabular-nums tracking-wide"
                style={{ textShadow: '0 2px 8px rgba(0,0,0,0.96), 0 0 4px rgba(0,0,0,0.9)' }}
              >
                {(drawerTotalCount ?? totalLoaded).toLocaleString()} Channels
              </span>
              {onDrawerQueryChange && (
                <CrystalOrbButton
                  icon={<Search className="w-3.5 h-3.5" />}
                  size="xs"
                  active={drawerSearchOpen || Boolean(drawerQuery)}
                  theme={activeTheme}
                  ariaLabel="Search channels in side list"
                  onClick={() => setDrawerSearchOpen((s) => !s)}
                />
              )}
              <CrystalOrbButton
                icon={<X className="w-3.5 h-3.5" />}
                size="xs"
                theme={activeTheme}
                ariaLabel="Close channel list"
                onClick={() => setGuideDrawerOpen(false)}
              />
            </div>

            {/* Expandable Pure-Transparent Crystal Search / Category Filter */}
            {(drawerSearchOpen || Boolean(drawerQuery)) && (
              <div className="px-2 pb-1.5 space-y-1.5 shrink-0">
                {onDrawerQueryChange && (
                  <div
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/45"
                    style={{
                      background: 'rgba(255,255,255,0.08)',
                      backdropFilter: 'blur(6px)',
                      WebkitBackdropFilter: 'blur(6px)',
                    }}
                  >
                    <Search className="w-3.5 h-3.5 text-white shrink-0 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]" />
                    <input
                      type="text"
                      value={drawerQuery}
                      onChange={(e) => onDrawerQueryChange(e.target.value)}
                      placeholder="Search 14,000+ channels…"
                      className="w-full bg-transparent text-xs font-bold text-white placeholder:text-white/80 focus:outline-none"
                      style={{ textShadow: '0 1px 6px rgba(0,0,0,0.95)' }}
                    />
                    {drawerQuery && (
                      <button
                        type="button"
                        onClick={() => onDrawerQueryChange('')}
                        aria-label="Clear search"
                        className="text-white hover:text-amber-200 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}

                {drawerCategories && drawerCategories.length > 0 && onDrawerCategoryChange && (
                  <select
                    value={drawerCategoryId}
                    onChange={(e) => onDrawerCategoryChange(e.target.value)}
                    aria-label="Filter channel category"
                    className="w-full px-3 py-1.5 rounded-full border border-white/40 text-xs font-bold text-white focus:outline-none"
                    style={{
                      background: 'rgba(255,255,255,0.08)',
                      backdropFilter: 'blur(6px)',
                      WebkitBackdropFilter: 'blur(6px)',
                      textShadow: '0 1px 6px rgba(0,0,0,0.95)',
                    }}
                  >
                    <option value="ALL" className="bg-slate-900 text-white">
                      All Categories ({(drawerTotalCount ?? totalLoaded).toLocaleString()})
                    </option>
                    {drawerCategories.map((cat) => (
                      <option key={cat.id} value={cat.id} className="bg-slate-900 text-white">
                        {cat.name} ({cat.count.toLocaleString()})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {/* Pure Transparent Virtualized Vertical Channel List (O(1) DOM for 14,000+ Channels!) */}
            <div
              ref={drawerScrollRef}
              onScroll={handleDrawerVirtualScroll}
              className="flex-1 min-h-0 overflow-y-auto crystal-scroll px-1.5"
              style={{ background: 'transparent' }}
            >
              <div className="relative w-full" style={{ height: `${totalHeight}px` }}>
                {visibleRows.map((rowIdx) => {
                  const item = drawerChannels[rowIdx];
                  if (!item) return null;
                  const isCurrent = item.id === activeChannelId;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectDrawerChannel?.(item.id);
                        if (window.innerWidth < 768) setGuideDrawerOpen(false);
                      }}
                      style={{
                        position: 'absolute',
                        top: `${rowIdx * ROW_H}px`,
                        left: 0,
                        right: 0,
                        height: `${ROW_H - 6}px`,
                        background: isCurrent
                          ? 'radial-gradient(ellipse at 25% 50%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.04) 75%, transparent 100%)'
                          : 'transparent',
                        borderColor: isCurrent ? 'rgba(255,255,255,0.58)' : 'transparent',
                        boxShadow: isCurrent
                          ? `0 0 18px -4px ${activeTheme.accentGlow}, inset 0 1px 2px rgba(255,255,255,0.65)`
                          : 'none',
                      }}
                      className="px-2.5 rounded-full flex items-center gap-2.5 text-left transition-all duration-150 cursor-pointer border hover:border-white/35 hover:bg-white/[0.08]"
                    >
                      {/* Floating Transparent Water-Drop Channel Logo Bubble */}
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center overflow-hidden shrink-0 border border-white/45"
                        style={{
                          background:
                            'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.04) 70%, rgba(255,255,255,0.14) 100%)',
                          boxShadow: 'inset 0 1.5px 3px rgba(255,255,255,0.65), 0 4px 10px rgba(0,0,0,0.45)',
                        }}
                      >
                        {item.logoUrl ? (
                          <img
                            src={item.logoUrl}
                            alt={item.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain p-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          <Tv className="w-4 h-4 text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]" />
                        )}
                      </div>

                      {/* Crisp Legible Floating Channel Name (ZERO Box Behind It!) */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="font-mono text-[10.5px] font-black text-amber-200 tabular-nums shrink-0"
                            style={{ textShadow: '0 2px 8px rgba(0,0,0,0.98), 0 0 4px rgba(0,0,0,0.95)' }}
                          >
                            {item.number}
                          </span>
                          <span
                            className={`text-xs truncate ${
                              isCurrent ? 'font-black text-white' : 'font-bold text-white/95'
                            }`}
                            style={{ textShadow: '0 2px 8px rgba(0,0,0,0.98), 0 0 4px rgba(0,0,0,0.95)' }}
                          >
                            {item.name}
                          </span>
                        </div>
                        <div
                          className="text-[10px] font-semibold text-white/85 truncate"
                          style={{ textShadow: '0 1.5px 6px rgba(0,0,0,0.98)' }}
                        >
                          {item.category}
                        </div>
                      </div>

                      {isCurrent && (
                        <span
                          className="text-[9.5px] font-mono font-black text-amber-200 pr-1 shrink-0"
                          style={{ textShadow: '0 1.5px 6px rgba(0,0,0,0.98)' }}
                        >
                          LIVE
                        </span>
                      )}
                    </button>
                  );
                })}

                {hasMoreDrawerChannels && onLoadMoreDrawerChannels && (
                  <div
                    style={{
                      position: 'absolute',
                      top: `${totalLoaded * ROW_H + 4}px`,
                      left: 0,
                      right: 0,
                    }}
                    className="flex justify-center"
                  >
                    <CrystalRoundPill
                      label="Load More"
                      size="xs"
                      active
                      theme={activeTheme}
                      onClick={onLoadMoreDrawerChannels}
                    />
                  </div>
                )}
              </div>
            </div>
          </aside>
        );
      })()}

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
            <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStreamError(null);
                  setBuffering(true);
                  setReloadNonce((n) => n + 1);
                  onToast?.('iMPlayer · Retrying stream');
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
                  urlTransportCache.set(streamUrl, 'ffmpeg-universal');
                  setStreamError(null);
                  setBuffering(true);
                  setReloadNonce((n) => n + 1);
                  onToast?.('iMPlayer · Launching Universal Stream Rescue (H.264+AAC)');
                }}
                aria-label="Universal Rescue"
                className="group flex flex-col items-center gap-1 cursor-pointer"
              >
                <span className="w-10 h-10 rounded-full vision-3d-orb flex items-center justify-center text-cyan-200 transition-transform group-hover:scale-105">
                  <Sparkles className="w-4 h-4" />
                </span>
                <span className="text-[9.5px] font-bold text-cyan-100">Rescue</span>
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

      {/* Screen Locked: Single Round 3D Unlock Orb at Bottom-Left (ZERO top clutter!) */}
      {screenLocked && (
        <div
          data-testid="mx-lock-overlay"
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-50 flex items-end justify-start p-3.5"
        >
          <CrystalOrbButton
            icon={<Unlock className="w-4 h-4" />}
            size="md"
            active
            theme={activeTheme}
            ariaLabel="Unlock screen"
            title="Unlock screen"
            onClick={() => {
              setScreenLocked(false);
              setShowHud(true);
              onToast?.('Screen Unlocked');
            }}
          />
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

              {/* iMPlayer Identity */}
              <div className="pt-1 border-t border-white/15 space-y-1">
                <div className="text-[10px] font-bold uppercase text-cyan-200">iMPlayer Profile</div>
                <div className="grid grid-cols-2 gap-1">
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

      {/* ==================== FULL EDGE-TO-EDGE LEFT-TO-RIGHT BOTTOM 3D CHANNEL WHEEL ==================== */}
      {/* Summon via Double-Tap / Double-Click or Bottom Golden Crystal Wheel Orb · Dismiss via Single-Tap on video */}
      {!screenLocked && showChannelWheel && bottomOverlay && (
        <div
          data-testid="bottom-corner-channel-wheel"
          onClick={(e) => {
            e.stopPropagation();
            resetWheelAutoHide();
          }}
          onPointerDown={() => resetWheelAutoHide()}
          className="absolute inset-x-0 bottom-0 z-30 h-[214px] sm:h-[264px] px-0 py-1.5 overflow-visible"
          style={{
            background:
              'linear-gradient(180deg, transparent 0%, rgba(8,10,24,0.28) 32%, rgba(6,8,20,0.78) 100%)',
          }}
        >
          {bottomOverlay}
        </div>
      )}

      {/* ==================== 100% UNIFORM 1:1 WATER-DROP CRYSTAL-ORB BOTTOM CONSOLE (TOP FULLY CLEAN!) ==================== */}
      {!screenLocked && !showChannelWheel && (
        <div
          data-testid="pro-cinema-bottombar"
          onClick={(e) => e.stopPropagation()}
          className={`absolute inset-x-0 bottom-0 z-20 px-3 sm:px-5 pt-6 pb-3 sm:pb-4 flex flex-col gap-2.5 transition-opacity duration-200 ${
            showHud || guideDrawerOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          style={{
            background:
              'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.16) 52%, rgba(0,0,0,0.42) 100%)',
          }}
        >
          {/* Compact Channel Info + Seekable Timeline / Live Progress Strip (Moved cleanly to bottom!) */}
          <div className="flex flex-col gap-1.5">
            {!compactTile && (
              <div className="flex items-center justify-between gap-2 text-white min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  {typeof channelNumber === 'number' && (
                    <span className="font-mono text-xs font-extrabold text-amber-200 tabular-nums shrink-0">
                      #{String(channelNumber).padStart(2, '0')}
                    </span>
                  )}
                  <h2
                    className="text-xs sm:text-sm font-extrabold text-white truncate leading-tight"
                    style={{ textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}
                  >
                    {title}
                  </h2>
                  {nowPlaying && (
                    <span className="text-[11px] text-white/75 truncate hidden md:inline">
                      · {nowPlaying}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-[10.5px] font-mono text-cyan-200 shrink-0 tabular-nums">
                  <span>
                    {activeEngine}
                    {videoQuality
                      ? ` · ${videoQuality}`
                      : selectedQuality !== 'Auto (Best)'
                      ? ` · ${IMPLAYER_QUALITY_SHORT[selectedQuality]}`
                      : ''}
                    {bufferHealthSec > 0 ? ` · ${bufferHealthSec.toFixed(1)}s` : ''}
                  </span>
                  {channelIndexLabel && (
                    <span
                      data-testid="player-channel-index"
                      className="text-white/75 hidden sm:inline"
                    >
                      · {channelIndexLabel}
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center gap-3">
              {isLive ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-extrabold text-rose-300 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-rose-400 shadow-[0_0_8px_#fb7185] animate-pulse" />
                  LIVE
                </span>
              ) : (
                <span className="text-[11px] font-mono text-white/90 tabular-nums shrink-0">
                  {formatSec(currentTime)}
                </span>
              )}

              <div className="relative flex-1 flex items-center h-4 group">
                <div className="w-full h-1.5 rounded-full bg-white/20 relative overflow-hidden">
                  <div
                    className="h-full rounded-full neon-progress-fill transition-[width] duration-100"
                    style={{ width: isLive ? `${Math.max(12, epgProgress ?? 100)}%` : `${progressPercent}%` }}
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
                <span className="text-[11px] font-semibold text-white/80 truncate max-w-[34%] hidden sm:inline">
                  {nextUp ? `Next: ${nextUp}` : IMPLAYER_QUALITY_SHORT[selectedQuality]}
                </span>
              ) : (
                <span className="text-[11px] font-mono text-white/85 tabular-nums shrink-0">
                  {formatSec(duration)}
                </span>
              )}
            </div>
          </div>

          {/* ALL CONTROLS DIRECTLY BELOW PROGRESS BAR — 5 TRANSPORT ORBS DEAD-CENTER IN THE MIDDLE */}
          <div className="grid grid-cols-2 md:grid-cols-[1fr_auto_1fr] items-center gap-2 text-white">
            {/* LEFT ORB GROUP: Back · Channels Guide · 3D Wheel · Favorite · Last · Mute/Volume */}
            <div className="flex items-center justify-start gap-1.5 sm:gap-2 min-w-0">
              {onSwitchToVertical && !compactTile && (
                <CrystalOrbButton
                  icon={<ArrowLeft className="w-4 h-4" />}
                  size="md"
                  theme={activeTheme}
                  ariaLabel="Back to IPTV Guide"
                  title="Back to IPTV Guide"
                  onClick={onSwitchToVertical}
                />
              )}

              {drawerChannels && drawerChannels.length > 0 && !compactTile && (
                <CrystalOrbButton
                  icon={<ListVideo className="w-4 h-4" />}
                  size="md"
                  active={guideDrawerOpen}
                  theme={activeTheme}
                  testId="iptv-guide-drawer-btn"
                  ariaLabel="Toggle in-player channel guide"
                  title="Channel Guide Drawer (G)"
                  onClick={() => setGuideDrawerOpen((o) => !o)}
                />
              )}

              {onToggleChannelWheel && !compactTile && (
                <CrystalOrbButton
                  icon={<Layers className="w-4 h-4 text-amber-200" />}
                  size="md"
                  active
                  accent="#f59e0b"
                  accentSecondary="#fde047"
                  testId="player-summon-wheel-btn"
                  ariaLabel="Open 3D Channel Wheel"
                  title="Open 3D Channel Wheel (or Double-Tap video)"
                  onClick={onToggleChannelWheel}
                />
              )}

              {onToggleFavorite && !compactTile && (
                <CrystalOrbButton
                  icon={<Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-400 text-rose-300' : ''}`} />}
                  size="md"
                  active={Boolean(isFavorite)}
                  accent={isFavorite ? '#f43f5e' : undefined}
                  theme={activeTheme}
                  ariaLabel={isFavorite ? 'Remove favorite' : 'Add favorite'}
                  title={isFavorite ? 'Favorited' : 'Add to Favorites'}
                  onClick={onToggleFavorite}
                />
              )}

              {hasLastChannel && onLastChannel && !compactTile && (
                <div className="hidden 2xl:flex">
                  <CrystalOrbButton
                    icon={<History className="w-4 h-4 text-amber-200" />}
                    size="md"
                    theme={activeTheme}
                    ariaLabel="Last channel"
                    title="Previous Watched Channel (L)"
                    onClick={onLastChannel}
                  />
                </div>
              )}

              <div className="flex items-center gap-2">
                <CrystalOrbButton
                  icon={
                    muted ? (
                      <VolumeX className="w-4 h-4 text-rose-300" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-cyan-200" />
                    )
                  }
                  size="md"
                  active={muted}
                  theme={activeTheme}
                  ariaLabel={muted ? 'Unmute' : 'Mute'}
                  title={muted ? 'Unmute (M)' : 'Mute (M)'}
                  onClick={toggleMute}
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={muted ? 0 : volume}
                  onChange={(e) => applyVolumePct(Number(e.target.value))}
                  aria-label="Volume"
                  className="hidden 2xl:block w-20 accent-amber-300 cursor-pointer"
                />
              </div>
            </div>

            {/* CENTER MIDDLE 5-ORB TRANSPORT DECK DIRECTLY BELOW PROGRESS BAR (Prev · -10s · Play/Pause · +10s · Next) */}
            <div
              data-testid="pro-cinema-center-controls"
              className="col-span-2 md:col-span-1 order-first md:order-none flex items-center justify-center gap-2 sm:gap-2.5 shrink-0"
            >
              {onPrevChannel && (
                <CrystalOrbButton
                  icon={<SkipBack className="w-4 h-4 fill-white stroke-white" />}
                  size="md"
                  theme={activeTheme}
                  ariaLabel="Previous channel"
                  title="Previous Channel"
                  onClick={onPrevChannel}
                />
              )}

              <CrystalOrbButton
                icon={
                  <span className="relative flex items-center justify-center">
                    <RotateCcw className="w-[19px] h-[19px] stroke-[2.2]" />
                    <span className="absolute text-[7px] font-black leading-none mt-[1px] tracking-tighter">
                      10
                    </span>
                  </span>
                }
                size="md"
                theme={activeTheme}
                ariaLabel="Rewind 10 seconds"
                title="Backward -10s"
                onClick={() => seekBy(-10)}
              />

              <CrystalOrbButton
                icon={
                  playing ? (
                    <Pause className="w-5 h-5 fill-white stroke-white" />
                  ) : (
                    <Play className="w-5 h-5 fill-white stroke-white ml-0.5" />
                  )
                }
                size="md"
                active
                theme={activeTheme}
                ariaLabel={playing ? 'Pause playback' : 'Play stream'}
                title={playing ? 'Pause' : 'Play'}
                onClick={togglePlay}
              />

              <CrystalOrbButton
                icon={
                  <span className="relative flex items-center justify-center">
                    <RotateCw className="w-[19px] h-[19px] stroke-[2.2]" />
                    <span className="absolute text-[7px] font-black leading-none mt-[1px] tracking-tighter">
                      10
                    </span>
                  </span>
                }
                size="md"
                theme={activeTheme}
                ariaLabel="Forward 10 seconds"
                title="Forward +10s"
                onClick={() => seekBy(10)}
              />

              {onNextChannel && (
                <CrystalOrbButton
                  icon={<SkipForward className="w-4 h-4 fill-white stroke-white" />}
                  size="md"
                  theme={activeTheme}
                  ariaLabel="Next channel"
                  title="Next Channel"
                  onClick={onNextChannel}
                />
              )}
            </div>

            {/* RIGHT ORB GROUP: 4K/2K Quality · Aspect · Cast · Multi-View · Stats · Lock · Settings · PiP · Fullscreen */}
            <div className="flex items-center justify-end gap-1.5 sm:gap-2 min-w-0">
              {!compactTile && (
                <CrystalOrbButton
                  icon={
                    <span className="font-mono text-[10px] font-black tracking-tight leading-none">
                      {IMPLAYER_QUALITY_SHORT[selectedQuality]}
                    </span>
                  }
                  size="md"
                  active={selectedQuality === '4K (2160p)' || selectedQuality === '2K (1440p)'}
                  accent={
                    selectedQuality === '4K (2160p)' || selectedQuality === '2K (1440p)'
                      ? '#f59e0b'
                      : undefined
                  }
                  theme={activeTheme}
                  ariaLabel={`Cycle quality (${selectedQuality})`}
                  title={`Quality: ${selectedQuality} (Tap to switch 4K / 2K / 1080p / 720p / 480p)`}
                  onClick={handleCycleQuality}
                />
              )}

              {!compactTile && (
                <div className="hidden xl:flex">
                  <CrystalOrbButton
                    icon={<Expand className="w-4 h-4" />}
                    size="md"
                    theme={activeTheme}
                    ariaLabel={`Aspect ratio (${activeRatio})`}
                    title={`Aspect: ${activeRatio}`}
                    onClick={handleCycleAspect}
                  />
                </div>
              )}

              {!compactTile && (
                <div className="hidden 2xl:flex">
                  <CrystalOrbButton
                    icon={<Cast className="w-4 h-4" />}
                    size="md"
                    theme={activeTheme}
                    ariaLabel="Cast to TV / DLNA"
                    title="Cast / DLNA / AirPlay"
                    onClick={() => void handleCastRemote()}
                  />
                </div>
              )}

              {onToggleMultiView && !compactTile && (
                <div className="hidden 2xl:flex">
                  <CrystalOrbButton
                    icon={<Columns2 className="w-4 h-4" />}
                    size="md"
                    active={multiViewActive}
                    theme={activeTheme}
                    ariaLabel={multiViewActive ? 'Exit Multi-View' : 'Open Multi-View Split'}
                    title="Split Screen Multi-View"
                    onClick={onToggleMultiView}
                  />
                </div>
              )}

              {!compactTile && (
                <div className="hidden xl:flex">
                  <CrystalOrbButton
                    icon={<Activity className="w-4 h-4" />}
                    size="md"
                    active={showStatsHud}
                    theme={activeTheme}
                    ariaLabel="Toggle stream diagnostics"
                    title="Stream Stats (I)"
                    onClick={() => setShowStatsHud((s) => !s)}
                  />
                </div>
              )}

              {!compactTile && (
                <div className="hidden lg:flex">
                  <CrystalOrbButton
                    icon={<Lock className="w-4 h-4" />}
                    size="md"
                    theme={activeTheme}
                    ariaLabel="Lock screen"
                    title="Lock screen"
                    onClick={() => {
                      setScreenLocked(true);
                      setImSheetOpen(false);
                      setGuideDrawerOpen(false);
                      onToast?.('Screen Locked');
                    }}
                  />
                </div>
              )}

              <CrystalOrbButton
                icon={<Settings className="w-4 h-4" />}
                size="md"
                active={imSheetOpen}
                theme={activeTheme}
                ariaLabel="Player settings"
                title="Player Settings (4K/2K Quality · Engine · EPG · Audio)"
                onClick={() => setImSheetOpen((o) => !o)}
              />

              {!compactTile && (
                <div className="hidden xl:flex">
                  <CrystalOrbButton
                    icon={<PictureInPicture2 className="w-4 h-4" />}
                    size="md"
                    theme={activeTheme}
                    ariaLabel="Picture-in-Picture"
                    title="Picture-in-Picture"
                    onClick={toggleNativePip}
                  />
                </div>
              )}

              <CrystalOrbButton
                icon={isTheaterFs ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                size="md"
                theme={activeTheme}
                ariaLabel={isTheaterFs ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isTheaterFs ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
                onClick={toggleFullscreen}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
