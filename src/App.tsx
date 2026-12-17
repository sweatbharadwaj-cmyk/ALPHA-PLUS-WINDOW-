import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Music2, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import {
  AppMode,
  GLASS_THEMES,
  GlassThemeSpec,
  HOME_TILES,
  PILL_ACCENTS,
  RADIO_STATIONS,
  RadioStation,
  YOUTUBE_VIDEOS,
  YouTubeVideoItem,
} from './data/stvCatalog';
import { YOUTUBE_LIVE_RADIO_STATIONS } from './data/youtubeLiveRadioChannels';
import { TopWidgetsBar, WidgetPrefs } from './components/TopWidgetsBar';
import { MacWindowCornerControls } from './components/MacWindowCornerControls';
import { HomeWheel3D } from './components/HomeWheel3D';
import { CrystalStarGlints } from './components/CrystalStarGlints';
import { LuxuryMenuCommandIcon } from './components/BrandMarks';
import { CosmicStarfield } from './components/CosmicStarfield';
import { LiveTvModeView } from './components/LiveTvModeView';
import { JioTvNativeView } from './components/JioTvNativeView';
import { HubModesView } from './components/HubModesView';
import { CrystalSettingsDrawer, ExtendedSettings } from './components/CrystalSettingsDrawer';
import { VoiceSearchOverlay } from './components/VoiceSearchOverlay';
import { CustomYouTubePlayer, PlayerDisplayMode } from './components/CustomYouTubePlayer';
import { MessagePlusHubView } from './components/MessagePlusHubView';
import YtProApp from './ytpro/YtProApp';
import { setBackgroundKeepAlive, syncLockScreenMediaSession } from './utils/mediaSession';
import { sharedFastAudioEngine } from './utils/fastAudioEngine';
import { clampVolumePercent, pickNextHealthyStation } from './utils/radioCatalogLogic';
import { IMPLAYER_RATIOS } from './utils/iptvLogic';
import { fetchLiveGithubIptvChannels, parseGithubM3u } from './services/githubIptvRadio';
import {
  GoogleAccountProfile,
  initGoogleAuth,
  signInWithGoogleYouTube,
  signOutGoogleYouTube,
} from './services/googleYouTubeAuth';
import {
  APP_THEME_500_STORAGE_KEY,
  DEFAULT_CRYSTAL_THEME_561,
  clampGlassOpacity,
  getCrystalTheme561ById,
  resolveFontScaleFactor,
} from './utils/themeCatalog';

const STORAGE_KEY = 'stv_plus_crystal_prefs_v4';

interface SavedPrefs {
  themeId: string;
  pillAccentIdx: number;
  widgets: WidgetPrefs;
  decoder: string;
  aspectRatio: string;
  parentalLocked: boolean;
  extended: ExtendedSettings;
}

const DEFAULT_EXTENDED: ExtendedSettings = {
  sponsorBlock: true,
  ytQuality: '4K HDR Auto',
  ytAutoPip: true,
  jioLang: 'Hindi & All India',
  jioEpgAuto: true,
  includeGithubMusicTv: true,
  audioEq: 'Crystal Bass',
  fastAudioZap: true,
  sleepTimerMin: 0,
  swipeBackEnabled: true,
  weatherMode: 0,
  offlineGestures: true,
  subtitleSize: 'Medium',
  parentalPin: '1234',
  githubM3uAutoSync: true,
  homeWheelStyle: 'golden3d',
  homeWheelPreset: 'golden',
  glassOpacity: 35,
  fontScale: 'M',
  iptvQuality: 'Auto (Best)',
};

const DEFAULT_PREFS: SavedPrefs = {
  themeId: GLASS_THEMES[0].id,
  pillAccentIdx: 0,
  widgets: {
    showTopBar: true,
    showFest: true,
    showSports: true,
    showClockWeather: true,
    showStats: true,
    showMusicMini: true,
  },
  decoder: 'iMPlayer HW+ (Ultra-Fast Dual Core)',
  aspectRatio: 'Stretch',
  parentalLocked: true,
  extended: DEFAULT_EXTENDED,
};

const VALID_IMPLAYER_ENGINES = new Set([
  'iMPlayer HW+ (Ultra-Fast Dual Core)',
  'iMPlayer MPEG-TS Direct Engine',
  'iMPlayer HLS Low-Latency Engine',
  'iMPlayer Anti-Freeze Buffer Engine',
]);

function loadPrefs(): SavedPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('stv_plus_crystal_prefs_v3');
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    const savedDecoder =
      typeof parsed?.decoder === 'string' && VALID_IMPLAYER_ENGINES.has(parsed.decoder)
        ? parsed.decoder
        : DEFAULT_PREFS.decoder;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      decoder: savedDecoder,
      widgets: { ...DEFAULT_PREFS.widgets, ...(parsed.widgets || {}) },
      extended: { ...DEFAULT_EXTENDED, ...(parsed.extended || {}) },
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

const TILE_AMBIENT_WASH: Record<AppMode, [string, string, string]> = {
  HOME: ['#d99b16', '#855809', '#382203'],
  IPTV: ['#eab308', '#9a6708', '#422904'],
  JIOTV: ['#e11d48', '#881337', '#3b071c'],
  SOTT: ['#f59e0b', '#9a4508', '#451a03'],
  SMUSIC: ['#16a34a', '#0c6b34', '#042e18'],
  YTTV: ['#dc2626', '#7f1022', '#38050f'],
  OFFMUSIC: ['#0284c7', '#0c4a6e', '#07223a'],
  OFFVIDEO: ['#c026d3', '#701a75', '#330938'],
  RADIO: ['#f43f5e', '#9f1239', '#42081b'],
  STV: ['#9333ea', '#581c87', '#280a45'],
  CINEMA: ['#be185d', '#70103c', '#36061d'],
  MESSAGE: ['#0ea5e9', '#075985', '#052642'],
};

export function App() {
  const [prefs, setPrefs] = useState<SavedPrefs>(loadPrefs);
  const [appTheme500Id, setAppTheme500Id] = useState<string>(() => {
    try {
      return localStorage.getItem(APP_THEME_500_STORAGE_KEY) || DEFAULT_CRYSTAL_THEME_561.id;
    } catch {
      return DEFAULT_CRYSTAL_THEME_561.id;
    }
  });
  const activeCrystalTheme = useMemo(
    () => getCrystalTheme561ById(appTheme500Id),
    [appTheme500Id]
  );

  useEffect(() => {
    try {
      localStorage.setItem(APP_THEME_500_STORAGE_KEY, appTheme500Id);
    } catch {
      // ignore storage errors
    }
  }, [appTheme500Id]);

  // Apply live 0%-100% Drawer/Glass Opacity & S/M/B Global Font Scale to :root
  useEffect(() => {
    const root = document.documentElement;
    const opacityFraction = clampGlassOpacity(prefs.extended.glassOpacity ?? 35) / 100;
    const fontScaleFactor = resolveFontScaleFactor(prefs.extended.fontScale ?? 'M');
    root.style.setProperty('--alpha-glass-opacity', opacityFraction.toFixed(3));
    root.style.setProperty('--alpha-font-scale', fontScaleFactor.toFixed(3));
  }, [prefs.extended.glassOpacity, prefs.extended.fontScale]);

  const [mode, setMode] = useState<AppMode>(() => {
    if (typeof window !== 'undefined') {
      const m = new URLSearchParams(window.location.search).get('mode')?.toUpperCase();
      const allowed: AppMode[] = [
        'YTTV',
        'MESSAGE',
        'SOTT',
        'SMUSIC',
        'IPTV',
        'JIOTV',
        'STV',
        'RADIO',
        'OFFMUSIC',
        'OFFVIDEO',
        'CINEMA',
      ];
      if (m && allowed.includes(m as AppMode)) return m as AppMode;
    }
    return 'HOME';
  });
  const [selectedTileIdx, setSelectedTileIdx] = useState(4);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [iptvOpenSearchSignal, setIptvOpenSearchSignal] = useState(0);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Real Google & YouTube Account State (in-memory access token only!)
  const [googleUser, setGoogleUser] = useState<GoogleAccountProfile | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Live GitHub IPTV Music & News Audio Channels + Custom M3U Importer
  const [githubStations, setGithubStations] = useState<RadioStation[]>([]);
  const [customM3uStations, setCustomM3uStations] = useState<RadioStation[]>([]);
  const [isSyncingGithub, setIsSyncingGithub] = useState(false);

  // Persistent Global Radio / Fast Audio-Only Engine State
  const [stationId, setStationId] = useState<string>(RADIO_STATIONS[0].id);
  const [radioPlaying, setRadioPlaying] = useState(false);
  const [isAudioBuffering, setIsAudioBuffering] = useState(false);
  const [radioVolume, setRadioVolume] = useState<number>(88);
  const [deadStationIds, setDeadStationIds] = useState<Set<string>>(() => new Set());
  const [radioReturnMode, setRadioReturnMode] = useState<AppMode>('HOME');
  const audioRef = useRef<HTMLVideoElement | null>(null);
  const deadStationIdsRef = useRef<Set<string>>(deadStationIds);
  deadStationIdsRef.current = deadStationIds;

  // Persistent Global YouTube / S.Music+ Pro Player State (ZERO freeze on PiP / Fullscreen!)
  const [activeYtVideo, setActiveYtVideo] = useState<YouTubeVideoItem | null>(null);
  const [ytQueue, setYtQueue] = useState<YouTubeVideoItem[]>(YOUTUBE_VIDEOS);
  const [ytPlayerDisplay, setYtPlayerDisplay] = useState<PlayerDisplayMode>('full');
  const [ytPlayerSourceMode, setYtPlayerSourceMode] = useState<'YTTV' | 'SMUSIC'>('YTTV');

  // Left-edge mobile swipe-back tracker
  const edgeSwipeRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const [winSize, setWinSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 760,
  }));

  const showToast = useCallback((msg: string) => setToast(msg), []);

  // Merge Curated + YouTube Live Radio + Custom M3U + Live GitHub iptv-org Music & News channels (deduplicated)
  const allRadioStations = useMemo(() => {
    const merged: RadioStation[] = [
      ...customM3uStations,
      ...RADIO_STATIONS,
      ...YOUTUBE_LIVE_RADIO_STATIONS,
    ];
    const seen = new Set(
      merged.map((s) => s.name.toLowerCase().replace(/[^a-z0-9]/g, ''))
    );
    for (const gh of githubStations) {
      const k = gh.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (k && !seen.has(k)) {
        seen.add(k);
        merged.push(gh);
      }
    }
    return merged;
  }, [customM3uStations, githubStations]);

  const activeStationIdx = useMemo(() => {
    const idx = allRadioStations.findIndex((s) => s.id === stationId);
    return idx >= 0 ? idx : 0;
  }, [allRadioStations, stationId]);

  const activeStation: RadioStation = allRadioStations[activeStationIdx] || RADIO_STATIONS[0];

  // Attach FastAudioEngine to the single persistent hidden <video> element (Audio-Only)
  useEffect(() => {
    sharedFastAudioEngine.attach(audioRef.current);
    sharedFastAudioEngine.setVolume(radioVolume / 100);
    return () => {
      sharedFastAudioEngine.destroy();
    };
  }, []);

  const handleChangeRadioVolume = useCallback((nextPct: number) => {
    const clamped = clampVolumePercent(nextPct);
    setRadioVolume(clamped);
    sharedFastAudioEngine.setVolume(clamped / 100);
  }, []);

  // Background live GitHub iptv-org sync (India Music TV + World Music + Live News Audio)
  const handleSyncGithubM3u = useCallback(
    async (silent = false) => {
      setIsSyncingGithub(true);
      try {
        const fetched = await fetchLiveGithubIptvChannels(!silent);
        if (fetched.length > 0) {
          setGithubStations(fetched);
          if (!silent) {
            showToast(`GitHub IPTV Synced · +${fetched.length} Music & News Audio Channels`);
          }
        } else if (!silent) {
          showToast('Built-in GitHub Music & News Channels Ready');
        }
      } catch {
        if (!silent) showToast('Offline mode · Using built-in Indian Music & News channels');
      } finally {
        setIsSyncingGithub(false);
      }
    },
    [showToast]
  );

  // Auto-sync live GitHub iptv-org audio-only channels (Hindi/English/Regional Music, News, Sports) on launch
  const githubAutoSyncedRef = useRef(false);
  useEffect(() => {
    if (githubAutoSyncedRef.current) return;
    if (prefs.extended.githubM3uAutoSync !== false) {
      githubAutoSyncedRef.current = true;
      void handleSyncGithubM3u(true);
    }
  }, [prefs.extended.githubM3uAutoSync, handleSyncGithubM3u]);

  // Import custom GitHub M3U URL or pasted #EXTINF text straight into Audio-Only Radio & S.Music
  const handleImportCustomM3u = useCallback(
    async (input: string) => {
      const raw = input.trim();
      if (!raw) return 0;
      let text = raw;
      if (raw.startsWith('http') && !raw.includes('\n')) {
        try {
          const res = await fetch(raw);
          if (res.ok) text = await res.text();
        } catch {
          // Treat as single direct audio/HLS stream URL
          const single: RadioStation = {
            id: `custom_audio_${Date.now()}`,
            language: 'MusicTV',
            subRegion: 'Custom',
            channelType: 'music-tv',
            name: 'Custom Live Audio Stream',
            stream: raw,
            genre: 'Custom Stream · Audio Mode',
            freq: 'CUSTOM',
            accent: '#ec4899',
            accent2: '#f59e0b',
            sourceTag: 'Custom M3U',
          };
          setCustomM3uStations((prev) => [single, ...prev]);
          showToast('Added custom audio stream!');
          return 1;
        }
      }

      const parsed = parseGithubM3u(text, 'custom', 45);
      if (parsed.length > 0) {
        setCustomM3uStations((prev) => [...parsed, ...prev]);
        showToast(`Imported ${parsed.length} Audio-Only channels from M3U!`);
        return parsed.length;
      }
      showToast('No playable streams found in M3U');
      return 0;
    },
    [showToast]
  );

  useEffect(() => {
    const unsub = initGoogleAuth(
      (profile, token) => {
        setGoogleUser(profile);
        setGoogleToken(token);
      },
      (profile) => {
        setGoogleUser(profile);
        setGoogleToken(null);
      }
    );
    return () => unsub();
  }, []);

  const handleGoogleSignIn = () => {
    const signInPromise = signInWithGoogleYouTube();
    setIsSigningIn(true);
    signInPromise
      .then((res) => {
        setGoogleUser(res.profile);
        setGoogleToken(res.accessToken);
        showToast(`Signed in as ${res.profile.displayName}`);
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : '';
        showToast(msg || 'Google sign-in cancelled or popup blocked');
      })
      .finally(() => {
        setIsSigningIn(false);
      });
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogleYouTube();
    setGoogleUser(null);
    setGoogleToken(null);
    showToast('Signed out of Google & YouTube');
  };

  useEffect(() => {
    const onResize = () => setWinSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Unlock document scroll & apply YouTube Pro optical crystal backdrop when inside YT TV mode
  useEffect(() => {
    const rootEl = document.documentElement;
    if (mode === 'YTTV') {
      rootEl.classList.add('ytpro-active');
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      rootEl.classList.remove('ytpro-active');
    }
    return () => {
      rootEl.classList.remove('ytpro-active');
    };
  }, [mode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Real Sleep Timer auto-pause for Radio & Audio-Only mode
  useEffect(() => {
    const mins = prefs.extended.sleepTimerMin;
    if (!mins || mins <= 0 || !radioPlaying) return;
    const timer = window.setTimeout(() => {
      sharedFastAudioEngine.pause();
      setRadioPlaying(false);
      setIsAudioBuffering(false);
      setPrefs((p) => ({ ...p, extended: { ...p.extended, sleepTimerMin: 0 } }));
      showToast(`Sleep Timer (${mins}m) paused audio`);
    }, mins * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [prefs.extended.sleepTimerMin, radioPlaying, showToast]);

  const syncAudioPlay = useCallback(
    (station: RadioStation, play: boolean, failDepth = 0) => {
      if (!audioRef.current) return;
      sharedFastAudioEngine.attach(audioRef.current);
      sharedFastAudioEngine.setVolume(radioVolume / 100);
      if (play) {
        sharedFastAudioEngine.play(
          {
            id: station.id,
            name: station.name,
            stream: station.stream,
            fallbackStream: station.fallbackStream,
            needsProxy: station.needsProxy,
          },
          {
            onBuffering: () => setIsAudioBuffering(true),
            onPlaying: () => setIsAudioBuffering(false),
            onError: () => {
              const nextDead = new Set(deadStationIdsRef.current);
              nextDead.add(station.id);
              deadStationIdsRef.current = nextDead;
              setDeadStationIds(nextDead);

              if (failDepth < 2) {
                const recovered = pickNextHealthyStation(
                  allRadioStations,
                  station.id,
                  1,
                  nextDead,
                  station.language
                );
                if (recovered && recovered.id !== station.id) {
                  setStationId(recovered.id);
                  setRadioPlaying(true);
                  showToast(`Auto-tuned to ${recovered.name}`);
                  syncAudioPlay(recovered, true, failDepth + 1);
                  return;
                }
              }

              setIsAudioBuffering(false);
              setRadioPlaying(false);
              showToast(`${station.name} stream busy · Tap another station`);
            },
          }
        );
      } else {
        setIsAudioBuffering(false);
        sharedFastAudioEngine.pause();
      }
    },
    [showToast, radioVolume, allRadioStations]
  );

  const handleStepStation = useCallback(
    (dir: number) => {
      if (allRadioStations.length === 0) return;
      const nextStation = pickNextHealthyStation(
        allRadioStations,
        activeStation.id,
        dir >= 0 ? 1 : -1,
        deadStationIdsRef.current
      );
      if (!nextStation) return;
      setStationId(nextStation.id);
      setRadioPlaying(true);
      syncAudioPlay(nextStation, true);
    },
    [allRadioStations, activeStation.id, syncAudioPlay]
  );

  useEffect(() => {
    if (activeYtVideo) return;
    setBackgroundKeepAlive(radioPlaying);
    syncLockScreenMediaSession({
      title: activeStation.name,
      artist: `${activeStation.subRegion || activeStation.language} · ${activeStation.genre}`,
      album: 'S.TV+ Fast Audio Radio',
      playing: radioPlaying,
      onPlay: () => {
        setRadioPlaying(true);
        syncAudioPlay(activeStation, true);
      },
      onPause: () => {
        setRadioPlaying(false);
        syncAudioPlay(activeStation, false);
      },
      onPrev: () => handleStepStation(-1),
      onNext: () => handleStepStation(1),
    });
  }, [activeStation, radioPlaying, activeYtVideo, syncAudioPlay, handleStepStation]);

  const handleToggleRadioPlay = useCallback(() => {
    const next = !radioPlaying;
    setRadioPlaying(next);
    syncAudioPlay(activeStation, next);
  }, [radioPlaying, activeStation, syncAudioPlay]);

  const handleSelectStation = useCallback(
    (st: RadioStation) => {
      setStationId(st.id);
      setRadioPlaying(true);
      syncAudioPlay(st, true);
    },
    [syncAudioPlay]
  );

  const handlePlayYtVideo = (
    video: YouTubeVideoItem,
    queue: YouTubeVideoItem[],
    display: PlayerDisplayMode = 'full'
  ) => {
    if (radioPlaying) {
      setRadioPlaying(false);
      syncAudioPlay(activeStation, false);
    }
    if (mode === 'SMUSIC' || mode === 'YTTV') {
      setYtPlayerSourceMode(mode);
    }
    setActiveYtVideo(video);
    setYtQueue(queue.length > 0 ? queue : YOUTUBE_VIDEOS);
    setYtPlayerDisplay(display);
  };

  const handleStepYtQueue = (dir: number) => {
    if (!activeYtVideo || ytQueue.length === 0) return;
    const idx = ytQueue.findIndex((v) => v.videoId === activeYtVideo.videoId);
    const nextIdx = ((idx < 0 ? 0 : idx) + dir + ytQueue.length) % ytQueue.length;
    setActiveYtVideo(ytQueue[nextIdx]);
  };

  const handleNavigateMode = useCallback(
    (nextMode: AppMode, fromPopState = false) => {
      if (
        activeYtVideo &&
        ytPlayerDisplay === 'full' &&
        nextMode !== 'YTTV' &&
        nextMode !== 'SMUSIC'
      ) {
        setYtPlayerDisplay('pip');
      }
      if (!fromPopState && nextMode !== 'HOME' && mode === 'HOME') {
        try {
          window.history.pushState({ stvMode: nextMode }, '');
        } catch {
          // ignore sandbox history limits
        }
      }
      setMode(nextMode);
    },
    [activeYtVideo, ytPlayerDisplay, mode]
  );

  // Real Android / iOS / Browser Back Gesture (popstate) -> closes Menu or returns cleanly to Home
  useEffect(() => {
    const onPopState = () => {
      if (settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      if (mode !== 'HOME') {
        handleNavigateMode('HOME', true);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [mode, settingsOpen, handleNavigateMode]);

  // Smooth Left-Edge Swipe-Right Gesture to go Back to Home on Mobile Touch Screens
  const onRootTouchStart = (e: React.TouchEvent) => {
    if (!prefs.extended.swipeBackEnabled || mode === 'HOME' || settingsOpen) return;
    const t = e.touches[0];
    if (t && t.clientX <= 30) {
      edgeSwipeRef.current = { active: true, x: t.clientX, y: t.clientY };
    } else {
      edgeSwipeRef.current.active = false;
    }
  };

  const onRootTouchEnd = (e: React.TouchEvent) => {
    if (!edgeSwipeRef.current.active) return;
    edgeSwipeRef.current.active = false;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - edgeSwipeRef.current.x;
    const dy = Math.abs(t.clientY - edgeSwipeRef.current.y);
    if (dx > 64 && dy < 54) {
      handleNavigateMode('HOME');
      showToast('Swiped back to Home');
    }
  };

  const theme: GlassThemeSpec =
    GLASS_THEMES.find((g) => g.id === prefs.themeId) || GLASS_THEMES[0];
  const accent =
    prefs.pillAccentIdx === 0 ? activeCrystalTheme.accent : PILL_ACCENTS[prefs.pillAccentIdx].c2;
  const centeredTile = HOME_TILES[selectedTileIdx];
  const tileWash = TILE_AMBIENT_WASH[centeredTile.id] || TILE_AMBIENT_WASH.YTTV;

  // Unified Mobile + Portrait Tablet detection so phones AND tablets render ideally
  const isPortrait = winSize.h > winSize.w * 1.06 && winSize.w < 900;
  const isCompact = winSize.h < 560 || winSize.w < 960;

  const cycleAspect = () => {
    const list: readonly string[] = IMPLAYER_RATIOS;
    const idx = list.indexOf(prefs.aspectRatio);
    const next = list[(idx < 0 ? 0 : idx + 1) % list.length];
    setPrefs((p) => ({ ...p, aspectRatio: next }));
    showToast(`Aspect Ratio: ${next}`);
  };

  const isVideoHub = mode === 'YTTV' || mode === 'SMUSIC';
  const effectivePlayerMode: PlayerDisplayMode =
    ytPlayerDisplay === 'full' && !isVideoHub ? 'pip' : ytPlayerDisplay;

  const isHeroPlaying = radioPlaying || Boolean(activeYtVideo);

  const topWidgetsNode = useMemo(
    () =>
      (prefs.widgets.showTopBar ?? true) ? (
        <TopWidgetsBar
          accent={accent}
          compact={isCompact}
          portrait={isPortrait}
          prefs={prefs.widgets}
          weatherMode={prefs.extended.weatherMode}
          onWeatherModeChange={(idx) =>
            setPrefs((p) => ({ ...p, extended: { ...p.extended, weatherMode: idx } }))
          }
          onOpenSettings={() => setSettingsOpen(true)}
          onToast={showToast}
        />
      ) : null,
    [
      accent,
      isCompact,
      isPortrait,
      prefs.widgets,
      prefs.extended.weatherMode,
      showToast,
    ]
  );

  const handleGlobalCornerBack = useCallback(() => {
    if (settingsOpen) {
      setSettingsOpen(false);
      return;
    }
    if (mode === 'RADIO' && radioReturnMode !== 'HOME') {
      const target = radioReturnMode;
      setRadioReturnMode('HOME');
      handleNavigateMode(target);
      return;
    }
    if (mode !== 'HOME') {
      handleNavigateMode('HOME');
      return;
    }
    setSelectedTileIdx(4);
    showToast('Home Wheel Centered');
  }, [settingsOpen, mode, radioReturnMode, handleNavigateMode, showToast]);

  return (
    <div
      data-app-theme={activeCrystalTheme.id}
      className={
        mode === 'YTTV'
          ? 'w-full min-h-screen relative'
          : 'w-screen h-screen overflow-hidden relative flex flex-col'
      }
      onTouchStart={onRootTouchStart}
      onTouchEnd={onRootTouchEnd}
    >
      <video ref={audioRef} playsInline preload="none" className="hidden" />

      {/* Global 4-Orb MacBook Window Controls Above Top-Right Internet/RAM/Speed Pin Across EVERY Section */}
      <MacWindowCornerControls
        onBack={handleGlobalCornerBack}
        backLabel={
          mode === 'HOME'
            ? 'Center Home Wheel'
            : mode === 'RADIO' && radioReturnMode !== 'HOME'
            ? `Back to ${radioReturnMode}`
            : 'Back to Home'
        }
        position="top-right"
        testId="global-mac-corner-pill"
      />

      {mode === 'HOME' ? (
        <div className="relative isolate z-0 w-full h-full flex flex-col overflow-hidden">
          {/* Dynamic Wheel-Reactive Crystal Wallpaper Backdrop (Always Matches Centered Wheel Icon!) */}
          <div
            data-testid="home-reactive-bg"
            className="absolute inset-0 z-0 transition-[background] duration-500"
            style={{
              background: `radial-gradient(ellipse 90% 74% at 50% 42%, ${tileWash[0]} 0%, ${tileWash[1]} 52%, ${tileWash[2]} 100%)`,
            }}
          />

          {/* Living 3D Cosmic Universe Starfield strictly behind pills & wheel (z-0, zero moon) */}
          <CosmicStarfield accent={tileWash[0]} accent2={tileWash[1]} intensity={0.95} />

          {topWidgetsNode}

          <HomeWheel3D
            tiles={HOME_TILES}
            selectedIndex={selectedTileIdx}
            onSelect={setSelectedTileIdx}
            onLaunch={(tile) => handleNavigateMode(tile.id)}
            compact={isCompact}
            portrait={isPortrait}
            disabled={settingsOpen}
            wheelStyle={prefs.extended.homeWheelStyle || 'golden3d'}
          />

          <div
            style={{
              paddingLeft: 'calc(env(safe-area-inset-left, 0px) + 12px)',
              paddingRight: 'calc(env(safe-area-inset-right, 0px) + 14px)',
              paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)',
            }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between"
          >
            {/* LEFT CORNER: Original Translucent Jewel Crystal Menu Orb */}
            <button
              type="button"
              data-testid="home-menu-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open Menu & Settings"
              title="Menu & Settings"
              style={{
                background: settingsOpen
                  ? 'radial-gradient(circle at 30% 24%, rgba(253,224,71,0.55) 0%, rgba(236,72,153,0.44) 55%, rgba(107,33,168,0.64) 100%)'
                  : 'radial-gradient(circle at 30% 24%, rgba(244,114,182,0.48) 0%, rgba(168,85,247,0.36) 55%, rgba(49,46,129,0.58) 100%)',
              }}
              className="pointer-events-auto crystal-orb relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-white active:scale-90 cursor-pointer !overflow-visible"
            >
              <CrystalStarGlints variant="mini" accent="#ffffff" accent2="#fde68a" />
              <span className="relative z-10 flex items-center justify-center drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]">
                <LuxuryMenuCommandIcon size={23} />
              </span>
            </button>

            {/* RIGHT CORNER: Enlarged Vibrant Translucent Jewel Crystal Music Controls */}
            {(prefs.widgets.showMusicMini ?? true) ? (
              <div
                data-testid="home-music-controls"
                className="pointer-events-auto flex items-center gap-2 pb-0.5"
              >
                <button
                  type="button"
                  onClick={() => (activeYtVideo ? handleStepYtQueue(-1) : handleStepStation(-1))}
                  aria-label="Previous track"
                  style={{
                    background:
                      'radial-gradient(circle at 32% 24%, rgba(125,211,252,0.48) 0%, rgba(14,165,233,0.34) 56%, rgba(12,74,110,0.56) 100%)',
                  }}
                  className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center text-cyan-100 active:scale-90 cursor-pointer"
                >
                  <SkipBack className="w-4 h-4 fill-cyan-100 text-cyan-100 drop-shadow" />
                </button>

                {/* Hero Music Orb */}
                <button
                  type="button"
                  onClick={() => {
                    if (activeYtVideo) {
                      setMode(ytPlayerSourceMode);
                      setYtPlayerDisplay('full');
                    } else {
                      handleToggleRadioPlay();
                    }
                  }}
                  onDoubleClick={() =>
                    handleNavigateMode(activeYtVideo ? ytPlayerSourceMode : 'RADIO')
                  }
                  aria-label={
                    activeYtVideo
                      ? 'Expand active music player'
                      : radioPlaying
                      ? 'Pause music (double tap to open Radio)'
                      : 'Play music (double tap to open Radio)'
                  }
                  title="Tap to Play/Pause · Double-tap to open Radio & Sports Audio"
                  style={{
                    background: isHeroPlaying
                      ? 'radial-gradient(circle at 30% 24%, rgba(253,224,71,0.55) 0%, rgba(236,72,153,0.42) 55%, rgba(107,33,168,0.62) 100%)'
                      : 'radial-gradient(circle at 30% 24%, rgba(244,114,182,0.50) 0%, rgba(168,85,247,0.38) 55%, rgba(49,46,129,0.58) 100%)',
                  }}
                  className="crystal-orb relative w-12 h-12 rounded-full flex items-center justify-center text-white active:scale-90 cursor-pointer !overflow-visible"
                >
                  {isHeroPlaying && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-[2.5px] rounded-full border-2 border-amber-300/85 animate-pulse"
                    />
                  )}

                  <span
                    className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center ${
                      isAudioBuffering ? 'animate-pulse' : ''
                    }`}
                  >
                    {isHeroPlaying ? (
                      <Pause className="w-4.5 h-4.5 fill-amber-200 text-amber-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]" />
                    ) : (
                      <Play className="w-4.5 h-4.5 ml-0.5 fill-amber-100 text-amber-100 drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]" />
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => (activeYtVideo ? handleStepYtQueue(1) : handleStepStation(1))}
                  aria-label="Next track"
                  style={{
                    background:
                      'radial-gradient(circle at 32% 24%, rgba(125,211,252,0.48) 0%, rgba(14,165,233,0.34) 56%, rgba(12,74,110,0.56) 100%)',
                  }}
                  className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center text-cyan-100 active:scale-90 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4 fill-cyan-100 text-cyan-100 drop-shadow" />
                </button>

                {/* 4th Corner Orb: Direct Radio+ Shortcut Luminous Crystal Orb */}
                <button
                  type="button"
                  data-testid="home-radio-shortcut-btn"
                  onClick={() => handleNavigateMode('RADIO')}
                  aria-label="Open Radio+ Hub"
                  title="Open Radio+ & Live Music Audio"
                  style={{
                    background:
                      'radial-gradient(circle at 32% 24%, rgba(110,231,183,0.50) 0%, rgba(20,184,166,0.36) 56%, rgba(6,78,59,0.56) 100%)',
                  }}
                  className="crystal-orb w-10 h-10 rounded-full flex items-center justify-center text-emerald-100 active:scale-90 cursor-pointer"
                >
                  <Music2 className="w-4.5 h-4.5 text-emerald-100 drop-shadow" />
                </button>
              </div>
            ) : (
              <div />
            )}
          </div>
        </div>
      ) : mode === 'YTTV' ? (
        <YtProApp
          activeTheme={activeCrystalTheme}
          topWidgetsNode={topWidgetsNode}
          onBackHome={() => handleNavigateMode('HOME')}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : mode === 'MESSAGE' ? (
        <MessagePlusHubView
          portrait={isPortrait}
          accent={accent}
          activeTheme={activeCrystalTheme}
          topWidgetsNode={topWidgetsNode}
          onBackHome={() => handleNavigateMode('HOME')}
          onOpenSettings={() => setSettingsOpen(true)}
          onToast={showToast}
        />
      ) : mode === 'JIOTV' ? (
        <JioTvNativeView
          activeTheme={activeCrystalTheme}
          topWidgetsNode={topWidgetsNode}
          onBackHome={() => handleNavigateMode('HOME')}
          onSwitchToStv={() => handleNavigateMode('STV')}
          onSwitchToIptv={() => handleNavigateMode('IPTV')}
          onOpenSettings={() => setSettingsOpen(true)}
          onToast={showToast}
        />
      ) : mode === 'IPTV' || mode === 'STV' ? (
        <LiveTvModeView
          mode={mode}
          portrait={isPortrait}
          accent={accent}
          decoder={prefs.decoder}
          aspectRatio={prefs.aspectRatio}
          activeTheme={activeCrystalTheme}
          topWidgetsNode={topWidgetsNode}
          onSelectAppTheme={setAppTheme500Id}
          parentalLocked={prefs.parentalLocked}
          parentalPin={prefs.extended.parentalPin}
          onUpdateParental={(locked, newPin) => {
            setPrefs((p) => ({
              ...p,
              parentalLocked: locked,
              extended: newPin ? { ...p.extended, parentalPin: newPin } : p.extended,
            }));
          }}
          onCycleAspect={cycleAspect}
          onBackHome={() => handleNavigateMode('HOME')}
          onOpenRadio={() => {
            setRadioReturnMode(mode);
            handleNavigateMode('RADIO');
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          autoOpenSearchSignal={iptvOpenSearchSignal}
          onToast={showToast}
        />
      ) : (
        <HubModesView
          mode={mode}
          portrait={isPortrait}
          accent={accent}
          activeTheme={activeCrystalTheme}
          topWidgetsNode={topWidgetsNode}
          allRadioStations={allRadioStations}
          activeStation={activeStation}
          isRadioPlaying={radioPlaying}
          isAudioBuffering={isAudioBuffering}
          radioVolume={radioVolume}
          deadStationIds={deadStationIds}
          onChangeRadioVolume={handleChangeRadioVolume}
          isSyncingGithub={isSyncingGithub}
          includeGithubMusicTv={prefs.extended.includeGithubMusicTv}
          onSyncGithubM3u={() => handleSyncGithubM3u(false)}
          onImportCustomM3u={handleImportCustomM3u}
          onSelectStation={handleSelectStation}
          onToggleRadioPlay={handleToggleRadioPlay}
          onStepStation={handleStepStation}
          activeYtVideo={activeYtVideo}
          ytPlayerDisplay={effectivePlayerMode}
          onPlayYtVideo={handlePlayYtVideo}
          googleUser={googleUser}
          googleToken={googleToken}
          isSigningIn={isSigningIn}
          onGoogleSignIn={handleGoogleSignIn}
          onGoogleSignOut={handleGoogleSignOut}
          backLabel={mode === 'RADIO' && radioReturnMode !== 'HOME' ? `Back to ${radioReturnMode}` : 'Back'}
          onBackHome={() => {
            if (mode === 'RADIO' && radioReturnMode !== 'HOME') {
              const target = radioReturnMode;
              setRadioReturnMode('HOME');
              handleNavigateMode(target);
            } else {
              handleNavigateMode('HOME');
            }
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onToast={showToast}
        />
      )}

      {/* PERSISTENT SINGLE-INSTANCE PRO YOUTUBE / MUSIC PLAYER */}
      {activeYtVideo && (
        <div
          className={
            effectivePlayerMode === 'full'
              ? mode === 'YTTV'
                ? 'fixed top-[56px] bottom-[58px] left-3 right-3 md:right-[324px] lg:right-[354px] z-[60]'
                : 'fixed top-[56px] bottom-3 left-3 right-3 md:right-[324px] lg:right-[354px] z-[60]'
              : ''
          }
        >
          <CustomYouTubePlayer
            videoId={activeYtVideo.videoId}
            title={activeYtVideo.title}
            channel={activeYtVideo.channel}
            isLive={activeYtVideo.duration === 'LIVE'}
            displayMode={effectivePlayerMode}
            onChangeDisplayMode={(next) => {
              if (next === 'full' && mode !== 'YTTV' && mode !== 'SMUSIC') {
                setMode(ytPlayerSourceMode);
              }
              setYtPlayerDisplay(next);
            }}
            onClose={() => setActiveYtVideo(null)}
            onPrev={() => handleStepYtQueue(-1)}
            onNext={() => handleStepYtQueue(1)}
            onToast={showToast}
          />
        </div>
      )}

      {toast && (
        <div className="pointer-events-none fixed top-[64px] sm:top-4 left-1/2 -translate-x-1/2 z-[100]">
          <div className="crystal-glass rounded-2xl px-4 py-1.5 text-xs font-extrabold text-white whitespace-nowrap">
            {toast}
          </div>
        </div>
      )}

      <CrystalSettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        currentMode={mode}
        onSwitchMode={(nextMode) => handleNavigateMode(nextMode)}
        theme={theme}
        onSelectTheme={(t) => setPrefs((p) => ({ ...p, themeId: t.id }))}
        activeCrystalTheme={activeCrystalTheme}
        onSelectAppTheme={setAppTheme500Id}
        pillAccentIdx={prefs.pillAccentIdx}
        onSelectPillAccent={(idx) => setPrefs((p) => ({ ...p, pillAccentIdx: idx }))}
        widgetPrefs={prefs.widgets}
        onUpdateWidgets={(widgets) => setPrefs((p) => ({ ...p, widgets }))}
        decoder={prefs.decoder}
        onSelectDecoder={(decoder) => setPrefs((p) => ({ ...p, decoder }))}
        aspectRatio={prefs.aspectRatio}
        onSelectAspect={(aspectRatio) => setPrefs((p) => ({ ...p, aspectRatio }))}
        parentalLocked={prefs.parentalLocked}
        onToggleParental={() => {
          setPrefs((p) => ({ ...p, parentalLocked: !p.parentalLocked }));
          showToast(prefs.parentalLocked ? 'Parental Control Unlocked' : 'Parental Control Locked');
        }}
        extended={prefs.extended}
        onUpdateExtended={(patch) =>
          setPrefs((p) => ({ ...p, extended: { ...p.extended, ...patch } }))
        }
        githubChannelCount={allRadioStations.length}
        isSyncingGithub={isSyncingGithub}
        onSyncGithubM3u={() => handleSyncGithubM3u(false)}
        onImportCustomM3u={handleImportCustomM3u}
        onResetDefaults={() => {
          setPrefs(DEFAULT_PREFS);
          setAppTheme500Id(DEFAULT_CRYSTAL_THEME_561.id);
          showToast('All settings restored to Alpha + Crystal defaults');
        }}
        googleUser={googleUser}
        googleToken={googleToken}
        isSigningIn={isSigningIn}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleSignOut={handleGoogleSignOut}
        onOpenVoiceSearch={() => setVoiceOpen(true)}
        onOpenQuickSearch={() => {
          handleNavigateMode('IPTV');
          setIptvOpenSearchSignal((n) => n + 1);
        }}
        onToast={showToast}
      />

      <VoiceSearchOverlay
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        onVoiceNavigate={(nextMode, note) => {
          handleNavigateMode(nextMode);
          showToast(`Voice: ${note}`);
        }}
      />
    </div>
  );
}

export default App;
