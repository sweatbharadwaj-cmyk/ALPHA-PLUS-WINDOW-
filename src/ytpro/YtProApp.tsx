import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './ytpro.css';
import { onAuthStateChanged } from 'firebase/auth';
import {
  ArrowDown,
  BookOpen,
  Clapperboard,
  Code2,
  Compass,
  ExternalLink,
  Film,
  Flame,
  Gamepad2,
  Home,
  Laugh,
  Loader2,
  Mic,
  Monitor,
  Music,
  Newspaper,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  SkipForward,
  Smartphone,
  Sparkles,
  Trophy,
  Tv,
  WifiOff,
  X,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import {
  DESKTOP_CHROME_UA,
  InAppNativeBrowserStage,
  isElectronDesktopEnv,
} from '../components/InAppNativeBrowserStage';
import { CosmicStarfield } from '../components/CosmicStarfield';
import type { CrystalTheme500 } from '../utils/themeCatalog';
import { DEFAULT_CRYSTAL_THEME_500 } from '../utils/themeCatalog';
import type { HubAppItem } from '../data/stvCatalog';
import { BottomSearchSheet, type SearchTargetMode } from './components/BottomSearchSheet';
import { BrandLogo } from './components/BrandLogo';
import { MxVideoPlayer } from './components/MxVideoPlayer';
import { RadioHubView } from './components/RadioHubView';
import { VideoCard } from './components/VideoCard';
import {
  YouSettingsDrawer,
  type HubTab,
  type MediaPrefs,
  type UserAccount,
  type WatchProgressEntry,
} from './components/YouSettingsDrawer';
import { YtMusicView } from './components/YtMusicView';
import {
  type MusicPlatformId,
  type RadioCategoryId,
  type RadioStation,
} from './data/musicHubs';
import { RADIO_STATIONS } from '../data/stvCatalog';
import { YOUTUBE_LIVE_RADIO_STATIONS } from '../data/youtubeLiveRadioChannels';
import {
  filterRadioStations,
  getSubFiltersForCategory,
  toUnifiedRadioHubStation,
} from '../utils/radioCatalogLogic';
import {
  VIDEO_CATEGORIES,
  extractYouTubeVideoId,
  makeChannelAccent,
  makeChannelInitials,
  type VideoItem,
} from './data/videos';
import { useLiveRadioPlayer } from './hooks/useLiveRadioPlayer';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { usePullToRefresh } from './hooks/usePullToRefresh';
import {
  addQueueItemToCloud,
  clearHistoryInCloud,
  clearQueueInCloud,
  ensureAndLoadUserCloudState,
  removeQueueItemFromCloud,
  syncHistoryItemToCloud,
  syncProfileStateToCloud,
  updateHistoryProgressInCloud,
} from './lib/cloudSync';
import {
  auth,
  checkGoogleRedirectSignIn,
  getGoogleAuthErrorDetails,
  getInMemoryGoogleAccessToken,
  signInWithGoogleAccount,
  signOutGoogleAccount,
} from './lib/firebase';
import {
  buildNewTabSignInUrl,
  type ClassifiedGoogleAuthError,
} from './lib/googleAuthHelpers';
import {
  fetchAuthenticatedCategoryFeed,
  fetchAuthenticatedChannelUploads,
  fetchAuthenticatedHomeFeed,
  fetchAuthenticatedSubscriptions,
  searchAuthenticatedYouTube,
} from './lib/youtubeDataFeed';
import {
  fetchYouTubeLikedVideos,
  type YouTubeSubscriptionItem,
} from '../services/googleYouTubeAuth';
import { syncOsMediaSession, syncOsMediaSessionPosition } from './lib/mediaSession';
import {
  DEFAULT_INTEREST_PROFILE,
  getTopAffinityQueries,
  rankAndFilterVideos,
  recordInterestSignal,
  type UserInterestProfile,
} from './lib/recommendEngine';
import {
  loadYouTubeIframeApi,
  YOUTUBE_NOCOOKIE_HOST,
  type YTPlayerInstance,
} from './lib/ytApi';

type ActiveView = 'home' | 'music' | 'radio' | 'watch';

function renderHomeCategoryIcon(cat: string) {
  switch (cat) {
    case 'For You':
      return <Sparkles className="w-4 h-4 text-amber-300" />;
    case 'Music':
      return <Music className="w-4 h-4 text-pink-300" />;
    case '4K Cinema':
      return <Film className="w-4 h-4 text-sky-300" />;
    case 'Live':
      return <Radio className="w-4 h-4 text-rose-300" />;
    case 'News':
      return <Newspaper className="w-4 h-4 text-red-300" />;
    case 'Movies & Trailers':
      return <Clapperboard className="w-4 h-4 text-indigo-300" />;
    case 'Bollywood':
      return <Sparkles className="w-4 h-4 text-rose-300" />;
    case 'Cricket & Sports':
      return <Trophy className="w-4 h-4 text-emerald-300" />;
    case 'Bhakti & Devotional':
      return <Flame className="w-4 h-4 text-orange-300" />;
    case 'Entertainment':
      return <Tv className="w-4 h-4 text-fuchsia-300" />;
    case 'Comedy':
    case 'Stand-Up':
      return <Laugh className="w-4 h-4 text-amber-300" />;
    case 'Documentaries':
      return <BookOpen className="w-4 h-4 text-teal-300" />;
    case 'Gaming':
      return <Gamepad2 className="w-4 h-4 text-violet-300" />;
    case 'Tech & Mobile':
    case 'AI & Tech':
      return <Smartphone className="w-4 h-4 text-cyan-300" />;
    case 'Podcasts':
      return <Mic className="w-4 h-4 text-amber-200" />;
    case 'Travel & Food':
      return <Compass className="w-4 h-4 text-emerald-300" />;
    case 'Coding':
      return <Code2 className="w-4 h-4 text-sky-200" />;
    case 'Science & Space':
      return <Rocket className="w-4 h-4 text-blue-300" />;
    default:
      return <Sparkles className="w-4 h-4 text-white" />;
  }
}

function shortHomeCategoryLabel(cat: string): string {
  if (cat === 'Movies & Trailers') return 'Movies';
  if (cat === 'Cricket & Sports') return 'Sports';
  if (cat === 'Bhakti & Devotional') return 'Bhakti';
  if (cat === 'Tech & Mobile') return 'Tech';
  if (cat === 'AI & Tech') return 'AI Tech';
  if (cat === 'Travel & Food') return 'Travel';
  if (cat === 'Documentaries') return 'Docs';
  if (cat === 'Science & Space') return 'Space';
  if (cat === 'Entertainment') return 'Shows';
  return cat;
}

interface ApiMediaPayload {
  id: string;
  title: string;
  channel: string;
  channelAvatar?: string;
  views: string;
  publishedAt: string;
  duration: string;
  thumbnail: string;
  category: string;
  kind?: 'video' | 'music';
  isLive?: boolean;
}

interface MediaFeedResponse {
  items?: ApiMediaPayload[];
  page?: number;
  hasMore?: boolean;
}

const STORAGE_KEYS = {
  prefs: 'premium_crystal_prefs_v4',
  history: 'premium_watch_history_v1',
  progress: 'premium_watch_progress_v1',
  searches: 'premium_recent_searches_v1',
  interests: 'premium_interest_algo_v1',
  queue: 'premium_saved_queue_v1',
  radioFavs: 'premium_radio_favs_v1',
};

const DEFAULT_PREFS: MediaPrefs = {
  playbackSpeed: 1,
  brightness: 100,
  volume: 85,
  aspectMode: 'fit',
  preferredQuality: 'hd2160',
  autoplayNext: true,
  backgroundAudio: true,
  sponsorBlock: true,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function mapApiItems(items: ApiMediaPayload[], defaultKind: 'video' | 'music'): VideoItem[] {
  return items.map((item) => ({
    id: item.id,
    title: item.title,
    channel: item.channel,
    channelInitials: makeChannelInitials(item.channel),
    channelAccent: makeChannelAccent(item.channel),
    channelAvatar: item.channelAvatar,
    views: item.views,
    publishedAt: item.publishedAt,
    duration: item.duration,
    category: item.category,
    thumbnail: item.thumbnail,
    fallbackThumbnail: `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
    description: item.title,
    kind: item.kind ?? defaultKind,
    isLive: Boolean(item.isLive || item.duration === 'LIVE'),
  }));
}

function dedupeAppend(prev: VideoItem[], incoming: VideoItem[]): VideoItem[] {
  const seen = new Set(prev.map((item) => item.id));
  const merged = [...prev];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export interface YtProAppProps {
  onBackHome?: () => void;
  activeTheme?: CrystalTheme500;
  onOpenSettings?: () => void;
}

export default function YtProApp({
  onBackHome,
  activeTheme = DEFAULT_CRYSTAL_THEME_500,
  onOpenSettings,
}: YtProAppProps) {
  const isOnline = useOnlineStatus();
  const inElectron = useMemo(() => isElectronDesktopEnv(), []);

  // Full-screen Official YouTube / YT Music Browser Stage (optional override via Monitor orb)
  const [nativeWebApp, setNativeWebApp] = useState<'youtube' | 'ytmusic' | null>(null);
  // Real Signed-In YouTube inside the "For You" tab (live Electron persist:yt webview on Windows Desktop)
  const [forYouRealYoutube, setForYouRealYoutube] = useState<boolean>(() => inElectron);
  const [forYouWebviewNonce, setForYouWebviewNonce] = useState(0);

  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [selectedCategory, setSelectedCategory] = useState('For You');
  const [selectedMusicPlatform, setSelectedMusicPlatform] = useState<MusicPlatformId>('ytmusic');
  const [selectedMood, setSelectedMood] = useState('All');

  // Live Unified Indian & Global FM / AIR / GitHub TV Audio Radio State
  const [radioCategory, setRadioCategory] = useState<RadioCategoryId>('All');
  const [radioSubFilter, setRadioSubFilter] = useState<string>('All');
  const [radioSearchQuery, setRadioSearchQuery] = useState('');
  const [favoriteRadioIds, setFavoriteRadioIds] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_KEYS.radioFavs, [])
  );

  const allRadioPool = useMemo(
    () => [...RADIO_STATIONS, ...YOUTUBE_LIVE_RADIO_STATIONS],
    []
  );

  const radioSubFilters = useMemo(
    () => getSubFiltersForCategory(allRadioPool, radioCategory),
    [allRadioPool, radioCategory]
  );

  const radioStations = useMemo<RadioStation[]>(
    () =>
      filterRadioStations(allRadioPool, {
        category: radioCategory,
        subFilter: radioSubFilter,
        search: radioSearchQuery,
      }).map(toUnifiedRadioHubStation),
    [allRadioPool, radioCategory, radioSubFilter, radioSearchQuery]
  );
  const loadingRadio = false;

  // Real Live YouTube Feed + Pagination & Pull-to-Refresh State
  const [homeVideos, setHomeVideos] = useState<VideoItem[]>([]);
  const [loadingHome, setLoadingHome] = useState(true);
  const [homePage, setHomePage] = useState(0);
  const [homeSeed, setHomeSeed] = useState(0);
  const [homeHasMore, setHomeHasMore] = useState(true);
  const [loadingMoreHome, setLoadingMoreHome] = useState(false);
  const [refreshingHome, setRefreshingHome] = useState(false);

  // Real Live YouTube Music & Multi-Platform Feed + Pagination & Pull-to-Refresh State
  const [musicFeed, setMusicFeed] = useState<VideoItem[]>([]);
  const [loadingMusic, setLoadingMusic] = useState(true);
  const [musicPage, setMusicPage] = useState(0);
  const [musicSeed, setMusicSeed] = useState(0);
  const [musicHasMore, setMusicHasMore] = useState(true);
  const [loadingMoreMusic, setLoadingMoreMusic] = useState(false);
  const [refreshingMusic, setRefreshingMusic] = useState(false);

  // Live Up Next related videos for Watch View (with Unlimited Infinite Scroll!)
  const [liveRelated, setLiveRelated] = useState<VideoItem[]>([]);
  const [relatedPage, setRelatedPage] = useState(0);
  const [loadingMoreRelated, setLoadingMoreRelated] = useState(false);
  const loadingMoreRelatedRef = useRef(false);

  // Bottom Search Sheet state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [searchTargetMode, setSearchTargetMode] = useState<SearchTargetMode>('video');
  const [searchLiveOnly, setSearchLiveOnly] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const [videoSearchQuery, setVideoSearchQuery] = useState('');
  const [videoSearchRawQuery, setVideoSearchRawQuery] = useState('');
  const [videoSearchLiveFlag, setVideoSearchLiveFlag] = useState(false);
  const [videoSearchPage, setVideoSearchPage] = useState(0);
  const [videoSearchHasMore, setVideoSearchHasMore] = useState(true);
  const [videoSearchResults, setVideoSearchResults] = useState<VideoItem[] | null>(null);

  const [musicSearchQuery, setMusicSearchQuery] = useState('');
  const [musicSearchPage, setMusicSearchPage] = useState(0);
  const [musicSearchHasMore, setMusicSearchHasMore] = useState(true);
  const [musicSearchResults, setMusicSearchResults] = useState<VideoItem[] | null>(null);

  // Persistent Zero-Freeze Single-Stream Video & Music State
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [videoPrevStack, setVideoPrevStack] = useState<VideoItem[]>([]);
  const playedSessionIdsRef = useRef<Set<string>>(new Set());
  const activeVideoRef = useRef<VideoItem | null>(null);
  activeVideoRef.current = activeVideo;
  const [videoMinimized, setVideoMinimized] = useState(false);
  const [isVideoFullscreen, setIsVideoFullscreen] = useState(false);

  const [activeMusicTrack, setActiveMusicTrack] = useState<VideoItem | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicTime, setMusicTime] = useState(0);
  const [musicDuration, setMusicDuration] = useState(0);
  const [musicRepeat, setMusicRepeat] = useState(false);
  const [musicShuffle, setMusicShuffle] = useState(false);

  const musicMountRef = useRef<HTMLDivElement | null>(null);
  const musicPlayerRef = useRef<YTPlayerInstance | null>(null);
  const musicPlayerReadyRef = useRef(false);
  const musicExpectedIdRef = useRef<string | null>(null);
  const musicLoadedIdRef = useRef<string | null>(null);
  const musicFallbackIdRef = useRef<string | null>(null);
  const musicFallbackTriedRef = useRef(false);
  const musicLastValidTimeRef = useRef(0);
  const musicAdCooldownRef = useRef(0);
  const musicTrackTitleRef = useRef('');
  const musicStartSecRef = useRef(0);
  const musicPlayingRef = useRef(false);
  musicPlayingRef.current = musicPlaying;
  musicTrackTitleRef.current = activeMusicTrack?.title ?? '';

  // Mobile scroll-only floating crystal orbs (ZERO permanent bottom bar)
  const [navVisible, setNavVisible] = useState(false);
  const scrollHideTimerRef = useRef<number | null>(null);

  // Subtle crystal feedback toast
  const [appToast, setAppToast] = useState<string | null>(null);
  const appToastTimerRef = useRef<number | null>(null);

  const showAppToast = useCallback((msg: string) => {
    setAppToast(msg);
    if (appToastTimerRef.current) window.clearTimeout(appToastTimerRef.current);
    appToastTimerRef.current = window.setTimeout(() => setAppToast(null), 2200);
  }, []);

  // U Hub Modal (Real Google Account · Queue · My Algorithm · History · Private DNS)
  const [youDrawerOpen, setYouDrawerOpen] = useState(false);
  const [youDrawerTab, setYouDrawerTab] = useState<HubTab>('account');

  const openHub = useCallback((tab: HubTab = 'account') => {
    setYouDrawerTab(tab);
    setYouDrawerOpen(true);
  }, []);

  // Real Firebase Google Auth + YouTube Data API v3 Library State
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(() =>
    getInMemoryGoogleAccessToken()
  );
  const [youtubeSubs, setYoutubeSubs] = useState<YouTubeSubscriptionItem[]>([]);
  const [youtubeLiked, setYoutubeLiked] = useState<VideoItem[]>([]);
  const [selectedSubChannel, setSelectedSubChannel] = useState<YouTubeSubscriptionItem | null>(null);
  const [ytLibraryVersion, setYtLibraryVersion] = useState(0);
  const [loadingYtLibrary, setLoadingYtLibrary] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorDetails, setAuthErrorDetails] = useState<ClassifiedGoogleAuthError | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const cloudReadyUidRef = useRef<string | null>(null);
  const lastCloudProgressSyncRef = useRef<Record<string, number>>({});
  const googleAccessTokenRef = useRef<string | null>(googleAccessToken);
  googleAccessTokenRef.current = googleAccessToken;
  const youtubeSubsRef = useRef<YouTubeSubscriptionItem[]>(youtubeSubs);
  youtubeSubsRef.current = youtubeSubs;
  const youtubeLikedRef = useRef<VideoItem[]>(youtubeLiked);
  youtubeLikedRef.current = youtubeLiked;
  const homeApiNextTokenRef = useRef<string | null>(null);
  const homeUsingYtApiRef = useRef(false);

  const [prefs, setPrefs] = useState<MediaPrefs>(() => ({
    ...DEFAULT_PREFS,
    ...readJson<Partial<MediaPrefs>>(STORAGE_KEYS.prefs, {}),
  }));

  const [watchHistory, setWatchHistory] = useState<VideoItem[]>(() =>
    readJson<VideoItem[]>(STORAGE_KEYS.history, [])
  );

  const [savedQueue, setSavedQueue] = useState<VideoItem[]>(() =>
    readJson<VideoItem[]>(STORAGE_KEYS.queue, [])
  );

  const [watchProgress, setWatchProgress] = useState<Record<string, WatchProgressEntry>>(() =>
    readJson<Record<string, WatchProgressEntry>>(STORAGE_KEYS.progress, {})
  );

  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_KEYS.searches, [])
  );

  const [interestProfile, setInterestProfile] = useState<UserInterestProfile>(() => ({
    ...DEFAULT_INTEREST_PROFILE,
    ...readJson<Partial<UserInterestProfile>>(STORAGE_KEYS.interests, {}),
  }));

  const interestProfileRef = useRef(interestProfile);
  interestProfileRef.current = interestProfile;

  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const localStateRef = useRef({
    prefs,
    interestProfile,
    recentSearches,
    watchHistory,
    watchProgress,
    savedQueue,
  });
  localStateRef.current = {
    prefs,
    interestProfile,
    recentSearches,
    watchHistory,
    watchProgress,
    savedQueue,
  };

  // Persist local cache seamlessly (supports instant Guest Mode & offline resilience)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(prefs));
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(watchHistory.slice(0, 40)));
      localStorage.setItem(STORAGE_KEYS.queue, JSON.stringify(savedQueue.slice(0, 50)));
      localStorage.setItem(STORAGE_KEYS.progress, JSON.stringify(watchProgress));
      localStorage.setItem(STORAGE_KEYS.searches, JSON.stringify(recentSearches.slice(0, 12)));
      localStorage.setItem(STORAGE_KEYS.interests, JSON.stringify(interestProfile));
    } catch {
      // Ignore storage quota issues
    }
  }, [prefs, watchHistory, savedQueue, watchProgress, recentSearches, interestProfile]);

  // Real Firebase Google Auth Listener + Cloud State Hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        cloudReadyUidRef.current = null;
        setAccount(null);
        setCloudSyncing(false);
        return;
      }

      const nextAccount: UserAccount = {
        uid: fbUser.uid,
        name: fbUser.displayName || 'Premium User',
        email: fbUser.email || '',
        photoURL: fbUser.photoURL || undefined,
      };
      setAccount(nextAccount);
      setAuthError(null);
      setCloudSyncing(true);

      try {
        const hydrated = await ensureAndLoadUserCloudState(fbUser, localStateRef.current);
        setPrefs(hydrated.prefs);
        setInterestProfile(hydrated.interestProfile);
        setRecentSearches(hydrated.recentSearches);
        setWatchHistory(hydrated.watchHistory);
        setWatchProgress(hydrated.watchProgress);
        setSavedQueue(hydrated.savedQueue);
        cloudReadyUidRef.current = fbUser.uid;
      } catch (err) {
        console.error('Cloud hydration failed:', err);
        setAuthError('Signed in, but cloud sync encountered a temporary issue.');
      } finally {
        setCloudSyncing(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Debounced Cloud Sync for Profile Preferences, Personal Algorithm & Recent Searches
  useEffect(() => {
    const uid = account?.uid;
    if (!uid || cloudReadyUidRef.current !== uid) return;

    const timer = window.setTimeout(() => {
      setCloudSyncing(true);
      syncProfileStateToCloud(uid, { prefs, interestProfile, recentSearches })
        .catch((err) => console.error('Profile sync failed:', err))
        .finally(() => setCloudSyncing(false));
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [account?.uid, prefs, interestProfile, recentSearches]);

  // Complete any popup-blocked Google OAuth redirect sign-in on mount
  useEffect(() => {
    let active = true;
    void checkGoogleRedirectSignIn().then((outcome) => {
      if (!active || !outcome) return;
      setAccount({
        uid: outcome.uid,
        name: outcome.name,
        email: outcome.email,
        photoURL: outcome.photoURL,
      });
      if (outcome.accessToken) {
        setGoogleAccessToken(outcome.accessToken);
      }
      showAppToast(`Signed in as ${outcome.name}`);
    });
    return () => {
      active = false;
    };
  }, [showAppToast]);

  // Fetch real YouTube Subscriptions & Liked Videos whenever a live Google OAuth token is present
  useEffect(() => {
    if (!googleAccessToken) {
      setYoutubeSubs([]);
      setYoutubeLiked([]);
      setSelectedSubChannel(null);
      return;
    }
    let cancelled = false;
    setLoadingYtLibrary(true);
    Promise.all([
      fetchAuthenticatedSubscriptions(googleAccessToken, 20).catch(
        () => [] as YouTubeSubscriptionItem[]
      ),
      fetchYouTubeLikedVideos(googleAccessToken).catch(() => ({ items: [], nextPageToken: null })),
    ])
      .then(([subs, liked]) => {
        if (cancelled) return;
        setYoutubeSubs(subs);
        youtubeSubsRef.current = subs;
        const mappedLiked: VideoItem[] = liked.items.map((item) => ({
          id: item.videoId,
          title: item.title,
          channel: item.channel,
          channelInitials: makeChannelInitials(item.channel),
          channelAccent: item.accent || makeChannelAccent(item.channel),
          views: item.views,
          publishedAt: item.uploaded,
          duration: item.duration,
          category: item.category,
          thumbnail: `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
          fallbackThumbnail: `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
          description: item.title,
          kind: item.isMusic ? 'music' : 'video',
          isLive: item.duration === 'LIVE',
        }));
        setYoutubeLiked(mappedLiked);
        youtubeLikedRef.current = mappedLiked;
        setYtLibraryVersion((v) => v + 1);
      })
      .finally(() => {
        if (!cancelled) setLoadingYtLibrary(false);
      });
    return () => {
      cancelled = true;
    };
  }, [googleAccessToken]);

  const handleSignInGoogle = useCallback(() => {
    // CRITICAL: Call signInWithGoogleAccount() synchronously on the click gesture BEFORE any async work
    const signInPromise = signInWithGoogleAccount();
    setAuthLoading(true);
    setAuthError(null);
    setAuthErrorDetails(null);

    void signInPromise
      .then((outcome) => {
        setAccount({
          uid: outcome.uid,
          name: outcome.name,
          email: outcome.email,
          photoURL: outcome.photoURL,
        });
        if (outcome.accessToken) {
          setGoogleAccessToken(outcome.accessToken);
        }
        showAppToast(`Welcome, ${outcome.name} · Syncing your YouTube feed`);
      })
      .catch((err) => {
        const details = getGoogleAuthErrorDetails(err);
        setAuthError(details.message);
        setAuthErrorDetails(details);
      })
      .finally(() => {
        setAuthLoading(false);
      });
  }, [showAppToast]);

  const handleSignOutGoogle = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    setAuthErrorDetails(null);
    try {
      cloudReadyUidRef.current = null;
      await signOutGoogleAccount();
      setAccount(null);
      setGoogleAccessToken(null);
      setYoutubeSubs([]);
      setYoutubeLiked([]);
      setSelectedSubChannel(null);
      homeApiNextTokenRef.current = null;
      homeUsingYtApiRef.current = false;
      showAppToast('Signed out · Guest Mode active');
    } catch {
      setAuthError('Could not sign out right now.');
    } finally {
      setAuthLoading(false);
    }
  }, [showAppToast]);

  // Brief 2.8s launch peek for Butterfly Bottom 3D Crystal Dock, then strictly scroll / bottom-edge reveal
  useEffect(() => {
    setNavVisible(true);
    const introTimer = window.setTimeout(() => {
      setNavVisible(false);
    }, 2800);
    return () => window.clearTimeout(introTimer);
  }, []);

  useEffect(() => {
    const inActiveWatch = activeView === 'watch' && !videoMinimized;
    if (isVideoFullscreen) {
      setNavVisible(false);
      return;
    }
    if (inActiveWatch && window.scrollY < 140) {
      setNavVisible(false);
    }

    const revealTemporarily = () => {
      if (activeView === 'watch' && !videoMinimized && window.scrollY < 140) {
        setNavVisible(false);
        return;
      }
      setNavVisible(true);
      if (scrollHideTimerRef.current) window.clearTimeout(scrollHideTimerRef.current);
      scrollHideTimerRef.current = window.setTimeout(() => {
        setNavVisible(false);
      }, 2400);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (activeView === 'watch' && !videoMinimized && window.scrollY < 140) return;
      if (e.pointerType === 'mouse' && window.innerHeight - e.clientY < 110) {
        revealTemporarily();
      }
    };

    window.addEventListener('scroll', revealTemporarily, { passive: true });
    window.addEventListener('wheel', revealTemporarily, { passive: true });
    window.addEventListener('touchmove', revealTemporarily, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('scroll', revealTemporarily);
      window.removeEventListener('wheel', revealTemporarily);
      window.removeEventListener('touchmove', revealTemporarily);
      window.removeEventListener('pointermove', handlePointerMove);
      if (scrollHideTimerRef.current) window.clearTimeout(scrollHideTimerRef.current);
    };
  }, [isVideoFullscreen, activeView, videoMinimized]);

  const affinityQueryKey = useMemo(
    () => getTopAffinityQueries(interestProfile, 4).join('|'),
    [interestProfile]
  );

  const savedQueueIds = useMemo(() => new Set(savedQueue.map((item) => item.id)), [savedQueue]);

  const homeVideosRef = useRef(homeVideos);
  homeVideosRef.current = homeVideos;
  const musicFeedRef = useRef(musicFeed);
  musicFeedRef.current = musicFeed;
  const loadingMoreHomeRef = useRef(false);
  const loadingMoreMusicRef = useRef(false);

  // Fetch Real Live YouTube Feed (Authenticated YouTube Data API v3 when signed in + seamless real Innertube fallback!)
  const fetchHomeFeed = useCallback(
    async (
      category: string,
      queriesKey: string,
      opts?: {
        page?: number;
        seed?: number;
        refresh?: boolean;
        append?: boolean;
        hop?: number;
        channelFilter?: YouTubeSubscriptionItem | null;
      }
    ) => {
      const page = opts?.page ?? 0;
      const seed = opts?.seed ?? 0;
      const refresh = Boolean(opts?.refresh);
      const append = Boolean(opts?.append);
      const hop = opts?.hop ?? 0;
      const channelFilter = opts?.channelFilter ?? null;

      if (append) {
        if (hop === 0) {
          if (loadingMoreHomeRef.current) return;
          loadingMoreHomeRef.current = true;
          setLoadingMoreHome(true);
        }
      } else if (refresh) {
        setRefreshingHome(true);
      } else {
        setLoadingHome(true);
      }

      try {
        const token = googleAccessTokenRef.current;

        // 1. Authenticated Real YouTube Data API v3 path (Subscriptions + Recommended + Category-Wise)
        if (token && (!append || (homeUsingYtApiRef.current && homeApiNextTokenRef.current))) {
          try {
            if (channelFilter && !append) {
              const channelVideos = await fetchAuthenticatedChannelUploads(
                token,
                channelFilter.channelId,
                channelFilter.title,
                24
              );
              if (channelVideos.length > 0) {
                homeApiNextTokenRef.current = null;
                homeUsingYtApiRef.current = false;
                homeVideosRef.current = channelVideos;
                setHomeVideos(channelVideos);
                setHomePage(0);
                setHomeHasMore(false);
                return;
              }
            } else if (!channelFilter) {
              const pageToken = append ? homeApiNextTokenRef.current : null;
              const apiResult =
                category === 'For You'
                  ? await fetchAuthenticatedHomeFeed(
                      token,
                      youtubeSubsRef.current,
                      youtubeLikedRef.current,
                      pageToken
                    )
                  : await fetchAuthenticatedCategoryFeed(token, category, pageToken);

              if (apiResult.items.length > 0) {
                homeApiNextTokenRef.current = apiResult.nextPageToken;
                homeUsingYtApiRef.current = true;
                if (append) {
                  const nextList = dedupeAppend(homeVideosRef.current, apiResult.items);
                  homeVideosRef.current = nextList;
                  setHomeVideos(nextList);
                  setHomePage(page);
                } else {
                  homeVideosRef.current = apiResult.items;
                  setHomeVideos(apiResult.items);
                  setHomePage(0);
                }
                setHomeHasMore(true);
                return;
              }
            }
          } catch {
            // Seamlessly fall back to live server YouTube feed if quota/API disabled or token expired
            homeApiNextTokenRef.current = null;
            homeUsingYtApiRef.current = false;
          }
        }

        // 2. Live YouTube Innertube Backend Feed (enriched with user's subscribed channels when signed in!)
        const qs = new URLSearchParams();
        qs.set('page', String(page));
        qs.set('seed', String(seed));
        if (refresh) qs.set('refresh', '1');

        let url: string;
        if (channelFilter) {
          qs.set('q', channelFilter.title);
          url = `/api/youtube/search?${qs.toString()}`;
        } else if (category === 'For You') {
          const subTopicBoost = youtubeSubsRef.current
            .slice(0, 3)
            .map((s) => s.title)
            .filter(Boolean);
          const mergedTopics = [
            ...subTopicBoost,
            ...queriesKey.split('|').filter(Boolean),
          ]
            .slice(0, 4)
            .join('|');
          if (mergedTopics) qs.set('queries', mergedTopics);
          url = `/api/youtube/recommended?${qs.toString()}`;
        } else {
          qs.set('category', category);
          url = `/api/youtube/feed?${qs.toString()}`;
        }

        const res = await fetch(url);
        const data = (await res.json()) as MediaFeedResponse;
        const mapped = Array.isArray(data.items) ? mapApiItems(data.items, 'video') : [];

        if (append) {
          const prevList = homeVideosRef.current;
          const nextList = dedupeAppend(prevList, mapped);
          const addedCount = nextList.length - prevList.length;
          homeVideosRef.current = nextList;
          setHomeVideos(nextList);
          setHomePage(page);

          // If a scroll page overlapped heavily, auto-advance cleanly so scrolling ALWAYS yields fresh videos!
          if (addedCount < 4 && hop < 2) {
            await fetchHomeFeed(category, queriesKey, {
              page: page + 1,
              seed,
              append: true,
              hop: hop + 1,
              channelFilter,
            });
            return;
          }
        } else {
          homeVideosRef.current = mapped;
          setHomeVideos(mapped);
          setHomePage(page);
        }
        setHomeHasMore(true);
      } catch {
        if (!append) {
          homeVideosRef.current = [];
          setHomeVideos([]);
        }
      } finally {
        if (hop === 0) {
          setLoadingHome(false);
          loadingMoreHomeRef.current = false;
          setLoadingMoreHome(false);
          setRefreshingHome(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    setHomeSeed(0);
    setHomePage(0);
    setHomeHasMore(true);
    homeApiNextTokenRef.current = null;
    homeUsingYtApiRef.current = false;
    void fetchHomeFeed(selectedCategory, affinityQueryKey, {
      page: 0,
      seed: 0,
      channelFilter: selectedSubChannel,
    });
  }, [
    selectedCategory,
    affinityQueryKey,
    googleAccessToken,
    ytLibraryVersion,
    selectedSubChannel,
    fetchHomeFeed,
  ]);

  // Persistent Live Radio Audio Engine (Web Audio EQ + 8D + Instant Failover)
  const radioPlayer = useLiveRadioPlayer(prefs.volume);
  const favoriteRadioSet = useMemo(() => new Set(favoriteRadioIds), [favoriteRadioIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.radioFavs, JSON.stringify(favoriteRadioIds));
    } catch {
      // Ignore storage quota
    }
  }, [favoriteRadioIds]);

  const handleToggleFavoriteRadio = useCallback((stationId: string) => {
    setFavoriteRadioIds((prev) =>
      prev.includes(stationId) ? prev.filter((id) => id !== stationId) : [stationId, ...prev].slice(0, 40)
    );
  }, []);

  // Fetch Real Live YouTube Music & Multi-Platform Feed (YT Music, Kuku FM, Spotify, JioSaavn, Gaana, Wynk, Apple Music!)
  const fetchMusicFeed = useCallback(
    async (
      mood: string,
      platform: MusicPlatformId,
      opts?: { page?: number; seed?: number; refresh?: boolean; append?: boolean; hop?: number }
    ) => {
      const page = opts?.page ?? 0;
      const seed = opts?.seed ?? 0;
      const refresh = Boolean(opts?.refresh);
      const append = Boolean(opts?.append);
      const hop = opts?.hop ?? 0;

      if (append) {
        if (hop === 0) {
          if (loadingMoreMusicRef.current) return;
          loadingMoreMusicRef.current = true;
          setLoadingMoreMusic(true);
        }
      } else if (refresh) {
        setRefreshingMusic(true);
      } else {
        setLoadingMusic(true);
      }

      try {
        const qs = new URLSearchParams({
          mood,
          source: platform,
          page: String(page),
          seed: String(seed),
        });
        if (refresh) qs.set('refresh', '1');

        const res = await fetch(`/api/ytmusic/home?${qs.toString()}`);
        const data = (await res.json()) as MediaFeedResponse;
        const mapped = Array.isArray(data.items) ? mapApiItems(data.items, 'music') : [];

        if (append) {
          const prevList = musicFeedRef.current;
          const nextList = dedupeAppend(prevList, mapped);
          const addedCount = nextList.length - prevList.length;
          musicFeedRef.current = nextList;
          setMusicFeed(nextList);
          setMusicPage(page);

          if (addedCount < 4 && hop < 2) {
            await fetchMusicFeed(mood, platform, {
              page: page + 1,
              seed,
              append: true,
              hop: hop + 1,
            });
            return;
          }
        } else {
          musicFeedRef.current = mapped;
          setMusicFeed(mapped);
          setMusicPage(page);
        }
        setMusicHasMore(true);
      } catch {
        if (!append) {
          musicFeedRef.current = [];
          setMusicFeed([]);
        }
      } finally {
        if (hop === 0) {
          setLoadingMusic(false);
          loadingMoreMusicRef.current = false;
          setLoadingMoreMusic(false);
          setRefreshingMusic(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    setMusicSeed(0);
    setMusicPage(0);
    setMusicHasMore(true);
    void fetchMusicFeed(selectedMood, selectedMusicPlatform, { page: 0, seed: 0 });
  }, [selectedMood, selectedMusicPlatform, fetchMusicFeed]);

  const handleRefreshHome = useCallback(async () => {
    const nextSeed = (homeSeed + 1 + Math.floor(Math.random() * 19)) % 9973;
    setHomeSeed(nextSeed);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (videoSearchRawQuery) {
      setRefreshingHome(true);
      try {
        const nextPage = (videoSearchPage + 1) % 24;
        const res = await fetch(
          `/api/youtube/search?q=${encodeURIComponent(videoSearchRawQuery)}${videoSearchLiveFlag ? '&live=1' : ''}&page=${nextPage}&refresh=1`
        );
        const data = (await res.json()) as MediaFeedResponse;
        const mapped = Array.isArray(data.items) ? mapApiItems(data.items, 'video') : [];
        setVideoSearchResults(mapped);
        setVideoSearchPage(nextPage);
        setVideoSearchHasMore(true);
      } finally {
        setRefreshingHome(false);
      }
    } else {
      await fetchHomeFeed(selectedCategory, affinityQueryKey, {
        page: 0,
        seed: nextSeed,
        refresh: true,
      });
    }
    showAppToast('Fresh videos loaded');
  }, [
    homeSeed,
    videoSearchRawQuery,
    videoSearchPage,
    videoSearchLiveFlag,
    fetchHomeFeed,
    selectedCategory,
    affinityQueryKey,
    showAppToast,
  ]);

  const handleLoadMoreHome = useCallback(async () => {
    if (loadingMoreHomeRef.current || loadingMoreHome) return;

    if (videoSearchRawQuery) {
      const nextPage = videoSearchPage + 1;
      loadingMoreHomeRef.current = true;
      setLoadingMoreHome(true);
      try {
        const res = await fetch(
          `/api/youtube/search?q=${encodeURIComponent(videoSearchRawQuery)}${videoSearchLiveFlag ? '&live=1' : ''}&page=${nextPage}`
        );
        const data = (await res.json()) as MediaFeedResponse;
        const mapped = Array.isArray(data.items) ? mapApiItems(data.items, 'video') : [];
        setVideoSearchResults((prev) => dedupeAppend(prev ?? [], mapped));
        setVideoSearchPage(nextPage);
        setVideoSearchHasMore(true);
      } finally {
        loadingMoreHomeRef.current = false;
        setLoadingMoreHome(false);
      }
      return;
    }

    await fetchHomeFeed(selectedCategory, affinityQueryKey, {
      page: homePage + 1,
      seed: homeSeed,
      append: true,
    });
  }, [
    loadingMoreHome,
    videoSearchRawQuery,
    videoSearchPage,
    videoSearchLiveFlag,
    fetchHomeFeed,
    selectedCategory,
    affinityQueryKey,
    homePage,
    homeSeed,
  ]);

  const handleLoadMoreHomeRef = useRef(handleLoadMoreHome);
  handleLoadMoreHomeRef.current = handleLoadMoreHome;
  const homeScrollSentinelRef = useRef<HTMLDivElement | null>(null);

  const handleRefreshMusic = useCallback(async () => {
    const nextSeed = (musicSeed + 1 + Math.floor(Math.random() * 19)) % 9973;
    setMusicSeed(nextSeed);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (musicSearchQuery) {
      setRefreshingMusic(true);
      try {
        const nextPage = (musicSearchPage + 1) % 24;
        const res = await fetch(
          `/api/ytmusic/search?q=${encodeURIComponent(musicSearchQuery)}&page=${nextPage}&refresh=1`
        );
        const data = (await res.json()) as MediaFeedResponse;
        const mapped = Array.isArray(data.items) ? mapApiItems(data.items, 'music') : [];
        setMusicSearchResults(mapped);
        setMusicSearchPage(nextPage);
        setMusicSearchHasMore(true);
      } finally {
        setRefreshingMusic(false);
      }
    } else {
      await fetchMusicFeed(selectedMood, selectedMusicPlatform, {
        page: 0,
        seed: nextSeed,
        refresh: true,
      });
    }
    showAppToast('Fresh songs loaded');
  }, [
    musicSeed,
    musicSearchQuery,
    musicSearchPage,
    fetchMusicFeed,
    selectedMood,
    selectedMusicPlatform,
    showAppToast,
  ]);

  const handleLoadMoreMusic = useCallback(async () => {
    if (loadingMoreMusicRef.current || loadingMoreMusic) return;

    if (musicSearchQuery) {
      const nextPage = musicSearchPage + 1;
      loadingMoreMusicRef.current = true;
      setLoadingMoreMusic(true);
      try {
        const res = await fetch(
          `/api/ytmusic/search?q=${encodeURIComponent(musicSearchQuery)}&page=${nextPage}`
        );
        const data = (await res.json()) as MediaFeedResponse;
        const mapped = Array.isArray(data.items) ? mapApiItems(data.items, 'music') : [];
        setMusicSearchResults((prev) => dedupeAppend(prev ?? [], mapped));
        setMusicSearchPage(nextPage);
        setMusicSearchHasMore(true);
      } finally {
        loadingMoreMusicRef.current = false;
        setLoadingMoreMusic(false);
      }
      return;
    }

    await fetchMusicFeed(selectedMood, selectedMusicPlatform, {
      page: musicPage + 1,
      seed: musicSeed,
      append: true,
    });
  }, [
    loadingMoreMusic,
    musicSearchQuery,
    musicSearchPage,
    fetchMusicFeed,
    selectedMood,
    selectedMusicPlatform,
    musicPage,
    musicSeed,
  ]);

  const handleLoadMoreMusicRef = useRef(handleLoadMoreMusic);
  handleLoadMoreMusicRef.current = handleLoadMoreMusic;

  // Hardened Dual-Engine Unlimited Infinite Scroll (IntersectionObserver + scroll/wheel/touchmove on Home!)
  useEffect(() => {
    if (activeView !== 'home') return;
    const el = homeScrollSentinelRef.current;
    const hasMore = videoSearchRawQuery ? videoSearchHasMore : homeHasMore;
    if (!hasMore || loadingMoreHome || loadingHome || isSearching) return;

    const triggerIfNearBottom = () => {
      if (loadingMoreHomeRef.current) return;
      const scrollTop = Math.max(
        window.scrollY,
        document.documentElement.scrollTop,
        document.body.scrollTop
      );
      const scrollBottom = window.innerHeight + scrollTop;
      const docHeight = document.documentElement.scrollHeight;
      if (docHeight > 0 && docHeight - scrollBottom < 1600) {
        void handleLoadMoreHomeRef.current();
      }
    };

    const observer = el
      ? new IntersectionObserver(
          (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
              void handleLoadMoreHomeRef.current();
            }
          },
          { rootMargin: '1500px' }
        )
      : null;

    if (el && observer) observer.observe(el);
    window.addEventListener('scroll', triggerIfNearBottom, { passive: true });
    window.addEventListener('wheel', triggerIfNearBottom, { passive: true });
    window.addEventListener('touchmove', triggerIfNearBottom, { passive: true });
    const immediateCheck = window.setTimeout(triggerIfNearBottom, 240);

    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', triggerIfNearBottom);
      window.removeEventListener('wheel', triggerIfNearBottom);
      window.removeEventListener('touchmove', triggerIfNearBottom);
      window.clearTimeout(immediateCheck);
    };
  }, [
    activeView,
    videoSearchRawQuery,
    videoSearchHasMore,
    homeHasMore,
    loadingMoreHome,
    loadingHome,
    isSearching,
    homeVideos.length,
    videoSearchResults?.length,
  ]);

  useEffect(() => {
    if (activeView !== 'music') return;
    const hasMore = musicSearchQuery ? musicSearchHasMore : musicHasMore;
    if (!hasMore || loadingMoreMusic || loadingMusic || isSearching) return;

    const triggerMusicIfNearBottom = () => {
      if (loadingMoreMusicRef.current) return;
      const scrollBottom = window.innerHeight + window.scrollY;
      const docHeight = document.documentElement.scrollHeight;
      if (docHeight > 0 && docHeight - scrollBottom < 1000) {
        void handleLoadMoreMusicRef.current();
      }
    };

    window.addEventListener('scroll', triggerMusicIfNearBottom, { passive: true });
    return () => window.removeEventListener('scroll', triggerMusicIfNearBottom);
  }, [
    activeView,
    musicSearchQuery,
    musicSearchHasMore,
    musicHasMore,
    loadingMoreMusic,
    loadingMusic,
    isSearching,
    musicFeed.length,
    musicSearchResults?.length,
  ]);

  // Native Touch Pull-Down Refresh on Home & YT Music (Disabled when modals or fullscreen are active)
  const {
    pullDistance,
    refreshing: pullRefreshing,
    readyToRelease,
  } = usePullToRefresh({
    enabled:
      !youDrawerOpen &&
      !searchOpen &&
      !isVideoFullscreen &&
      (activeView === 'home' || activeView === 'music'),
    onRefresh: activeView === 'music' ? handleRefreshMusic : handleRefreshHome,
  });

  // Fetch Real YouTube Up-Next Related Videos via Innertube /next (with Unlimited Infinite Scroll!)
  useEffect(() => {
    if (!activeVideo) {
      setLiveRelated([]);
      setRelatedPage(0);
      return;
    }
    let cancelled = false;
    setRelatedPage(0);
    const qs = new URLSearchParams({
      videoId: activeVideo.id,
      title: activeVideo.title,
      channel: activeVideo.channel,
    });

    fetch(`/api/youtube/related?${qs.toString()}`)
      .then((res) => res.json() as Promise<MediaFeedResponse>)
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data.items) && data.items.length > 0) {
          const cleaned = rankAndFilterVideos(
            mapApiItems(data.items, 'video').filter((v) => v.id !== activeVideo.id),
            interestProfileRef.current
          );
          setLiveRelated(cleaned.slice(0, 24));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activeVideo?.id, activeVideo?.channel, activeVideo?.title]);

  const handleLoadMoreRelated = useCallback(async () => {
    if (!activeVideo || loadingMoreRelatedRef.current) return;
    loadingMoreRelatedRef.current = true;
    setLoadingMoreRelated(true);
    const nextPage = relatedPage + 1;
    try {
      const seedQuery = `${activeVideo.channel || ''} ${activeVideo.title.split(/\s+/).slice(0, 4).join(' ')}`.trim();
      const res = await fetch(
        `/api/youtube/search?q=${encodeURIComponent(seedQuery || 'trending videos india')}&page=${nextPage}`
      );
      const data = (await res.json()) as MediaFeedResponse;
      const mapped = Array.isArray(data.items)
        ? mapApiItems(data.items, 'video').filter((v) => v.id !== activeVideo.id)
        : [];
      setLiveRelated((prev) => dedupeAppend(prev, mapped));
      setRelatedPage(nextPage);
    } catch {
      // Ignore network hiccup
    } finally {
      loadingMoreRelatedRef.current = false;
      setLoadingMoreRelated(false);
    }
  }, [activeVideo, relatedPage]);

  const visibleVideos = useMemo(() => {
    const raw = videoSearchResults !== null ? videoSearchResults : homeVideos;
    return rankAndFilterVideos(raw, interestProfile);
  }, [videoSearchResults, homeVideos, interestProfile]);

  const visibleMusicTracks = useMemo(() => {
    if (musicSearchResults !== null) return musicSearchResults;
    return musicFeed;
  }, [musicSearchResults, musicFeed]);

  const relatedVideos = useMemo(() => {
    const merged: VideoItem[] = [];
    const seen = new Set<string>(activeVideo ? [activeVideo.id] : []);
    const sources = [
      liveRelated,
      videoSearchResults && videoSearchResults.length > 1 ? videoSearchResults : [],
      homeVideos,
    ];
    for (const src of sources) {
      for (const item of rankAndFilterVideos(src, interestProfile)) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
        if (merged.length >= 120) break;
      }
      if (merged.length >= 120) break;
    }
    return merged;
  }, [liveRelated, videoSearchResults, homeVideos, activeVideo, interestProfile]);

  // Smart Next Video Selector (NEVER loops back to just-watched videos!)
  const nextUpVideo = useMemo(() => {
    if (!activeVideo) return relatedVideos[0] ?? null;
    const played = playedSessionIdsRef.current;
    const freshRelated = relatedVideos.find((v) => v.id !== activeVideo.id && !played.has(v.id));
    if (freshRelated) return freshRelated;
    const freshQueue = savedQueue.find(
      (v) => v.kind !== 'music' && v.id !== activeVideo.id && !played.has(v.id)
    );
    if (freshQueue) return freshQueue;
    const freshHome = homeVideos.find((v) => v.id !== activeVideo.id && !played.has(v.id));
    if (freshHome) return freshHome;
    return relatedVideos.find((v) => v.id !== activeVideo.id) ?? homeVideos.find((v) => v.id !== activeVideo.id) ?? null;
  }, [activeVideo, relatedVideos, savedQueue, homeVideos]);

  const prevSessionVideo = videoPrevStack.length > 0 ? videoPrevStack[videoPrevStack.length - 1] : null;

  const musicRepeatRef = useRef(musicRepeat);
  const musicShuffleRef = useRef(musicShuffle);
  const visibleMusicRef = useRef(visibleMusicTracks);
  const volumeRef = useRef(prefs.volume);

  musicRepeatRef.current = musicRepeat;
  musicShuffleRef.current = musicShuffle;
  visibleMusicRef.current = visibleMusicTracks;
  volumeRef.current = prefs.volume;

  const stopMusicStream = useCallback(() => {
    musicPlayerReadyRef.current = false;
    musicExpectedIdRef.current = null;
    musicLoadedIdRef.current = null;
    musicFallbackIdRef.current = null;
    if (musicPlayerRef.current) {
      try {
        musicPlayerRef.current.destroy();
      } catch {
        // Ignore
      }
      musicPlayerRef.current = null;
    }
    setActiveMusicTrack(null);
    setMusicPlaying(false);
    setMusicTime(0);
    setMusicDuration(0);
  }, []);

  const syncPlayVideoState = useCallback(
    (video: VideoItem, opts?: { pushPrev?: boolean }) => {
      stopMusicStream();
      radioPlayer.stop();
      if (opts?.pushPrev !== false && activeVideoRef.current && activeVideoRef.current.id !== video.id) {
        const outgoing = activeVideoRef.current;
        setVideoPrevStack((prev) => [...prev.filter((v) => v.id !== outgoing.id), outgoing].slice(-25));
      }
      playedSessionIdsRef.current.add(video.id);
      if (playedSessionIdsRef.current.size > 40) {
        playedSessionIdsRef.current = new Set([video.id]);
      }

      setNavVisible(false);
      setVideoMinimized(false);
      setActiveVideo(video);
      setActiveView('watch');
      setWatchHistory((prev) => [video, ...prev.filter((item) => item.id !== video.id)].slice(0, 40));
      setInterestProfile((prev) =>
        recordInterestSignal(prev, {
          title: video.title,
          channel: video.channel,
          category: video.category,
          weight: 4,
        })
      );

      const uid = cloudReadyUidRef.current;
      if (uid) {
        const existingProg = localStateRef.current.watchProgress[video.id];
        syncHistoryItemToCloud(
          uid,
          video,
          existingProg?.currentTime ?? 0,
          existingProg?.duration ?? 0
        ).catch((err) => console.error('History cloud sync failed:', err));
      }

      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [stopMusicStream, radioPlayer]
  );

  const playVideo = useCallback(
    (video: VideoItem) => {
      syncPlayVideoState(video, { pushPrev: true });
    },
    [syncPlayVideoState]
  );

  const handlePlayNextVideo = useCallback(() => {
    if (nextUpVideo) {
      syncPlayVideoState(nextUpVideo, { pushPrev: true });
    }
  }, [nextUpVideo, syncPlayVideoState]);

  const handlePlayPrevVideo = useCallback(() => {
    if (videoPrevStack.length === 0) return;
    const prevVid = videoPrevStack[videoPrevStack.length - 1];
    setVideoPrevStack((prev) => prev.slice(0, -1));
    if (prevVid) {
      syncPlayVideoState(prevVid, { pushPrev: false });
    }
  }, [videoPrevStack, syncPlayVideoState]);

  // Synchronous Gesture-Blessed Persistent Music Stream Switcher (NEVER destroys iframe on Next/Prev!)
  const instantLoadMusicTrack = useCallback((track: VideoItem, startSec = 0) => {
    musicExpectedIdRef.current = track.id;
    musicFallbackIdRef.current = null;
    musicFallbackTriedRef.current = false;
    musicLastValidTimeRef.current = startSec;
    musicStartSecRef.current = Math.max(0, Math.floor(startSec));
    setMusicTime(Math.max(0, Math.floor(startSec)));
    setMusicDuration(0);

    const p = musicPlayerRef.current;
    if (p && musicPlayerReadyRef.current && p.loadVideoById) {
      musicLoadedIdRef.current = track.id;
      try {
        p.loadVideoById({ videoId: track.id, startSeconds: Math.max(0, Math.floor(startSec)) });
        if (volumeRef.current === 0) {
          p.mute();
        } else {
          p.unMute();
          p.setVolume(volumeRef.current);
        }
        p.playVideo();
        setMusicPlaying(true);
      } catch {
        // Fallback handled by effect
      }
    }
  }, []);

  // Seamless exact-second handoff into Background Audio / YT Music
  const playMusicTrack = useCallback(
    (track: VideoItem, startSec = 0) => {
      radioPlayer.stop();
      setActiveVideo(null);
      setVideoMinimized(false);
      setIsVideoFullscreen(false);
      const nextTrack: VideoItem = { ...track, kind: 'music' };
      instantLoadMusicTrack(nextTrack, startSec);
      setActiveMusicTrack(nextTrack);
      setActiveView('music');
    },
    [instantLoadMusicTrack, radioPlayer]
  );

  const handlePlayRadioStation = useCallback(
    (station: RadioStation) => {
      stopMusicStream();
      setActiveVideo(null);
      setVideoMinimized(false);
      setIsVideoFullscreen(false);
      radioPlayer.playStation(station, radioStations);
    },
    [stopMusicStream, radioPlayer, radioStations]
  );

  const handleNextRadioStation = useCallback(() => {
    if (radioStations.length === 0) return;
    const foundIdx = radioPlayer.activeStation
      ? radioStations.findIndex((s) => s.id === radioPlayer.activeStation?.id)
      : 0;
    const curIdx = foundIdx >= 0 ? foundIdx : 0;
    const next = radioStations[(curIdx + 1) % radioStations.length];
    if (next) handlePlayRadioStation(next);
  }, [radioStations, radioPlayer.activeStation, handlePlayRadioStation]);

  const handlePrevRadioStation = useCallback(() => {
    if (radioStations.length === 0) return;
    const foundIdx = radioPlayer.activeStation
      ? radioStations.findIndex((s) => s.id === radioPlayer.activeStation?.id)
      : 0;
    const curIdx = foundIdx >= 0 ? foundIdx : 0;
    const prev = radioStations[(curIdx - 1 + radioStations.length) % radioStations.length];
    if (prev) handlePlayRadioStation(prev);
  }, [radioStations, radioPlayer.activeStation, handlePlayRadioStation]);

  const handleToggleQueue = useCallback(
    (item: VideoItem) => {
      const uid = cloudReadyUidRef.current;
      setSavedQueue((prev) => {
        const exists = prev.some((q) => q.id === item.id);
        if (exists) {
          showAppToast('Removed from Queue');
          if (uid) {
            removeQueueItemFromCloud(uid, item.id).catch((err) =>
              console.error('Queue remove sync failed:', err)
            );
          }
          return prev.filter((q) => q.id !== item.id);
        }
        showAppToast('Saved to Queue');
        if (uid) {
          addQueueItemToCloud(uid, item).catch((err) =>
            console.error('Queue add sync failed:', err)
          );
        }
        return [item, ...prev].slice(0, 50);
      });
    },
    [showAppToast]
  );

  const handlePlayQueueItem = useCallback(
    (item: VideoItem) => {
      if (item.kind === 'music') {
        playMusicTrack(item, 0);
      } else {
        playVideo(item);
      }
    },
    [playMusicTrack, playVideo]
  );

  const handleSaveProgress = useCallback((videoId: string, currentTime: number, duration: number) => {
    const now = Date.now();
    setWatchProgress((prev) => ({
      ...prev,
      [videoId]: { currentTime, duration, updatedAt: now },
    }));

    // Quota-efficient cloud progress sync (throttled to every 12 seconds per video)
    const uid = cloudReadyUidRef.current;
    if (uid) {
      const lastSent = lastCloudProgressSyncRef.current[videoId] ?? 0;
      if (now - lastSent > 12000) {
        lastCloudProgressSyncRef.current[videoId] = now;
        updateHistoryProgressInCloud(uid, videoId, currentTime, duration).catch(() => undefined);
      }
    }
  }, []);

  const handleNotInterested = useCallback(
    (video: VideoItem) => {
      setInterestProfile((prev) => ({
        ...prev,
        hiddenVideoIds: Array.from(new Set([...prev.hiddenVideoIds, video.id])).slice(-150),
      }));
      showAppToast('Video hidden from feed');
    },
    [showAppToast]
  );

  const handleBlockChannel = useCallback(
    (channel: string) => {
      const clean = channel.trim();
      if (!clean) return;
      setInterestProfile((prev) => ({
        ...prev,
        blockedChannels: Array.from(new Set([...prev.blockedChannels, clean])),
      }));
      showAppToast(`Hidden ${clean}`);
    },
    [showAppToast]
  );

  const handleTogglePinnedTopic = useCallback((topic: string) => {
    setInterestProfile((prev) => {
      const exists = prev.pinnedTopics.includes(topic);
      return {
        ...prev,
        pinnedTopics: exists
          ? prev.pinnedTopics.filter((t) => t !== topic)
          : [topic, ...prev.pinnedTopics].slice(0, 8),
      };
    });
  }, []);

  const handleAddCustomTopic = useCallback((topic: string) => {
    const clean = topic.trim();
    if (!clean) return;
    setInterestProfile((prev) => ({
      ...prev,
      pinnedTopics: Array.from(new Set([clean, ...prev.pinnedTopics])).slice(0, 8),
    }));
  }, []);

  const handleNextMusicTrack = useCallback(() => {
    const list = visibleMusicRef.current;
    if (list.length === 0) return;
    let next: VideoItem | undefined;
    if (musicShuffleRef.current && list.length > 1) {
      const candidates = list.filter((t) => t.id !== activeMusicTrack?.id);
      next = candidates[Math.floor(Math.random() * candidates.length)];
    } else {
      const idx = list.findIndex((t) => t.id === activeMusicTrack?.id);
      next = list[(idx + 1) % list.length];
    }
    if (next) {
      const track = { ...next, kind: 'music' as const };
      instantLoadMusicTrack(track, 0);
      setActiveMusicTrack(track);
    }
  }, [activeMusicTrack?.id, instantLoadMusicTrack]);

  const handlePrevMusicTrack = useCallback(() => {
    const list = visibleMusicRef.current;
    if (list.length === 0) return;
    const idx = list.findIndex((t) => t.id === activeMusicTrack?.id);
    const prev = list[(idx - 1 + list.length) % list.length];
    if (prev) {
      const track = { ...prev, kind: 'music' as const };
      instantLoadMusicTrack(track, 0);
      setActiveMusicTrack(track);
    }
  }, [activeMusicTrack?.id, instantLoadMusicTrack]);

  const handleNextMusicRef = useRef(handleNextMusicTrack);
  handleNextMusicRef.current = handleNextMusicTrack;

  useEffect(() => {
    if (!prefs.backgroundAudio && activeView !== 'music' && musicPlaying) {
      try {
        musicPlayerRef.current?.pauseVideo();
        setMusicPlaying(false);
      } catch {
        // Ignore
      }
    }
  }, [activeView, prefs.backgroundAudio, musicPlaying]);

  // Persistent Single-Iframe Zero-Ad YT Music Engine (NEVER destroyed between songs -> instant play on Next/Prev!)
  const hasMusicTrack = Boolean(activeMusicTrack);
  useEffect(() => {
    if (!hasMusicTrack) return;
    let mounted = true;
    const initialId = musicExpectedIdRef.current || activeMusicTrack?.id || '';
    if (!initialId) return;

    if (!musicPlayerRef.current) {
      musicPlayerReadyRef.current = false;
      loadYouTubeIframeApi().then(() => {
        if (!mounted || !musicMountRef.current || !window.YT?.Player || musicPlayerRef.current) return;

        const target = document.createElement('div');
        musicMountRef.current.innerHTML = '';
        musicMountRef.current.appendChild(target);

        const bootId = musicExpectedIdRef.current || initialId;
        musicLoadedIdRef.current = bootId;
        musicPlayerRef.current = new window.YT.Player(target, {
          host: YOUTUBE_NOCOOKIE_HOST,
          videoId: bootId,
          width: 1,
          height: 1,
          playerVars: {
            autoplay: 1,
            controls: 0,
            rel: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
            origin: window.location.origin,
            widget_referrer: window.location.origin,
          },
          events: {
            onReady: (evt) => {
              if (!mounted) return;
              const p = evt.target;
              musicPlayerReadyRef.current = true;
              try {
                if (volumeRef.current === 0) {
                  p.mute();
                } else {
                  p.unMute();
                  p.setVolume(volumeRef.current);
                }
                const targetId = musicExpectedIdRef.current || bootId;
                const startAt = musicStartSecRef.current;
                musicStartSecRef.current = 0;
                if (targetId && musicLoadedIdRef.current !== targetId && p.loadVideoById) {
                  musicLoadedIdRef.current = targetId;
                  p.loadVideoById({ videoId: targetId, startSeconds: startAt });
                } else if (startAt > 2) {
                  p.seekTo(startAt, true);
                }
                p.playVideo();
                setMusicDuration(p.getDuration() || 0);
                setMusicPlaying(true);
              } catch {
                // Ignore
              }
            },
            onStateChange: (evt) => {
              if (!mounted) return;
              const p = evt.target;
              if (evt.data === 1) {
                // Active Ad-Shield for YT Music
                try {
                  const playingId = p.getVideoData?.()?.video_id;
                  if (
                    playingId &&
                    musicExpectedIdRef.current &&
                    playingId !== musicExpectedIdRef.current &&
                    playingId !== musicFallbackIdRef.current
                  ) {
                    const nowTs = Date.now();
                    if (nowTs - musicAdCooldownRef.current > 900) {
                      musicAdCooldownRef.current = nowTs;
                      p.mute();
                      p.loadVideoById?.({
                        videoId: musicFallbackIdRef.current || musicExpectedIdRef.current,
                        startSeconds: Math.floor(musicLastValidTimeRef.current),
                      });
                      p.playVideo();
                    }
                    return;
                  }
                } catch {
                  // Ignore
                }
                setMusicPlaying(true);
                try {
                  setMusicDuration(p.getDuration() || 0);
                } catch {
                  // Ignore
                }
              } else if (evt.data === 2) {
                setMusicPlaying(false);
              } else if (evt.data === 0) {
                if (musicRepeatRef.current) {
                  p.seekTo(0, true);
                  p.playVideo();
                } else {
                  handleNextMusicRef.current();
                }
              }
            },
            onError: (evt) => {
              if (!mounted) return;
              const expectedId = musicExpectedIdRef.current;
              if (!expectedId) return;
              if ([2, 5, 100, 101, 150].includes(evt.data)) {
                if (!musicFallbackTriedRef.current) {
                  musicFallbackTriedRef.current = true;
                  fetch(
                    `/api/youtube/playable-fallback?title=${encodeURIComponent(musicTrackTitleRef.current)}&excludeId=${encodeURIComponent(expectedId)}`
                  )
                    .then((r) => r.json() as Promise<{ id?: string | null }>)
                    .then((data) => {
                      if (
                        mounted &&
                        musicExpectedIdRef.current === expectedId &&
                        data.id &&
                        musicPlayerRef.current?.loadVideoById
                      ) {
                        musicFallbackIdRef.current = data.id;
                        musicPlayerRef.current.loadVideoById({ videoId: data.id, startSeconds: 0 });
                        musicPlayerRef.current.playVideo();
                      } else if (mounted && musicExpectedIdRef.current === expectedId) {
                        handleNextMusicRef.current();
                      }
                    })
                    .catch(() => {
                      if (mounted && musicExpectedIdRef.current === expectedId) {
                        handleNextMusicRef.current();
                      }
                    });
                } else {
                  handleNextMusicRef.current();
                }
              }
            },
          },
        });
      });
    }

    const poll = window.setInterval(() => {
      const p = musicPlayerRef.current;
      if (!p || !musicPlayerReadyRef.current) return;
      try {
        const playingId = p.getVideoData?.()?.video_id;
        if (
          playingId &&
          musicExpectedIdRef.current &&
          playingId !== musicExpectedIdRef.current &&
          playingId !== musicFallbackIdRef.current
        ) {
          const nowTs = Date.now();
          if (nowTs - musicAdCooldownRef.current > 900) {
            musicAdCooldownRef.current = nowTs;
            p.mute();
            p.loadVideoById?.({
              videoId: musicFallbackIdRef.current || musicExpectedIdRef.current,
              startSeconds: Math.floor(musicLastValidTimeRef.current),
            });
            p.playVideo();
          }
          return;
        }
        const t = p.getCurrentTime();
        const d = p.getDuration();
        if (Number.isFinite(t)) {
          setMusicTime(t);
          if (t > 0.2) musicLastValidTimeRef.current = t;
        }
        if (Number.isFinite(d) && d > 0) {
          setMusicDuration(d);
          syncOsMediaSessionPosition(t, d, 1);
        }
      } catch {
        // Ignore
      }
    }, 350);

    return () => {
      mounted = false;
      window.clearInterval(poll);
    };
  }, [hasMusicTrack]);

  // Sync external activeMusicTrack changes onto the persistent music player if not already loaded
  useEffect(() => {
    if (!activeMusicTrack) return;
    if (
      musicExpectedIdRef.current === activeMusicTrack.id &&
      musicLoadedIdRef.current === activeMusicTrack.id
    ) {
      return;
    }
    instantLoadMusicTrack(activeMusicTrack, musicStartSecRef.current);
  }, [activeMusicTrack?.id, instantLoadMusicTrack]);

  // Screen-Lock & Background Audio Resilience for YT Music
  useEffect(() => {
    if (!activeMusicTrack) return;

    const handleVisibility = () => {
      if (
        document.visibilityState === 'hidden' &&
        prefsRef.current.backgroundAudio &&
        musicPlayingRef.current
      ) {
        window.setTimeout(() => {
          try {
            if (musicPlayerRef.current?.getPlayerState() === 2) {
              musicPlayerRef.current.playVideo();
            }
          } catch {
            // Ignore
          }
        }, 260);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [activeMusicTrack?.id]);

  useEffect(() => {
    try {
      musicPlayerRef.current?.setVolume(prefs.volume);
      if (prefs.volume === 0) {
        musicPlayerRef.current?.mute();
      } else {
        musicPlayerRef.current?.unMute();
      }
    } catch {
      // Ignore
    }
  }, [prefs.volume]);

  const toggleMusicPlay = useCallback(() => {
    const p = musicPlayerRef.current;
    if (!p) return;
    try {
      if (musicPlaying) {
        p.pauseVideo();
        setMusicPlaying(false);
      } else {
        p.playVideo();
        setMusicPlaying(true);
      }
    } catch {
      // Ignore
    }
  }, [musicPlaying]);

  useEffect(() => {
    if (activeMusicTrack) {
      syncOsMediaSession(
        {
          title: activeMusicTrack.title,
          artist: activeMusicTrack.channel,
          artwork: activeMusicTrack.thumbnail,
        },
        musicPlaying,
        {
          onPlay: () => {
            try {
              musicPlayerRef.current?.playVideo();
              setMusicPlaying(true);
            } catch {
              // Ignore
            }
          },
          onPause: () => {
            try {
              musicPlayerRef.current?.pauseVideo();
              setMusicPlaying(false);
            } catch {
              // Ignore
            }
          },
          onNext: handleNextMusicTrack,
          onPrev: handlePrevMusicTrack,
          onSeekBackward: (offset) => {
            try {
              const now = musicPlayerRef.current?.getCurrentTime() || 0;
              musicPlayerRef.current?.seekTo(Math.max(0, now - offset), true);
            } catch {
              // Ignore
            }
          },
          onSeekForward: (offset) => {
            try {
              const now = musicPlayerRef.current?.getCurrentTime() || 0;
              musicPlayerRef.current?.seekTo(now + offset, true);
            } catch {
              // Ignore
            }
          },
          onSeekTo: (sec) => {
            try {
              musicPlayerRef.current?.seekTo(sec, true);
            } catch {
              // Ignore
            }
          },
        }
      );
    } else if (!activeVideo) {
      syncOsMediaSession(null, false, {});
    }
  }, [activeMusicTrack, activeVideo, musicPlaying, handleNextMusicTrack, handlePrevMusicTrack]);

  const seekMusic = (sec: number) => {
    setMusicTime(sec);
    try {
      musicPlayerRef.current?.seekTo(sec, true);
    } catch {
      // Ignore
    }
  };

  const runLiveSearch = useCallback(
    async (rawQuery: string, mode: SearchTargetMode, liveOnly = false) => {
      const q = rawQuery.trim();
      if (!q) return;

      setSearchOpen(false);
      setRecentSearches((prev) =>
        [q, ...prev.filter((s) => s.toLowerCase() !== q.toLowerCase())].slice(0, 12)
      );

      if (mode === 'radio') {
        if (activeVideo && activeView === 'watch') setVideoMinimized(true);
        setActiveView('radio');
        setRadioSearchQuery(q);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (mode === 'video' && !extractYouTubeVideoId(q)) {
        setInterestProfile((prev) => recordInterestSignal(prev, { query: q, weight: 5 }));
      }

      const directId = extractYouTubeVideoId(q);
      if (directId) {
        setIsSearching(true);
        try {
          const res = await fetch(`/api/youtube/oembed?id=${encodeURIComponent(directId)}`);
          const meta = (await res.json()) as {
            title?: string;
            channel?: string;
            thumbnail?: string;
          };
          const item: VideoItem = {
            id: directId,
            title: meta.title || `Stream (${directId})`,
            channel: meta.channel || 'Creator',
            channelInitials: makeChannelInitials(meta.channel || 'YT'),
            channelAccent: makeChannelAccent(meta.channel || 'YT'),
            views: 'YouTube',
            publishedAt: 'Direct Link',
            duration: 'HD',
            category: mode === 'music' ? 'YT Music' : 'YouTube',
            thumbnail: meta.thumbnail || `https://i.ytimg.com/vi/${directId}/hqdefault.jpg`,
            fallbackThumbnail: `https://i.ytimg.com/vi/${directId}/hqdefault.jpg`,
            description: meta.title || '',
            kind: mode,
          };
          if (mode === 'music') {
            playMusicTrack(item, 0);
          } else {
            playVideo(item);
          }
        } finally {
          setIsSearching(false);
        }
        return;
      }

      setIsSearching(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (mode === 'music') {
        setActiveView('music');
        setMusicSearchQuery(q);
        setMusicSearchPage(0);
        setMusicSearchHasMore(true);
      } else {
        setVideoMinimized(true);
        setIsVideoFullscreen(false);
        setActiveView('home');
        setVideoSearchRawQuery(q);
        setVideoSearchLiveFlag(liveOnly);
        setVideoSearchPage(0);
        setVideoSearchHasMore(true);
        setVideoSearchQuery(liveOnly ? `${q} (LIVE)` : q);
      }

      try {
        const token = googleAccessTokenRef.current;
        if (token && mode === 'video') {
          try {
            const ytRes = await searchAuthenticatedYouTube(token, q, {
              category: q,
              liveOnly,
              maxResults: 20,
            });
            if (ytRes.items.length > 0) {
              setVideoSearchResults(ytRes.items);
              setVideoSearchHasMore(Boolean(ytRes.nextPageToken));
              return;
            }
          } catch {
            // Fall through to live server YouTube search
          }
        }

        const endpoint =
          mode === 'music'
            ? `/api/ytmusic/search?q=${encodeURIComponent(q)}&page=0`
            : `/api/youtube/search?q=${encodeURIComponent(q)}${liveOnly ? '&live=1' : ''}&page=0`;
        const res = await fetch(endpoint);
        const data = (await res.json()) as MediaFeedResponse;
        const mapped = Array.isArray(data.items) ? mapApiItems(data.items, mode) : [];
        if (mode === 'music') {
          setMusicSearchResults(mapped);
          setMusicSearchHasMore(data.hasMore !== false && mapped.length > 0);
        } else {
          setVideoSearchResults(mapped);
          setVideoSearchHasMore(data.hasMore !== false && mapped.length > 0);
        }
      } catch {
        if (mode === 'music') {
          setMusicSearchResults([]);
          setMusicSearchHasMore(false);
        } else {
          setVideoSearchResults([]);
          setVideoSearchHasMore(false);
        }
      } finally {
        setIsSearching(false);
      }
    },
    [playMusicTrack, playVideo, activeVideo, activeView]
  );

  const handleOpenSearch = () => {
    setSearchTargetMode(
      activeView === 'radio' ? 'radio' : activeView === 'music' ? 'music' : 'video'
    );
    setSearchOpen(true);
  };

  const handleMinimizeVideo = useCallback(() => {
    if (!activeVideo) return;
    setVideoMinimized(true);
    setIsVideoFullscreen(false);
    setActiveView('home');
  }, [activeVideo]);

  const handleExpandVideo = useCallback(() => {
    if (!activeVideo) return;
    setVideoMinimized(false);
    setActiveView('watch');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeVideo]);

  const handleCloseVideoPlayer = useCallback(() => {
    setActiveVideo(null);
    setVideoMinimized(false);
    setIsVideoFullscreen(false);
    if (activeView === 'watch') setActiveView('home');
  }, [activeView]);

  const renderUserAvatarContent = (sizeClass: string) => {
    if (account?.photoURL) {
      return (
        <img
          src={account.photoURL}
          alt={account.name}
          referrerPolicy="no-referrer"
          className={`${sizeClass} rounded-full object-cover border border-white/85`}
        />
      );
    }
    return <span>{account ? account.name.slice(0, 1).toUpperCase() : 'U'}</span>;
  };

  const canLoadMoreHome = videoSearchRawQuery ? videoSearchHasMore : homeHasMore;

  // Full-Bleed Native YouTube / YT Music Browser Stage (Windows Desktop Electron + In-App Toggle)
  if (nativeWebApp) {
    const webAppItem: HubAppItem =
      nativeWebApp === 'ytmusic'
        ? {
            id: 'ytmusic',
            name: 'YouTube Music',
            url: 'https://music.youtube.com',
            domain: 'music.youtube.com',
            color: '#ff0033',
            accent2: '#f43f5e',
            tag: 'Official YouTube Music Web App',
            category: 'Music',
            region: 'Global',
            monogram: 'YTM',
            featuredGenre: 'Official Music Streaming',
          }
        : {
            id: 'youtube',
            name: 'YouTube',
            url: 'https://www.youtube.com',
            domain: 'youtube.com',
            color: '#ff0000',
            accent2: '#ef4444',
            tag: 'Official YouTube Web App',
            category: 'Video',
            region: 'Global',
            monogram: 'YT',
            featuredGenre: 'Official YouTube & For You',
          };

    return (
      <div className="w-full h-screen h-[100dvh] relative">
        <InAppNativeBrowserStage
          app={webAppItem}
          variant={nativeWebApp === 'ytmusic' ? 'music' : 'ott'}
          partitionPrefix="yt"
          backLabel="YT Feed"
          onBack={() => setNativeWebApp(null)}
          onBackHome={onBackHome || (() => setNativeWebApp(null))}
          onToast={showAppToast}
          testId="yttv-native-browser-stage"
        />
      </div>
    );
  }

  return (
    <div
      data-testid="ytpro-root"
      className="ytpro-scope relative min-h-screen min-h-[100dvh] flex flex-col text-white overflow-x-clip"
      style={
        {
          '--yt-accent': activeTheme.accent,
          '--yt-accent-glow': activeTheme.accentGlow,
          background: activeTheme.background,
        } as CSSProperties
      }
    >
      {/* Living Cosmic Starfield & Rainbow Asteroid Trails */}
      <div className="pointer-events-none fixed inset-0 z-0 opacity-90">
        <CosmicStarfield accent={activeTheme.accent} accent2={activeTheme.accentSecondary} density="home" />
      </div>

      {/* Hidden 1x1 Real YouTube Music Audio Engine */}
      <div
        ref={musicMountRef}
        className="fixed -left-[9999px] -top-[9999px] w-px h-px opacity-0 pointer-events-none"
        aria-hidden="true"
      />

      {/* Native Touch Pull-to-Refresh Crystal Indicator Pill */}
      {(pullDistance > 12 || pullRefreshing) && !isVideoFullscreen && (
        <div
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-transform duration-150"
          style={{
            transform: `translate(-50%, ${Math.min(54, Math.max(8, pullDistance * 0.65))}px)`,
          }}
        >
          <div className="px-4 py-2 rounded-full crystal-glass-strong text-xs font-extrabold text-amber-950 inline-flex items-center gap-2 shadow-lg">
            {pullRefreshing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700" />
                <span>Refreshing fresh feed...</span>
              </>
            ) : readyToRelease ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 text-amber-700" />
                <span>Release for fresh videos</span>
              </>
            ) : (
              <>
                <ArrowDown className="w-3.5 h-3.5 text-slate-700" />
                <span>Pull down to refresh</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* NON-STICKY ULTRA-CLEAN HEADER — SCROLLS AWAY CLEANLY SO PREMIUM+ NEVER OVERLAPS VIDEOS OR UP NEXT! */}
      {!isVideoFullscreen && !(activeView === 'watch' && !videoMinimized) && (
        <header className="relative z-20 pt-safe pb-1 px-3 sm:px-5 landscape:px-5 flex items-center justify-between gap-3 w-full max-w-[1680px] mx-auto">
          <button
            type="button"
            onClick={() => {
              if (activeVideo && activeView === 'watch') setVideoMinimized(true);
              setActiveView('home');
              setSelectedCategory('For You');
              setVideoSearchResults(null);
              setVideoSearchQuery('');
              setVideoSearchRawQuery('');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="py-1 active:scale-[0.98] transition-transform"
            aria-label="Premium Plus Home"
          >
            <BrandLogo />
          </button>

          <div className="flex items-center gap-2">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-900">
                <WifiOff className="w-3.5 h-3.5" />
                <span>Offline</span>
              </span>
            )}

            {/* Visible Real Google Sign-In / Signed-In Account Round Crystal Orb */}
            {activeView !== 'radio' &&
              (account ? (
                <button
                  type="button"
                  data-testid="yttv-google-signin-btn"
                  onClick={() => openHub('account')}
                  aria-label={`Account: ${account.name}`}
                  className="w-9 h-9 rounded-full crystal-orb-active text-[#0F172A] flex items-center justify-center cursor-pointer shrink-0 active:scale-95 overflow-hidden"
                  title={`Signed in as ${account.name} (${account.email})`}
                >
                  {account.photoURL ? (
                    <img
                      src={account.photoURL}
                      alt={account.name}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover border border-white/90"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-full bg-amber-600 text-white flex items-center justify-center text-xs font-black">
                      {account.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="yttv-google-signin-btn"
                  onClick={handleSignInGoogle}
                  disabled={authLoading}
                  aria-label="Sign in with Google"
                  className="w-9 h-9 rounded-full crystal-orb text-[#0F172A] flex items-center justify-center cursor-pointer shrink-0 active:scale-95 disabled:opacity-60"
                  title="Sign in with your real Google / YouTube account"
                >
                  {authLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-amber-700" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.65z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.94H1.3v3.09A12 12 0 0 0 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.3 14.3a7.18 7.18 0 0 1 0-4.6V6.61H1.3a12 12 0 0 0 0 10.78l4-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.61l4 3.09c.94-2.83 3.58-4.94 6.7-4.94z"
                      />
                    </svg>
                  )}
                </button>
              ))}

            {/* Quick 360° Round Crystal Orbs: YouTube Feed · YT Music · Official Web App · Google Sign-In · Home */}
            <button
              type="button"
              data-testid="yttv-tab-youtube"
              onClick={() => {
                if (activeVideo && activeView === 'watch') setVideoMinimized(true);
                setActiveView('home');
                setSelectedCategory('For You');
              }}
              aria-label="YouTube For You"
              title="YouTube · For You"
              className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer shrink-0 active:scale-95 transition ${
                activeView === 'home'
                  ? 'crystal-orb-active text-white'
                  : 'crystal-orb text-white/90'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              data-testid="yttv-tab-music"
              onClick={() => {
                if (activeVideo && activeView === 'watch') setVideoMinimized(true);
                setActiveView('music');
              }}
              aria-label="YouTube Music"
              title="YouTube Music"
              className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer shrink-0 active:scale-95 transition ${
                activeView === 'music'
                  ? 'crystal-orb-active text-white'
                  : 'crystal-orb text-white/90'
              }`}
            >
              <Music className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="yttv-open-native-web"
              onClick={() => setNativeWebApp(activeView === 'music' ? 'ytmusic' : 'youtube')}
              aria-label="Open Official YouTube Web App Inside"
              title="Open Official YouTube / YT Music Web App Inside"
              className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center text-white/90 cursor-pointer shrink-0 active:scale-95"
            >
              <Monitor className="w-4 h-4" />
            </button>

            {onOpenSettings && (
              <button
                type="button"
                data-testid="yttv-settings-orb"
                onClick={onOpenSettings}
                aria-label="Open Crystal Theme & Settings"
                title="Crystal Theme & Settings"
                className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0 active:scale-95"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}

            {onBackHome && (
              <button
                type="button"
                data-testid="yttv-home-btn"
                onClick={onBackHome}
                aria-label="Back to S.TV+ Home"
                title="Back to S.TV+ Home"
                className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0"
              >
                <Home className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>
      )}

      {/* Inline Google Sign-In Recovery Banner (immediate visibility + 1-tap New Tab bypass if popup is blocked) */}
      {authError && !account && !youDrawerOpen && !isVideoFullscreen && activeView !== 'radio' && (
        <div
          data-testid="yttv-auth-error-banner"
          className="relative z-20 w-full max-w-[1680px] mx-auto px-3 sm:px-5 pb-1.5"
        >
          <div className="crystal-glass-strong rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 border border-rose-300/70">
            <p className="text-xs font-bold text-[#0F172A] leading-snug flex-1 min-w-[200px]">
              {authError}
            </p>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {authErrorDetails?.kind === 'unauthorized-domain' && (
                <a
                  href="https://www.youtube.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3.5 rounded-xl crystal-orb-active text-amber-950 text-xs font-extrabold inline-flex items-center gap-1.5 no-underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Real YouTube</span>
                </a>
              )}
              {authErrorDetails?.suggestNewTab && authErrorDetails?.kind !== 'unauthorized-domain' && (
                <a
                  href={buildNewTabSignInUrl(undefined, 'yttv')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3.5 rounded-xl crystal-orb-active text-amber-950 text-xs font-extrabold inline-flex items-center gap-1.5 no-underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in New Tab</span>
                </a>
              )}
              <button
                type="button"
                onClick={handleSignInGoogle}
                disabled={authLoading}
                className="h-8 px-3.5 rounded-xl crystal-orb text-[#0F172A] text-xs font-extrabold cursor-pointer"
              >
                Retry Sign-In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setAuthErrorDetails(null);
                }}
                aria-label="Dismiss sign-in message"
                className="w-7 h-7 rounded-full crystal-orb flex items-center justify-center text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Canvas — Full-Width Edge-to-Edge Portrait (2-up) & Horizontal/Landscape (4-up) */}
      <main className="flex-1 w-full max-w-[1680px] mx-auto px-2.5 sm:px-5 landscape:px-5 pt-1 sm:pt-2 pb-28">
        {/* HOME — 100% ROUND 3D CRYSTAL CATEGORY ORBS + UNLIMITED INFINITE SCROLL */}
        {activeView === 'home' && (
          <div className="space-y-3.5">
            {/* 100% ROUND 3D CRYSTAL CATEGORY ORB STRIP (ZERO capsule pills!) */}
            <div className="flex items-start gap-3 overflow-x-auto no-scrollbar px-1 py-1.5">
              {videoSearchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setVideoSearchQuery('');
                    setVideoSearchRawQuery('');
                    setVideoSearchResults(null);
                  }}
                  className="group flex flex-col items-center gap-1 shrink-0 min-w-[54px]"
                  aria-label="Clear search"
                  title="All Videos"
                >
                  <span className="w-11 h-11 rounded-full crystal-orb-active text-amber-950 flex items-center justify-center">
                    <X className="w-4 h-4" />
                  </span>
                  <span className="text-[10.5px] font-extrabold text-amber-950 whitespace-nowrap">
                    All
                  </span>
                </button>
              )}

              {VIDEO_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat && !videoSearchQuery && !selectedSubChannel;
                const isLiveCat = cat === 'Live';
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedSubChannel(null);
                      setSelectedCategory(cat);
                      setVideoSearchResults(null);
                      setVideoSearchQuery('');
                      setVideoSearchRawQuery('');
                    }}
                    className="group flex flex-col items-center gap-1 shrink-0 min-w-[54px]"
                    aria-label={cat}
                    title={cat}
                  >
                    <span
                      className={`w-11 h-11 rounded-full flex items-center justify-center transition-all ${
                        active
                          ? isLiveCat
                            ? 'crystal-live-active text-white scale-105'
                            : 'crystal-orb-active text-white scale-105'
                          : 'crystal-orb text-white group-hover:scale-105'
                      }`}
                    >
                      {renderHomeCategoryIcon(cat)}
                    </span>
                    <span
                      className={`text-[10.5px] font-extrabold leading-tight whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] ${
                        active ? (isLiveCat ? 'text-rose-200' : 'text-amber-200') : 'text-white/85'
                      }`}
                    >
                      {shortHomeCategoryLabel(cat)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* For You — Real Signed-In YouTube Strip (Electron Native WebView Toggle + Web Google Sign-In) */}
            {selectedCategory === 'For You' && !videoSearchQuery && (
              <div
                data-testid="yttv-foryou-real-bar"
                className="crystal-glass rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 border border-white/30"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-500 to-rose-600 text-white flex items-center justify-center shadow-md shrink-0">
                    <Play className="w-4 h-4 fill-current" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-[13px] font-extrabold text-white truncate">
                      {inElectron
                        ? forYouRealYoutube
                          ? 'Real YouTube · Sign-In Active (For You)'
                          : 'Guest Mode Feed (All Categories Playing)'
                        : account
                          ? `Real YouTube Connected · ${account.name}`
                          : 'For You · Sign in for Real YouTube'}
                    </div>
                    <div className="text-[11px] text-white/75 truncate">
                      {inElectron
                        ? 'Sign in directly inside YouTube — your Google session stays saved in persist:yt.'
                        : account
                          ? `${youtubeSubs.length} Subscribed Channels · ${youtubeLiked.length} Liked Videos synced`
                          : 'Guest Mode is playing below — sign in with Google for your real YouTube feed & subscriptions.'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {inElectron ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setForYouRealYoutube(true)}
                        className={`h-8 px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition ${
                          forYouRealYoutube
                            ? 'crystal-orb-active text-amber-950'
                            : 'crystal-orb text-white'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Real YouTube</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setForYouRealYoutube(false)}
                        className={`h-8 px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition ${
                          !forYouRealYoutube
                            ? 'crystal-orb-active text-amber-950'
                            : 'crystal-orb text-white'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Guest Feed</span>
                      </button>
                      {forYouRealYoutube && (
                        <button
                          type="button"
                          onClick={() => setForYouWebviewNonce((n) => n + 1)}
                          aria-label="Reload Real YouTube"
                          className="w-8 h-8 rounded-xl crystal-orb text-white flex items-center justify-center cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  ) : account ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openHub('account')}
                        className="h-8 px-3 rounded-xl crystal-orb-active text-amber-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>My YouTube Library</span>
                      </button>
                      <a
                        href="https://www.youtube.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-3 rounded-xl crystal-orb text-white text-xs font-extrabold inline-flex items-center gap-1.5 no-underline"
                      >
                        <span>youtube.com</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        data-testid="yttv-foryou-google-signin"
                        onClick={handleSignInGoogle}
                        disabled={authLoading}
                        className="h-8 px-3.5 rounded-xl bg-white text-[#1f1f1f] hover:bg-slate-50 border border-white/80 shadow-md text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-65"
                      >
                        {authLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700" />
                        ) : (
                          <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              fill="#4285F4"
                              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.65z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.94H1.3v3.09A12 12 0 0 0 12 24z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.3 14.3a7.18 7.18 0 0 1 0-4.6V6.61H1.3a12 12 0 0 0 0 10.78l4-3.09z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.61l4 3.09c.94-2.83 3.58-4.94 6.7-4.94z"
                            />
                          </svg>
                        )}
                        <span>{authLoading ? 'Signing in…' : 'Sign in with Google'}</span>
                      </button>
                      <a
                        href="https://www.youtube.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-3 rounded-xl crystal-orb text-white text-xs font-extrabold inline-flex items-center gap-1.5 no-underline"
                      >
                        <span>Real YouTube</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Signed-In Real YouTube Subscribed Channels — 100% Round Avatar Orbs */}
            {account && youtubeSubs.length > 0 && !videoSearchQuery && !(inElectron && selectedCategory === 'For You' && forYouRealYoutube) && (
              <div className="flex items-start gap-3 overflow-x-auto no-scrollbar px-1 pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedSubChannel(null)}
                  className="group flex flex-col items-center gap-1 shrink-0 min-w-[52px] cursor-pointer"
                >
                  <span
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-[11px] font-black transition-all ${
                      !selectedSubChannel
                        ? 'crystal-orb-active text-amber-950 scale-105'
                        : 'crystal-orb text-slate-800 group-hover:scale-105'
                    }`}
                  >
                    All
                  </span>
                  <span className="text-[10px] font-extrabold text-white/90 whitespace-nowrap">
                    Subs
                  </span>
                </button>
                {youtubeSubs.map((sub) => {
                  const activeSub = selectedSubChannel?.channelId === sub.channelId;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedSubChannel(activeSub ? null : sub)}
                      className="group flex flex-col items-center gap-1 shrink-0 min-w-[54px] cursor-pointer"
                    >
                      <span
                        className={`w-10 h-10 rounded-full flex items-center justify-center overflow-hidden p-0.5 transition-all ${
                          activeSub
                            ? 'crystal-orb-active scale-105 ring-2 ring-amber-400'
                            : 'crystal-orb group-hover:scale-105'
                        }`}
                      >
                        {sub.thumbnail ? (
                          <img
                            src={sub.thumbnail}
                            alt={sub.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full rounded-full object-cover"
                          />
                        ) : (
                          <span className="w-full h-full rounded-full bg-amber-600 text-white text-xs font-black flex items-center justify-center">
                            {sub.title.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                      </span>
                      <span
                        className={`text-[10px] font-bold max-w-[60px] truncate ${
                          activeSub ? 'text-amber-200' : 'text-white/85'
                        }`}
                      >
                        {sub.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {inElectron && selectedCategory === 'For You' && forYouRealYoutube && !videoSearchQuery ? (
              <div
                data-testid="yttv-foryou-electron-webview"
                className="w-full h-[calc(100dvh-210px)] min-h-[520px] rounded-2xl overflow-hidden border border-white/30 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.65)] bg-[#0f0f0f]"
              >
                {createElement('webview', {
                  key: `foryou_real_yt_${forYouWebviewNonce}`,
                  src: 'https://www.youtube.com',
                  partition: 'persist:yt',
                  useragent: DESKTOP_CHROME_UA,
                  allowpopups: 'true',
                  style: { width: '100%', height: '100%', border: 'none' },
                })}
              </div>
            ) : loadingHome || isSearching ? (
              <div className="grid grid-cols-2 md:grid-cols-3 landscape:grid-cols-4 lg:grid-cols-4 2xl:grid-cols-5 gap-2.5 sm:gap-3.5 landscape:gap-3.5 lg:gap-4">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-[1.1rem] sm:rounded-[1.35rem] p-1.5 sm:p-2 card-3d-hd animate-pulse"
                  >
                    <div className="aspect-video rounded-[0.8rem] sm:rounded-[1rem] bg-white/25" />
                    <div className="pt-2 pb-1 px-1 space-y-1.5">
                      <div className="h-3 bg-white/30 rounded w-11/12" />
                      <div className="h-2.5 bg-white/20 rounded w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : visibleVideos.length === 0 ? (
              <div className="crystal-sheer rounded-3xl py-16 px-6 text-center space-y-3">
                <div className="text-base font-bold text-[#0F172A]">No videos found</div>
                <p className="text-sm text-slate-700">
                  Reload your personalized feed or search any video or live channel.
                </p>
                <div className="flex flex-col items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setVideoSearchQuery('');
                      setVideoSearchRawQuery('');
                      setVideoSearchResults(null);
                      void handleRefreshHome();
                    }}
                    className="w-12 h-12 rounded-full crystal-orb-active text-amber-950 flex items-center justify-center"
                    aria-label="Reload fresh feed"
                  >
                    <RefreshCw className="w-5 h-5" />
                  </button>
                  <span className="text-xs font-extrabold text-amber-950">Reload Feed</span>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 landscape:grid-cols-4 lg:grid-cols-4 2xl:grid-cols-5 gap-2.5 sm:gap-3.5 landscape:gap-3.5 lg:gap-4">
                  {visibleVideos.map((video) => {
                    const prog = watchProgress[video.id];
                    const resumePct =
                      prog && prog.duration > 0 ? (prog.currentTime / prog.duration) * 100 : 0;
                    return (
                      <VideoCard
                        key={video.id}
                        video={video}
                        onSelect={playVideo}
                        onListenAudio={(v) => {
                          playMusicTrack(v, 0);
                          showAppToast('Playing as Background Audio');
                        }}
                        onToggleQueue={handleToggleQueue}
                        inQueue={savedQueueIds.has(video.id)}
                        onNotInterested={handleNotInterested}
                        onBlockChannel={handleBlockChannel}
                        resumePercent={resumePct}
                      />
                    );
                  })}
                </div>

                {/* Seamless Automatic Infinite Scroll Sentinel + 2-up/4-up 3D Card Shimmer (ZERO "Load More" button!) */}
                {canLoadMoreHome && (
                  <div ref={homeScrollSentinelRef} className="pt-3 sm:pt-4 min-h-[24px]" aria-hidden="true">
                    {loadingMoreHome && (
                      <div className="grid grid-cols-2 md:grid-cols-3 landscape:grid-cols-4 lg:grid-cols-4 2xl:grid-cols-5 gap-2.5 sm:gap-3.5 landscape:gap-3.5 lg:gap-4">
                        {Array.from({ length: 4 }).map((_, i) => (
                          <div
                            key={i}
                            className="rounded-[1.15rem] sm:rounded-[1.45rem] p-1.5 sm:p-2 card-3d-hd animate-pulse"
                          >
                            <div className="aspect-video rounded-[0.85rem] sm:rounded-[1.05rem] bg-white/25" />
                            <div className="pt-2 pb-1 px-0.5 flex gap-2">
                              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/30 shrink-0" />
                              <div className="flex-1 space-y-1.5">
                                <div className="h-3 bg-white/30 rounded w-5/6" />
                                <div className="h-2.5 bg-white/20 rounded w-1/2" />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* YT MUSIC & FREE AUDIO HUBS (YT Music · Kuku FM · Spotify · JioSaavn · Gaana · Wynk · Apple Music!) */}
        {activeView === 'music' && (
          <YtMusicView
            tracks={visibleMusicTracks}
            isLoading={loadingMusic || isSearching}
            activeTrack={activeMusicTrack}
            isPlaying={musicPlaying}
            currentTime={musicTime}
            duration={musicDuration}
            volume={prefs.volume}
            repeatTrack={musicRepeat}
            shuffleMode={musicShuffle}
            selectedPlatform={selectedMusicPlatform}
            selectedMood={selectedMood}
            searchQuery={musicSearchQuery}
            onSelectPlatform={(platform) => {
              setSelectedMusicPlatform(platform);
              setSelectedMood('All');
              setMusicSearchQuery('');
              setMusicSearchResults(null);
            }}
            onSelectMood={(mood) => {
              setSelectedMood(mood);
              setMusicSearchQuery('');
              setMusicSearchResults(null);
            }}
            onSearchSongs={(q) => runLiveSearch(q, 'music', false)}
            onSelectTrack={(track) => playMusicTrack(track, 0)}
            onWatchMusicVideo={playVideo}
            onAddToQueue={handleToggleQueue}
            onTogglePlay={toggleMusicPlay}
            onNextTrack={handleNextMusicTrack}
            onPrevTrack={handlePrevMusicTrack}
            onSeek={seekMusic}
            onChangeVolume={(volume) => setPrefs((p) => ({ ...p, volume }))}
            onToggleRepeat={() => setMusicRepeat((v) => !v)}
            onToggleShuffle={() => setMusicShuffle((v) => !v)}
            onClearSearch={() => {
              setMusicSearchQuery('');
              setMusicSearchResults(null);
            }}
            onRefreshMusic={() => void handleRefreshMusic()}
            isRefreshing={refreshingMusic}
            onLoadMoreMusic={() => void handleLoadMoreMusic()}
            loadingMore={loadingMoreMusic}
            hasMore={musicSearchQuery ? musicSearchHasMore : musicHasMore}
          />
        )}

        {/* LIVE INDIAN & GLOBAL FM RADIO STUDIO (UNIFIED VERIFIED CATALOG · INSTANT PLAY · AUDIO-ONLY!) */}
        {activeView === 'radio' && (
          <RadioHubView
            stations={radioStations}
            isLoading={loadingRadio}
            selectedCategory={radioCategory}
            searchQuery={radioSearchQuery}
            activeStation={radioPlayer.activeStation}
            isPlaying={radioPlayer.isPlaying}
            isBuffering={radioPlayer.isBuffering}
            statusMessage={radioPlayer.statusMessage}
            eqPresetId={radioPlayer.eqPresetId}
            volume={prefs.volume}
            favoriteIds={favoriteRadioSet}
            subFilters={radioSubFilters}
            selectedSubFilter={radioSubFilter}
            onSelectSubFilter={setRadioSubFilter}
            onSelectCategory={(cat) => {
              setRadioCategory(cat);
              setRadioSubFilter('All');
              setRadioSearchQuery('');
            }}
            onSearchRadio={(q) => setRadioSearchQuery(q)}
            onClearSearch={() => setRadioSearchQuery('')}
            onPlayStation={handlePlayRadioStation}
            onTogglePlay={radioPlayer.togglePlay}
            onNextStation={handleNextRadioStation}
            onPrevStation={handlePrevRadioStation}
            onToggleFavorite={handleToggleFavoriteRadio}
            onSelectEqPreset={radioPlayer.selectEqPreset}
            onChangeVolume={(volume) => setPrefs((p) => ({ ...p, volume }))}
          />
        )}

        {/* PERSISTENT ZERO-FREEZE MX VIDEO PLAYER (NEVER UNMOUNTS ON PIP, FULLSCREEN, NEXT, OR TAB SWITCH!) */}
        {activeVideo && (
          <MxVideoPlayer
            video={activeVideo}
            relatedVideos={relatedVideos}
            nextVideo={nextUpVideo}
            prevVideo={prevSessionVideo}
            onPlayNext={handlePlayNextVideo}
            onPlayPrev={handlePlayPrevVideo}
            minimized={videoMinimized || activeView !== 'watch'}
            onExpand={handleExpandVideo}
            onClosePlayer={handleCloseVideoPlayer}
            resumeTimeSec={watchProgress[activeVideo.id]?.currentTime ?? 0}
            sponsorBlockEnabled={prefs.sponsorBlock}
            onChangeSponsorBlock={(sponsorBlock) => setPrefs((p) => ({ ...p, sponsorBlock }))}
            onProgressSave={handleSaveProgress}
            onFullscreenChange={setIsVideoFullscreen}
            onSelectVideo={playVideo}
            onListenAudio={(v, startSec = 0) => {
              playMusicTrack(v, startSec);
              showAppToast('Playing as Background Audio');
            }}
            onToggleQueue={handleToggleQueue}
            inQueue={savedQueueIds.has(activeVideo.id)}
            onNotInterested={handleNotInterested}
            onBlockChannel={handleBlockChannel}
            onBack={handleMinimizeVideo}
            onMinimize={handleMinimizeVideo}
            playbackSpeed={prefs.playbackSpeed}
            onChangePlaybackSpeed={(speed) => setPrefs((p) => ({ ...p, playbackSpeed: speed }))}
            brightness={prefs.brightness}
            onChangeBrightness={(brightness) => setPrefs((p) => ({ ...p, brightness }))}
            volume={prefs.volume}
            onChangeVolume={(volume) => setPrefs((p) => ({ ...p, volume }))}
            aspectMode={prefs.aspectMode}
            onChangeAspectMode={(aspectMode) => setPrefs((p) => ({ ...p, aspectMode }))}
            preferredQuality={prefs.preferredQuality}
            autoplayNext={prefs.autoplayNext}
            onChangeAutoplayNext={(autoplayNext) => setPrefs((p) => ({ ...p, autoplayNext }))}
            backgroundAudioEnabled={prefs.backgroundAudio}
            onLoadMoreRelated={() => void handleLoadMoreRelated()}
            loadingMoreRelated={loadingMoreRelated}
          />
        )}
      </main>

      {/* Subtle Floating Crystal Toast */}
      {appToast && !isVideoFullscreen && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full crystal-glass-strong text-xs font-bold text-[#0F172A] pointer-events-none shadow-md">
          {appToast}
        </div>
      )}

      {/* Floating Compact Circular Music Bubble — Stationary (ZERO spinning!) */}
      {activeMusicTrack && activeView !== 'music' && !isVideoFullscreen && (
        <div
          className={`fixed right-4 z-40 flex items-center gap-2 transition-all duration-300 ${
            navVisible ? 'bottom-24' : 'bottom-5'
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveView('music')}
            className="w-12 h-12 rounded-full crystal-orb-active p-1 flex items-center justify-center shadow-md"
            title={`${activeMusicTrack.title} · Open Music`}
            aria-label="Open now playing music"
          >
            <img
              src={activeMusicTrack.thumbnail}
              alt={activeMusicTrack.title}
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover"
            />
          </button>
          <button
            type="button"
            onClick={toggleMusicPlay}
            className="w-10 h-10 rounded-full crystal-orb text-[#0F172A] flex items-center justify-center"
            aria-label={musicPlaying ? 'Pause music' : 'Play music'}
          >
            {musicPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={handleNextMusicTrack}
            className="w-10 h-10 rounded-full crystal-orb text-[#0F172A] flex items-center justify-center"
            aria-label="Next song"
          >
            <SkipForward className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={stopMusicStream}
            className="w-9 h-9 rounded-full crystal-orb text-slate-600 flex items-center justify-center"
            aria-label="Stop music"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Floating Compact Circular Live Radio Bubble — Stationary (plays smoothly in background!) */}
      {radioPlayer.activeStation &&
        (radioPlayer.isPlaying || radioPlayer.isBuffering) &&
        activeView !== 'radio' &&
        !activeMusicTrack &&
        !isVideoFullscreen && (
          <div
            className={`fixed right-4 z-40 flex items-center gap-2 transition-all duration-300 ${
              navVisible ? 'bottom-24' : 'bottom-5'
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveView('radio')}
              className="w-12 h-12 rounded-full crystal-orb-active text-amber-950 flex items-center justify-center shadow-md"
              title={`${radioPlayer.activeStation.name} · Open Live Radio`}
              aria-label="Open live radio"
            >
              <Radio className="w-5 h-5 text-rose-600 animate-pulse" />
            </button>
            <button
              type="button"
              onClick={radioPlayer.togglePlay}
              className="w-10 h-10 rounded-full crystal-orb text-[#0F172A] flex items-center justify-center"
              aria-label={radioPlayer.isPlaying ? 'Pause radio' : 'Play radio'}
            >
              {radioPlayer.isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={handleNextRadioStation}
              className="w-10 h-10 rounded-full crystal-orb text-[#0F172A] flex items-center justify-center"
              aria-label="Next radio station"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={radioPlayer.stop}
              className="w-9 h-9 rounded-full crystal-orb text-slate-600 flex items-center justify-center"
              aria-label="Stop radio"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

      {/* FLUSH BOTTOM ULTRA-POLISHED 3D CRYSTAL DOCK + TRANSLUCENT SEARCH BAR */}
      {!isVideoFullscreen && !(activeView === 'watch' && !videoMinimized) && (
        <nav
          data-testid="yttv-bottom-crystal-dock"
          className="fixed bottom-1.5 sm:bottom-2 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-16px)] transition-all duration-300"
          aria-label="YouTube Crystal Dock"
        >
          <div className="yt-flush-dock rounded-full px-2 sm:px-2.5 py-1.5 flex items-center gap-1.5 sm:gap-2">
            {/* 1. Home (YouTube) */}
            <button
              type="button"
              onClick={() => {
                if (activeVideo && activeView === 'watch') setVideoMinimized(true);
                if (activeView === 'home' && videoSearchQuery) {
                  setVideoSearchQuery('');
                  setVideoSearchRawQuery('');
                  setVideoSearchResults(null);
                }
                if (selectedCategory === 'Live') setSelectedCategory('For You');
                setActiveView('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-label="Home"
              title="Home · YouTube"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center cursor-pointer shrink-0 ${
                activeView === 'home' || activeView === 'watch'
                  ? 'crystal-orb-active text-white'
                  : 'crystal-orb text-white/90'
              }`}
            >
              <Home className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
            </button>

            {/* 2. YT Music */}
            <button
              type="button"
              onClick={() => {
                if (activeVideo && activeView === 'watch') setVideoMinimized(true);
                setActiveView('music');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-label="YT Music"
              title="YT Music · Kuku FM · Spotify · JioSaavn · Gaana"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center cursor-pointer shrink-0 ${
                activeView === 'music'
                  ? 'crystal-orb-active text-white'
                  : 'crystal-orb text-white/90'
              }`}
            >
              <Music className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
            </button>

            {/* 3. Live Radio FM */}
            <button
              type="button"
              onClick={() => {
                if (activeVideo && activeView === 'watch') setVideoMinimized(true);
                setActiveView('radio');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-label="Radio FM"
              title="Live Indian & Global Radio FM"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center cursor-pointer shrink-0 ${
                activeView === 'radio'
                  ? 'crystal-orb-active text-white'
                  : 'crystal-orb text-white/90'
              }`}
            >
              <Radio
                className={`w-[18px] h-[18px] sm:w-5 sm:h-5 ${
                  radioPlayer.isPlaying ? 'text-rose-400' : ''
                }`}
              />
            </button>

            {/* 4. Translucent Pure Clear Crystal Search Bar Pill */}
            <button
              type="button"
              data-testid="yttv-dock-search-bar"
              onClick={handleOpenSearch}
              aria-label="Search YouTube, Music & Radio"
              title="Search YouTube, Music & Radio"
              className={`h-10 sm:h-11 px-3.5 sm:px-4 rounded-full flex items-center gap-2 cursor-pointer transition-all shrink-0 ${
                searchOpen
                  ? 'polish-3d-pill-active text-white'
                  : 'polish-3d-pill text-white/95'
              }`}
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="text-xs font-extrabold tracking-wide whitespace-nowrap max-w-[110px] sm:max-w-[190px] truncate">
                {videoSearchQuery || musicSearchQuery || radioSearchQuery || 'Search YouTube…'}
              </span>
            </button>

            {/* 5. Refresh */}
            <button
              type="button"
              onClick={() => {
                if (activeView === 'music') {
                  void handleRefreshMusic();
                } else if (activeView === 'radio') {
                  setRadioSubFilter('All');
                  showAppToast('Verified Radio stations ready');
                } else {
                  if (activeVideo && activeView === 'watch') setVideoMinimized(true);
                  setActiveView('home');
                  void handleRefreshHome();
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              disabled={
                activeView === 'music'
                  ? loadingMusic || refreshingMusic
                  : activeView === 'radio'
                    ? loadingRadio
                    : loadingHome || refreshingHome
              }
              aria-label="Refresh feed"
              title="Refresh fresh content"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-60 ${
                (activeView === 'music' ? refreshingMusic : activeView === 'radio' ? loadingRadio : refreshingHome)
                  ? 'crystal-orb-active text-white'
                  : 'crystal-orb text-white/90'
              }`}
            >
              <RefreshCw
                className={`w-[18px] h-[18px] sm:w-5 sm:h-5 ${
                  (activeView === 'music' ? refreshingMusic : activeView === 'radio' ? loadingRadio : refreshingHome)
                    ? 'animate-spin'
                    : ''
                }`}
              />
            </button>

            {/* 6. You & Account (U / Google Avatar) */}
            <button
              type="button"
              onClick={() => openHub('account')}
              aria-label="You and Settings"
              title="Google Account, Queue & Settings"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center font-display font-extrabold text-sm overflow-hidden cursor-pointer shrink-0 ${
                youDrawerOpen ? 'crystal-orb-active text-white' : 'crystal-orb text-white'
              }`}
            >
              {renderUserAvatarContent('w-7 h-7 sm:w-8 sm:h-8')}
            </button>
          </div>
        </nav>
      )}

      {/* Bottom Translucent Search Sheet with Hindi+English Voice Search & Live Only Toggle */}
      <BottomSearchSheet
        open={searchOpen}
        query={searchInput}
        targetMode={searchTargetMode}
        liveFilter={searchLiveOnly}
        recentSearches={recentSearches}
        isSearching={isSearching}
        onChangeQuery={setSearchInput}
        onChangeTargetMode={setSearchTargetMode}
        onToggleLiveFilter={() => setSearchLiveOnly((v) => !v)}
        onSubmit={runLiveSearch}
        onClearHistory={() => setRecentSearches([])}
        onClose={() => setSearchOpen(false)}
      />

      {/* Clean Crystal Glass U Control Hub with Real Google Sign-In, Cloud Sync, Queue, My Algorithm, History & Install App */}
      <YouSettingsDrawer
        open={youDrawerOpen}
        initialTab={youDrawerTab}
        onClose={() => setYouDrawerOpen(false)}
        account={account}
        googleAccessToken={googleAccessToken}
        youtubeSubs={youtubeSubs}
        youtubeLiked={youtubeLiked}
        loadingYtLibrary={loadingYtLibrary}
        onSelectYouTubeChannel={(channelTitle) => {
          setYouDrawerOpen(false);
          void runLiveSearch(channelTitle, 'video', false);
        }}
        authLoading={authLoading}
        authError={authError}
        suggestNewTabSignIn={Boolean(authErrorDetails?.suggestNewTab)}
        cloudSyncing={cloudSyncing}
        onSignInGoogle={handleSignInGoogle}
        onSignOutGoogle={() => void handleSignOutGoogle()}
        prefs={prefs}
        onChangePrefs={setPrefs}
        onResetPrefs={() => setPrefs(DEFAULT_PREFS)}
        watchHistory={watchHistory}
        watchProgress={watchProgress}
        onSelectHistoryVideo={playVideo}
        onClearHistory={() => {
          setWatchHistory([]);
          setWatchProgress({});
          const uid = cloudReadyUidRef.current;
          if (uid) {
            clearHistoryInCloud(uid).catch((err) => console.error('Clear history sync failed:', err));
          }
        }}
        interestProfile={interestProfile}
        onTogglePinnedTopic={handleTogglePinnedTopic}
        onAddCustomTopic={handleAddCustomTopic}
        onUnblockChannel={(ch) =>
          setInterestProfile((prev) => ({
            ...prev,
            blockedChannels: prev.blockedChannels.filter((c) => c !== ch),
          }))
        }
        onResetAlgorithm={() => setInterestProfile(DEFAULT_INTEREST_PROFILE)}
        savedQueue={savedQueue}
        onPlayQueueItem={handlePlayQueueItem}
        onRemoveQueueItem={(id) => {
          setSavedQueue((prev) => prev.filter((item) => item.id !== id));
          const uid = cloudReadyUidRef.current;
          if (uid) {
            removeQueueItemFromCloud(uid, id).catch((err) =>
              console.error('Remove queue sync failed:', err)
            );
          }
        }}
        onClearQueue={() => {
          setSavedQueue([]);
          const uid = cloudReadyUidRef.current;
          if (uid) {
            clearQueueInCloud(uid).catch((err) => console.error('Clear queue sync failed:', err));
          }
        }}
      />
    </div>
  );
}
