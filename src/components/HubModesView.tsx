import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Film,
  Flame,
  FolderOpen,
  Grid2x2,
  Heart,
  Home,
  LogOut,
  Music,
  Orbit,
  Pause,
  PictureInPicture2,
  Play,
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
import { RadioCosmicWheelView } from './RadioCosmicWheelView';
import { LuxuryMenuCommandIcon } from './BrandMarks';
import { CrystalStarGlints } from './CrystalStarGlints';
import { MacWindowCornerControls } from './MacWindowCornerControls';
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

  // RADIO & AUDIO-ONLY HUB (Full-Screen Cosmic Headphone Stage + Home-Style 3D Horizontal Wheel)
  const [radioCategory, setRadioCategory] = useState<RadioCategoryId>('All');
  const [radioSubFilter, setRadioSubFilter] = useState<string>('All');
  const [radioEqPreset, setRadioEqPreset] = useState<AcousticPresetId>('Studio');
  const [radioFavIds, setRadioFavIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('premium_radio_favs_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Reset open sub-platform views & corner drawers cleanly when switching top-level hub modes
  useEffect(() => {
    setActiveMusicApp(null);
    setActiveOttApp(null);
    setOttMenuOpen(false);
    setMusicMenuOpen(false);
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
            className="w-7 h-7 rounded-full crystal-orb flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Heart
              className={`w-3.5 h-3.5 relative z-10 ${
                isLiked ? 'fill-rose-400 text-rose-400' : 'text-white/90'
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
          background: activeTheme?.background || 'linear-gradient(155deg, #5e1a42 0%, #481232 52%, #2f0921 100%)',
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
              <div className="crystal-3d-input rounded-full flex items-center gap-2 h-9 px-3 flex-1">
                <Search className="w-3.5 h-3.5 text-white/90 relative z-10 shrink-0" />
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
                  className="relative z-10 flex-1 min-w-0 bg-transparent text-xs font-bold text-white placeholder:text-white/75 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handlePlayYtInput}
                className="crystal-poly-btn h-9 px-3.5 rounded-full text-[11px] font-black cursor-pointer shrink-0"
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
                      ? 'menu-coral-pill menu-coral-pill-active text-white'
                      : 'crystal-orb text-white/90'
                  }`}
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
                    active ? 'crystal-3d-pill crystal-3d-pill-active text-white' : 'crystal-3d-pill text-white/90'
                  }`}
                >
                  <Icon className="w-4 h-4 relative z-10" />
                  <span className="relative z-10">{label}</span>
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
              className={`h-8 px-3.5 rounded-full text-[11px] font-black whitespace-nowrap cursor-pointer shrink-0 ${
                cinemaGenre === g ? 'crystal-3d-pill crystal-3d-pill-active text-white' : 'crystal-3d-pill text-white/92'
              }`}
            >
              <span className="relative z-10">{g}</span>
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

  // ========================== 4A. FLAGSHIP COSMIC HEADPHONE & HOME-STYLE 3D RADIO WHEEL ==========================
  if (mode === 'RADIO') {
    const stationPool = allRadioStations.length > 0 ? allRadioStations : RADIO_STATIONS;
    const subFilters = getSubFiltersForCategory(stationPool, radioCategory);
    const categoryCounts: Record<string, number> = { All: stationPool.length };
    for (const tab of RADIO_CATEGORY_TABS) {
      if (tab.id !== 'All') {
        categoryCounts[tab.id] = stationPool.filter((s) =>
          matchesRadioCategory(s, tab.id)
        ).length;
      }
    }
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

    return (
      <RadioCosmicWheelView
        stations={unifiedHubStations}
        activeStation={activeUnifiedStation}
        isPlaying={isRadioPlaying}
        isBuffering={isAudioBuffering}
        searchQuery={search}
        onSearchChange={setSearch}
        selectedCategory={radioCategory}
        onSelectCategory={(cat) => {
          setRadioCategory(cat);
          setRadioSubFilter('All');
        }}
        categoryCounts={categoryCounts}
        subFilters={subFilters}
        selectedSubFilter={radioSubFilter}
        onSelectSubFilter={setRadioSubFilter}
        favoriteIds={radioFavSet}
        onToggleFavorite={toggleRadioFav}
        eqPresetId={radioEqPreset}
        onSelectEqPreset={(id) => {
          setRadioEqPreset(id);
          onToast(`Audio Mode · ${id}`);
        }}
        volume={radioVolume}
        onChangeVolume={onChangeRadioVolume}
        onPlayStation={(st) => {
          const real = stationPool.find((s) => s.id === st.id);
          if (real) {
            onSelectStation(real);
            onToast(`Audio Live · ${real.name}`);
          }
        }}
        onTogglePlay={onToggleRadioPlay}
        onNextStation={() => stepFilteredStation(1)}
        onPrevStation={() => stepFilteredStation(-1)}
        portrait={portrait}
        isSyncingGithub={isSyncingGithub}
        onSyncGithubM3u={onSyncGithubM3u}
        onImportCustomM3u={onImportCustomM3u}
        backLabel={backLabel}
        onBackHome={onBackHome}
        onOpenSettings={onOpenSettings}
        onToast={onToast}
      />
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
        className="w-full h-full flex flex-col overflow-hidden text-white relative transition-[background] duration-500"
        style={{
          background:
            musicTab === 'wheel'
              ? `radial-gradient(ellipse 92% 76% at 50% 42%, ${centeredMusic.color}f2 0%, ${centeredMusic.accent2 || centeredMusic.color}8c 48%, #07131e 100%)`
              : 'radial-gradient(ellipse 80% 70% at 50% 40%, #1b8a52 0%, #13683d 56%, #0c4a2b 100%)',
        }}
      >
        <CosmicStarfield
          accent={centeredMusic.color}
          accent2={centeredMusic.accent2}
          intensity={0.95}
        />

        {/* MacBook-Style Translucent Corner Window & Back Controls */}
        <MacWindowCornerControls
          onBack={onBackHome}
          position="top-left"
          testId="smusic-mac-corner-pill"
        />

        {musicTab === 'wheel' ? (
          <>
            {/* Same Home Top Widgets aligned cleanly to left, clearing the Mac corner pill */}
            {topWidgetsNode && (
              <div
                data-testid="smusic-top-widgets"
                className="relative z-30 shrink-0 pl-40 sm:pl-48 flex justify-start"
              >
                {topWidgetsNode}
              </div>
            )}

            {/* Dedicated Full-Viewport 360° Wheel Stage */}
            <div className="relative z-10 flex-1 min-h-0 flex flex-col">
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

            {/* Bottom Corner Controls: Bottom-Left Home Glossy Orb (+ Audio Transport when playing) & Bottom-Right Flagship Menu Orb */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-3 sm:px-5 pb-[max(10px,env(safe-area-inset-bottom,0px))] flex items-end justify-between gap-2">
              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  type="button"
                  data-testid="smusic-home-orb"
                  onClick={onBackHome}
                  aria-label="Back to Home"
                  title="Home"
                  className="crystal-orb relative w-[52px] h-[52px] sm:w-[58px] sm:h-[58px] rounded-full flex flex-col items-center justify-center gap-0.5 text-white active:scale-90 cursor-pointer shrink-0 transition-transform hover:scale-105"
                >
                  <CrystalStarGlints variant="mini" />
                  <Home className="w-4 h-4 sm:w-[18px] sm:h-[18px] relative z-10 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />
                  <span className="relative z-10 text-[9px] font-black tracking-wide leading-none text-white/95">
                    Home
                  </span>
                </button>

                {(isRadioPlaying || centeredMusic.isAudioChannel) && (
                  <div className="flex items-center gap-1.5">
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
                )}
              </div>

              <button
                type="button"
                data-testid="smusic-menu-orb"
                onClick={(e) => {
                  e.stopPropagation();
                  setMusicMenuOpen(true);
                }}
                aria-label="S.Music Menu"
                title="S.Music Menu"
                className="pointer-events-auto crystal-orb relative w-[52px] h-[52px] sm:w-[58px] sm:h-[58px] rounded-full flex flex-col items-center justify-center gap-0.5 text-white active:scale-90 cursor-pointer shrink-0 transition-transform hover:scale-105"
              >
                <CrystalStarGlints variant="mini" />
                <span className="relative z-10 flex items-center justify-center">
                  <LuxuryMenuCommandIcon size={20} />
                </span>
                <span className="relative z-10 text-[9px] font-black tracking-wide leading-none text-white/95">
                  Menu
                </span>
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

        {/* S.MUSIC Corner Settings Drawer — Unified Crystal Glass Menu Polish */}
        {musicMenuOpen && (
          <div
            className="fixed inset-0 z-[85] flex justify-end p-2.5 sm:p-4 bg-black/45 backdrop-blur-md"
            onClick={() => setMusicMenuOpen(false)}
            onWheel={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="menu-glass-shell crystal-scroll h-full w-full max-w-[350px] rounded-[28px] p-4 flex flex-col gap-3.5 overflow-y-auto overscroll-contain text-white"
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-white/20 shrink-0">
                <div className="flex items-center gap-2">
                  <LuxuryMenuCommandIcon size={18} />
                  <span className="text-sm font-black tracking-wide">S.Music &amp; Live Audio</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMusicMenuOpen(false)}
                  aria-label="Close S.Music menu"
                  className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10.5px] font-black text-white/75 uppercase tracking-widest">
                  Search Music &amp; TV
                </div>
                <div className="crystal-3d-input rounded-full flex items-center gap-2 h-10 px-3.5">
                  <Search className="w-3.5 h-3.5 text-white/85 relative z-10 shrink-0" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setMusicWheelIdx(0);
                    }}
                    placeholder="Spotify, 9XM, JioSaavn, Tashan…"
                    className="relative z-10 flex-1 min-w-0 bg-transparent text-xs font-bold text-white placeholder:text-white/75 focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear search"
                      className="relative z-10 text-white/80 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10.5px] font-black text-white/75 uppercase tracking-widest">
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
                      className={`w-full rounded-full px-3.5 py-2 flex items-center justify-between text-xs font-black cursor-pointer transition ${
                        active ? 'menu-coral-pill text-white' : 'crystal-3d-pill text-white/90 hover:scale-[1.01]'
                      }`}
                    >
                      <span className="truncate pr-2 relative z-10">{reg.label}</span>
                      <span className="text-[10.5px] opacity-85 shrink-0 relative z-10">{reg.count}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <div className="text-[10.5px] font-black text-white/75 uppercase tracking-widest">
                  View Mode
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMusicTab('wheel');
                      setMusicMenuOpen(false);
                    }}
                    className={`rounded-full py-2 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      musicTab === 'wheel' ? 'menu-coral-pill text-white' : 'crystal-3d-pill text-white/85'
                    }`}
                  >
                    <Orbit className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">360° Wheel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMusicTab('explore');
                      setMusicMenuOpen(false);
                    }}
                    className={`rounded-full py-2 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      musicTab === 'explore' ? 'menu-coral-pill text-white' : 'crystal-3d-pill text-white/85'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">Music Feed</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={onSyncGithubM3u}
                disabled={isSyncingGithub}
                className="menu-coral-pill w-full rounded-full px-3.5 py-2.5 flex items-center justify-center gap-2 text-xs font-black cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 relative z-10 ${isSyncingGithub ? 'animate-spin' : ''}`} />
                <span className="relative z-10">
                  {isSyncingGithub ? 'Syncing GitHub Music TV…' : 'Sync Live GitHub Music TV'}
                </span>
              </button>

              <div className="mt-auto grid grid-cols-2 gap-2 pt-2 border-t border-white/15">
                <button
                  type="button"
                  onClick={() => {
                    setMusicMenuOpen(false);
                    onBackHome();
                  }}
                  className="crystal-3d-pill rounded-full px-3 py-2.5 flex items-center justify-center gap-1.5 text-xs font-black cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">Home</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMusicMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="crystal-3d-pill rounded-full px-3 py-2.5 flex items-center justify-center gap-1.5 text-xs font-black cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">App Settings</span>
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
      className="w-full h-full flex flex-col overflow-hidden text-white relative transition-[background] duration-500"
      style={{
        background: `radial-gradient(ellipse 92% 76% at 50% 42%, ${centeredOtt.color}f2 0%, ${centeredOtt.accent2 || centeredOtt.color}8c 48%, #0a071c 100%)`,
      }}
    >
      <CosmicStarfield accent={centeredOtt.color} accent2={centeredOtt.accent2} intensity={0.95} />

      {/* MacBook-Style Translucent Corner Window & Back Controls */}
      <MacWindowCornerControls
        onBack={onBackHome}
        position="top-left"
        testId="sott-mac-corner-pill"
      />

      {ottViewMode === 'wheel' ? (
        <>
          {/* Same Home Top Widgets aligned cleanly to left, clearing the Mac corner pill */}
          {topWidgetsNode && (
            <div
              data-testid="sott-top-widgets"
              className="relative z-30 shrink-0 pl-40 sm:pl-48 flex justify-start"
            >
              {topWidgetsNode}
            </div>
          )}

          {/* Clean Full-Viewport 360° OTT Wheel Stage */}
          <div className="relative z-10 flex-1 min-h-0 flex flex-col">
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

          {/* Bottom Corner Glossy Orbs: Bottom-Left Home Orb & Bottom-Right Flagship Menu Orb */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-3 sm:px-5 pb-[max(10px,env(safe-area-inset-bottom,0px))] flex items-end justify-between gap-2">
            <button
              type="button"
              data-testid="sott-home-orb"
              onClick={onBackHome}
              aria-label="Back to Home"
              title="Home"
              className="pointer-events-auto crystal-orb relative w-[52px] h-[52px] sm:w-[58px] sm:h-[58px] rounded-full flex flex-col items-center justify-center gap-0.5 text-white active:scale-90 cursor-pointer shrink-0 transition-transform hover:scale-105"
            >
              <CrystalStarGlints variant="mini" />
              <Home className="w-4 h-4 sm:w-[18px] sm:h-[18px] relative z-10 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />
              <span className="relative z-10 text-[9px] font-black tracking-wide leading-none text-white/95">
                Home
              </span>
            </button>

            <button
              type="button"
              data-testid="sott-menu-orb"
              onClick={(e) => {
                e.stopPropagation();
                setOttMenuOpen(true);
              }}
              aria-label="S.OTT Menu"
              title="S.OTT Menu"
              className="pointer-events-auto crystal-orb relative w-[52px] h-[52px] sm:w-[58px] sm:h-[58px] rounded-full flex flex-col items-center justify-center gap-0.5 text-white active:scale-90 cursor-pointer shrink-0 transition-transform hover:scale-105"
            >
              <CrystalStarGlints variant="mini" />
              <span className="relative z-10 flex items-center justify-center">
                <LuxuryMenuCommandIcon size={20} />
              </span>
              <span className="relative z-10 text-[9px] font-black tracking-wide leading-none text-white/95">
                Menu
              </span>
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="shrink-0 z-20 flex items-center justify-between gap-3 pl-40 sm:pl-48 pr-4 sm:pr-6 pt-3 pb-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="min-w-0">
                <h1 className="text-base font-black tracking-tight flex items-center gap-2 truncate">
                  <Film className="w-4 h-4 text-amber-200 shrink-0" />
                  <span className="truncate">
                    {ottGroupFilter === 'world'
                      ? 'S.OTT · World OTTs'
                      : ottGroupFilter === 'famous'
                      ? 'S.OTT · India & Famous OTTs'
                      : 'S.OTT · All OTTs'}
                  </span>
                </h1>
                <div className="text-[11px] font-semibold text-white/75 truncate">
                  {filteredOtt.length} platforms · Opens directly inside Shwett Plus
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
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
              <button
                type="button"
                onClick={() => setOttMenuOpen(true)}
                aria-label="S.OTT Menu"
                className="crystal-orb relative w-[46px] h-[46px] rounded-full flex flex-col items-center justify-center gap-0.5 text-white active:scale-90 cursor-pointer"
              >
                <CrystalStarGlints variant="mini" />
                <span className="relative z-10 flex items-center justify-center">
                  <LuxuryMenuCommandIcon size={18} />
                </span>
                <span className="relative z-10 text-[8.5px] font-black leading-none">Menu</span>
              </button>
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

      {/* S.OTT Corner Settings Modal — Unified Crystal Glass Menu Polish */}
      {ottMenuOpen && (
        <div
          className="fixed inset-0 z-[85] flex justify-end p-2.5 sm:p-4 bg-black/45 backdrop-blur-md"
          onClick={() => setOttMenuOpen(false)}
          onWheel={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="menu-glass-shell crystal-scroll h-full w-full max-w-[340px] rounded-[28px] p-4 flex flex-col gap-4 overflow-y-auto overscroll-contain text-white"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-white/20 shrink-0">
              <div className="flex items-center gap-2">
                <LuxuryMenuCommandIcon size={18} />
                <span className="text-sm font-black tracking-wide">S.OTT Menu</span>
              </div>
              <button
                type="button"
                onClick={() => setOttMenuOpen(false)}
                aria-label="Close S.OTT menu"
                className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] font-black text-white/75 uppercase tracking-widest">
                Search OTT
              </div>
              <div className="crystal-3d-input rounded-full flex items-center gap-2 h-10 px-3.5">
                <Search className="w-3.5 h-3.5 text-white/85 relative z-10 shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setOttWheelIdx(0);
                  }}
                  placeholder="Netflix, JioHotstar, Prime, ZEE5…"
                  className="relative z-10 flex-1 min-w-0 bg-transparent text-xs font-bold text-white placeholder:text-white/75 focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="relative z-10 text-white/80 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] font-black text-white/75 uppercase tracking-widest">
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
                    className={`w-full rounded-full px-3.5 py-2.5 flex items-center justify-between text-xs font-black cursor-pointer transition ${
                      active ? 'menu-coral-pill text-white' : 'crystal-3d-pill text-white/90 hover:scale-[1.01]'
                    }`}
                  >
                    <span className="relative z-10">{grp.label}</span>
                    <span className="text-[10.5px] opacity-85 relative z-10">{grp.count}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] font-black text-white/75 uppercase tracking-widest">
                Layout Mode
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOttViewMode('wheel');
                    setOttMenuOpen(false);
                  }}
                  className={`rounded-full py-2.5 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    ottViewMode === 'wheel' ? 'menu-coral-pill text-white' : 'crystal-3d-pill text-white/85'
                  }`}
                >
                  <Orbit className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">360° Wheel</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOttViewMode('grid');
                    setOttMenuOpen(false);
                  }}
                  className={`rounded-full py-2.5 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    ottViewMode === 'grid' ? 'menu-coral-pill text-white' : 'crystal-3d-pill text-white/85'
                  }`}
                >
                  <Grid2x2 className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">Grid View</span>
                </button>
              </div>
            </div>

            <div className="mt-auto grid grid-cols-2 gap-2 pt-2 border-t border-white/15">
              <button
                type="button"
                onClick={() => {
                  setOttMenuOpen(false);
                  onBackHome();
                }}
                className="crystal-3d-pill rounded-full px-3 py-2.5 flex items-center justify-center gap-1.5 text-xs font-black cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">Home</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOttMenuOpen(false);
                  onOpenSettings();
                }}
                className="crystal-3d-pill rounded-full px-3 py-2.5 flex items-center justify-center gap-1.5 text-xs font-black cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">App Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
