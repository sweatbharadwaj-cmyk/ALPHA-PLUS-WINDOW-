import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Disc3,
  Film,
  Flame,
  FolderOpen,
  Grid2x2,
  Heart,
  Home,
  Layers,
  LogOut,
  Music,
  Orbit,
  Pause,
  PictureInPicture2,
  Play,
  Radio,
  RefreshCw,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  Sparkles,
  Upload,
  User,
  X,
  Youtube,
} from 'lucide-react';
import {
  AppMode,
  CINEMA_CATALOG,
  CinemaMovie,
  HubAppItem,
  MusicRegion,
  ONLINE_MUSIC_APPS,
  OTT_PLATFORMS,
  RADIO_STATIONS,
  RadioStation,
  stationToMusicHubItem,
  YOUTUBE_VIDEOS,
  YouTubeCategory,
  YouTubeVideoItem,
} from '../data/stvCatalog';
import { LiveStreamPlayer } from './LiveStreamPlayer';
import { PlayerDisplayMode } from './CustomYouTubePlayer';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PlatformBrandMedallion, PlatformWheel3D } from './PlatformWheel3D';
import { WindowsMediaExplorer } from './WindowsMediaExplorer';
import { CrystalOrbButton } from './CrystalOrbButton';
import { InAppNativeBrowserStage } from './InAppNativeBrowserStage';
import { CosmicStarfield } from './CosmicStarfield';
import { RadioHubView } from '../ytpro/components/RadioHubView';
import type { RadioCategoryId } from '../ytpro/data/musicHubs';
import type { AcousticPresetId } from '../ytpro/lib/audioFxEngine';
import {
  RADIO_CATEGORY_TABS,
  filterRadioStations,
  getSubFiltersForCategory,
  matchesRadioCategory,
  toUnifiedRadioHubStation,
} from '../utils/radioCatalogLogic';
import {
  fetchYouTubeLikedVideos,
  fetchYouTubePopularFeed,
  fetchYouTubeSubscriptions,
  GoogleAccountProfile,
  searchYouTubeApi,
  YouTubeSubscriptionItem,
} from '../services/googleYouTubeAuth';

import type { CrystalTheme500 } from '../utils/themeCatalog';

interface HubModesViewProps {
  mode: AppMode;
  portrait: boolean;
  accent: string;
  activeTheme?: CrystalTheme500;
  allRadioStations: RadioStation[];
  activeStation: RadioStation;
  isRadioPlaying: boolean;
  isAudioBuffering: boolean;
  radioVolume: number;
  deadStationIds: ReadonlySet<string>;
  onChangeRadioVolume: (vol: number) => void;
  isSyncingGithub: boolean;
  includeGithubMusicTv: boolean;
  onSyncGithubM3u: () => void;
  onImportCustomM3u: (input: string) => Promise<number>;
  onSelectStation: (st: RadioStation) => void;
  onToggleRadioPlay: () => void;
  onStepStation: (dir: number) => void;
  activeYtVideo: YouTubeVideoItem | null;
  ytPlayerDisplay: PlayerDisplayMode;
  onPlayYtVideo: (video: YouTubeVideoItem, queue: YouTubeVideoItem[], display?: PlayerDisplayMode) => void;
  googleUser: GoogleAccountProfile | null;
  googleToken: string | null;
  isSigningIn: boolean;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  backLabel?: string;
  topWidgetsNode?: React.ReactNode;
  onBackHome: () => void;
  onOpenSettings: () => void;
  onToast: (msg: string) => void;
}

/** Deterministic seed shuffle so hitting Refresh loads a brand-new feed order instantly */
function seededShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = (seed + 1) * 9301 + 49297;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Animated 3D Cosmos Starfield & Beat Visualizer ported from ClaudeCosmos.java
 */
const CosmosVisualizerCanvas: React.FC<{ playing: boolean }> = ({ playing }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = Array.from({ length: 65 }, () => ({
      x: (Math.random() - 0.5) * 2,
      y: (Math.random() - 0.5) * 2,
      z: Math.random(),
      hue: Math.floor(Math.random() * 360),
    }));

    let raf = 0;
    const draw = (t: number) => {
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 360;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const sec = t / 1000;
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#0c4a6e');
      bg.addColorStop(0.5, '#4338ca');
      bg.addColorStop(1, '#86198f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const speed = playing ? 0.012 : 0.003;

      const pulse = playing ? 1 + 0.08 * Math.sin(sec * 7) : 1;
      const neb = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.min(w, h) * 0.55 * pulse);
      neb.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
      neb.addColorStop(0.55, 'rgba(236, 72, 153, 0.20)');
      neb.addColorStop(1, 'rgba(99, 102, 241, 0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, w, h);

      for (const s of stars) {
        const prevZ = s.z;
        s.z -= speed;
        if (s.z <= 0.03) {
          s.x = (Math.random() - 0.5) * 2;
          s.y = (Math.random() - 0.5) * 2;
          s.z = 1;
          continue;
        }
        const fov = Math.max(w, h) * 0.48;
        const x = cx + (s.x / s.z) * fov;
        const y = cy + (s.y / s.z) * fov;
        const px = cx + (s.x / prevZ) * fov;
        const py = cy + (s.y / prevZ) * fov;

        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.strokeStyle = `hsla(${(s.hue + sec * 35) % 360}, 95%, 80%, ${Math.min(1, 1.1 - s.z)})`;
        ctx.lineWidth = Math.max(1.2, (1 - s.z) * 3.4);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      const bars = 40;
      const baseR = Math.min(w, h) * 0.24;
      for (let i = 0; i < bars; i++) {
        const a = (i / bars) * Math.PI * 2 + sec * 0.25;
        const amp = playing
          ? 8 + 26 * (0.5 + 0.5 * Math.sin(sec * 8 + i * 0.85)) * (0.6 + 0.4 * Math.cos(sec * 5 - i))
          : 4;
        const x1 = cx + Math.cos(a) * baseR;
        const y1 = cy + Math.sin(a) * baseR;
        const x2 = cx + Math.cos(a) * (baseR + amp);
        const y2 = cy + Math.sin(a) * (baseR + amp);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = `hsla(${(i * 9 + sec * 60) % 360}, 95%, 72%, 0.9)`;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />;
};

function extractYouTubeId(input: string): string | null {
  const s = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const m =
    s.match(/[?&]v=([a-zA-Z0-9_-]{11})/) ||
    s.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/) ||
    s.match(/embed\/([a-zA-Z0-9_-]{11})/) ||
    s.match(/shorts\/([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

export const HubModesView: React.FC<HubModesViewProps> = ({
  mode,
  portrait,
  accent,
  activeTheme,
  allRadioStations,
  activeStation,
  isRadioPlaying,
  isAudioBuffering,
  radioVolume,
  deadStationIds,
  onChangeRadioVolume,
  isSyncingGithub,
  includeGithubMusicTv,
  onSyncGithubM3u,
  onImportCustomM3u,
  onSelectStation,
  onToggleRadioPlay,
  onStepStation,
  activeYtVideo,
  ytPlayerDisplay,
  onPlayYtVideo,
  googleUser,
  googleToken,
  isSigningIn,
  onGoogleSignIn,
  onGoogleSignOut,
  backLabel,
  topWidgetsNode,
  onBackHome,
  onOpenSettings,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [customM3uInput, setCustomM3uInput] = useState('');

  // YT TV Infinite Feed + Refresh + History + Likes + Real YouTube Data API v3
  const [ytBottomTab, setYtBottomTab] = useState<'home' | 'trending' | 'music' | 'you'>('home');
  const [ytCategory, setYtCategory] = useState<YouTubeCategory>('All');
  const [ytUrlInput, setYtUrlInput] = useState('');
  const [ytRefreshSeed, setYtRefreshSeed] = useState(0);
  const [ytRefreshing, setYtRefreshing] = useState(false);
  const [ytPagesLoaded, setYtPagesLoaded] = useState(1);
  const [ytHistory, setYtHistory] = useState<YouTubeVideoItem[]>(YOUTUBE_VIDEOS.slice(0, 6));
  const [likedIds, setLikedIds] = useState<string[]>(['yt1', 'yt2']);
  const ytScrollRef = useRef<HTMLDivElement | null>(null);
  const ytSentinelRef = useRef<HTMLDivElement | null>(null);

  // Live YouTube Data API v3 State (when signed in with Google)
  const [liveYtItems, setLiveYtItems] = useState<YouTubeVideoItem[]>([]);
  const [liveYtNextToken, setLiveYtNextToken] = useState<string | null>(null);
  const [liveYtLoading, setLiveYtLoading] = useState(false);
  const [activeLiveQuery, setActiveLiveQuery] = useState('');
  const [liveSubs, setLiveSubs] = useState<YouTubeSubscriptionItem[]>([]);
  const [liveLikedVideos, setLiveLikedVideos] = useState<YouTubeVideoItem[]>([]);
  const [liveYouLoading, setLiveYouLoading] = useState(false);

  // S.Music+ 360° 3D Neon-Crystal Wheel (Music OTTs + GitHub Music TV Audio) + Infinite Feed
  const [musicTab, setMusicTab] = useState<'wheel' | 'explore'>('wheel');
  const [musicRegion, setMusicRegion] = useState<'All' | MusicRegion>('All');
  const [musicWheelIdx, setMusicWheelIdx] = useState(0);
  const [musicMenuOpen, setMusicMenuOpen] = useState(false);
  const [activeMusicApp, setActiveMusicApp] = useState<HubAppItem | null>(null);
  const [musicRefreshSeed, setMusicRefreshSeed] = useState(0);
  const [musicPagesLoaded, setMusicPagesLoaded] = useState(1);
  const [liveMusicItems, setLiveMusicItems] = useState<YouTubeVideoItem[]>([]);
  const [liveMusicNextToken, setLiveMusicNextToken] = useState<string | null>(null);
  const [liveMusicLoading, setLiveMusicLoading] = useState(false);
  const [activeMusicQuery, setActiveMusicQuery] = useState('');
  const musicSentinelRef = useRef<HTMLDivElement | null>(null);

  // S.OTT+ 360° 3D Neon-Crystal Wheel (All-India & World OTTs — opens 100% INSIDE the app!)
  const [ottViewMode, setOttViewMode] = useState<'wheel' | 'grid'>('wheel');
  const [ottGroupFilter, setOttGroupFilter] = useState<'famous' | 'world' | 'all'>('all');
  const [ottWheelIdx, setOttWheelIdx] = useState(0);
  const [ottMenuOpen, setOttMenuOpen] = useState(false);
  const [activeOttApp, setActiveOttApp] = useState<HubAppItem | null>(null);

  // RADIO & AUDIO-ONLY HUB (Unified YouTube-Pro Cosmic Radio + Optional 360° 3D Wheel)
  const [radioCategory, setRadioCategory] = useState<RadioCategoryId>('All');
  const [radioSubFilter, setRadioSubFilter] = useState<string>('All');
  const [radioViewMode, setRadioViewMode] = useState<'studio' | 'wheel'>('studio');
  const [radioEqPreset, setRadioEqPreset] = useState<AcousticPresetId>('Studio');
  const [radioFavIds, setRadioFavIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('premium_radio_favs_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [radioWheelIdx, setRadioWheelIdx] = useState(0);
  const [radioMenuOpen, setRadioMenuOpen] = useState(false);
  const [radioWheelCatOpen, setRadioWheelCatOpen] = useState(false);
  const [radioWheelSearchOpen, setRadioWheelSearchOpen] = useState(false);
  const [radioCosmosBg, setRadioCosmosBg] = useState(false);

  // Reset open sub-platform views & corner drawers cleanly when switching top-level hub modes
  useEffect(() => {
    setActiveMusicApp(null);
    setActiveOttApp(null);
    setOttMenuOpen(false);
    setMusicMenuOpen(false);
    setRadioMenuOpen(false);
  }, [mode]);

  // 4K Cinema state (with Refresh + Genre Filter + instant switching!)
  const [cinemaSeed, setCinemaSeed] = useState(0);
  const [cinemaGenre, setCinemaGenre] = useState('All');
  const [activeMovie, setActiveMovie] = useState<CinemaMovie>(CINEMA_CATALOG[0]);
  const [videoAspect, setVideoAspect] = useState('Stretch');

  // Live YouTube Data API v3 feed loader for YT TV
  useEffect(() => {
    if (mode !== 'YTTV' || !googleToken) {
      if (!googleToken) {
        setLiveYtItems([]);
        setLiveYtNextToken(null);
        setLiveSubs([]);
        setLiveLikedVideos([]);
      }
      return;
    }

    let cancelled = false;
    if (ytBottomTab === 'you') {
      setLiveYouLoading(true);
      Promise.all([
        fetchYouTubeSubscriptions(googleToken).catch(() => [] as YouTubeSubscriptionItem[]),
        fetchYouTubeLikedVideos(googleToken).catch(() => ({ items: [] as YouTubeVideoItem[], nextPageToken: null })),
      ])
        .then(([subs, liked]) => {
          if (cancelled) return;
          setLiveSubs(subs);
          setLiveLikedVideos(liked.items);
        })
        .finally(() => {
          if (!cancelled) setLiveYouLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }

    setLiveYtLoading(true);
    const req = activeLiveQuery.trim()
      ? searchYouTubeApi(googleToken, activeLiveQuery.trim(), null, ytBottomTab === 'music')
      : fetchYouTubePopularFeed(
          googleToken,
          ytBottomTab === 'music' ? 'Music' : ytBottomTab === 'trending' ? 'Trending' : ytCategory,
          null
        );

    req
      .then((res) => {
        if (cancelled) return;
        const list = ytRefreshSeed > 0 ? seededShuffle(res.items, ytRefreshSeed) : res.items;
        setLiveYtItems(list);
        setLiveYtNextToken(res.nextPageToken);
      })
      .catch(() => {
        if (!cancelled) {
          setLiveYtItems([]);
          setLiveYtNextToken(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLiveYtLoading(false);
          setYtRefreshing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mode, googleToken, ytBottomTab, ytCategory, activeLiveQuery, ytRefreshSeed]);

  // Live YouTube Music API loader for S.Music+
  useEffect(() => {
    if (mode !== 'SMUSIC' || musicTab !== 'explore' || !googleToken) {
      if (!googleToken) {
        setLiveMusicItems([]);
        setLiveMusicNextToken(null);
      }
      return;
    }

    let cancelled = false;
    setLiveMusicLoading(true);
    const req = activeMusicQuery.trim()
      ? searchYouTubeApi(googleToken, activeMusicQuery.trim(), null, true)
      : fetchYouTubePopularFeed(googleToken, 'Music', null);

    req
      .then((res) => {
        if (cancelled) return;
        const list = musicRefreshSeed > 0 ? seededShuffle(res.items, musicRefreshSeed) : res.items;
        setLiveMusicItems(list);
        setLiveMusicNextToken(res.nextPageToken);
      })
      .catch(() => {
        if (!cancelled) {
          setLiveMusicItems([]);
          setLiveMusicNextToken(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLiveMusicLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, musicTab, googleToken, activeMusicQuery, musicRefreshSeed]);

  const loadMoreLiveYt = async () => {
    if (!googleToken || !liveYtNextToken || liveYtLoading) return;
    setLiveYtLoading(true);
    try {
      const res = activeLiveQuery.trim()
        ? await searchYouTubeApi(googleToken, activeLiveQuery.trim(), liveYtNextToken, ytBottomTab === 'music')
        : await fetchYouTubePopularFeed(
            googleToken,
            ytBottomTab === 'music' ? 'Music' : ytBottomTab === 'trending' ? 'Trending' : ytCategory,
            liveYtNextToken
          );
      setLiveYtItems((prev) => {
        const seen = new Set(prev.map((x) => x.videoId));
        return [...prev, ...res.items.filter((x) => !seen.has(x.videoId))];
      });
      setLiveYtNextToken(res.nextPageToken);
    } catch {
      setLiveYtNextToken(null);
    } finally {
      setLiveYtLoading(false);
    }
  };

  const loadMoreLiveMusic = async () => {
    if (!googleToken || !liveMusicNextToken || liveMusicLoading) return;
    setLiveMusicLoading(true);
    try {
      const res = activeMusicQuery.trim()
        ? await searchYouTubeApi(googleToken, activeMusicQuery.trim(), liveMusicNextToken, true)
        : await fetchYouTubePopularFeed(googleToken, 'Music', liveMusicNextToken);
      setLiveMusicItems((prev) => {
        const seen = new Set(prev.map((x) => x.videoId));
        return [...prev, ...res.items.filter((x) => !seen.has(x.videoId))];
      });
      setLiveMusicNextToken(res.nextPageToken);
    } catch {
      setLiveMusicNextToken(null);
    } finally {
      setLiveMusicLoading(false);
    }
  };

  // Infinite scroll IntersectionObserver for YT TV
  useEffect(() => {
    if (mode !== 'YTTV') return;
    const el = ytSentinelRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          if (googleToken && liveYtNextToken && ytBottomTab !== 'you') {
            loadMoreLiveYt();
          } else {
            setYtPagesLoaded((p) => Math.min(p + 1, 12));
          }
        }
      },
      { rootMargin: '220px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [mode, ytCategory, ytBottomTab, ytRefreshSeed, googleToken, liveYtNextToken, liveYtLoading]);

  // Infinite scroll IntersectionObserver for S.Music+
  useEffect(() => {
    if (mode !== 'SMUSIC' || musicTab !== 'explore') return;
    const el = musicSentinelRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          if (googleToken && liveMusicNextToken) {
            loadMoreLiveMusic();
          } else {
            setMusicPagesLoaded((p) => Math.min(p + 1, 12));
          }
        }
      },
      { rootMargin: '220px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [mode, musicTab, musicRefreshSeed, googleToken, liveMusicNextToken, liveMusicLoading]);

  const handleRefreshYt = () => {
    setYtRefreshing(true);
    setYtRefreshSeed((s) => s + 1);
    setYtPagesLoaded(1);
    ytScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    if (!googleToken) {
      window.setTimeout(() => setYtRefreshing(false), 450);
    }
    onToast(googleToken ? 'Refreshing live YouTube feed…' : 'Refreshed with new YouTube videos');
  };

  const handleRefreshMusic = () => {
    setMusicRefreshSeed((s) => s + 1);
    setMusicPagesLoaded(1);
    onToast(googleToken ? 'Refreshing live YouTube Music charts…' : 'Loaded fresh Music mix');
  };

  const toggleLike = (id: string) => {
    setLikedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]
    );
  };

  const launchYt = (v: YouTubeVideoItem, queue: YouTubeVideoItem[], display: PlayerDisplayMode = 'full') => {
    setYtHistory((prev) => [v, ...prev.filter((x) => x.videoId !== v.videoId)].slice(0, 20));
    onPlayYtVideo(v, queue, display);
  };

  const handlePlayYtInput = () => {
    const id = extractYouTubeId(ytUrlInput);
    if (id) {
      const customItem: YouTubeVideoItem = {
        id: `custom-${id}`,
        videoId: id,
        title: 'Direct YouTube HD Video (Ad-Free Pro Shield)',
        channel: 'Direct YouTube Stream',
        category: '4K Ultra HD',
        duration: 'HD',
        views: 'Instant Play',
        uploaded: 'Just now',
        quality: '4K HDR',
        accent: '#ef4444',
      };
      launchYt(customItem, [customItem, ...YOUTUBE_VIDEOS]);
      setYtUrlInput('');
      onToast('Playing in S.TV+ Ad-Free Pro Player');
    } else {
      const q = ytUrlInput.trim();
      setSearch(q);
      if (googleToken) {
        setActiveLiveQuery(q);
        setYtBottomTab('home');
        if (q) onToast(`Searching YouTube for "${q}"…`);
      }
    }
  };

  // Build infinite paginated YouTube feed (Live YouTube Data API v3 when signed in, curated fallback otherwise)
  const ytBasePool = useMemo(() => {
    if (ytBottomTab === 'you') {
      if (googleToken && liveLikedVideos.length > 0) return liveLikedVideos;
      return ytHistory;
    }

    if (googleToken && liveYtItems.length > 0) {
      return liveYtItems;
    }

    const source =
      ytBottomTab === 'music'
        ? YOUTUBE_VIDEOS.filter((v) => v.isMusic || v.category === 'Music' || v.category === 'Devotional')
        : ytBottomTab === 'trending'
        ? YOUTUBE_VIDEOS.filter((v) => v.category === 'Trending' || v.category === '4K Ultra HD' || v.category === 'Movies')
        : YOUTUBE_VIDEOS;

    const filtered = source.filter((v) => {
      if (ytBottomTab === 'home' && ytCategory !== 'All' && v.category !== ytCategory) return false;
      if (search.trim() && !`${v.title} ${v.channel} ${v.category}`.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      return true;
    });

    return ytRefreshSeed === 0 ? filtered : seededShuffle(filtered, ytRefreshSeed);
  }, [ytBottomTab, ytCategory, search, ytRefreshSeed, ytHistory, googleToken, liveYtItems, liveLikedVideos]);

  const infiniteYtItems = useMemo(() => {
    if (ytBasePool.length === 0) return [];
    if (googleToken && (liveYtItems.length > 0 || (ytBottomTab === 'you' && liveLikedVideos.length > 0))) {
      return ytBasePool.map((v, idx) => ({ ...v, feedKey: `live-${v.videoId}-${idx}` }));
    }
    const out: (YouTubeVideoItem & { feedKey: string })[] = [];
    for (let page = 0; page < ytPagesLoaded; page++) {
      const batch = page === 0 ? ytBasePool : seededShuffle(ytBasePool, ytRefreshSeed + page * 17);
      batch.slice(0, 12).forEach((v, idx) => {
        out.push({ ...v, feedKey: `${v.id}-p${page}-${idx}` });
      });
    }
    return out;
  }, [ytBasePool, ytPagesLoaded, ytRefreshSeed, googleToken, liveYtItems.length, ytBottomTab, liveLikedVideos.length]);

  // Build infinite S.Music+ video & audio stream feed (Live YouTube Music charts when signed in)
  const musicPool = useMemo(() => {
    if (googleToken && liveMusicItems.length > 0) return liveMusicItems;
    const list = YOUTUBE_VIDEOS.filter((v) => v.isMusic || v.category === 'Music' || v.category === 'Devotional');
    const q = search.trim().toLowerCase();
    const filtered = q ? list.filter((v) => `${v.title} ${v.channel}`.toLowerCase().includes(q)) : list;
    return musicRefreshSeed === 0 ? filtered : seededShuffle(filtered, musicRefreshSeed);
  }, [search, musicRefreshSeed, googleToken, liveMusicItems]);

  const infiniteMusicItems = useMemo(() => {
    if (musicPool.length === 0) return [];
    if (googleToken && liveMusicItems.length > 0) {
      return musicPool.map((v, idx) => ({ ...v, feedKey: `livemus-${v.videoId}-${idx}` }));
    }
    const out: (YouTubeVideoItem & { feedKey: string })[] = [];
    for (let page = 0; page < musicPagesLoaded; page++) {
      const batch = page === 0 ? musicPool : seededShuffle(musicPool, musicRefreshSeed + page * 13);
      batch.forEach((v, idx) => {
        out.push({ ...v, feedKey: `mus-${v.id}-p${page}-${idx}` });
      });
    }
    return out;
  }, [musicPool, musicPagesLoaded, musicRefreshSeed, googleToken, liveMusicItems.length]);

  // Shared Crystal Header
  const renderHeader = (
    title: string,
    subtitle: string,
    icon: React.ReactNode,
    extraRight?: React.ReactNode
  ) => (
    <div className="relative z-20 px-3 pt-[calc(env(safe-area-inset-top,0px)+8px)] pb-2 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Back to Home"
          title="Home"
          className="vision-3d-orb w-10 h-10 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0 active:scale-95"
        >
          <Home className="w-4 h-4 text-amber-200" />
        </button>
        <div className="crystal-glass rounded-2xl px-3.5 py-1.5 flex items-center gap-2 min-w-0">
          {icon}
          <span className="text-xs sm:text-sm font-black truncate">{title}</span>
          <span className="hidden md:inline text-[10.5px] font-bold text-white/85 truncate">
            · {subtitle}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {extraRight}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          className="crystal-orb w-10 h-10 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  // Modified Ultra-Premium Crystal Video Thumbnail Card (used across YT TV & S.Music+)
  const renderCrystalVideoCard = (
    v: YouTubeVideoItem & { feedKey: string },
    queue: YouTubeVideoItem[]
  ) => {
    const isPlayingNow = activeYtVideo?.videoId === v.videoId;
    const isLiked = likedIds.includes(v.id);
    const initials = v.channel
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();

    return (
      <div
        key={v.feedKey}
        className={`crystal-glass rounded-[22px] p-2 flex flex-col gap-2 text-left group transition-transform ${
          isPlayingNow ? 'ring-2 ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.45)]' : ''
        }`}
      >
        {/* Ultra-Modified Crystal Thumbnail with Hover Zoom, Quality Pill, Duration, Quick PiP & Play */}
        <div
          onClick={() => launchYt(v, queue, 'full')}
          className="relative w-full aspect-video rounded-[16px] overflow-hidden border-[1.5px] border-white/55 cursor-pointer shadow-lg"
          style={{ background: `linear-gradient(135deg, ${v.accent}, #4c1d95)` }}
        >
          <img
            src={`https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`}
            alt={v.title}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="w-full h-full object-cover scale-[1.03] group-hover:scale-[1.10] transition-transform duration-300"
          />

          {/* Top-edge Crystal Gloss Highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[28%] bg-gradient-to-b from-white/25 to-transparent"
          />

          {/* Bottom readability vignette + Play Orb */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent flex items-center justify-center">
            <div className="crystal-orb w-11 h-11 rounded-full flex items-center justify-center opacity-92 group-hover:scale-110 transition-transform shadow-xl">
              <Play className="w-5 h-5 fill-white ml-0.5" />
            </div>
          </div>

          {/* Top-Left Quality + Ad-Free Badges */}
          <div className="absolute top-2 left-2 flex items-center gap-1">
            <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-rose-600 border border-white/60 text-[9px] font-black text-white shadow">
              {v.quality}
            </span>
            {isPlayingNow && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500 border border-white/70 text-[9px] font-black text-white animate-pulse">
                PLAYING
              </span>
            )}
          </div>

          {/* Top-Right Quick Floating PiP Launch Button */}
          <button
            type="button"
            title="Play in Floating Mini PiP"
            onClick={(e) => {
              e.stopPropagation();
              launchYt(v, queue, 'pip');
              onToast(`Playing "${v.title}" in Floating PiP`);
            }}
            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/55 hover:bg-rose-600 border border-white/65 flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
          </button>

          {/* Bottom-Right Duration / LIVE Pill */}
          <span
            className={`absolute bottom-2 right-2 px-2 py-0.5 rounded-lg text-[10px] font-black tracking-wide border border-white/35 ${
              v.duration === 'LIVE'
                ? 'bg-rose-600 text-white'
                : 'bg-black/75 text-white'
            }`}
          >
            {v.duration === 'LIVE' ? '● LIVE' : v.duration}
          </span>
        </div>

        {/* YouTube-Style Metadata Row with Channel Avatar + Like Button */}
        <div className="px-1 pb-0.5 flex items-start gap-2.5 min-w-0">
          <div
            onClick={() => launchYt(v, queue, 'full')}
            className="w-9 h-9 rounded-full border-[1.5px] border-white/75 flex items-center justify-center text-[11px] font-black text-white shrink-0 shadow cursor-pointer"
            style={{ background: `linear-gradient(135deg, ${v.accent}, #1d4ed8)` }}
          >
            {initials}
          </div>

          <div
            onClick={() => launchYt(v, queue, 'full')}
            className="min-w-0 flex-1 cursor-pointer"
          >
            <div className="text-xs sm:text-[13px] font-black text-white line-clamp-2 leading-snug">
              {v.title}
            </div>
            <div className="text-[10.5px] font-bold text-amber-100/95 truncate mt-0.5">
              {v.channel}
            </div>
            <div className="text-[10px] font-semibold text-white/80 truncate">
              {v.views} · {v.uploaded}
            </div>
          </div>

          <button
            type="button"
            onClick={() => toggleLike(v.id)}
            aria-label="Like video"
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Heart
              className={`w-3.5 h-3.5 ${
                isLiked ? 'fill-rose-400 text-rose-400' : 'text-white/80'
              }`}
            />
          </button>
        </div>
      </div>
    );
  };

  // ========================== 1. AD-FREE YT TV (INFINITE SCROLL + REFRESH + PRO PLAYER) ==========================
  if (mode === 'YTTV') {
    const ytCats: YouTubeCategory[] = [
      'All',
      'Trending',
      'Music',
      '4K Ultra HD',
      'Live News',
      'Sports',
      'Gaming',
      'Movies',
      'Devotional',
    ];

    const playerOpenFull = Boolean(activeYtVideo && ytPlayerDisplay === 'full');

    return (
      <div
        className="w-full h-full flex flex-col overflow-hidden text-white"
        style={{
          background: 'radial-gradient(ellipse 80% 70% at 50% 40%, #bc3530 0%, #9b2220 56%, #781617 100%)',
        }}
      >
        {renderHeader(
          googleToken ? 'YT TV · Live YouTube' : 'YT TV · Infinite Ad-Free',
          googleToken && googleUser ? `Signed in · ${googleUser.displayName}` : 'Custom Pro Player · PiP · Lock-Screen Play',
          <Youtube className="w-4 h-4 text-amber-200 shrink-0" />,
          <div className="flex items-center gap-1.5">
            {googleUser && googleToken ? (
              <button
                type="button"
                onClick={() => setYtBottomTab('you')}
                className="crystal-orb h-9 pl-1.5 pr-3 rounded-full flex items-center gap-1.5 text-[11px] font-black text-white cursor-pointer"
                title={googleUser.email || googleUser.displayName}
              >
                {googleUser.photoURL ? (
                  <img
                    src={googleUser.photoURL}
                    alt={googleUser.displayName}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover border border-emerald-300"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center text-[10px]">
                    {googleUser.displayName.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden md:inline max-w-[96px] truncate">{googleUser.displayName}</span>
              </button>
            ) : (
              <GoogleSignInButton
                onClick={onGoogleSignIn}
                loading={isSigningIn}
                compact
                label={googleUser ? 'Reconnect' : 'Sign in'}
              />
            )}
            <button
              type="button"
              onClick={handleRefreshYt}
              className="crystal-orb h-9 px-3 rounded-full flex items-center gap-1.5 text-[11px] font-black text-white cursor-pointer"
              title="Refresh New Videos"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${ytRefreshing || liveYtLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        )}

        {/* Search / Paste Link + Category Pills */}
        {!playerOpenFull && (
          <div className="px-3 pb-2 flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 flex-1 min-w-[210px] max-w-md">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-white/80 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={ytUrlInput}
                  onChange={(e) => {
                    setYtUrlInput(e.target.value);
                    setSearch(e.target.value);
                    if (!e.target.value.trim()) setActiveLiveQuery('');
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && handlePlayYtInput()}
                  placeholder={
                    googleToken
                      ? 'Search live YouTube videos or paste URL…'
                      : 'Search YouTube or paste any YouTube URL / ID…'
                  }
                  className="w-full h-9 pl-9 pr-3 rounded-full bg-white/15 border border-white/55 text-xs font-bold text-white placeholder:text-white/75 focus:outline-none focus:border-amber-200"
                />
              </div>
              <button
                type="button"
                onClick={handlePlayYtInput}
                className="crystal-poly-btn h-9 px-3.5 rounded-full text-[11px] font-black cursor-pointer shrink-0"
                style={{ background: 'linear-gradient(90deg, #f59e0b, #e11d48)' }}
              >
                {extractYouTubeId(ytUrlInput) ? 'Play' : 'Search'}
              </button>
              {activeLiveQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveLiveQuery('');
                    setYtUrlInput('');
                    setSearch('');
                  }}
                  aria-label="Clear search"
                  className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {ytCats.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setActiveLiveQuery('');
                    setYtCategory(c);
                    setYtBottomTab('home');
                    setYtPagesLoaded(1);
                  }}
                  className={`h-8 px-3 rounded-full text-[11px] font-black whitespace-nowrap cursor-pointer shrink-0 transition-all ${
                    ytCategory === c && ytBottomTab === 'home' && !activeLiveQuery
                      ? 'crystal-poly-btn text-white'
                      : 'crystal-orb text-white/90'
                  }`}
                  style={
                    ytCategory === c && ytBottomTab === 'home' && !activeLiveQuery
                      ? { background: 'linear-gradient(90deg, #f59e0b, #ef4444)' }
                      : undefined
                  }
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Main Content: Infinite Scrolling Grid (when Full Player is open, persistent player docks over left stage + queue on right!) */}
        {playerOpenFull && activeYtVideo ? (
          <div className="flex-1 min-h-0 px-3 pb-2 flex justify-end overflow-hidden">
            {/* Right-side Up-Next Infinite Queue beside the persistent App-level Full Player */}
            <div className="hidden md:flex crystal-glass rounded-[24px] p-2.5 flex-col gap-2 overflow-hidden w-[300px] lg:w-[330px] shrink-0 h-full">
              <div className="flex items-center justify-between px-1 shrink-0">
                <span className="text-xs font-black text-amber-200">Up Next · Auto-Play Queue</span>
                <button
                  type="button"
                  onClick={handleRefreshYt}
                  className="text-[10.5px] font-extrabold text-white/90 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Shuffle</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5 no-scrollbar">
                {ytBasePool.map((v) => {
                  const sel = v.videoId === activeYtVideo.videoId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => launchYt(v, ytBasePool, 'full')}
                      className={`w-full rounded-2xl p-2 flex items-center gap-2.5 text-left cursor-pointer border transition-all ${
                        sel
                          ? 'crystal-poly-btn border-white/85'
                          : 'bg-white/10 hover:bg-white/20 border-white/25'
                      }`}
                      style={
                        sel
                          ? { background: 'linear-gradient(120deg, #e11d48cc, #f59e0bcc)' }
                          : undefined
                      }
                    >
                      <div className="w-20 h-12 rounded-xl overflow-hidden shrink-0 border border-white/45 relative">
                        <img
                          src={`https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`}
                          alt={v.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-0.5 right-0.5 text-[8px] font-black bg-black/75 px-1 rounded">
                          {v.duration}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11.5px] font-black text-white line-clamp-2 leading-snug">
                          {v.title}
                        </div>
                        <div className="text-[9.5px] font-bold text-amber-100/90 truncate mt-0.5">
                          {v.channel} · {v.views}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div
            ref={ytScrollRef}
            className="flex-1 min-h-0 overflow-y-auto px-3 pb-4 no-scrollbar space-y-3"
          >
            {/* YOU TAB: Real Google Profile + Subscribed Channels + Liked Videos */}
            {ytBottomTab === 'you' && (
              <div className="space-y-3">
                <div className="crystal-glass rounded-[22px] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  {googleUser && googleToken ? (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        {googleUser.photoURL ? (
                          <img
                            src={googleUser.photoURL}
                            alt={googleUser.displayName}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-full border-2 border-emerald-300 object-cover shrink-0 shadow-lg"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-500 to-rose-600 border-2 border-white flex items-center justify-center text-base font-black text-white shrink-0">
                            {googleUser.displayName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-white truncate">
                              {googleUser.displayName}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/45 border border-emerald-200/80 text-[9.5px] font-black text-emerald-100">
                              YOUTUBE CONNECTED
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-white/85 truncate">
                            {googleUser.email}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onGoogleSignOut}
                        className="crystal-orb h-9 px-4 rounded-full flex items-center gap-1.5 text-xs font-black text-white cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-black text-white">
                          {googleUser ? `Reconnect ${googleUser.displayName}` : 'Sign in to Your Real YouTube Account'}
                        </div>
                        <div className="text-xs font-semibold text-white/85 mt-0.5">
                          Sync your subscribed channels, liked videos, and live infinite YouTube search &amp; feeds.
                        </div>
                      </div>
                      <GoogleSignInButton
                        onClick={onGoogleSignIn}
                        loading={isSigningIn}
                        label={googleUser ? 'Reconnect Google' : 'Sign in with Google'}
                      />
                    </>
                  )}
                </div>

                {googleToken && liveSubs.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-black text-amber-200 px-1">
                      Your Subscribed Channels ({liveSubs.length}) · Tap to Explore
                    </div>
                    <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                      {liveSubs.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            setYtUrlInput(sub.title);
                            setSearch(sub.title);
                            setActiveLiveQuery(sub.title);
                            setYtBottomTab('home');
                            onToast(`Loading videos from ${sub.title}…`);
                          }}
                          className="crystal-glass rounded-2xl px-3 py-2 flex items-center gap-2 shrink-0 cursor-pointer hover:bg-white/20 transition-colors"
                        >
                          {sub.thumbnail ? (
                            <img
                              src={sub.thumbnail}
                              alt={sub.title}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover border border-white/70 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-rose-500 flex items-center justify-center text-xs font-black shrink-0">
                              {sub.title.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span className="text-xs font-extrabold text-white max-w-[130px] truncate">
                            {sub.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="text-xs font-black text-amber-200 px-1">
                  {googleToken && liveLikedVideos.length > 0
                    ? `Your Liked YouTube Videos (${liveLikedVideos.length})`
                    : liveYouLoading
                    ? 'Loading your YouTube library…'
                    : 'Recently Watched History'}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {infiniteYtItems.map((v) => renderCrystalVideoCard(v, ytBasePool))}
            </div>

            {/* Infinite Scroll Sentinel + Load More */}
            {ytBottomTab !== 'you' && (
              <div ref={ytSentinelRef} className="py-5 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    if (googleToken && liveYtNextToken) loadMoreLiveYt();
                    else setYtPagesLoaded((p) => p + 1);
                  }}
                  disabled={liveYtLoading}
                  className="crystal-orb h-9 px-5 rounded-full flex items-center gap-2 text-xs font-black text-white cursor-pointer disabled:opacity-70"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                  <span>
                    {liveYtLoading
                      ? 'Loading more YouTube videos…'
                      : `Load More Videos (${infiniteYtItems.length} loaded)`}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Bottom Navigation Bar */}
        <div className="px-3 pb-2.5 pt-1 flex items-center justify-center shrink-0">
          <div className="crystal-glass rounded-full px-2 py-1 flex items-center gap-1">
            {(
              [
                { id: 'home', label: 'Home', Icon: Home },
                { id: 'trending', label: 'Trending', Icon: Flame },
                { id: 'music', label: 'Music', Icon: Music },
                { id: 'you', label: 'You', Icon: User },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = ytBottomTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setYtBottomTab(id);
                    setYtPagesLoaded(1);
                    if (activeYtVideo && ytPlayerDisplay === 'full') {
                      onPlayYtVideo(activeYtVideo, ytBasePool, 'pip');
                    }
                  }}
                  className={`h-9 px-3.5 rounded-full flex items-center gap-1.5 text-xs font-black transition-all cursor-pointer ${
                    active ? 'bg-white/25 text-white border border-white/60' : 'text-white/80 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ========================== 2. S.CINEMA+ HD (FIXED 4K SWITCHING + REFRESH + POSTERS) ==========================
  if (mode === 'CINEMA') {
    const genres = ['All', '4K HDR', 'Sci-Fi Action', 'Fantasy Epic', 'Action', 'Thriller'];
    const cinemaPool = (cinemaSeed === 0 ? CINEMA_CATALOG : seededShuffle(CINEMA_CATALOG, cinemaSeed)).filter(
      (m) => {
        if (cinemaGenre === 'All') return true;
        if (cinemaGenre === '4K HDR') return m.quality.includes('4K');
        return m.genre.toLowerCase().includes(cinemaGenre.toLowerCase());
      }
    );

    return (
      <div
        className="w-full h-full flex flex-col overflow-hidden text-white"
        style={{
          background: 'radial-gradient(ellipse 80% 70% at 50% 40%, #a8264f 0%, #6d1b4b 56%, #45144a 100%)',
        }}
      >
        {renderHeader(
          'S.Cinema+ 4K HD',
          'Instant 4K HDR Switching · Dolby & Dual Audio',
          <Film className="w-4 h-4 text-amber-200 shrink-0" />,
          <button
            type="button"
            onClick={() => {
              setCinemaSeed((s) => s + 1);
              onToast('Refreshed 4K Cinema lineup');
            }}
            className="crystal-orb h-9 px-3 rounded-full flex items-center gap-1.5 text-[11px] font-black text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        )}

        {/* Genre Filter Pills */}
        <div className="px-3 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setCinemaGenre(g)}
              className={`h-8 px-3 rounded-full text-[11px] font-black whitespace-nowrap cursor-pointer shrink-0 ${
                cinemaGenre === g ? 'crystal-poly-btn text-white' : 'crystal-orb text-white/90'
              }`}
              style={
                cinemaGenre === g
                  ? { background: 'linear-gradient(90deg, #f59e0b, #db2777)' }
                  : undefined
              }
            >
              {g}
            </button>
          ))}
        </div>

        <div
          className={`flex-1 min-h-0 px-3 pb-3 flex gap-2.5 overflow-hidden ${
            portrait ? 'flex-col' : 'flex-row'
          }`}
        >
          <div className={`flex-1 min-w-0 min-h-0 ${portrait ? 'aspect-video shrink-0' : ''}`}>
            <LiveStreamPlayer
              key={activeMovie.id}
              title={activeMovie.title}
              subtitle={`${activeMovie.hub} · ${activeMovie.genre} · ★ ${activeMovie.rating}`}
              streamUrl={activeMovie.streamUrl}
              posterUrl={activeMovie.poster}
              isLive={false}
              aspectRatio={videoAspect}
              onCycleAspect={() =>
                setVideoAspect((a) => (a === 'Fit' ? 'Fill' : a === 'Fill' ? 'Stretch' : 'Fit'))
              }
              accent={accent}
              badgeText={activeMovie.quality}
            />
          </div>

          <div
            className={`crystal-glass rounded-[24px] p-2.5 flex flex-col gap-2 overflow-hidden ${
              portrait ? 'flex-1 min-h-0 w-full' : 'w-[310px] lg:w-[360px] shrink-0'
            }`}
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-black text-amber-200">
                4K Cinema ({cinemaPool.length}) · Tap to Switch
              </span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 no-scrollbar">
              {cinemaPool.map((m) => {
                const sel = m.id === activeMovie.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setActiveMovie(m);
                      onToast(`Now Streaming: ${m.title}`);
                    }}
                    className={`w-full rounded-2xl p-2 flex items-center gap-2.5 text-left cursor-pointer border transition-all ${
                      sel
                        ? 'crystal-poly-btn border-amber-200 ring-1 ring-amber-200'
                        : 'bg-white/12 hover:bg-white/22 border-white/25'
                    }`}
                    style={
                      sel
                        ? { background: `linear-gradient(125deg, ${m.c1}, ${m.c2})` }
                        : undefined
                    }
                  >
                    <div className="w-20 h-13 rounded-xl overflow-hidden border border-white/50 relative shrink-0">
                      <img
                        src={m.poster}
                        alt={m.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-0.5 right-0.5 text-[8px] font-black bg-black/75 px-1 rounded text-amber-200">
                        {m.quality}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black truncate">{m.title}</div>
                      <div className="text-[10px] text-white/90 truncate">
                        {m.hub} · ★ {m.rating}
                      </div>
                      <div className="text-[9.5px] font-bold text-amber-200 mt-0.5">
                        {m.genre} · {m.duration}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ========================== 3. WINDOWS VIDEO PLAYER+ (REAL LOCAL EXPLORER, ZERO SAMPLE CLUTTER) ==========================
  if (mode === 'OFFVIDEO') {
    return (
      <WindowsMediaExplorer
        kind="video"
        accent={accent}
        activeTheme={activeTheme}
        onBackHome={onBackHome}
        onOpenSettings={onOpenSettings}
        onToast={onToast}
      />
    );
  }

  // ========================== 4A. UNIFIED YOUTUBE-PRO RADIO STUDIO + 360° WHEEL (AUDIO-ONLY) ==========================
  if (mode === 'RADIO') {
    const stationPool = allRadioStations.length > 0 ? allRadioStations : RADIO_STATIONS;
    const subFilters = getSubFiltersForCategory(stationPool, radioCategory);
    const categoryCounts: Record<string, number> = { All: stationPool.length };
    const categorySubFiltersMap: Record<string, string[]> = { All: ['All'] };
    for (const tab of RADIO_CATEGORY_TABS) {
      if (tab.id !== 'All') {
        categoryCounts[tab.id] = stationPool.filter((s) =>
          matchesRadioCategory(s, tab.id)
        ).length;
        categorySubFiltersMap[tab.id] = getSubFiltersForCategory(stationPool, tab.id);
      }
    }
    const activeCatMeta =
      RADIO_CATEGORY_TABS.find((t) => t.id === radioCategory) || RADIO_CATEGORY_TABS[0];
    const filteredStations = filterRadioStations(stationPool, {
      category: radioCategory,
      subFilter: radioSubFilter,
      search,
      deadIds: deadStationIds,
    });

    const unifiedHubStations = filteredStations.map(toUnifiedRadioHubStation);
    const activeUnifiedStation = toUnifiedRadioHubStation(activeStation);
    const radioFavSet = new Set(radioFavIds);

    const toggleRadioFav = (id: string) => {
      setRadioFavIds((prev) => {
        const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev].slice(0, 50);
        try {
          localStorage.setItem('premium_radio_favs_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    };

    const stepFilteredStation = (dir: 1 | -1) => {
      const list = filteredStations.length > 0 ? filteredStations : stationPool;
      if (list.length === 0) return;
      const curIdx = list.findIndex((s) => s.id === activeStation.id);
      const next = list[((curIdx < 0 ? 0 : curIdx) + dir + list.length) % list.length];
      if (next) onSelectStation(next);
    };

    const radioHubItems: HubAppItem[] = filteredStations.map((st) => ({
      id: st.id,
      name: st.name,
      url: st.stream,
      domain: st.domain,
      logoUrl: st.logoUrl,
      color: st.accent,
      accent2: st.accent2,
      tag: `${st.subRegion || st.language} · ${st.genre}`,
      category:
        st.channelType === 'sports-tv'
          ? 'Sports Audio'
          : st.channelType === 'news-tv'
          ? 'TV News Audio'
          : st.channelType === 'music-tv'
          ? 'Music TV Audio'
          : st.channelType === 'air'
          ? 'All India Radio'
          : 'Live FM Radio',
      region: st.language,
      monogram: st.freq,
      featuredGenre: st.genre,
      streamUrl: st.stream,
      fallbackStream: st.fallbackStream,
      isAudioChannel: true,
      subRegion: st.subRegion,
    }));

    const safeRadioIdx =
      filteredStations.length > 0 ? Math.min(radioWheelIdx, filteredStations.length - 1) : 0;
    const centeredStation = filteredStations[safeRadioIdx] || stationPool[0];
    const isCenteredPlaying = isRadioPlaying && activeStation.id === centeredStation.id;

    return (
      <div
        data-testid="stv-radio-hub"
        className="w-full h-full flex flex-col overflow-hidden relative"
        style={
          radioViewMode === 'studio'
            ? {
                background:
                  'radial-gradient(ellipse 90% 80% at 18% 8%, #dbeafe 0%, #cffafe 40%, #fce7f3 78%, #fef3c7 100%)',
              }
            : {
                background: `radial-gradient(ellipse 88% 72% at 50% 42%, ${centeredStation.accent}dd 0%, #3b1357 58%, #160c32 100%)`,
              }
        }
      >
        {radioViewMode === 'studio' ? (
          <div className="flex-1 min-h-0 overflow-y-auto crystal-scroll px-3 sm:px-6 pt-3 pb-8">
            <div className="max-w-7xl mx-auto">
              <RadioHubView
                stations={unifiedHubStations}
                isLoading={false}
                selectedCategory={radioCategory}
                searchQuery={search}
                activeStation={activeUnifiedStation}
                isPlaying={isRadioPlaying}
                isBuffering={isAudioBuffering}
                statusMessage={isAudioBuffering ? `Tuning ${activeStation.name}...` : null}
                eqPresetId={radioEqPreset}
                volume={radioVolume}
                favoriteIds={radioFavSet}
                subFilters={subFilters}
                selectedSubFilter={radioSubFilter}
                categorySubFiltersMap={categorySubFiltersMap}
                categoryCounts={categoryCounts}
                onSelectSubFilter={(sub) => {
                  setRadioSubFilter(sub);
                  setRadioWheelIdx(0);
                }}
                topHeaderSlot={
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <button
                      type="button"
                      onClick={onBackHome}
                      className="h-10 px-3.5 rounded-full crystal-orb text-[#0F172A] flex items-center gap-1.5 text-xs font-extrabold cursor-pointer active:scale-95 shrink-0"
                    >
                      <ChevronLeft className="w-4 h-4 -ml-0.5" />
                      <Home className="w-3.5 h-3.5" />
                      <span>{backLabel || 'Back'}</span>
                    </button>

                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs sm:text-sm font-black tracking-wide uppercase text-slate-900 truncate">
                        All India &amp; World Radio Studio
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRadioViewMode('wheel')}
                        aria-label="Switch to 360 degree Radio Wheel"
                        className="h-10 px-3.5 rounded-full crystal-orb text-[#0F172A] flex items-center gap-1.5 text-xs font-extrabold cursor-pointer active:scale-95"
                      >
                        <Orbit className="w-4 h-4 text-rose-600" />
                        <span className="hidden sm:inline">360° Wheel</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRadioMenuOpen(true);
                        }}
                        aria-label="Radio & Audio Settings"
                        className="w-10 h-10 rounded-full crystal-orb text-[#0F172A] flex items-center justify-center cursor-pointer active:scale-95"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                }
                onSelectCategory={(cat) => {
                  setRadioCategory(cat);
                  setRadioSubFilter('All');
                  setSearch('');
                  setRadioWheelIdx(0);
                }}
                onSearchRadio={(q) => {
                  setSearch(q);
                  setRadioWheelIdx(0);
                }}
                onClearSearch={() => {
                  setSearch('');
                  setRadioWheelIdx(0);
                }}
                onPlayStation={(hubSt) => {
                  const real = stationPool.find((s) => s.id === hubSt.id);
                  if (real) {
                    onSelectStation(real);
                  }
                }}
                onTogglePlay={onToggleRadioPlay}
                onNextStation={() => stepFilteredStation(1)}
                onPrevStation={() => stepFilteredStation(-1)}
                onToggleFavorite={toggleRadioFav}
                onSelectEqPreset={(id) => {
                  setRadioEqPreset(id);
                  onToast(`Audio Mode · ${id} (Steady Volume)`);
                }}
                onChangeVolume={onChangeRadioVolume}
              />
            </div>
          </div>
        ) : (
          <div className="w-full h-full flex flex-col overflow-hidden text-white relative">
            {radioCosmosBg && <CosmosVisualizerCanvas playing={isRadioPlaying} />}

            {/* Clean Non-Overlapping Top Header for 360° Radio Wheel */}
            <header
              data-testid="radio-wheel-header"
              className="relative z-30 shrink-0 px-2.5 sm:px-4 pt-[max(8px,env(safe-area-inset-top,0px))] pb-1.5 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <button
                  type="button"
                  onClick={onBackHome}
                  className="crystal-home-pill h-9 sm:h-10 px-3 sm:px-3.5 rounded-full flex items-center gap-1.5 text-xs font-black text-white cursor-pointer active:scale-95 shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5 -ml-0.5 opacity-90" />
                  <Home className="w-3.5 h-3.5" />
                  <span>{backLabel || 'Back'}</span>
                </button>

                {/* Single Polished Crystal Categories Pill Button */}
                <button
                  type="button"
                  data-testid="radio-wheel-category-btn"
                  onClick={() => setRadioWheelCatOpen(true)}
                  className="crystal-home-pill h-9 sm:h-10 px-3.5 rounded-full flex items-center gap-2 text-xs font-black text-white cursor-pointer active:scale-95 min-w-0 max-w-[52vw] sm:max-w-[320px]"
                >
                  <Layers className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                  <span className="truncate">
                    {activeCatMeta.shortLabel}
                    {radioSubFilter !== 'All' ? ` · ${radioSubFilter}` : ''}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-85 shrink-0" />
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="radio-wheel-search-toggle"
                    onClick={() => setRadioWheelSearchOpen((v) => !v)}
                    aria-label="Toggle radio wheel search"
                    className={`crystal-home-pill w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-95 ${
                      radioWheelSearchOpen || search.trim() ? 'ring-2 ring-amber-300/80' : ''
                    }`}
                  >
                    {radioWheelSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4 text-cyan-200" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setRadioViewMode('studio')}
                    aria-label="Switch to Radio Studio view"
                    className="crystal-home-pill h-9 sm:h-10 px-3 rounded-full flex items-center gap-1.5 text-xs font-black text-white cursor-pointer shrink-0"
                  >
                    <Radio className="w-3.5 h-3.5 text-pink-200" />
                    <span className="hidden sm:inline">Studio</span>
                  </button>
                </div>
              </div>

              {(radioWheelSearchOpen || Boolean(search.trim())) && (
                <div className="crystal-glass rounded-full px-3.5 py-1.5 flex items-center gap-2 max-w-md w-full mx-auto">
                  <Search className="w-4 h-4 text-amber-200 shrink-0" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setRadioWheelIdx(0);
                    }}
                    placeholder="Search AIR, Bhakti, 9XM, Aaj Tak, Sports…"
                    aria-label="Search 360 radio wheel"
                    className="w-full bg-transparent text-xs sm:text-sm font-bold text-white placeholder:text-white/60 focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setRadioWheelIdx(0);
                      }}
                      aria-label="Clear search"
                      className="text-white/80 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </header>

            {/* Dedicated Wheel Stage Container (Zero Overlap with Top Header) */}
            <div className="relative flex-1 min-h-0 flex flex-col">
              <PlatformWheel3D
                items={radioHubItems}
                variant="radio"
                selectedIndex={safeRadioIdx}
                onSelect={setRadioWheelIdx}
                onLaunch={(item) => {
                  const target = filteredStations.find((s) => s.id === item.id);
                  if (!target) return;
                  if (activeStation.id === target.id && isRadioPlaying) {
                    onToggleRadioPlay();
                    onToast(`Paused ${target.name}`);
                  } else {
                    onSelectStation(target);
                    onToast(`Audio Live · ${target.name}`);
                  }
                }}
                portrait={portrait}
                disabled={radioMenuOpen || radioWheelCatOpen}
              />
            </div>

            {/* 360° Radio Wheel Polished Category & Sub-Category Picker Modal */}
            {radioWheelCatOpen && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="360 Radio Categories"
                data-testid="radio-wheel-category-modal"
                className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md"
                onClick={() => setRadioWheelCatOpen(false)}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="menu-glass-shell w-full max-w-md rounded-[28px] p-5 text-white max-h-[82vh] overflow-y-auto crystal-scroll space-y-4 border border-white/30"
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-white/20">
                    <div className="text-sm font-black uppercase tracking-wider text-amber-200">
                      Select Radio Category
                    </div>
                    <button
                      type="button"
                      onClick={() => setRadioWheelCatOpen(false)}
                      aria-label="Close radio categories"
                      className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {RADIO_CATEGORY_TABS.map((tab) => {
                      const active = radioCategory === tab.id;
                      const cnt = categoryCounts[tab.id] ?? 0;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setRadioCategory(tab.id);
                            setRadioSubFilter('All');
                            setRadioWheelIdx(0);
                            const subs = categorySubFiltersMap[tab.id] || [];
                            if (subs.length <= 1) setRadioWheelCatOpen(false);
                          }}
                          className={`rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 text-left border transition cursor-pointer ${
                            active
                              ? 'bg-gradient-to-r from-amber-400 to-orange-500 border-white text-slate-950 shadow'
                              : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-black truncate">{tab.shortLabel}</div>
                            <div className={`text-[10px] font-bold ${active ? 'text-slate-900/80' : 'text-white/65'}`}>
                              {cnt} ch
                            </div>
                          </div>
                          {active && <Check className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {subFilters.length > 1 && (
                    <div className="pt-2 border-t border-white/20 space-y-2">
                      <div className="text-[11px] font-black uppercase tracking-wider text-cyan-200">
                        Sub-Categories
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {subFilters.map((sub) => {
                          const active = radioSubFilter === sub;
                          return (
                            <button
                              key={sub}
                              type="button"
                              onClick={() => {
                                setRadioSubFilter(sub);
                                setRadioWheelIdx(0);
                                setRadioWheelCatOpen(false);
                              }}
                              className={`h-8 px-3 rounded-full text-xs font-black border cursor-pointer ${
                                active
                                  ? 'bg-cyan-400 text-slate-950 border-white'
                                  : 'bg-white/12 hover:bg-white/22 text-white border-white/25'
                              }`}
                            >
                              {sub}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Floating Round Controls + Steady Volume Slider */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 pl-[max(8px,env(safe-area-inset-left,0px))] pr-[max(8px,env(safe-area-inset-right,0px))] pb-[max(6px,env(safe-area-inset-bottom,0px))] flex items-end justify-between gap-2">
              <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => stepFilteredStation(-1)}
                  aria-label="Previous channel"
                  className="crystal-orb w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white active:scale-90 cursor-pointer"
                >
                  <SkipBack className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (activeStation.id !== centeredStation.id) {
                      onSelectStation(centeredStation);
                    } else {
                      onToggleRadioPlay();
                    }
                  }}
                  aria-label={isCenteredPlaying ? 'Pause audio' : 'Play audio'}
                  className="crystal-orb relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-white active:scale-90 cursor-pointer"
                >
                  {isAudioBuffering && (
                    <span className="pointer-events-none absolute -inset-[2px] rounded-full border-2 border-t-pink-300 border-white/25 animate-spin" />
                  )}
                  {isRadioPlaying ? (
                    <Pause className="w-5 h-5 fill-white" />
                  ) : (
                    <Play className="w-5 h-5 ml-0.5 fill-white" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => stepFilteredStation(1)}
                  aria-label="Next channel"
                  className="crystal-orb w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white active:scale-90 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
                </button>
              </div>

              <div className="pointer-events-auto crystal-glass rounded-full px-3 py-1.5 flex items-center gap-2">
                <span className="text-[10.5px] font-black text-white/85">VOL</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={radioVolume}
                  onChange={(e) => onChangeRadioVolume(Number(e.target.value))}
                  aria-label="Radio wheel volume"
                  className="w-20 sm:w-28 accent-pink-400 cursor-pointer"
                />
                <span className="text-[10.5px] font-mono font-black text-white w-8 text-right tabular-nums">
                  {radioVolume}%
                </span>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRadioMenuOpen(true);
                }}
                aria-label="Radio & Audio Settings"
                className="pointer-events-auto crystal-orb w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white hover:rotate-45 active:scale-90 cursor-pointer shadow-lg"
              >
                <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Radio, Music TV, Sports & News Audio Corner Settings Drawer */}
        {radioMenuOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs"
            onClick={() => setRadioMenuOpen(false)}
            onWheel={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="crystal-glass crystal-scroll h-full w-full max-w-[340px] p-4 flex flex-col gap-3.5 overflow-y-auto overscroll-contain text-white"
              style={{
                background: 'linear-gradient(155deg, rgba(15,23,42,0.94), rgba(59,19,87,0.94))',
              }}
            >
              <div className="flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-emerald-300" />
                  <span className="text-sm font-black">Radio, Sports &amp; News</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRadioMenuOpen(false)}
                  aria-label="Close radio menu"
                  className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold text-white/75 uppercase tracking-wider">
                  Audio-Only Fast Categories
                </div>
                {RADIO_CATEGORY_TABS.map((cat) => {
                  const count =
                    cat.id === 'All'
                      ? stationPool.length
                      : stationPool.filter((s) => s.language === cat.id).length;
                  const active = radioCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setRadioCategory(cat.id);
                        setRadioSubFilter('All');
                        setRadioWheelIdx(0);
                        setRadioMenuOpen(false);
                        onToast(`Radio · ${cat.label}`);
                      }}
                      className={`w-full rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-xs font-black cursor-pointer border transition ${
                        active
                          ? 'bg-gradient-to-r from-pink-500 to-purple-600 border-white text-white shadow'
                          : 'bg-white/10 hover:bg-white/20 border-white/20 text-white/90'
                      }`}
                    >
                      <span className="truncate pr-2">{cat.label}</span>
                      <span className="text-[10.5px] opacity-85 shrink-0">{count}</span>
                    </button>
                  );
                })}
              </div>

              {/* Live GitHub iptv-org Sync + Custom M3U URL */}
              <div className="space-y-2 rounded-2xl bg-white/8 border border-white/20 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-amber-200 uppercase">
                    GitHub IPTV Audio Sync
                  </span>
                  <button
                    type="button"
                    onClick={onSyncGithubM3u}
                    disabled={isSyncingGithub}
                    className="px-2.5 py-1 rounded-full bg-emerald-500/35 hover:bg-emerald-500/55 border border-emerald-200/70 text-[10px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3 h-3 ${isSyncingGithub ? 'animate-spin' : ''}`} />
                    <span>{isSyncingGithub ? 'Syncing…' : 'Sync Live'}</span>
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={customM3uInput}
                    onChange={(e) => setCustomM3uInput(e.target.value)}
                    placeholder="Paste GitHub / Sports .m3u / .m3u8 URL…"
                    className="flex-1 min-w-0 h-8 px-2.5 rounded-xl bg-white/12 border border-white/30 text-[11px] font-bold text-white placeholder:text-white/60 focus:outline-none focus:border-pink-300"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!customM3uInput.trim()) return;
                      const added = await onImportCustomM3u(customM3uInput);
                      if (added > 0) setCustomM3uInput('');
                    }}
                    className="h-8 px-3 rounded-xl bg-pink-500/80 hover:bg-pink-500 text-[11px] font-black cursor-pointer shrink-0"
                  >
                    Add
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRadioViewMode((v) => (v === 'studio' ? 'wheel' : 'studio'))}
                className="w-full rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-xs font-black bg-white/10 hover:bg-white/20 border border-white/25 cursor-pointer"
              >
                <span>View Mode</span>
                <span className="text-emerald-300">
                  {radioViewMode === 'studio' ? 'YouTube Radio Studio' : '360° Crystal Wheel'}
                </span>
              </button>

              <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setRadioMenuOpen(false);
                    onBackHome();
                  }}
                  className="rounded-2xl px-3 py-2.5 flex items-center justify-center gap-1.5 text-xs font-black bg-white/14 hover:bg-white/24 border border-white/30 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>{backLabel || 'Home'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRadioMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="rounded-2xl px-3 py-2.5 flex items-center justify-center gap-1.5 text-xs font-black bg-white/14 hover:bg-white/24 border border-white/30 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Settings</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ========================== 4B. WINDOWS MUSIC PLAYER+ (REAL LOCAL AUDIO EXPLORER) ==========================
  if (mode === 'OFFMUSIC') {
    return (
      <WindowsMediaExplorer
        kind="audio"
        accent={accent}
        activeTheme={activeTheme}
        onBackHome={onBackHome}
        onOpenSettings={onOpenSettings}
        onToast={onToast}
      />
    );
  }

  // ========================== 5. S.MUSIC+ (ONLINE MUSIC OTTs + GITHUB MUSIC TV AUDIO-ONLY CHANNELS — 100% IN-APP) ==========================
  if (mode === 'SMUSIC') {
    if (activeMusicApp) {
      return (
        <InAppNativeBrowserStage
          app={activeMusicApp}
          variant="music"
          partitionPrefix="music"
          backLabel="S.Music"
          activeTheme={activeTheme}
          onBack={() => setActiveMusicApp(null)}
          onBackHome={onBackHome}
          onToast={onToast}
          testId="smusic-inapp-stage"
        />
      );
    }

    const stationPool = allRadioStations.length > 0 ? allRadioStations : RADIO_STATIONS;
    const githubMusicItems: HubAppItem[] = includeGithubMusicTv
      ? stationPool
          .filter((st) => st.channelType === 'music-tv')
          .map(stationToMusicHubItem)
      : [];

    const combinedMusicPool: HubAppItem[] = [...ONLINE_MUSIC_APPS, ...githubMusicItems];

    const filteredApps = combinedMusicPool.filter((item) => {
      const okRegion = musicRegion === 'All' || item.region === musicRegion;
      const q = search.trim().toLowerCase();
      const okSearch =
        !q ||
        `${item.name} ${item.tag} ${item.region} ${item.subRegion || ''}`
          .toLowerCase()
          .includes(q);
      return okRegion && okSearch;
    });

    const safeMusicIdx =
      filteredApps.length > 0 ? Math.min(musicWheelIdx, filteredApps.length - 1) : 0;
    const centeredMusic = filteredApps[safeMusicIdx] || ONLINE_MUSIC_APPS[0];

    return (
      <div
        className="w-full h-full flex flex-col overflow-hidden text-white relative transition-all duration-500"
        style={{
          background:
            musicTab === 'wheel'
              ? `radial-gradient(ellipse 88% 72% at 50% 42%, ${centeredMusic.color}dd 0%, #0e4f47 56%, #092c34 100%)`
              : 'radial-gradient(ellipse 80% 70% at 50% 40%, #1b8a52 0%, #13683d 56%, #0c4a2b 100%)',
        }}
      >
        {musicTab === 'wheel' ? (
          <>
            {/* Same Home Top Widgets (Festivals, Cricket/Sports, Enlarged Crystal Clock, Weather, Stats) */}
            {topWidgetsNode && (
              <div data-testid="smusic-top-widgets" className="relative z-30 shrink-0">
                {topWidgetsNode}
              </div>
            )}

            {/* Dedicated Wheel Stage with Top-Left 360° Crystal Back Orb (ZERO Capsules!) */}
            <div className="relative flex-1 min-h-0 flex flex-col">
              <div className="pointer-events-none flex absolute top-2.5 left-[max(12px,env(safe-area-inset-left,0px))] z-30">
                <div className="pointer-events-auto">
                  <CrystalOrbButton
                    icon={<ChevronLeft className="w-4 h-4" />}
                    label="Home"
                    size="sm"
                    theme={activeTheme}
                    accent={centeredMusic.color}
                    onClick={onBackHome}
                    ariaLabel="Back to Home"
                    testId="smusic-home-orb"
                  />
                </div>
              </div>

              {/* Full-Viewport 360° Online Music OTT + GitHub Music TV Audio Wheel */}
              <PlatformWheel3D
                items={filteredApps}
                variant="music"
                selectedIndex={safeMusicIdx}
                onSelect={setMusicWheelIdx}
                onLaunch={(app) => {
                  if (app.isAudioChannel) {
                    const targetStation = stationPool.find((s) => s.id === app.id);
                    if (targetStation) {
                      if (activeStation.id === targetStation.id && isRadioPlaying) {
                        onToggleRadioPlay();
                        onToast(`Paused ${targetStation.name}`);
                      } else {
                        onSelectStation(targetStation);
                        onToast(`Audio Mode · ${targetStation.name}`);
                      }
                      return;
                    }
                  }
                  setActiveMusicApp(app);
                  onToast(`${app.name} Desktop Web ready`);
                }}
                portrait={portrait}
                disabled={musicMenuOpen}
              />
            </div>

            {/* Bottom Controls: Audio Transport Orbs (when GitHub Music TV or Radio is active) + Corner Gear */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 pl-[max(8px,env(safe-area-inset-left,0px))] pr-[max(4px,env(safe-area-inset-right,0px))] pb-[max(4px,env(safe-area-inset-bottom,0px))] flex items-end justify-between">
              {isRadioPlaying || centeredMusic.isAudioChannel ? (
                <div className="pointer-events-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onStepStation(-1)}
                    aria-label="Previous music channel"
                    className="crystal-orb w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-white active:scale-90 cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4 fill-white" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (centeredMusic.isAudioChannel && activeStation.id !== centeredMusic.id) {
                        const target = stationPool.find((s) => s.id === centeredMusic.id);
                        if (target) onSelectStation(target);
                      } else {
                        onToggleRadioPlay();
                      }
                    }}
                    aria-label={isRadioPlaying ? 'Pause music' : 'Play music'}
                    className="crystal-orb relative w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white active:scale-90 cursor-pointer"
                  >
                    {isAudioBuffering && (
                      <span className="pointer-events-none absolute -inset-[2px] rounded-full border-2 border-t-emerald-300 border-white/25 animate-spin" />
                    )}
                    {isRadioPlaying ? (
                      <Pause className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
                    ) : (
                      <Play className="w-4 h-4 sm:w-5 sm:h-5 ml-0.5 fill-white" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onStepStation(1)}
                    aria-label="Next music channel"
                    className="crystal-orb w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-white active:scale-90 cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4 fill-white" />
                  </button>
                </div>
              ) : (
                <div />
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMusicMenuOpen(true);
                }}
                aria-label="S.Music Settings"
                className="pointer-events-auto crystal-orb w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-white hover:rotate-45 active:scale-90 cursor-pointer shadow-lg"
              >
                <Settings className="w-[18px] h-[18px]" />
              </button>
            </div>
          </>
        ) : (
          <>
            {renderHeader(
              'S.Music+ Feed',
              'Music Videos & Mixes',
              <Music className="w-4 h-4 text-emerald-200 shrink-0" />,
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMusicTab('wheel')}
                  className="crystal-orb h-9 px-3.5 rounded-full flex items-center gap-1.5 text-[11px] font-black text-white cursor-pointer"
                >
                  <Orbit className="w-3.5 h-3.5 text-cyan-200" />
                  <span>360° Wheel</span>
                </button>
                <button
                  type="button"
                  onClick={handleRefreshMusic}
                  className="crystal-orb h-9 px-3 rounded-full flex items-center gap-1.5 text-[11px] font-black text-white cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${liveMusicLoading ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">New Mix</span>
                </button>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-4 no-scrollbar">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {infiniteMusicItems.map((v) => renderCrystalVideoCard(v, musicPool))}
              </div>

              <div ref={musicSentinelRef} className="py-5 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    if (googleToken && liveMusicNextToken) loadMoreLiveMusic();
                    else setMusicPagesLoaded((p) => p + 1);
                  }}
                  disabled={liveMusicLoading}
                  className="crystal-orb h-9 px-5 rounded-full flex items-center gap-2 text-xs font-black text-white cursor-pointer disabled:opacity-70"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-200" />
                  <span>
                    {liveMusicLoading
                      ? 'Loading more music tracks…'
                      : `Explore More Music (${infiniteMusicItems.length} tracks)`}
                  </span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* S.MUSIC Corner Settings Drawer */}
        {musicMenuOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs"
            onClick={() => setMusicMenuOpen(false)}
            onWheel={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="crystal-glass crystal-scroll h-full w-full max-w-[340px] p-4 flex flex-col gap-3.5 overflow-y-auto overscroll-contain text-white"
              style={{
                background: 'linear-gradient(155deg, rgba(9,44,52,0.95), rgba(14,79,71,0.95))',
              }}
            >
              <div className="flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <Music className="w-4 h-4 text-emerald-300" />
                  <span className="text-sm font-black">S.Music &amp; Live Audio TV</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMusicMenuOpen(false)}
                  className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold text-white/75 uppercase tracking-wider">
                  Music Apps &amp; GitHub Music TV
                </div>
                {(
                  [
                    { id: 'All', label: 'All Music OTTs & Live TV Audio', count: combinedMusicPool.length },
                    { id: 'Hindi TV', label: 'Hindi Music TV (9XM, Zoom, E24…)', count: combinedMusicPool.filter((a) => a.region === 'Hindi TV').length },
                    { id: 'English TV', label: 'English Music TV (Trace, VH1…)', count: combinedMusicPool.filter((a) => a.region === 'English TV').length },
                    { id: 'Regional TV', label: 'Regional TV (Bhojpuri · Punjabi · South)', count: combinedMusicPool.filter((a) => a.region === 'Regional TV').length },
                    { id: 'India', label: 'India Music OTTs', count: combinedMusicPool.filter((a) => a.region === 'India').length },
                    { id: 'Global', label: 'World Music OTTs', count: combinedMusicPool.filter((a) => a.region === 'Global').length },
                    { id: 'FM & Audio', label: 'FM Radio & Podcasts', count: combinedMusicPool.filter((a) => a.region === 'FM & Audio').length },
                  ] as const
                ).map((reg) => {
                  const active = musicRegion === reg.id;
                  return (
                    <button
                      key={reg.id}
                      type="button"
                      onClick={() => {
                        setMusicRegion(reg.id);
                        setMusicWheelIdx(0);
                        setMusicTab('wheel');
                        setMusicMenuOpen(false);
                        onToast(`S.Music · ${reg.label}`);
                      }}
                      className={`w-full rounded-2xl px-3.5 py-2 flex items-center justify-between text-xs font-black cursor-pointer border transition ${
                        active
                          ? 'bg-gradient-to-r from-emerald-500 to-cyan-600 border-white text-white shadow'
                          : 'bg-white/10 hover:bg-white/20 border-white/20 text-white/90'
                      }`}
                    >
                      <span className="truncate pr-2">{reg.label}</span>
                      <span className="text-[10.5px] opacity-85 shrink-0">{reg.count}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold text-white/75 uppercase tracking-wider">
                  View Mode
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMusicTab('wheel');
                      setMusicMenuOpen(false);
                    }}
                    className={`rounded-xl py-2 text-xs font-black flex items-center justify-center gap-1.5 border cursor-pointer ${
                      musicTab === 'wheel'
                        ? 'bg-white/25 border-white text-white'
                        : 'bg-white/10 border-white/20 text-white/80'
                    }`}
                  >
                    <Orbit className="w-3.5 h-3.5" />
                    <span>360° Wheel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMusicTab('explore');
                      setMusicMenuOpen(false);
                    }}
                    className={`rounded-xl py-2 text-xs font-black flex items-center justify-center gap-1.5 border cursor-pointer ${
                      musicTab === 'explore'
                        ? 'bg-white/25 border-white text-white'
                        : 'bg-white/10 border-white/20 text-white/80'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Music Feed</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold text-white/75 uppercase tracking-wider">
                  Search Music &amp; TV
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-white/70 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setMusicWheelIdx(0);
                    }}
                    placeholder="Spotify, 9XM, JioSaavn, Tashan…"
                    className="w-full h-9 pl-9 pr-3 rounded-xl bg-white/14 border border-white/35 text-xs font-bold text-white placeholder:text-white/65 focus:outline-none focus:border-emerald-300"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={onSyncGithubM3u}
                disabled={isSyncingGithub}
                className="w-full rounded-2xl px-3.5 py-2 flex items-center justify-center gap-2 text-xs font-black bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-200/50 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingGithub ? 'animate-spin' : ''}`} />
                <span>{isSyncingGithub ? 'Syncing GitHub Music TV…' : 'Sync Live GitHub Music TV'}</span>
              </button>

              <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMusicMenuOpen(false);
                    onBackHome();
                  }}
                  className="rounded-2xl px-3 py-2.5 flex items-center justify-center gap-1.5 text-xs font-black bg-white/15 hover:bg-white/25 border border-white/30 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>Home</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMusicMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="rounded-2xl px-3 py-2.5 flex items-center justify-center gap-1.5 text-xs font-black bg-white/15 hover:bg-white/25 border border-white/30 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Settings</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ========================== 6. S.OTT+ (100% IN-APP NATIVE LAUNCH · REAL LOGOS · ZERO EXTERNAL TABS) ==========================
  if (activeOttApp) {
    return (
      <InAppNativeBrowserStage
        app={activeOttApp}
        variant="ott"
        partitionPrefix="ott"
        backLabel="S.OTT"
        activeTheme={activeTheme}
        onBack={() => setActiveOttApp(null)}
        onBackHome={onBackHome}
        onToast={onToast}
        testId="sott-inapp-stage"
      />
    );
  }

  const filteredOtt = OTT_PLATFORMS.filter((item) => {
    const okGroup =
      ottGroupFilter === 'all' ||
      (ottGroupFilter === 'famous' ? item.ottGroup === 'famous' : item.ottGroup === 'world');
    const q = search.trim().toLowerCase();
    const okSearch = !q || `${item.name} ${item.tag} ${item.region}`.toLowerCase().includes(q);
    return okGroup && okSearch;
  });

  const safeOttIdx =
    filteredOtt.length > 0 ? Math.min(ottWheelIdx, filteredOtt.length - 1) : 0;
  const centeredOtt = filteredOtt[safeOttIdx] || OTT_PLATFORMS[0];

  return (
    <div
      data-testid="sott-hub-root"
      className="w-full h-full flex flex-col overflow-hidden text-white relative transition-all duration-500"
      style={{
        background: `radial-gradient(ellipse 88% 72% at 50% 42%, ${centeredOtt.color}dd 0%, #311d5e 58%, #17123b 100%)`,
      }}
    >
      <CosmicStarfield accent={centeredOtt.color} accent2={centeredOtt.accent2} density="subtle" />

      {ottViewMode === 'wheel' ? (
        <>
          {/* Same Home Top Widgets (Festivals, Cricket/Sports, Enlarged Crystal Clock, Weather, Stats) */}
          {topWidgetsNode && (
            <div data-testid="sott-top-widgets" className="relative z-30 shrink-0">
              {topWidgetsNode}
            </div>
          )}

          {/* Clean Wheel Stage — Top-Left 360° Crystal Back Orb ONLY (ZERO extra Grid/Arrow clutter!) */}
          <div className="relative z-10 flex-1 min-h-0 flex flex-col">
            <div className="pointer-events-none flex absolute top-2.5 left-[max(12px,env(safe-area-inset-left,0px))] z-30">
              <div className="pointer-events-auto">
                <CrystalOrbButton
                  icon={<ChevronLeft className="w-4 h-4" />}
                  label="Home"
                  size="sm"
                  theme={activeTheme}
                  accent={centeredOtt.color}
                  onClick={onBackHome}
                  ariaLabel="Back to Home"
                  testId="sott-home-orb"
                />
              </div>
            </div>

            {/* Full-Viewport 360° OTT Wheel — Clicking center orb opens platform 100% INSIDE the app! */}
            <PlatformWheel3D
              items={filteredOtt}
              variant="ott"
              selectedIndex={safeOttIdx}
              onSelect={setOttWheelIdx}
              onLaunch={(app) => {
                setActiveOttApp(app);
                onToast(`Opening ${app.name} inside Shwett Plus`);
              }}
              portrait={portrait}
              disabled={ottMenuOpen}
              directLinkOnCenter={false}
              hideArrows
            />
          </div>

          {/* Single Bottom-Right Corner 360° Crystal Settings Orb */}
          <div className="pointer-events-none absolute bottom-[max(8px,env(safe-area-inset-bottom,0px))] right-[max(10px,env(safe-area-inset-right,0px))] z-30">
            <div className="pointer-events-auto">
              <CrystalOrbButton
                icon={<Settings className="w-4 h-4" />}
                size="sm"
                theme={activeTheme}
                accent={centeredOtt.color}
                onClick={(e) => {
                  e.stopPropagation();
                  setOttMenuOpen(true);
                }}
                ariaLabel="S.OTT Settings"
              />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="shrink-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6 pt-3 pb-2">
            <div className="flex items-center gap-3">
              <CrystalOrbButton
                icon={<ChevronLeft className="w-4 h-4" />}
                label="Home"
                size="sm"
                theme={activeTheme}
                accent={centeredOtt.color}
                onClick={onBackHome}
                ariaLabel="Back to Home"
              />
              <div>
                <h1 className="text-base font-black tracking-tight flex items-center gap-2">
                  <Film className="w-4 h-4 text-amber-200" />
                  <span>
                    {ottGroupFilter === 'world'
                      ? 'S.OTT · World OTTs'
                      : ottGroupFilter === 'famous'
                      ? 'S.OTT · India & Famous OTTs'
                      : 'S.OTT · All OTTs'}
                  </span>
                </h1>
                <div className="text-[11px] font-semibold text-white/75">
                  {filteredOtt.length} platforms · Opens directly inside Shwett Plus
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <CrystalOrbButton
                icon={<Orbit className="w-4 h-4 text-cyan-200" />}
                label="Wheel"
                size="sm"
                active
                theme={activeTheme}
                accent={centeredOtt.color}
                onClick={() => setOttViewMode('wheel')}
                ariaLabel="Switch to 360° Wheel"
              />
              <CrystalOrbButton
                icon={<Settings className="w-4 h-4" />}
                label="Filter"
                size="sm"
                theme={activeTheme}
                accent={centeredOtt.color}
                onClick={() => setOttMenuOpen(true)}
                ariaLabel="S.OTT Settings"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto crystal-scroll px-5 sm:px-8 pb-8 pt-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5 max-w-6xl mx-auto">
              {filteredOtt.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  data-testid={`sott-card-${app.id}`}
                  onClick={() => {
                    setActiveOttApp(app);
                    onToast(`Opening ${app.name} inside Shwett Plus`);
                  }}
                  className="rounded-[28px] p-5 border border-white/35 hover:border-white/85 flex flex-col items-center text-center gap-3 group cursor-pointer text-white shadow-[0_14px_32px_-10px_rgba(15,23,42,0.45)] hover:-translate-y-1.5 transition-all duration-200"
                  style={{
                    background: `linear-gradient(155deg, rgba(255,255,255,0.22) 0%, ${app.color}42 60%, rgba(255,255,255,0.10) 100%)`,
                    backdropFilter: 'blur(20px) saturate(180%)',
                    WebkitBackdropFilter: 'blur(20px) saturate(180%)',
                  }}
                >
                  <PlatformBrandMedallion item={app} size={74} variant="ott" />
                  <div className="w-full space-y-0.5">
                    <div className="text-sm font-black truncate drop-shadow">{app.name}</div>
                    <div className="text-[10.5px] font-semibold text-white/75 truncate">
                      {app.featuredGenre}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* S.OTT Corner Settings Modal */}
      {ottMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs"
          onClick={() => setOttMenuOpen(false)}
          onWheel={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="crystal-glass crystal-scroll h-full w-full max-w-[330px] p-4 flex flex-col gap-4 overflow-y-auto overscroll-contain text-white"
            style={{
              background: 'linear-gradient(155deg, rgba(23,18,59,0.95), rgba(49,29,94,0.94))',
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-amber-300" />
                <span className="text-sm font-black">S.OTT Settings</span>
              </div>
              <button
                type="button"
                onClick={() => setOttMenuOpen(false)}
                className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-white/75 uppercase tracking-wider">
                OTT Collections
              </div>
              {(
                [
                  {
                    id: 'famous',
                    label: 'India & Famous OTTs',
                    count: OTT_PLATFORMS.filter((o) => o.ottGroup === 'famous').length,
                  },
                  {
                    id: 'world',
                    label: 'World OTTs',
                    count: OTT_PLATFORMS.filter((o) => o.ottGroup === 'world').length,
                  },
                  {
                    id: 'all',
                    label: 'All OTT Platforms',
                    count: OTT_PLATFORMS.length,
                  },
                ] as const
              ).map((grp) => {
                const active = ottGroupFilter === grp.id;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => {
                      setOttGroupFilter(grp.id);
                      setOttWheelIdx(0);
                      setOttMenuOpen(false);
                      onToast(`S.OTT · ${grp.label}`);
                    }}
                    className={`w-full rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-xs font-black cursor-pointer border transition ${
                      active
                        ? 'bg-gradient-to-r from-amber-500 to-rose-600 border-white text-white shadow'
                        : 'bg-white/10 hover:bg-white/20 border-white/20 text-white/90'
                    }`}
                  >
                    <span>{grp.label}</span>
                    <span className="text-[10.5px] opacity-85">{grp.count}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-white/75 uppercase tracking-wider">
                Layout Mode
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOttViewMode('wheel');
                    setOttMenuOpen(false);
                  }}
                  className={`rounded-xl py-2.5 text-xs font-black flex items-center justify-center gap-1.5 border cursor-pointer ${
                    ottViewMode === 'wheel'
                      ? 'bg-white/25 border-white text-white'
                      : 'bg-white/10 border-white/20 text-white/80'
                  }`}
                >
                  <Orbit className="w-3.5 h-3.5" />
                  <span>360° Wheel</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOttViewMode('grid');
                    setOttMenuOpen(false);
                  }}
                  className={`rounded-xl py-2.5 text-xs font-black flex items-center justify-center gap-1.5 border cursor-pointer ${
                    ottViewMode === 'grid'
                      ? 'bg-white/25 border-white text-white'
                      : 'bg-white/10 border-white/20 text-white/80'
                  }`}
                >
                  <Grid2x2 className="w-3.5 h-3.5" />
                  <span>Grid View</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-white/75 uppercase tracking-wider">
                Search OTT
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-white/70 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setOttWheelIdx(0);
                  }}
                  placeholder="Netflix, JioHotstar, Prime, ZEE5…"
                  className="w-full h-9 pl-9 pr-3 rounded-xl bg-white/14 border border-white/35 text-xs font-bold text-white placeholder:text-white/65 focus:outline-none focus:border-amber-300"
                />
              </div>
            </div>

            <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setOttMenuOpen(false);
                  onBackHome();
                }}
                className="rounded-2xl px-3 py-2.5 flex items-center justify-center gap-1.5 text-xs font-black bg-white/15 hover:bg-white/25 border border-white/30 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Home</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOttMenuOpen(false);
                  onOpenSettings();
                }}
                className="rounded-2xl px-3 py-2.5 flex items-center justify-center gap-1.5 text-xs font-black bg-white/15 hover:bg-white/25 border border-white/30 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
