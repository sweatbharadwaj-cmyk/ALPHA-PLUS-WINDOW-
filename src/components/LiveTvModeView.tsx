import React, { useEffect, useMemo, useState } from 'react';
import {
  Baby,
  Check,
  Clock,
  Compass,
  Cpu,
  DownloadCloud,
  Film,
  Flame,
  Globe2,
  Grid2x2,
  Heart,
  KeyRound,
  Layers,
  LayoutGrid,
  Link2,
  Lock,
  Music,
  Newspaper,
  Palette,
  Play,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
  Tv,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  AppMode,
  STV_CHANNELS,
  TvChannel,
} from '../data/stvCatalog';
import { LiveStreamPlayer } from './LiveStreamPlayer';
import { IptvChannelWheel3D } from './IptvChannelWheel3D';
import { WindowsMouseScrollRow } from './WindowsMouseScrollRow';
import { CrystalRoundPill } from './CrystalOrbButton';
import { CosmicStarfield } from './CosmicStarfield';
import { LuxuryMenuCommandIcon, MEDALLION_ASSETS } from './BrandMarks';
import { CrystalStarGlints } from './CrystalStarGlints';
import {
  IMPLAYER_BUFFERS,
  IMPLAYER_DECODERS,
  IMPLAYER_RATIOS,
  IMPLAYER_STREAM_FORMATS,
  IMPLAYER_USER_AGENTS,
  ImPlayerDecoderId,
  IptvBrowseOrientation,
  IptvBrowseSection,
  IptvCategoryGroup,
  OrderedIptvCategory,
  XtreamAccount,
  computeIptvCatalogStats,
  cyclePreset,
  extractOrderedCategories,
  extractXtreamFromPastedUrl,
  filterIptvChannels,
  getXtreamHlsFallbackUrl,
  hasAnyIptvCatalog,
  mergeIptvBrowseChannels,
  parseIptvM3uText,
  pushRecentChannel,
  stepWheelIndex,
  validateXtreamCredentials,
} from '../utils/iptvLogic';
import { getNativeWindowsBridge } from '../utils/windowsNativeBridge';
import {
  CRYSTAL_THEME_FAMILIES,
  CRYSTAL_THEMES_500,
  CrystalTheme500,
  CrystalThemeFamily,
  DEFAULT_CRYSTAL_THEME_500,
  filterCrystalThemes500,
} from '../utils/themeCatalog';
import {
  XtreamPortalMeta,
  loadIptvChannelsFromIdb,
  loadXtreamMetaFromIdb,
  loadXtreamSnapshotFromIdb,
  saveIptvChannelsToIdb,
  saveXtreamMetaToIdb,
  saveXtreamSnapshotToIdb,
} from '../utils/iptvIndexedDb';

interface LiveTvModeViewProps {
  mode: AppMode;
  portrait: boolean;
  accent: string;
  decoder: string;
  aspectRatio: string;
  activeTheme?: CrystalTheme500;
  topWidgetsNode?: React.ReactNode;
  onSelectAppTheme?: (themeId: string) => void;
  parentalLocked?: boolean;
  parentalPin?: string;
  onUpdateParental?: (locked: boolean, newPin?: string) => void;
  onCycleAspect: () => void;
  onBackHome: () => void;
  onOpenRadio: () => void;
  onOpenSettings: () => void;
  autoOpenSearchSignal?: number;
  onToast: (msg: string) => void;
}

interface XtreamSeasonPayload {
  seasonNumber: number;
  episodes: {
    id: string;
    episodeNum: number;
    title: string;
    streamUrl: string;
  }[];
}

type SettingsHubTab = 'categories' | 'library' | 'id' | 'parental' | 'themes';

const XTREAM_STORAGE_KEY = 'stv_iptv_xtream_accounts_v1';
const CUSTOM_CH_STORAGE_KEY = 'stv_iptv_custom_channels_v1';
const FAV_STORAGE_KEY = 'stv_iptv_favorites_v1';
const RECENT_STORAGE_KEY = 'stv_iptv_recents_v1';

const ACCENT_PALETTE = ['#f472b6', '#c084fc', '#fb7185', '#38bdf8', '#fde047', '#34d399'];

function safeLoadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function renderCategoryOrbIcon(id: string) {
  if (id.includes('adult')) return <ShieldAlert className="w-4 h-4" />;
  if (id.includes('entertainment')) return <Sparkles className="w-4 h-4" />;
  if (id.includes('movies')) return <Film className="w-4 h-4" />;
  if (id.includes('sports')) return <Trophy className="w-4 h-4" />;
  if (id.includes('news')) return <Newspaper className="w-4 h-4" />;
  if (id.includes('kids')) return <Baby className="w-4 h-4" />;
  if (id.includes('doc')) return <Compass className="w-4 h-4" />;
  if (id.includes('music')) return <Music className="w-4 h-4" />;
  if (id.includes('bhakti')) return <Flame className="w-4 h-4" />;
  if (id.includes('english') || id.includes('international')) return <Globe2 className="w-4 h-4" />;
  return <Tv className="w-4 h-4" />;
}

const GROUP_LABELS: Record<IptvCategoryGroup, string> = {
  india: 'India (4K · Hindi · Pak Ent)',
  english: 'English Channels',
  regional: 'Indian Regional (Bhojpuri · Haryanvi · Punjabi…)',
  bhakti: 'Bhakti & Devotional',
  other: 'International',
  adult: 'Adult (18+ Restricted)',
};

const GROUP_ORDER: IptvCategoryGroup[] = [
  'india',
  'english',
  'regional',
  'bhakti',
  'other',
  'adult',
];

/** Unified Glossy 3D Liquid-Crystal Round Orb Button (Exact Menu & Home Crystal Polish) */
const CrystalHeaderOrb: React.FC<{
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  theme: CrystalTheme500;
  onClick: () => void;
  ariaLabel: string;
  testId?: string;
  badgeDot?: boolean;
}> = ({ label, icon, active = false, onClick, ariaLabel, testId, badgeDot = false }) => (
  <button
    type="button"
    data-testid={testId}
    onClick={onClick}
    aria-label={ariaLabel}
    aria-pressed={active}
    style={
      active
        ? {
            borderColor: '#fef08a',
            boxShadow:
              '0 12px 26px -6px rgba(0,0,0,0.60), 0 0 22px -2px rgba(253,224,71,0.68), inset 0 2px 3px rgba(255,255,255,1), inset 0 -2.5px 6px rgba(254,240,138,0.52)',
          }
        : undefined
    }
    className={`crystal-orb relative shrink-0 w-[56px] h-[56px] sm:w-[64px] sm:h-[64px] rounded-full flex flex-col items-center justify-center gap-0.5 pt-1 pb-1 cursor-pointer focus-visible:outline-none select-none active:scale-95 transition-transform duration-150 hover:scale-[1.06] ${
      active ? 'scale-[1.06]' : ''
    }`}
  >
    <CrystalStarGlints variant="mini" accent="#ffffff" accent2="#fde68a" />

    {/* Vibrant centered icon / medallion */}
    <span className="relative z-10 flex items-center justify-center drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
      {icon}
    </span>

    {/* Crisp bold white label tucked inside the lower arc */}
    <span
      className="relative z-10 text-[9px] sm:text-[9.5px] font-extrabold tracking-wide leading-none text-white whitespace-nowrap"
      style={{ textShadow: '0 1.5px 6px rgba(0,0,0,0.92)' }}
    >
      {label}
    </span>

    {badgeDot && (
      <span
        aria-hidden="true"
        className="absolute top-1.5 right-1.5 z-20 w-2.5 h-2.5 rounded-full bg-amber-300 border border-white shadow-[0_0_8px_rgba(255,255,255,0.95)]"
      />
    )}
  </button>
);

export const LiveTvModeView: React.FC<LiveTvModeViewProps> = ({
  mode,
  portrait,
  accent,
  activeTheme: rawActiveTheme = DEFAULT_CRYSTAL_THEME_500,
  topWidgetsNode,
  onSelectAppTheme,
  parentalLocked = true,
  parentalPin = '1234',
  onUpdateParental,
  onBackHome,
  onOpenRadio,
  onOpenSettings,
  autoOpenSearchSignal = 0,
  onToast,
}) => {
  const activeTheme = useMemo<CrystalTheme500>(() => {
    if (mode !== 'STV') return rawActiveTheme;
    const isDefaultTheme = rawActiveTheme.id === DEFAULT_CRYSTAL_THEME_500.id;
    if (!isDefaultTheme) return rawActiveTheme;
    return {
      ...rawActiveTheme,
      name: 'S.TV Golden Crystal',
      background:
        'radial-gradient(ellipse at 18% 12%, rgba(251,191,36,0.34) 0%, transparent 46%), radial-gradient(ellipse at 82% 18%, rgba(245,158,11,0.28) 0%, transparent 48%), radial-gradient(ellipse at 50% 90%, rgba(217,119,6,0.26) 0%, transparent 55%), linear-gradient(145deg, #2d1404 0%, #582806 38%, #3c183c 78%, #1e0b2b 100%)',
      accent: '#FBBF24',
      accentSecondary: '#FDE047',
      accentGlow: 'rgba(251,191,36,0.52)',
      orbIdle: 'linear-gradient(145deg, rgba(251,191,36,0.26) 0%, rgba(217,119,6,0.20) 100%)',
      orbActive: 'linear-gradient(145deg, rgba(251,191,36,0.58) 0%, rgba(245,158,11,0.44) 100%)',
      panelBg: 'linear-gradient(155deg, rgba(64,28,6,0.72) 0%, rgba(44,18,40,0.76) 100%)',
      panelBorder: 'rgba(253,224,71,0.58)',
    };
  }, [mode, rawActiveTheme]);
  const [browseOrientation, setBrowseOrientation] = useState<IptvBrowseOrientation>('vertical');
  // Restore exact 2-Row Constant Vertical 3D Crystal Drum as primary browse view (with optional Pro Guide poster/sidebar)
  const [browseViewMode, setBrowseViewMode] = useState<'vertical3d' | 'proguide'>('vertical3d');
  const [showWheelOverlay, setShowWheelOverlay] = useState(false);
  const [section, setSection] = useState<IptvBrowseSection>('LIVE');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [sidebarCatQuery, setSidebarCatQuery] = useState('');

  useEffect(() => {
    if (autoOpenSearchSignal > 0) {
      setSearchOpen(true);
      setSettingsHubOpen(false);
    }
  }, [autoOpenSearchSignal]);

  // Unified Pro Settings Hub (Categories · Library · IPTV ID · Parental · 500 Themes)
  const [settingsHubOpen, setSettingsHubOpen] = useState(false);
  const [settingsHubTab, setSettingsHubTab] = useState<SettingsHubTab>('categories');

  // Player presets (Stretch + HW+ + Instant-Zap default)
  const [imRatio, setImRatio] = useState<string>(IMPLAYER_RATIOS[0]);
  const [imDecoder, setImDecoder] = useState<ImPlayerDecoderId>('HW+');
  const [imBufferMode, setImBufferMode] = useState<string>(IMPLAYER_BUFFERS[0]);
  const [imStreamFormat, setImStreamFormat] = useState<string>(IMPLAYER_STREAM_FORMATS[0]);
  const [imUserAgent, setImUserAgent] = useState<string>(IMPLAYER_USER_AGENTS[0]);

  // 500 Crystal Themes Picker State
  const [themeFamily, setThemeFamily] = useState<CrystalThemeFamily | 'ALL'>('ALL');
  const [themeSearch, setThemeSearch] = useState('');
  const [themePageLimit, setThemePageLimit] = useState(60);

  // Parental Control PIN Form State
  const [pinInput, setPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  // Saved Favorites, Recents, Xtream Accounts & Real Imported IPTV Channels (zero fake defaults)
  const [favorites, setFavorites] = useState<string[]>(() =>
    safeLoadJson<string[]>(FAV_STORAGE_KEY, [])
  );
  const [recents, setRecents] = useState<string[]>(() =>
    safeLoadJson<string[]>(RECENT_STORAGE_KEY, [])
  );
  const [xtreamAccounts, setXtreamAccounts] = useState<XtreamAccount[]>(() =>
    safeLoadJson<XtreamAccount[]>(XTREAM_STORAGE_KEY, [])
  );
  const [customChannels, setCustomChannels] = useState<TvChannel[]>(() =>
    safeLoadJson<TvChannel[]>(CUSTOM_CH_STORAGE_KEY, [])
  );
  const [xtreamMeta, setXtreamMeta] = useState<XtreamPortalMeta | null>(null);
  const [xtreamQueryItems, setXtreamQueryItems] = useState<TvChannel[]>([]);
  const [xtreamQueryTotal, setXtreamQueryTotal] = useState<number>(0);
  const [xtreamQueryHasMore, setXtreamQueryHasMore] = useState<boolean>(false);
  const [xtreamQueryLoading, setXtreamQueryLoading] = useState<boolean>(false);
  const [idbHydrated, setIdbHydrated] = useState<boolean>(false);
  const autoReconnectDoneRef = React.useRef<boolean>(false);

  // Xtream Codes + M3U Login state (inside Settings Hub -> IPTV ID tab)
  const [loginTab, setLoginTab] = useState<'xtream' | 'm3u'>('xtream');
  const [xtName, setXtName] = useState('');
  const [xtServer, setXtServer] = useState('');
  const [xtUser, setXtUser] = useState('');
  const [xtPass, setXtPass] = useState('');
  const [xtFormat, setXtFormat] = useState<'m3u8' | 'ts'>('m3u8');
  const [m3uInput, setM3uInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  // Xtream Series Episode Picker state
  const [seriesModal, setSeriesModal] = useState<{
    channel: TvChannel;
    loading: boolean;
    error: string | null;
    seasons: XtreamSeasonPayload[];
    activeSeason: number;
  } | null>(null);

  // Hydrate full unchopped 14K+ custom channels + Xtream 100K+ portal metadata & hot snapshot from IndexedDB on mount
  useEffect(() => {
    let active = true;
    Promise.all([
      loadIptvChannelsFromIdb(),
      loadXtreamMetaFromIdb(),
      loadXtreamSnapshotFromIdb(),
    ])
      .then(([storedChs, storedMeta, storedSnap]) => {
        if (!active) return;
        if (storedChs.length > 0) {
          setCustomChannels((prev) => (storedChs.length >= prev.length ? storedChs : prev));
        }
        if (storedMeta) {
          setXtreamMeta(storedMeta);
          if (
            storedSnap &&
            storedSnap.catalogKey === storedMeta.catalogKey &&
            storedSnap.items.length > 0
          ) {
            setXtreamQueryItems(storedSnap.items);
            setXtreamQueryTotal(storedSnap.total || storedMeta.totals.live);
            setXtreamQueryHasMore(
              (storedSnap.total || storedMeta.totals.live) > storedSnap.items.length
            );
          }
        }
        setIdbHydrated(true);
      })
      .catch(() => {
        if (active) setIdbHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // ignore quota
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(recents));
    } catch {
      // ignore quota
    }
  }, [recents]);

  useEffect(() => {
    try {
      localStorage.setItem(XTREAM_STORAGE_KEY, JSON.stringify(xtreamAccounts));
    } catch {
      // ignore quota
    }
  }, [xtreamAccounts]);

  // Fast chunked non-blocking IndexedDB persistence (stores all 14K+ channels with zero UI stutter!)
  useEffect(() => {
    if (!idbHydrated) return;
    void saveIptvChannelsToIdb(customChannels);
    // Only mirror small fallback lists to localStorage so 14,000-channel JSON.stringify NEVER blocks main thread
    if (customChannels.length <= 200) {
      try {
        localStorage.setItem(CUSTOM_CH_STORAGE_KEY, JSON.stringify(customChannels));
      } catch {
        // IndexedDB holds the complete catalog
      }
    }
  }, [customChannels, idbHydrated]);

  useEffect(() => {
    if (!idbHydrated) return;
    void saveXtreamMetaToIdb(xtreamMeta);
  }, [xtreamMeta, idbHydrated]);

  useEffect(() => {
    setCategoryFilter('ALL');
  }, [section, parentalLocked]);

  useEffect(() => {
    setThemePageLimit(60);
  }, [themeFamily, themeSearch]);

  // Real GitHub S.SmartTV Catalog State (1,323+ verified real channels + Live India/Pakistan Hindi Sync)
  const [githubTvChannels, setGithubTvChannels] = useState<TvChannel[]>([]);
  const [githubTvLoading, setGithubTvLoading] = useState(false);
  const [githubTvSyncing, setGithubTvSyncing] = useState(false);
  const [githubTvMeta, setGithubTvMeta] = useState<{
    total: number;
    liveSyncedCount: number;
    source: string;
  }>({ total: 0, liveSyncedCount: 0, source: '' });

  const mapServerTvChannels = (
    rawList: Array<{
      id: string;
      number?: number;
      name: string;
      language?: string;
      category?: string;
      logo?: string;
      streamUrl: string;
      nowPlaying?: string;
      isHd?: boolean;
    }>,
    source: 'S.TV' | 'JioTV' | 'IPTV'
  ): TvChannel[] =>
    rawList.map((ch, idx) => ({
      id: ch.id || `${source.toLowerCase()}_${idx + 1}`,
      number: ch.number || idx + 1,
      name: ch.name || `Channel ${idx + 1}`,
      language: ch.language || 'Hindi',
      category: ch.category || 'Entertainment',
      source,
      hd: ch.isHd ?? true,
      nowPlaying: ch.nowPlaying || `${ch.name} • Live Stream`,
      nextUp: 'Live Broadcast',
      progress: 48,
      accent: ACCENT_PALETTE[idx % ACCENT_PALETTE.length],
      streamUrl: ch.streamUrl,
      fallbackUrl: ch.streamUrl,
      logoUrl: ch.logo || undefined,
      mediaKind: 'live',
    }));

  const loadGithubTvCatalog = async (forceRefresh = false) => {
    if (forceRefresh) {
      setGithubTvSyncing(true);
    } else {
      setGithubTvLoading(true);
    }
    try {
      const url = forceRefresh
        ? '/api/github-tv/channels?refresh=1'
        : '/api/github-tv/channels?quick=1';
      const res = await fetch(url);
      const data = (await res.json()) as {
        ok?: boolean;
        total?: number;
        liveSyncedCount?: number;
        source?: string;
        channels?: Array<{
          id: string;
          number?: number;
          name: string;
          language?: string;
          category?: string;
          logo?: string;
          streamUrl: string;
          nowPlaying?: string;
        }>;
      };
      if (res.ok && Array.isArray(data.channels) && data.channels.length > 0) {
        const mapped = mapServerTvChannels(data.channels, 'S.TV');
        setGithubTvChannels(mapped);
        setGithubTvMeta({
          total: mapped.length,
          liveSyncedCount: data.liveSyncedCount || 0,
          source: data.source || 'github-bundled',
        });
        if (forceRefresh) {
          onToast(`Synced ${mapped.length.toLocaleString()} live GitHub channels (India & Pakistan Hindi)`);
        }
      }
    } catch {
      if (forceRefresh) {
        onToast('Could not reach GitHub sync right now — using verified local pack');
      }
    } finally {
      setGithubTvLoading(false);
      setGithubTvSyncing(false);
    }
  };

  useEffect(() => {
    if (mode === 'STV' && githubTvChannels.length === 0) {
      void loadGithubTvCatalog(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handleLoadGithubPackIntoIptv = async () => {
    setIsConnecting(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/github-tv/channels?quick=1');
      const data = (await res.json()) as {
        channels?: Array<{
          id: string;
          number?: number;
          name: string;
          language?: string;
          category?: string;
          logo?: string;
          streamUrl: string;
          nowPlaying?: string;
        }>;
      };
      if (res.ok && Array.isArray(data.channels) && data.channels.length > 0) {
        const mapped = mapServerTvChannels(data.channels, 'IPTV');
        setCustomChannels(mapped);
        setActiveChannelId(mapped[0].id);
        setSection('LIVE');
        setCategoryFilter('ALL');
        setSettingsHubOpen(false);
        setBrowseOrientation('vertical');
        onToast(`Loaded ${mapped.length.toLocaleString()} real GitHub Free-to-Air channels into IPTV`);
      } else {
        setLoginError('Could not load GitHub TV pack right now.');
      }
    } catch {
      setLoginError('Network error loading GitHub TV pack.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleLocalM3uFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLoginError(null);
    try {
      const text = await file.text();
      const parsed = parseIptvM3uText(text, '');
      if (parsed.length === 0) {
        setLoginError(`No valid http(s) stream links found in ${file.name}`);
        return;
      }
      setCustomChannels((prev) => [...parsed, ...prev]);
      setActiveChannelId(parsed[0].id);
      setSettingsHubOpen(false);
      setSection('LIVE');
      setBrowseOrientation('vertical');
      onToast(`Loaded ${parsed.length} channels from ${file.name}`);
    } catch {
      setLoginError(`Unable to read ${file.name}`);
    }
  };

  // Real catalogs ONLY:
  // - STV: 1,323+ Real Verified GitHub Channels (+ live India & Pakistan Hindi sync)
  // - IPTV: User's Xtream Codes, M3U URL/file, or 1-click GitHub Free TV pack
  const baseChannels = useMemo<TvChannel[]>(() => {
    if (mode === 'STV') {
      return [...customChannels, ...(githubTvChannels.length > 0 ? githubTvChannels : STV_CHANNELS)];
    }
    return customChannels;
  }, [mode, customChannels, githubTvChannels]);

  // Live catalog counts (Total, Live TV, Movies, Series, Adult)
  const catalogStats = useMemo(
    () => computeIptvCatalogStats(baseChannels, parentalLocked),
    [baseChannels, parentalLocked]
  );

  const sectionChannelsWithoutCat = useMemo(
    () =>
      filterIptvChannels({
        allChannels: baseChannels,
        section,
        query: '',
        favorites,
        recents,
        parentalLocked,
      }),
    [baseChannels, section, favorites, recents, parentalLocked]
  );

  const orderedCategories = useMemo<OrderedIptvCategory[]>(
    () => extractOrderedCategories(sectionChannelsWithoutCat),
    [sectionChannelsWithoutCat]
  );

  const groupedCategories = useMemo(() => {
    const map = new Map<IptvCategoryGroup, OrderedIptvCategory[]>();
    for (const grp of GROUP_ORDER) map.set(grp, []);
    for (const cat of orderedCategories) {
      map.get(cat.group)?.push(cat);
    }
    return map;
  }, [orderedCategories]);

  // Server-backed 100K+ Xtream Mode active whenever IPTV mode has a connected Xtream portal on LIVE / MOVIES / SERIES
  const isXtreamServerBrowse =
    mode === 'IPTV' &&
    Boolean(xtreamMeta) &&
    (section === 'LIVE' || section === 'MOVIES' || section === 'SERIES');

  const activeXtreamAccount = useMemo(
    () =>
      (xtreamMeta && xtreamAccounts.find((a) => a.id === xtreamMeta.accountId)) ||
      xtreamAccounts[0] ||
      null,
    [xtreamAccounts, xtreamMeta]
  );

  // Map server Xtream API items into TvChannel objects (preserving exact rating, container, categoryId)
  const mapXtreamServerItems = React.useCallback(
    (
      items: Array<{
        id: string;
        seriesId?: string;
        number: number;
        name: string;
        categoryId?: string;
        category: string;
        logoUrl?: string;
        streamUrl: string;
        fallbackUrl?: string;
        rating?: string;
        container?: string;
      }>,
      fallbackCat: string,
      mediaKind: 'live' | 'movie' | 'series',
      accountId: string,
      accountName: string
    ): TvChannel[] =>
      items.map((item, idx) => ({
        id: `${item.id}_${accountId}`,
        number: item.number || idx + 1,
        name: item.name,
        language: 'IPTV',
        category: item.category || fallbackCat,
        categoryId: item.categoryId,
        source: 'IPTV',
        hd: /4k|uhd|fhd|hd|1080/i.test(item.name),
        nowPlaying: `${accountName} · ${item.category || fallbackCat}`,
        nextUp: mediaKind === 'live' ? 'Live IPTV Stream' : 'On Demand',
        progress: 50,
        accent: ACCENT_PALETTE[idx % ACCENT_PALETTE.length],
        streamUrl: item.streamUrl,
        fallbackUrl: item.fallbackUrl || getXtreamHlsFallbackUrl(item.streamUrl),
        logoUrl: item.logoUrl,
        mediaKind,
        seriesId: item.seriesId,
        xtreamAccountId: accountId,
        rating: item.rating,
        container: item.container,
      })),
    []
  );

  const queryXtreamServerPage = React.useCallback(
    async (opts: { offset: number; append: boolean }) => {
      if (!xtreamMeta) return;
      const apiSection: 'live' | 'movie' | 'series' =
        section === 'MOVIES' ? 'movie' : section === 'SERIES' ? 'series' : 'live';
      const fallbackCat =
        apiSection === 'movie' ? 'Movies' : apiSection === 'series' ? 'Series' : 'Live TV';
      setXtreamQueryLoading(true);
      try {
        const res = await fetch('/api/iptv/xtream/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            catalogKey: xtreamMeta.catalogKey,
            server: activeXtreamAccount?.server,
            username: activeXtreamAccount?.username,
            password: activeXtreamAccount?.password,
            format: activeXtreamAccount?.streamFormat || 'm3u8',
            section: apiSection,
            categoryId: categoryFilter,
            query,
            offset: opts.offset,
            limit: 1500,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          catalogKey?: string;
          total?: number;
          hasMore?: boolean;
          totals?: { live: number; movies: number; series: number };
          categories?: XtreamPortalMeta['categories'];
          items?: Array<{
            id: string;
            seriesId?: string;
            number: number;
            name: string;
            categoryId?: string;
            category: string;
            logoUrl?: string;
            streamUrl: string;
            fallbackUrl?: string;
            rating?: string;
            container?: string;
          }>;
        };
        const mapped = mapXtreamServerItems(
          data.items || [],
          fallbackCat,
          apiSection,
          xtreamMeta.accountId,
          xtreamMeta.accountName
        );
        // Respect parental lock for Adult/XXX streams
        const safeMapped = parentalLocked
          ? mapped.filter((c) => !/\b(18\+|xxx|adult|porn|erotic|sexy)\b/i.test(`${c.name} ${c.category}`))
          : mapped;
        let nextMerged: TvChannel[] = safeMapped;
        setXtreamQueryItems((prev) => {
          if (!opts.append) {
            nextMerged = safeMapped;
            return safeMapped;
          }
          const seen = new Set(prev.map((x) => x.id));
          nextMerged = [...prev, ...safeMapped.filter((x) => !seen.has(x.id))];
          return nextMerged;
        });
        const nextTotal = data.total ?? safeMapped.length;
        setXtreamQueryTotal(nextTotal);
        setXtreamQueryHasMore(Boolean(data.hasMore));
        // Cache hot default Live TV snapshot in IndexedDB for 0ms instant open on next visit
        if (apiSection === 'live' && categoryFilter === 'ALL' && !query && nextMerged.length > 0) {
          void saveXtreamSnapshotToIdb({
            catalogKey: data.catalogKey || xtreamMeta.catalogKey,
            section: 'LIVE',
            total: nextTotal,
            items: nextMerged,
          });
        }
        if (data.totals && data.categories) {
          setXtreamMeta((cur) =>
            cur
              ? {
                  ...cur,
                  catalogKey: data.catalogKey || cur.catalogKey,
                  totals: data.totals!,
                  categories: data.categories!,
                }
              : cur
          );
        }
      } catch {
        // Fallback smoothly to cached items
      } finally {
        setXtreamQueryLoading(false);
      }
    },
    [xtreamMeta, activeXtreamAccount, section, categoryFilter, query, parentalLocked, mapXtreamServerItems]
  );

  // Trigger instant <15ms server query whenever Xtream section, category, or search changes!
  useEffect(() => {
    if (!isXtreamServerBrowse) return;
    const timer = window.setTimeout(() => {
      void queryXtreamServerPage({ offset: 0, append: false });
    }, query ? 180 : 0);
    return () => window.clearTimeout(timer);
  }, [isXtreamServerBrowse, section, categoryFilter, query, parentalLocked, xtreamMeta?.catalogKey]);

  const activeXtreamCategories = useMemo(() => {
    if (!xtreamMeta) return [];
    const list =
      section === 'MOVIES'
        ? xtreamMeta.categories.movies
        : section === 'SERIES'
        ? xtreamMeta.categories.series
        : xtreamMeta.categories.live;
    if (!parentalLocked) return list;
    return list.filter((c) => !/\b(18\+|xxx|adult|porn|erotic)\b/i.test(c.name));
  }, [xtreamMeta, section, parentalLocked]);

  const localFilteredChannels = useMemo(
    () =>
      filterIptvChannels({
        allChannels: baseChannels,
        section,
        query,
        favorites,
        recents,
        categoryFilter,
        parentalLocked,
      }),
    [baseChannels, section, query, favorites, recents, categoryFilter, parentalLocked]
  );

  // Unified display list: keeps imported M3U custom URLs visible alongside Xtream results
  const filteredChannels = useMemo(
    () =>
      mergeIptvBrowseChannels({
        isXtreamServerBrowse,
        xtreamQueryItems,
        localFilteredChannels,
      }),
    [isXtreamServerBrowse, xtreamQueryItems, localFilteredChannels]
  );

  const totalMatchingCount = isXtreamServerBrowse
    ? xtreamQueryTotal || filteredChannels.length
    : filteredChannels.length;

  const filtered500Themes = useMemo(
    () => filterCrystalThemes500(themeFamily, themeSearch),
    [themeFamily, themeSearch]
  );

  const [activeChannelId, setActiveChannelId] = useState<string>(() => filteredChannels[0]?.id || '');
  const [lastChannelId, setLastChannelId] = useState<string | null>(null);
  const [multiViewOpen, setMultiViewOpen] = useState(false);
  const [secondaryChannelId, setSecondaryChannelId] = useState<string | null>(null);
  const [playingEpisodeOverride, setPlayingEpisodeOverride] = useState<TvChannel | null>(null);
  const [selectedChannelObj, setSelectedChannelObj] = useState<TvChannel | null>(null);
  const [liveEpg, setLiveEpg] = useState<{
    channelId: string;
    nowPlaying: string;
    nextUp: string;
    progress: number;
  } | null>(null);

  const activeChannel = useMemo(() => {
    if (playingEpisodeOverride && playingEpisodeOverride.id === activeChannelId) {
      return playingEpisodeOverride;
    }
    if (selectedChannelObj && selectedChannelObj.id === activeChannelId) {
      return selectedChannelObj;
    }
    return (
      filteredChannels.find((c) => c.id === activeChannelId) ||
      baseChannels.find((c) => c.id === activeChannelId) ||
      filteredChannels[0] ||
      sectionChannelsWithoutCat[0] ||
      null
    );
  }, [playingEpisodeOverride, selectedChannelObj, filteredChannels, baseChannels, sectionChannelsWithoutCat, activeChannelId]);

  // Real Xtream Short-EPG sync (like Android iMPlayer Now/Next guide)
  useEffect(() => {
    if (!activeChannel || activeChannel.mediaKind === 'movie' || !activeChannel.id.startsWith('xt_live_')) {
      setLiveEpg(null);
      return;
    }
    const streamId = activeChannel.id.replace(/^xt_live_/, '');
    if (!/^\d{1,12}$/.test(streamId)) {
      setLiveEpg(null);
      return;
    }
    const acc =
      xtreamAccounts.find((a) => a.id === activeChannel.xtreamAccountId) || xtreamAccounts[0];
    if (!acc) {
      setLiveEpg(null);
      return;
    }
    let cancelled = false;
    fetch('/api/iptv/xtream/epg', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        server: acc.server,
        username: acc.username,
        password: acc.password,
        streamId,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            ok?: boolean;
            listings?: Array<{ title?: string; startTs?: number; stopTs?: number }>;
          } | null
        ) => {
          if (cancelled || !data?.ok || !Array.isArray(data.listings) || data.listings.length === 0) {
            return;
          }
          const cur = data.listings[0];
          const nxt = data.listings[1];
          const nowSec = Math.floor(Date.now() / 1000);
          let pct = 45;
          if (cur.startTs && cur.stopTs && cur.stopTs > cur.startTs) {
            pct = Math.max(4, Math.min(98, Math.round(((nowSec - cur.startTs) / (cur.stopTs - cur.startTs)) * 100)));
          }
          setLiveEpg({
            channelId: activeChannel.id,
            nowPlaying: cur.title || activeChannel.nowPlaying,
            nextUp: nxt?.title || activeChannel.nextUp,
            progress: pct,
          });
        }
      )
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeChannel?.id, activeChannel?.xtreamAccountId, xtreamAccounts]);

  const secondaryChannel = useMemo(() => {
    const pool = filteredChannels.length > 0 ? filteredChannels : sectionChannelsWithoutCat;
    if (pool.length === 0) return null;
    if (secondaryChannelId) {
      const found = pool.find((c) => c.id === secondaryChannelId);
      if (found) return found;
    }
    const alt = pool.find((c) => c.id !== activeChannel?.id);
    return alt || pool[0] || null;
  }, [filteredChannels, sectionChannelsWithoutCat, secondaryChannelId, activeChannel?.id]);

  const openHubAt = (tab: SettingsHubTab) => {
    setLoginError(null);
    setPinError(null);
    setSettingsHubTab(tab);
    setSettingsHubOpen(true);
  };

  const handleToggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [id, ...prev];
      onToast(exists ? 'Removed from Favorites' : 'Added to Favorites');
      return next;
    });
  };

  const openSeriesEpisodes = async (ch: TvChannel) => {
    const acc =
      xtreamAccounts.find((a) => a.id === ch.xtreamAccountId) || xtreamAccounts[0];
    if (!acc || !ch.seriesId) {
      setPlayingEpisodeOverride(null);
      setActiveChannelId(ch.id);
      setRecents((prev) => pushRecentChannel(prev, ch.id));
      setBrowseOrientation('horizontal');
      setShowWheelOverlay(false);
      onToast(`Playing ${ch.name}`);
      return;
    }

    setSeriesModal({
      channel: ch,
      loading: true,
      error: null,
      seasons: [],
      activeSeason: 1,
    });

    try {
      const res = await fetch('/api/iptv/xtream/series', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          server: acc.server,
          username: acc.username,
          password: acc.password,
          seriesId: ch.seriesId,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        seasons?: XtreamSeasonPayload[];
      };
      if (!res.ok || !data.seasons || data.seasons.length === 0) {
        setSeriesModal((cur) =>
          cur
            ? {
                ...cur,
                loading: false,
                error: data.error || 'No playable episodes returned for this series.',
              }
            : null
        );
        return;
      }
      setSeriesModal((cur) =>
        cur
          ? {
              ...cur,
              loading: false,
              seasons: data.seasons || [],
              activeSeason: data.seasons![0].seasonNumber,
            }
          : null
      );
    } catch {
      setSeriesModal((cur) =>
        cur
          ? {
              ...cur,
              loading: false,
              error: 'Network error while fetching series episodes.',
            }
          : null
      );
    }
  };

  const handleSelectAndPlay = (ch: TvChannel, keepWheelOpen = true) => {
    if (ch.mediaKind === 'series' && ch.seriesId) {
      void openSeriesEpisodes(ch);
      return;
    }
    if (activeChannel?.id && activeChannel.id !== ch.id) {
      setLastChannelId(activeChannel.id);
    }
    setPlayingEpisodeOverride(null);
    setSelectedChannelObj(ch);
    setActiveChannelId(ch.id);
    setRecents((prev) => pushRecentChannel(prev, ch.id));
    setBrowseOrientation('horizontal');
    setShowWheelOverlay(keepWheelOpen && ch.mediaKind !== 'movie');
    onToast(`Playing · ${ch.name}`);
  };

  const handlePlaySeriesEpisode = (
    show: TvChannel,
    seasonNum: number,
    ep: { id: string; episodeNum: number; title: string; streamUrl: string }
  ) => {
    const epChannel: TvChannel = {
      ...show,
      id: `${show.id}_s${seasonNum}_e${ep.episodeNum}_${ep.id}`,
      name: `${show.name} · S${seasonNum}E${ep.episodeNum}`,
      nowPlaying: ep.title,
      nextUp: `Season ${seasonNum}`,
      streamUrl: ep.streamUrl,
      fallbackUrl: ep.streamUrl,
      mediaKind: 'movie',
    };
    setPlayingEpisodeOverride(epChannel);
    setActiveChannelId(epChannel.id);
    setRecents((prev) => pushRecentChannel(prev, show.id));
    setSeriesModal(null);
    setBrowseOrientation('horizontal');
    setShowWheelOverlay(false);
    onToast(`iMPlayer · ${epChannel.name}`);
  };

  const handleStepChannel = (delta: number) => {
    const list = filteredChannels.length > 0 ? filteredChannels : sectionChannelsWithoutCat;
    if (list.length === 0) return;
    const curIdx = Math.max(
      0,
      list.findIndex((c) => c.id === activeChannel?.id)
    );
    const nextIdx = stepWheelIndex(curIdx, delta, list.length);
    const nextCh = list[nextIdx];
    if (nextCh) {
      if (activeChannel?.id && activeChannel.id !== nextCh.id) {
        setLastChannelId(activeChannel.id);
      }
      setPlayingEpisodeOverride(null);
      setSelectedChannelObj(nextCh);
      setActiveChannelId(nextCh.id);
      setRecents((prev) => pushRecentChannel(prev, nextCh.id));
    }
  };

  const handleRecallLastChannel = () => {
    if (!lastChannelId) return;
    const pool = filteredChannels.length > 0 ? filteredChannels : baseChannels;
    const target = pool.find((c) => c.id === lastChannelId);
    if (!target) return;
    const prevActive = activeChannel?.id || null;
    setPlayingEpisodeOverride(null);
    setSelectedChannelObj(target);
    setActiveChannelId(target.id);
    setLastChannelId(prevActive);
    setRecents((prev) => pushRecentChannel(prev, target.id));
    onToast(`Last Channel · ${target.name}`);
  };

  const handleJumpChannelNumber = (num: number) => {
    const pool = filteredChannels.length > 0 ? filteredChannels : sectionChannelsWithoutCat;
    if (pool.length === 0) return;
    const exact = pool.find((c) => c.number === num) || pool[num - 1];
    if (!exact) {
      onToast(`Channel #${num} not found`);
      return;
    }
    if (activeChannel?.id && activeChannel.id !== exact.id) {
      setLastChannelId(activeChannel.id);
    }
    setPlayingEpisodeOverride(null);
    setSelectedChannelObj(exact);
    setActiveChannelId(exact.id);
    setRecents((prev) => pushRecentChannel(prev, exact.id));
    onToast(`CH ${exact.number} · ${exact.name}`);
  };

  const handleStepSecondaryChannel = (delta: number) => {
    const list = filteredChannels.length > 0 ? filteredChannels : sectionChannelsWithoutCat;
    if (list.length === 0) return;
    const curIdx = Math.max(
      0,
      list.findIndex((c) => c.id === secondaryChannel?.id)
    );
    const nextIdx = stepWheelIndex(curIdx, delta, list.length);
    const nextCh = list[nextIdx];
    if (nextCh) setSecondaryChannelId(nextCh.id);
  };

  const handleCycleImRatio = () => {
    const next = cyclePreset(IMPLAYER_RATIOS, imRatio as (typeof IMPLAYER_RATIOS)[number]);
    setImRatio(next);
    onToast(`Aspect Ratio · ${next}`);
  };

  // ==================== PARENTAL PIN HANDLERS ====================
  const handleToggleParentalPin = (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    const cleaned = pinInput.trim();
    if (cleaned !== parentalPin) {
      setPinError(`Wrong PIN. Current PIN is ${parentalPin.length} digits.`);
      return;
    }
    const nextLocked = !parentalLocked;
    onUpdateParental?.(nextLocked);
    setPinInput('');
    onToast(
      nextLocked
        ? 'Parental Control LOCKED · Adult (18+) Hidden'
        : 'Adult (18+) Unlocked · Shown in Last Category Only'
    );
  };

  const handleChangeParentalPin = (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    const cleaned = newPinInput.replace(/\D/g, '');
    if (cleaned.length !== 4) {
      setPinError('Enter exactly 4 numeric digits for the new PIN.');
      return;
    }
    onUpdateParental?.(parentalLocked, cleaned);
    setNewPinInput('');
    onToast('Parental Control PIN updated');
  };

  // Direct residential-IP browser fallback (used only if cloud /api/iptv/xtream is unreachable or blocked by provider)
  const tryDirectBrowserXtreamFetch = async (params: {
    server: string;
    username: string;
    password: string;
    format: 'm3u8' | 'ts';
  }) => {
    const cleaned = params.server
      .trim()
      .replace(/\s+/g, '')
      .replace(/[?#].*$/, '')
      .replace(/\/(?:player_api|get|panel_api|portal|xmltv)\.php.*$/i, '')
      .replace(/\/+$/, '');
    const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `http://${cleaned}`;
    const candidates: string[] = [withProto];
    try {
      const u = new URL(withProto);
      const pTrim = u.pathname.replace(/\/+$/, '');
      if (u.protocol === 'http:') {
        candidates.push(
          !u.port || u.port === '80' || u.port === '443'
            ? `https://${u.hostname}${pTrim}`
            : `https://${u.host}${pTrim}`
        );
      } else if (u.protocol === 'https:') {
        candidates.push(
          !u.port || u.port === '443' || u.port === '80'
            ? `http://${u.hostname}${pTrim}`
            : `http://${u.host}${pTrim}`
        );
      }
    } catch {
      return null;
    }

    const uEnc = encodeURIComponent(params.username);
    const pEnc = encodeURIComponent(params.password);
    const ext = params.format === 'ts' ? 'ts' : 'm3u8';

    for (const cand of candidates) {
      if (typeof window !== 'undefined' && window.location.protocol === 'https:' && cand.startsWith('http://')) {
        continue;
      }
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 11000);
        const authRes = await fetch(`${cand}/player_api.php?username=${uEnc}&password=${pEnc}`, {
          signal: ctrl.signal,
        });
        clearTimeout(t);
        if (!authRes.ok) continue;
        const auth = (await authRes.json()) as {
          user_info?: {
            auth?: number | string;
            status?: string;
            exp_date?: string;
            max_connections?: string | number;
            active_cons?: string | number;
          };
        };
        if (auth.user_info && String(auth.user_info.auth ?? '1') === '0') {
          return { authError: 'Invalid Xtream username or password.' };
        }

        const base = `${cand}/player_api.php?username=${uEnc}&password=${pEnc}`;
        const getArr = async (action: string, ms = 12000) => {
          const ac = new AbortController();
          const timer = setTimeout(() => ac.abort(), ms);
          try {
            const r = await fetch(`${base}&action=${action}`, { signal: ac.signal });
            if (!r.ok) return [];
            const j = await r.json();
            return Array.isArray(j) ? j : [];
          } catch {
            return [];
          } finally {
            clearTimeout(timer);
          }
        };

        const [liveCats, vodCats, serCats, liveRaw, vodRaw, serRaw] = await Promise.all([
          getArr('get_live_categories', 9000),
          getArr('get_vod_categories', 9000),
          getArr('get_series_categories', 9000),
          getArr('get_live_streams', 14000),
          getArr('get_vod_streams', 14000),
          getArr('get_series', 14000),
        ]);

        const toMap = (arr: Array<Record<string, unknown>>) => {
          const m = new Map<string, string>();
          for (const c of arr) {
            if (c?.category_id != null && c?.category_name) {
              m.set(String(c.category_id), String(c.category_name).trim());
            }
          }
          return m;
        };
        const liveMap = toMap(liveCats);
        const vodMap = toMap(vodCats);
        const serMap = toMap(serCats);
        const safeLogo = (v: unknown) =>
          typeof v === 'string' && /^https?:\/\//i.test(v.trim()) ? v.trim() : undefined;

        const live = liveRaw.slice(0, 4000).map((it: Record<string, unknown>, idx: number) => {
          const sid = String(it?.stream_id ?? idx + 1).replace(/[^a-zA-Z0-9_-]/g, '');
          const cid = it?.category_id != null ? String(it.category_id) : '0';
          return {
            id: `xt_live_${sid}`,
            number: Number(it?.num) || idx + 1,
            name: String(it?.name || `Live ${idx + 1}`).trim(),
            categoryId: cid,
            category: liveMap.get(cid) || 'Live TV',
            logoUrl: safeLogo(it?.stream_icon),
            streamUrl: `${cand}/live/${uEnc}/${pEnc}/${sid}.${ext}`,
            fallbackUrl:
              ext === 'ts'
                ? `${cand}/live/${uEnc}/${pEnc}/${sid}.m3u8`
                : `${cand}/live/${uEnc}/${pEnc}/${sid}.ts`,
          };
        });

        const movies = vodRaw.slice(0, 2000).map((it: Record<string, unknown>, idx: number) => {
          const sid = String(it?.stream_id ?? idx + 1).replace(/[^a-zA-Z0-9_-]/g, '');
          const cid = it?.category_id != null ? String(it.category_id) : '0';
          const cExt =
            typeof it?.container_extension === 'string' && /^[a-z0-9]{2,5}$/i.test(it.container_extension)
              ? it.container_extension
              : 'mp4';
          return {
            id: `xt_vod_${sid}`,
            number: idx + 1,
            name: String(it?.name || `Movie ${idx + 1}`).trim(),
            categoryId: cid,
            category: vodMap.get(cid) || 'Movies',
            logoUrl: safeLogo(it?.stream_icon),
            streamUrl: `${cand}/movie/${uEnc}/${pEnc}/${sid}.${cExt}`,
            fallbackUrl: `${cand}/movie/${uEnc}/${pEnc}/${sid}.mp4`,
            container: cExt,
          };
        });

        const series = serRaw.slice(0, 1500).map((it: Record<string, unknown>, idx: number) => {
          const sid = String(it?.series_id ?? idx + 1).replace(/[^a-zA-Z0-9_-]/g, '');
          const cid = it?.category_id != null ? String(it.category_id) : '0';
          return {
            id: `xt_ser_${sid}`,
            seriesId: sid,
            number: idx + 1,
            name: String(it?.name || `Series ${idx + 1}`).trim(),
            categoryId: cid,
            category: serMap.get(cid) || 'Series',
            logoUrl: safeLogo(it?.cover),
            streamUrl: `${cand}/series/${uEnc}/${pEnc}/${sid}.${ext}`,
          };
        });

        const buildCats = (items: Array<{ categoryId: string; category: string }>) => {
          const counts = new Map<string, { name: string; count: number }>();
          for (const it of items) {
            const cur = counts.get(it.categoryId);
            if (cur) cur.count += 1;
            else counts.set(it.categoryId, { name: it.category, count: 1 });
          }
          return Array.from(counts.entries()).map(([id, v]) => ({ id, name: v.name, count: v.count }));
        };

        return {
          accountInfo: {
            status: String(auth.user_info?.status || 'Active'),
            expDate: auth.user_info?.exp_date || null,
            maxConnections: auth.user_info?.max_connections || null,
            activeCons: auth.user_info?.active_cons || null,
          },
          totals: { live: live.length, movies: movies.length, series: series.length },
          categories: {
            live: buildCats(live),
            movies: buildCats(movies),
            series: buildCats(series),
          },
          live,
          movies,
          series,
        };
      } catch {
        // continue to next candidate
      }
    }
    return null;
  };

  // ==================== REAL XTREAM CODES & M3U BACKEND FETCH ====================
  const connectXtreamCredentials = async (params: {
    accountId: string;
    accountName: string;
    server: string;
    username: string;
    password: string;
    format: 'm3u8' | 'ts';
    saveAccount: boolean;
  }) => {
    setLoginError(null);
    setIsConnecting(true);

    try {
      type XtreamResponsePayload = {
        error?: string;
        catalogKey?: string;
        accountInfo?: XtreamPortalMeta['accountInfo'];
        totals?: { live: number; movies: number; series: number };
        categories?: XtreamPortalMeta['categories'];
        live?: Array<{
          id: string;
          number: number;
          name: string;
          categoryId?: string;
          category: string;
          logoUrl?: string;
          streamUrl: string;
          fallbackUrl?: string;
        }>;
        movies?: Array<{
          id: string;
          number: number;
          name: string;
          categoryId?: string;
          category: string;
          logoUrl?: string;
          streamUrl: string;
          fallbackUrl?: string;
          rating?: string;
          container?: string;
        }>;
        series?: Array<{
          id: string;
          seriesId?: string;
          number: number;
          name: string;
          categoryId?: string;
          category: string;
          logoUrl?: string;
          streamUrl: string;
          rating?: string;
        }>;
      };

      let payload: XtreamResponsePayload = {};
      let ok = false;

      // 1. Native Windows Desktop (.exe): connect directly via Electron IPC using the user's residential IP (zero localhost server needed!)
      const nativeBridge = getNativeWindowsBridge();
      if (nativeBridge?.connectXtream) {
        const nativeRes = await nativeBridge.connectXtream({
          server: params.server,
          username: params.username,
          password: params.password,
          format: params.format,
        });
        if (nativeRes.ok) {
          ok = true;
          payload = {
            accountInfo: nativeRes.accountInfo,
            totals: nativeRes.totals,
            live: nativeRes.live,
            movies: nativeRes.movies,
            series: nativeRes.series,
          };
        } else {
          payload = { error: nativeRes.error || 'Unable to connect to Xtream server' };
        }
      } else {
        // 2. Web / Cloud Express Backend with multi-UA rotation, http/https auto-discovery & get.php M3U fallback
        let serverErrorStatus = 0;
        try {
          const res = await fetch('/api/iptv/xtream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              server: params.server,
              username: params.username,
              password: params.password,
              format: params.format,
            }),
          });
          serverErrorStatus = res.status;
          const rawText = await res.text();
          try {
            payload = (rawText ? JSON.parse(rawText) : {}) as XtreamResponsePayload;
          } catch {
            payload = { error: `Xtream gateway returned HTTP ${res.status}.` };
          }
          ok = res.ok && ((payload.live?.length || 0) > 0 || (payload.movies?.length || 0) > 0 || (payload.series?.length || 0) > 0 || Boolean(payload.catalogKey));
        } catch {
          serverErrorStatus = 502;
          payload = { error: 'Unable to reach backend Xtream proxy.' };
        }

        // 3. Automatic residential-IP browser fallback if cloud server IP was blocked/unreachable (0/403/5xx)
        if (!ok && (serverErrorStatus === 0 || serverErrorStatus === 403 || serverErrorStatus >= 500)) {
          const directRes = await tryDirectBrowserXtreamFetch(params);
          if (directRes && 'authError' in directRes && directRes.authError) {
            setLoginError(directRes.authError);
            setIsConnecting(false);
            return false;
          }
          if (
            directRes &&
            !('authError' in directRes) &&
            ((directRes.live?.length || 0) > 0 ||
              (directRes.movies?.length || 0) > 0 ||
              (directRes.series?.length || 0) > 0)
          ) {
            ok = true;
            payload = directRes;
          }
        }
      }

      if (!ok) {
        setLoginError(payload.error || 'Unable to connect to Xtream server');
        setIsConnecting(false);
        return false;
      }

      const liveItems = mapXtreamServerItems(
        payload.live || [],
        'Live TV',
        'live',
        params.accountId,
        params.accountName
      );
      const movieItems = mapXtreamServerItems(
        payload.movies || [],
        'Movies',
        'movie',
        params.accountId,
        params.accountName
      );
      const seriesItems = mapXtreamServerItems(
        payload.series || [],
        'Series',
        'series',
        params.accountId,
        params.accountName
      );

      const imported: TvChannel[] = [...liveItems, ...movieItems, ...seriesItems];

      if (imported.length === 0) {
        setLoginError(
          'Connected to Xtream account, but no Live, Movie, or Series streams were returned.'
        );
        setIsConnecting(false);
        return false;
      }

      setCustomChannels((prev) => [
        ...imported,
        ...prev.filter((c) => c.xtreamAccountId !== params.accountId),
      ]);
      if (payload.catalogKey && payload.totals && payload.categories) {
        setXtreamMeta({
          accountId: params.accountId,
          accountName: params.accountName,
          catalogKey: payload.catalogKey,
          totals: payload.totals,
          accountInfo: payload.accountInfo,
          categories: payload.categories,
        });
        setXtreamQueryItems(liveItems);
        setXtreamQueryTotal(payload.totals.live);
        setXtreamQueryHasMore(payload.totals.live > liveItems.length);
      }
      setSelectedChannelObj(imported[0]);
      setActiveChannelId(imported[0].id);

      if (params.saveAccount) {
        const newAcc: XtreamAccount = {
          id: params.accountId,
          name: params.accountName,
          server: params.server,
          username: params.username,
          password: params.password,
          streamFormat: params.format,
          addedAt: Date.now(),
        };
        setXtreamAccounts((prev) => [
          newAcc,
          ...prev.filter(
            (a) =>
              a.id !== newAcc.id &&
              (a.username !== newAcc.username || a.server !== newAcc.server)
          ),
        ]);
      }

      setSettingsHubOpen(false);
      setSection('LIVE');
      setCategoryFilter('ALL');
      setBrowseOrientation('vertical');
      const liveTot = payload.totals?.live ?? liveItems.length;
      const movieTot = payload.totals?.movies ?? movieItems.length;
      const seriesTot = payload.totals?.series ?? seriesItems.length;
      onToast(
        `Xtream Connected · ${liveTot.toLocaleString()} Live · ${movieTot.toLocaleString()} Movies · ${seriesTot.toLocaleString()} Series`
      );
      return true;
    } catch {
      setLoginError(
        'Network error while connecting to Xtream portal. Please check your Server URL.'
      );
      return false;
    } finally {
      setIsConnecting(false);
    }
  };

  // Auto-reconnect saved Xtream account on IPTV reload so all 15K+ Live / 66K+ Movies / 18K+ Series stay 100% live!
  useEffect(() => {
    if (
      mode !== 'IPTV' ||
      !idbHydrated ||
      autoReconnectDoneRef.current ||
      xtreamAccounts.length === 0 ||
      isConnecting
    ) {
      return;
    }
    autoReconnectDoneRef.current = true;
    if (!xtreamMeta) {
      const acc = xtreamAccounts[0];
      void connectXtreamCredentials({
        accountId: acc.id,
        accountName: acc.name,
        server: acc.server,
        username: acc.username,
        password: acc.password,
        format: acc.streamFormat,
        saveAccount: false,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, idbHydrated, xtreamAccounts.length, xtreamMeta]);

  const handleLoadIptvOrgPublicPack = async (country = 'in', label = 'India') => {
    setIsConnecting(true);
    setLoginError(null);
    try {
      const res = await fetch(`/api/iptv/iptv-org?country=${encodeURIComponent(country)}`);
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        setLoginError(data.error || 'Could not load IPTV-Org playlist.');
        return;
      }
      const parsed = parseIptvM3uText(data.text, '');
      if (parsed.length === 0) {
        setLoginError('IPTV-Org returned no playable streams.');
        return;
      }
      setCustomChannels((prev) => [...parsed, ...prev]);
      setActiveChannelId(parsed[0].id);
      setSettingsHubOpen(false);
      setSection('LIVE');
      setBrowseOrientation('vertical');
      onToast(`Imported ${parsed.length.toLocaleString()} IPTV-Org ${label} channels`);
    } catch {
      setLoginError('Network error fetching IPTV-Org playlist.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSaveXtreamAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const check = validateXtreamCredentials(xtServer, xtUser, xtPass, xtFormat);
    if (!check.ok || !check.normalizedServer) {
      setLoginError(check.error || 'Please enter valid Xtream credentials');
      return;
    }

    const accountName = xtName.trim() || `${xtUser.trim()} IPTV`;
    const ok = await connectXtreamCredentials({
      accountId: `xt_acc_${Date.now()}`,
      accountName,
      server: check.normalizedServer,
      username: xtUser.trim(),
      password: xtPass.trim(),
      format: xtFormat,
      saveAccount: true,
    });
    if (ok) {
      setXtName('');
      setXtServer('');
      setXtUser('');
      setXtPass('');
    }
  };

  const handleImportM3u = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const raw = m3uInput.trim();
    if (!raw) {
      setLoginError('Paste an M3U playlist URL, direct stream URL, or #EXTINF playlist text');
      return;
    }

    setIsConnecting(true);
    let text = raw;
    let resolvedUrl = raw;
    if (/^https?:\/\//i.test(raw) && !raw.includes('\n')) {
      try {
        const res = await fetch('/api/iptv/m3u', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: raw }),
        });
        const data = (await res.json()) as {
          text?: string;
          finalUrl?: string;
          error?: string;
        };
        if (res.ok && data.text) {
          text = data.text;
          if (data.finalUrl) resolvedUrl = data.finalUrl;
        } else if (!/\.(m3u8?|mp4|ts|mkv|flv|mpd|aac|mp3)(\?|$)/i.test(raw)) {
          setLoginError(data.error || 'Could not download M3U playlist from that URL');
          setIsConnecting(false);
          return;
        }
      } catch {
        if (!/\.(m3u8?|mp4|ts|mkv|flv|mpd|aac|mp3)(\?|$)/i.test(raw)) {
          setLoginError('Network error downloading M3U playlist');
          setIsConnecting(false);
          return;
        }
      }
    }
    setIsConnecting(false);

    const parsed = parseIptvM3uText(text, '', resolvedUrl);
    if (parsed.length === 0) {
      setLoginError('No valid http(s) streams found in M3U input');
      return;
    }

    setCustomChannels((prev) => {
      const seenUrls = new Set(parsed.map((p) => p.streamUrl));
      return [...parsed, ...prev.filter((c) => !seenUrls.has(c.streamUrl))];
    });
    setSelectedChannelObj(parsed[0]);
    setActiveChannelId(parsed[0].id);
    setCategoryFilter('ALL');
    setQuery('');
    setM3uInput('');
    setSettingsHubOpen(false);
    setSection('LIVE');
    setBrowseOrientation('vertical');
    onToast(`Imported ${parsed.length} real IPTV channel${parsed.length === 1 ? '' : 's'}`);
  };

  // STRICTLY 4 CENTER NAVIGATION ORBS WITH CRYSTAL MEDALLIONS (Live · Movies · Series · Radio)
  const centerTabs: {
    id: IptvBrowseSection;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'LIVE',
      label: 'Live',
      icon: (
        <img
          src={MEDALLION_ASSETS.STV}
          alt="Live TV"
          draggable={false}
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border border-white/60 shadow-[0_2px_8px_rgba(0,0,0,0.65)]"
        />
      ),
    },
    {
      id: 'MOVIES',
      label: 'Movies',
      icon: (
        <img
          src={MEDALLION_ASSETS.SOTT}
          alt="Movies"
          draggable={false}
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border border-amber-200/70 shadow-[0_2px_8px_rgba(0,0,0,0.65)]"
        />
      ),
    },
    {
      id: 'SERIES',
      label: 'Series',
      icon: (
        <img
          src={MEDALLION_ASSETS.VIDEO_PLAYER}
          alt="Series"
          draggable={false}
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border border-fuchsia-200/70 shadow-[0_2px_8px_rgba(0,0,0,0.65)]"
        />
      ),
    },
    {
      id: 'RADIO',
      label: 'Radio',
      icon: (
        <img
          src={MEDALLION_ASSETS.RADIO}
          alt="Radio"
          draggable={false}
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border border-rose-200/70 shadow-[0_2px_8px_rgba(0,0,0,0.65)]"
        />
      ),
    },
  ];

  const isIptvEmpty =
    mode === 'IPTV' &&
    !hasAnyIptvCatalog({
      customChannelsCount: customChannels.length,
      xtreamAccountsCount: xtreamAccounts.length,
      hasXtreamMeta: Boolean(xtreamMeta),
    });
  const hasActiveSubFilter =
    categoryFilter !== 'ALL' || section === 'FAV' || section === 'RECENT';

  return (
    <div
      data-testid="iptv-mode-root"
      data-orientation={browseOrientation}
      data-theme={activeTheme.id}
      className="relative w-full h-full flex flex-col overflow-hidden text-white transition-[background] duration-500"
      style={{ background: activeTheme.background }}
    >
      {/* Living Cosmic Rainbow Starfield behind S.TV / IPTV / JioTV */}
      <CosmicStarfield
        accent={activeTheme.accent}
        accent2={activeTheme.accentSecondary}
        density="home"
      />

      {/* Luminous Crystal Prism Ambient Bloom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 22% 8%, rgba(255,255,255,0.10) 0%, transparent 45%), radial-gradient(circle at 82% 88%, ${activeTheme.accentGlow} 0%, transparent 52%)`,
        }}
      />

      {topWidgetsNode}

      {/* ==================== CENTERED GLOSSY CRYSTAL HEADER + INLINE EXPANDING SEARCH ==================== */}
      <header
        data-testid="iptv-luxury-header"
        className="relative z-30 shrink-0 px-3 sm:px-28 pt-2 pb-1.5 flex items-center justify-center"
      >
        <nav
          aria-label="IPTV sections"
          data-testid="iptv-section-tabs"
          className="flex items-center justify-start sm:justify-center gap-2.5 sm:gap-4 max-w-full overflow-x-auto no-scrollbar py-1 mx-auto"
        >
          <CrystalHeaderOrb
            label="Menu"
            icon={<LuxuryMenuCommandIcon size={20} />}
            active={settingsHubOpen}
            theme={activeTheme}
            badgeDot={hasActiveSubFilter}
            onClick={() => openHubAt(isIptvEmpty ? 'id' : 'categories')}
            ariaLabel="Open IPTV Menu"
            testId="iptv-settings-hub-btn"
          />

          {centerTabs.map((t) => {
            const active = section === t.id;
            return (
              <CrystalHeaderOrb
                key={t.id}
                label={t.label}
                icon={t.icon}
                active={active}
                theme={activeTheme}
                ariaLabel={`${t.label} channels`}
                testId={`iptv-tab-${t.id.toLowerCase()}`}
                onClick={() => {
                  if (t.id === 'RADIO') {
                    onOpenRadio();
                    return;
                  }
                  setSection(t.id);
                  if (browseOrientation === 'horizontal' && t.id !== section) {
                    setBrowseOrientation('vertical');
                  }
                }}
              />
            );
          })}

          <CrystalHeaderOrb
            label="Fav"
            icon={
              <Heart className="w-5 h-5 fill-rose-500 text-rose-200 drop-shadow-[0_2px_6px_rgba(225,29,72,0.75)]" />
            }
            active={section === 'FAV'}
            theme={activeTheme}
            onClick={() => {
              setSection('FAV');
              if (browseOrientation === 'horizontal') {
                setBrowseOrientation('vertical');
              }
            }}
            ariaLabel="Favorite channels"
            testId="iptv-tab-fav"
          />

          {/* Inline Morphing Search: Round Crystal Orb when idle -> Expands into Glossy Pill right in this SAME top row when selected */}
          {!searchOpen ? (
            <CrystalHeaderOrb
              label="Search"
              icon={
                <Search className="w-5 h-5 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]" />
              }
              active={Boolean(query)}
              theme={activeTheme}
              onClick={() => setSearchOpen(true)}
              ariaLabel="Toggle channel search"
              testId="iptv-search-btn"
            />
          ) : (
            <div
              data-testid="iptv-inline-search-bar"
              className="crystal-3d-input h-[52px] sm:h-[58px] min-w-[230px] sm:min-w-[300px] flex-1 max-w-[440px] rounded-full px-3.5 sm:px-4 flex items-center gap-2.5 shrink-0 transition-all duration-200"
            >
              <button
                type="button"
                onClick={() => {
                  if (!query) setSearchOpen(false);
                }}
                aria-label="Channel search"
                className="relative z-10 flex items-center justify-center text-white shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-white drop-shadow" />
              </button>
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setQuery('');
                    setSearchOpen(false);
                  }
                }}
                placeholder="Search Indian 4K, Movies, Sports, Regional, Bhakti…"
                aria-label="Search IPTV channels"
                className="relative z-10 w-full bg-transparent text-xs sm:text-sm font-bold text-white placeholder:text-white/80 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (query) {
                    setQuery('');
                  } else {
                    setSearchOpen(false);
                  }
                }}
                aria-label={query ? 'Clear search' : 'Close search'}
                title={query ? 'Clear search' : 'Close search'}
                className="relative z-10 crystal-orb w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90 shrink-0"
              >
                <X className="w-3.5 h-3.5 relative z-10" />
              </button>
            </div>
          )}
        </nav>
      </header>

      {/* ==================== COMPACT ACTIVE-FILTER / PRO-GUIDE BAR ONLY (ZERO CLUTTER IN DEFAULT VERTICAL 3D VIEW!) ==================== */}
      {!isIptvEmpty &&
        browseOrientation === 'vertical' &&
        (browseViewMode === 'proguide' || categoryFilter !== 'ALL') && (
          <div className="relative z-20 shrink-0 px-3 sm:px-5 pb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {categoryFilter !== 'ALL' && (
                <CrystalRoundPill
                  label="Show All Channels"
                  icon={<X className="w-3.5 h-3.5" />}
                  active
                  theme={activeTheme}
                  onClick={() => setCategoryFilter('ALL')}
                />
              )}
              {xtreamQueryLoading && (
                <span className="w-8 h-8 rounded-full vision-3d-orb flex items-center justify-center text-amber-200">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                </span>
              )}
            </div>
            {browseViewMode === 'proguide' && (
              <CrystalRoundPill
                label="3D Grid View"
                icon={<Grid2x2 className="w-3.5 h-3.5" />}
                active
                theme={activeTheme}
                onClick={() => setBrowseViewMode('vertical3d')}
              />
            )}
          </div>
        )}

      {/* ==================== MAIN DUAL-MODE 3D STAGE ==================== */}
      <main className="relative z-10 flex-1 min-h-0 px-2.5 sm:px-4 pb-2.5 flex flex-col">
        {isIptvEmpty ? (
          /* Clean Real-Only IPTV Empty State — Connect Real Xtream Codes, M3U Link/File, or 1-Click GitHub Free TV Pack */
          <div
            data-testid="iptv-empty-state"
            className="flex-1 min-h-0 flex items-center justify-center p-3"
          >
            <div
              className="rounded-[30px] p-6 sm:p-8 max-w-xl w-full text-center space-y-5 border shadow-[0_24px_56px_rgba(68,14,96,0.38)]"
              style={{
                background: activeTheme.panelBg,
                borderColor: activeTheme.panelBorder,
                backdropFilter: 'blur(22px) saturate(185%)',
                WebkitBackdropFilter: 'blur(22px) saturate(185%)',
              }}
            >
              <div
                className="w-20 h-20 mx-auto rounded-full flex items-center justify-center p-1.5"
                style={{
                  background: `conic-gradient(from 215deg, #FFFFFF 0deg, ${activeTheme.accent} 70deg, #FDE68A 160deg, ${activeTheme.accentSecondary} 260deg, #FFFFFF 360deg)`,
                  boxShadow: `0 14px 32px -6px rgba(68,14,96,0.45), 0 0 26px ${activeTheme.accentGlow}`,
                }}
              >
                <div
                  className="w-full h-full rounded-full flex items-center justify-center"
                  style={{ background: activeTheme.orbActive }}
                >
                  <Tv className="w-9 h-9 text-white drop-shadow-[0_2px_10px_rgba(68,14,96,0.55)]" />
                </div>
              </div>
              <div className="space-y-1.5">
                <h2
                  className="text-lg sm:text-xl font-bold tracking-wide text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  IPTV Pro — Windows Desktop Engine
                </h2>
                <p className="text-xs sm:text-sm font-medium text-white/85 leading-relaxed">
                  Connect your Xtream Codes server, import an M3U link or local Windows .m3u file, or load 1,300+ verified free-to-air GitHub channels instantly.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-8 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setLoginTab('xtream');
                    openHubAt('id');
                  }}
                  className="group flex flex-col items-center gap-1.5 cursor-pointer"
                >
                  <span
                    className="w-14 h-14 rounded-full flex items-center justify-center text-white transition-transform group-hover:scale-108 group-active:scale-95"
                    style={{
                      background: activeTheme.orbActive,
                      border: `1.5px solid ${activeTheme.panelBorder}`,
                      boxShadow: `0 10px 24px -6px ${activeTheme.accentGlow}, inset 0 2px 3px rgba(255,255,255,0.75)`,
                    }}
                  >
                    <KeyRound className="w-6 h-6" />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                    Xtream ID
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginTab('m3u');
                    openHubAt('id');
                  }}
                  className="group flex flex-col items-center gap-1.5 cursor-pointer"
                >
                  <span
                    className="w-14 h-14 rounded-full flex items-center justify-center text-white transition-transform group-hover:scale-108 group-active:scale-95"
                    style={{
                      background: activeTheme.orbIdle,
                      border: `1.5px solid ${activeTheme.panelBorder}`,
                      boxShadow: `0 10px 24px -6px ${activeTheme.accentGlow}, inset 0 2px 3px rgba(255,255,255,0.75)`,
                    }}
                  >
                    <Link2 className="w-6 h-6" />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                    M3U Link / File
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="iptv-load-github-btn"
                  disabled={isConnecting}
                  onClick={() => void handleLoadGithubPackIntoIptv()}
                  className="group flex flex-col items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span className="w-14 h-14 rounded-full crystal-orb flex items-center justify-center text-white transition-transform group-hover:scale-108 group-active:scale-95">
                    {isConnecting ? (
                      <RefreshCw className="w-6 h-6 animate-spin" />
                    ) : (
                      <DownloadCloud className="w-6 h-6" />
                    )}
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                    GitHub TV (1,300+)
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : browseOrientation === 'vertical' ? (
          filteredChannels.length === 0 ? (
            <div className="flex-1 min-h-0 flex items-center justify-center p-4">
              <div
                className="rounded-3xl px-6 py-6 max-w-sm w-full text-center space-y-4 border shadow-[0_20px_48px_rgba(68,14,96,0.35)]"
                style={{
                  background: activeTheme.panelBg,
                  borderColor: activeTheme.panelBorder,
                  backdropFilter: 'blur(20px) saturate(180%)',
                  WebkitBackdropFilter: 'blur(20px) saturate(180%)',
                }}
              >
                <div className="text-sm font-bold text-white">
                  No matching channels in this view
                </div>
                <p className="text-xs text-white/85">
                  {section === 'FAV'
                    ? 'Tap the heart inside the player while watching any channel to save it to Favorites.'
                    : section === 'RECENT'
                    ? 'Channels you watch will appear here automatically.'
                    : 'Try another search term or return to all live channels.'}
                </p>
                <div className="flex justify-center">
                  <CrystalHeaderOrb
                    label="Show All"
                    icon={<Sparkles className="w-4 h-4" />}
                    active
                    theme={activeTheme}
                    ariaLabel="Reset channel filter"
                    onClick={() => {
                      setSection('LIVE');
                      setCategoryFilter('ALL');
                      setQuery('');
                    }}
                  />
                </div>
              </div>
            </div>
          ) : browseViewMode === 'proguide' ? (
            /* CRYSTAL PRO GUIDE: Split-Pane Category Sidebar + Movie Poster / Channel Grid (ALL 100K+ Streams) */
            <div
              data-testid="iptv-pro-guide"
              className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-3 overflow-hidden"
            >
              {/* Left Crystal Category Sidebar */}
              <aside
                className="hidden md:flex flex-col min-h-0 rounded-[26px] border backdrop-blur-2xl overflow-hidden shadow-[0_20px_48px_rgba(32,8,56,0.42)]"
                style={{
                  background: activeTheme.panelBg,
                  borderColor: activeTheme.panelBorder,
                }}
              >
                <div className="p-2.5 border-b border-white/15 shrink-0">
                  <div className="crystal-3d-input flex items-center gap-2 px-3 py-1.5 rounded-full">
                    <Search className="w-3.5 h-3.5 text-white/85 shrink-0 relative z-10" />
                    <input
                      type="text"
                      value={sidebarCatQuery}
                      onChange={(e) => setSidebarCatQuery(e.target.value)}
                      placeholder="Filter categories…"
                      className="relative z-10 w-full bg-transparent text-xs font-bold text-white placeholder:text-white/75 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto crystal-scroll p-2 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('ALL')}
                    className={`w-full px-3.5 py-2 rounded-full flex items-center justify-between gap-2 text-left text-xs font-bold cursor-pointer transition-all ${
                      categoryFilter === 'ALL'
                        ? 'crystal-3d-pill crystal-3d-pill-active text-white'
                        : 'crystal-3d-pill text-white/90'
                    }`}
                  >
                    <span className="truncate relative z-10">
                      All {section === 'MOVIES' ? 'Movies' : section === 'SERIES' ? 'Series' : 'Channels'}
                    </span>
                    <span className="font-mono text-[10.5px] text-amber-200 tabular-nums shrink-0 relative z-10">
                      {(isXtreamServerBrowse
                        ? section === 'MOVIES'
                          ? xtreamMeta?.totals.movies ?? 0
                          : section === 'SERIES'
                          ? xtreamMeta?.totals.series ?? 0
                          : xtreamMeta?.totals.live ?? 0
                        : sectionChannelsWithoutCat.length
                      ).toLocaleString()}
                    </span>
                  </button>
                  {(isXtreamServerBrowse
                    ? activeXtreamCategories.map((c) => ({ id: c.id, label: c.name, count: c.count }))
                    : orderedCategories.map((c) => ({ id: c.id, label: c.label, count: c.count }))
                  )
                    .filter((c) =>
                      !sidebarCatQuery.trim()
                        ? true
                        : c.label.toLowerCase().includes(sidebarCatQuery.trim().toLowerCase())
                    )
                    .map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryFilter(cat.id)}
                        className={`w-full px-3.5 py-2 rounded-full flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-all ${
                          categoryFilter === cat.id
                            ? 'crystal-3d-pill crystal-3d-pill-active text-white font-bold'
                            : 'crystal-3d-pill text-white/90 font-semibold'
                        }`}
                      >
                        <span className="truncate relative z-10">{cat.label}</span>
                        <span className="font-mono text-[10.5px] text-amber-200/95 tabular-nums shrink-0 relative z-10">
                          {cat.count.toLocaleString()}
                        </span>
                      </button>
                    ))}
                </div>
              </aside>

              {/* Right High-Density Crystal Channel / Movie Poster / Web Series Grid */}
              <section
                className="flex-1 min-h-0 flex flex-col rounded-[26px] border backdrop-blur-2xl overflow-hidden shadow-[0_20px_48px_rgba(32,8,56,0.42)]"
                style={{
                  background: activeTheme.panelBg,
                  borderColor: activeTheme.panelBorder,
                }}
              >
                <div className="px-4 py-2.5 border-b border-white/15 flex items-center justify-between gap-2 shrink-0">
                  <div className="text-xs font-bold text-white/90">
                    Showing <span className="font-mono text-white tabular-nums">{filteredChannels.length.toLocaleString()}</span> of{' '}
                    <span className="font-mono text-amber-200 tabular-nums">{totalMatchingCount.toLocaleString()}</span>{' '}
                    {section === 'MOVIES' ? 'Movies' : section === 'SERIES' ? 'Web Series' : 'Live Channels'}
                  </div>
                  <div className="crystal-3d-input flex items-center gap-1.5 px-3 py-1.5 rounded-full">
                    <Search className="w-3.5 h-3.5 text-white/85 shrink-0 relative z-10" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={`Search ${totalMatchingCount.toLocaleString()} items…`}
                      className="relative z-10 w-36 sm:w-52 bg-transparent text-xs font-bold text-white placeholder:text-white/75 focus:outline-none"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => setQuery('')}
                        aria-label="Clear search"
                        className="relative z-10 text-white/80 hover:text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto crystal-scroll p-3">
                  <div
                    className={
                      section === 'MOVIES' || section === 'SERIES'
                        ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3'
                        : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5'
                    }
                  >
                    {filteredChannels.map((ch) => {
                      const isFav = favorites.includes(ch.id);
                      const isPoster = section === 'MOVIES' || section === 'SERIES';
                      if (isPoster) {
                        return (
                          <div
                            key={ch.id}
                            className="group relative rounded-3xl bg-white/8 border border-white/20 hover:border-white/55 overflow-hidden transition-all flex flex-col shadow-[0_12px_28px_rgba(0,0,0,0.35)]"
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectAndPlay(ch, false)}
                              className="w-full aspect-[2/3] bg-slate-950/75 relative overflow-hidden cursor-pointer text-left"
                            >
                              {ch.logoUrl ? (
                                <img
                                  src={ch.logoUrl}
                                  alt={ch.name}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800/80 to-slate-950/90 p-3 text-center">
                                  <Film className="w-8 h-8 text-white/45" />
                                </div>
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent opacity-85 group-hover:opacity-100 transition-opacity" />
                              <div className="absolute inset-x-0 bottom-0 p-2.5 space-y-0.5">
                                <div className="text-xs font-bold text-white line-clamp-2 leading-tight">
                                  {ch.name}
                                </div>
                                <div className="text-[10.5px] text-white/80 truncate">
                                  {ch.category}
                                  {ch.rating ? ` · ★ ${ch.rating}` : ''}
                                  {ch.container ? ` · ${ch.container.toUpperCase()}` : ''}
                                </div>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleFavorite(ch.id);
                              }}
                              aria-label="Toggle favorite"
                              className="absolute top-2 right-2 w-8 h-8 rounded-full vision-3d-orb flex items-center justify-center text-white cursor-pointer"
                            >
                              <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-400 text-rose-400' : ''}`} />
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={ch.id}
                          className="group crystal-3d-pill rounded-full pl-2 pr-2.5 py-2 flex items-center gap-3 transition-all"
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectAndPlay(ch, false)}
                            className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                          >
                            <div className="w-10 h-10 rounded-full bg-slate-950/75 border border-white/25 flex items-center justify-center overflow-hidden shrink-0">
                              {ch.logoUrl ? (
                                <img
                                  src={ch.logoUrl}
                                  alt={ch.name}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-contain p-1.5"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                />
                              ) : (
                                <Tv className="w-4 h-4 text-white/65" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-mono text-[10.5px] text-amber-200 tabular-nums shrink-0">
                                  #{ch.number}
                                </span>
                                <span className="text-xs font-bold text-white truncate">
                                  {ch.name}
                                </span>
                              </div>
                              <div className="text-[10.5px] text-white/70 truncate mt-0.5">
                                {ch.category}
                              </div>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFavorite(ch.id)}
                            aria-label="Toggle favorite"
                            className="w-8 h-8 rounded-full vision-3d-orb flex items-center justify-center text-white/85 hover:text-rose-300 cursor-pointer shrink-0"
                          >
                            <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-400 text-rose-400' : ''}`} />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {isXtreamServerBrowse && xtreamQueryHasMore && (
                    <div className="pt-4 pb-2 flex justify-center">
                      <CrystalRoundPill
                        label={
                          xtreamQueryLoading
                            ? 'Loading next batch…'
                            : `Load More (${xtreamQueryItems.length.toLocaleString()} / ${totalMatchingCount.toLocaleString()})`
                        }
                        icon={xtreamQueryLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : undefined}
                        size="md"
                        active
                        disabled={xtreamQueryLoading}
                        theme={activeTheme}
                        onClick={() =>
                          void queryXtreamServerPage({
                            offset: xtreamQueryItems.length,
                            append: true,
                          })
                        }
                      />
                    </div>
                  )}
                </div>
              </section>
            </div>
          ) : (
            /* RESTORED DEFAULT VERTICAL MODE: 2-Row Constant Vertical 3D Crystal Drum */
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="flex-1 min-h-0">
                <IptvChannelWheel3D
                  channels={filteredChannels}
                  activeChannelId={activeChannel?.id ?? null}
                  orientation="vertical"
                  portrait={portrait}
                  favorites={favorites}
                  totalCount={totalMatchingCount}
                  isGoldenStv={mode === 'STV'}
                  onToggleFavorite={handleToggleFavorite}
                  onSelectAndPlay={(ch) => handleSelectAndPlay(ch, false)}
                  onReachEnd={() => {
                    if (isXtreamServerBrowse && xtreamQueryHasMore && !xtreamQueryLoading) {
                      void queryXtreamServerPage({
                        offset: xtreamQueryItems.length,
                        append: true,
                      });
                    }
                  }}
                />
              </div>
              {isXtreamServerBrowse && xtreamQueryHasMore && (
                <div className="shrink-0 flex items-center justify-center pb-1 pt-1">
                  <CrystalRoundPill
                    label={
                      xtreamQueryLoading
                        ? 'Loading more…'
                        : `Load More (${xtreamQueryItems.length.toLocaleString()} of ${totalMatchingCount.toLocaleString()})`
                    }
                    icon={xtreamQueryLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : undefined}
                    size="sm"
                    active
                    disabled={xtreamQueryLoading}
                    theme={activeTheme}
                    onClick={() =>
                      void queryXtreamServerPage({
                        offset: xtreamQueryItems.length,
                        append: true,
                      })
                    }
                  />
                </div>
              )}
            </div>
          )
        ) : (
          /* HORIZONTAL MODE: Pure Zero-Freeze iMPlayer Pro Stage (+ Home-Style 9-Coin Bottom Channel Wheel) */
          <div
            data-testid="implayer-stage-grid"
            data-multiview={multiViewOpen ? 'true' : 'false'}
            className={`flex-1 min-h-0 w-full grid gap-2.5 ${
              multiViewOpen && secondaryChannel ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {activeChannel && (() => {
              const activePool =
                filteredChannels.length > 0 ? filteredChannels : sectionChannelsWithoutCat;
              const activePosIndex = Math.max(
                0,
                activePool.findIndex((c) => c.id === activeChannel.id)
              );
              const channelIndexLabel =
                activePool.length > 0
                  ? `${activePosIndex + 1} / ${activePool.length.toLocaleString()}`
                  : undefined;

              return (
                <div className="min-h-0 w-full h-full">
                  <LiveStreamPlayer
                    title={activeChannel.name}
                    subtitle={`${activeChannel.language} · ${activeChannel.category}`}
                    streamUrl={activeChannel.streamUrl}
                    fallbackUrl={activeChannel.fallbackUrl}
                    isLive={activeChannel.mediaKind !== 'movie' && activeChannel.category !== 'Movies'}
                    aspectRatio={imRatio}
                    onCycleAspect={handleCycleImRatio}
                    accent={activeChannel.accent || accent}
                    activeTheme={activeTheme}
                    defaultBufferMode={imBufferMode}
                    defaultStreamFormat={imStreamFormat}
                    defaultUserAgent={imUserAgent}
                    badgeText={
                      activeChannel.mediaKind === 'movie'
                        ? 'VOD HD'
                        : activeChannel.hd
                        ? '4K LIVE'
                        : 'HD LIVE'
                    }
                    channelNumber={activeChannel.number}
                    channelIndexLabel={channelIndexLabel}
                    nowPlaying={
                      liveEpg && liveEpg.channelId === activeChannel.id
                        ? liveEpg.nowPlaying
                        : activeChannel.nowPlaying
                    }
                    nextUp={
                      liveEpg && liveEpg.channelId === activeChannel.id
                        ? liveEpg.nextUp
                        : activeChannel.nextUp
                    }
                    epgProgress={
                      liveEpg && liveEpg.channelId === activeChannel.id
                        ? liveEpg.progress
                        : activeChannel.progress
                    }
                    isFavorite={favorites.includes(activeChannel.id)}
                    onToggleFavorite={() => handleToggleFavorite(activeChannel.id)}
                    onPrevChannel={() => handleStepChannel(-1)}
                    onNextChannel={() => handleStepChannel(1)}
                    onLastChannel={handleRecallLastChannel}
                    onJumpChannelNumber={handleJumpChannelNumber}
                    hasLastChannel={Boolean(lastChannelId && lastChannelId !== activeChannel.id)}
                    multiViewActive={multiViewOpen}
                    onToggleMultiView={() => {
                      setMultiViewOpen((prev) => {
                        const next = !prev;
                        onToast(next ? 'iMPlayer Multi-View · 2 Screens Active' : 'Single Screen View');
                        return next;
                      });
                    }}
                    showChannelWheel={showWheelOverlay}
                    onToggleChannelWheel={() => setShowWheelOverlay((s) => !s)}
                    onHideChannelWheel={() => setShowWheelOverlay(false)}
                    onSwitchToVertical={() => {
                      setMultiViewOpen(false);
                      setBrowseOrientation('vertical');
                    }}
                    decoderMode={imDecoder}
                    onChangeDecoderMode={setImDecoder}
                    onToast={onToast}
                    drawerChannels={activePool}
                    activeChannelId={activeChannel.id}
                    drawerTotalCount={totalMatchingCount}
                    drawerQuery={query}
                    onDrawerQueryChange={setQuery}
                    drawerCategories={
                      isXtreamServerBrowse
                        ? activeXtreamCategories
                        : orderedCategories.map((c) => ({ id: c.id, name: c.label, count: c.count }))
                    }
                    drawerCategoryId={categoryFilter}
                    onDrawerCategoryChange={setCategoryFilter}
                    onSelectDrawerChannel={(chId) => {
                      const found = activePool.find((c) => c.id === chId);
                      if (found) handleSelectAndPlay(found, showWheelOverlay);
                    }}
                    hasMoreDrawerChannels={isXtreamServerBrowse && xtreamQueryHasMore}
                    onLoadMoreDrawerChannels={() =>
                      void queryXtreamServerPage({
                        offset: xtreamQueryItems.length,
                        append: true,
                      })
                    }
                    bottomOverlay={
                      <IptvChannelWheel3D
                        channels={activePool}
                        activeChannelId={activeChannel.id}
                        orientation="horizontal"
                        portrait={portrait}
                        favorites={favorites}
                        isGoldenStv={mode === 'STV'}
                        onToggleFavorite={handleToggleFavorite}
                        onSelectAndPlay={(ch) => handleSelectAndPlay(ch, true)}
                        compactOverlay
                      />
                    }
                  />
                </div>
              );
            })()}

            {multiViewOpen && secondaryChannel && (
              <div data-testid="implayer-multiview-pane" className="min-h-0 w-full h-full relative">
                <LiveStreamPlayer
                  title={secondaryChannel.name}
                  subtitle={`Screen 2 · ${secondaryChannel.category}`}
                  streamUrl={secondaryChannel.streamUrl}
                  fallbackUrl={secondaryChannel.fallbackUrl}
                  isLive={secondaryChannel.mediaKind !== 'movie' && secondaryChannel.category !== 'Movies'}
                  aspectRatio={imRatio}
                  accent={secondaryChannel.accent || accent}
                  activeTheme={activeTheme}
                  defaultBufferMode={imBufferMode}
                  defaultStreamFormat={imStreamFormat}
                  defaultUserAgent={imUserAgent}
                  badgeText="SCREEN 2"
                  channelNumber={secondaryChannel.number}
                  nowPlaying={secondaryChannel.nowPlaying}
                  nextUp={secondaryChannel.nextUp}
                  compactTile
                  initialMuted
                  onPrevChannel={() => handleStepSecondaryChannel(-1)}
                  onNextChannel={() => handleStepSecondaryChannel(1)}
                  decoderMode={imDecoder}
                  onToast={onToast}
                />
                <button
                  type="button"
                  onClick={() => setMultiViewOpen(false)}
                  aria-label="Close Multi-View Screen 2"
                  className="absolute top-3 right-3 z-30 w-8 h-8 rounded-full vision-3d-orb flex items-center justify-center text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Restored Bottom-Right Floating Crystal IPTV Menu Orb */}
      {(isIptvEmpty || browseOrientation === 'vertical') && (
        <div
          style={{
            paddingRight: 'calc(env(safe-area-inset-right, 0px) + 14px)',
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
          }}
          className="pointer-events-none fixed bottom-0 right-0 z-40"
        >
          <button
            type="button"
            data-testid="iptv-corner-menu-orb"
            onClick={() => openHubAt(isIptvEmpty ? 'id' : 'categories')}
            aria-label="Open IPTV Menu & Settings"
            title="IPTV Menu, Categories, Library & Settings"
            className="pointer-events-auto crystal-orb relative w-12 h-12 sm:w-14 sm:h-14 rounded-full flex flex-col items-center justify-center gap-0.5 text-white cursor-pointer active:scale-95 transition-transform hover:scale-105"
          >
            <CrystalStarGlints variant="mini" accent="#ffffff" accent2="#fde68a" />
            <LuxuryMenuCommandIcon size={19} />
            <span className="text-[9px] font-extrabold tracking-wide leading-none text-white">
              Menu
            </span>
            {hasActiveSubFilter && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-amber-300 border border-white shadow-[0_0_8px_rgba(255,255,255,0.95)]"
              />
            )}
          </button>
        </div>
      )}

      {/* ==================== PRO CRYSTAL SETTINGS HUB (EXACT MENU POLISH + ROUNDED-SQUARE THEME CARDS) ==================== */}
      {settingsHubOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="IPTV Settings Hub"
          data-testid="iptv-settings-hub"
          className="fixed inset-0 z-[95] flex items-center justify-center p-2.5 sm:p-5 bg-black/45 backdrop-blur-lg"
          onClick={() => setSettingsHubOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="menu-glass-shell w-full max-w-3xl rounded-[28px] sm:rounded-[34px] p-4 sm:p-5 text-white max-h-[90vh] flex flex-col overflow-hidden"
          >
            {/* Modal Header (Menu-Grade Polish) */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/25 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="crystal-orb w-10 h-10 rounded-full flex items-center justify-center shrink-0">
                  <LuxuryMenuCommandIcon size={20} />
                </span>
                <div className="min-w-0">
                  <h2
                    className="text-sm sm:text-base font-black uppercase tracking-wider text-white truncate drop-shadow"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    S.TV+ Pro Settings
                  </h2>
                  <p className="text-[11px] font-semibold text-white/85 truncate">
                    {activeTheme.code} · {activeTheme.name} · iMPlayer Engine
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="iptv-view-vertical3d"
                  onClick={() => {
                    setBrowseViewMode('vertical3d');
                    setSettingsHubOpen(false);
                  }}
                  aria-label="Vertical 3D Crystal Grid View"
                  className={`menu-coral-pill h-9 rounded-full px-3.5 text-[11px] font-black text-white flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                    browseViewMode === 'vertical3d' ? 'menu-coral-pill-active' : ''
                  }`}
                >
                  <Grid2x2 className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10 hidden sm:inline">3D Grid</span>
                </button>
                <button
                  type="button"
                  data-testid="iptv-view-proguide"
                  onClick={() => {
                    setBrowseViewMode('proguide');
                    setSettingsHubOpen(false);
                  }}
                  aria-label="Category Sidebar & Poster Guide"
                  className={`menu-coral-pill h-9 rounded-full px-3.5 text-[11px] font-black text-white flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                    browseViewMode === 'proguide' ? 'menu-coral-pill-active' : ''
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10 hidden sm:inline">Guide</span>
                </button>
                {mode === 'STV' && (
                  <button
                    type="button"
                    data-testid="stv-sync-github-btn"
                    disabled={githubTvSyncing}
                    onClick={() => void loadGithubTvCatalog(true)}
                    aria-label="Sync Live GitHub Channels"
                    className="menu-coral-pill h-9 rounded-full px-3.5 text-[11px] font-black text-white flex items-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 relative z-10 ${githubTvSyncing ? 'animate-spin' : ''}`}
                    />
                    <span className="relative z-10">{githubTvSyncing ? 'Syncing' : 'Sync'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSettingsHubOpen(false)}
                  aria-label="Close IPTV Settings Hub"
                  className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-95 shrink-0"
                >
                  <X className="w-4 h-4 relative z-10" />
                </button>
              </div>
            </div>

            {/* Live Catalog Counts Strip (Glossy Crystal-Glass Cards) */}
            <div
              data-testid="iptv-live-counts-bar"
              className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2 pb-3 border-b border-white/20 shrink-0"
            >
              {[
                { label: 'Total', value: String(catalogStats.total), testId: 'count-total' },
                { label: 'Live TV', value: String(catalogStats.live), testId: 'count-live' },
                { label: 'Movies', value: String(catalogStats.movies), testId: 'count-movies' },
                { label: 'Series', value: String(catalogStats.series), testId: 'count-series' },
                { label: 'Favorites', value: String(favorites.length), testId: 'count-favorites' },
                {
                  label: parentalLocked ? '18+ Locked' : '18+ Open',
                  value: String(catalogStats.adult),
                  testId: 'count-adult',
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  data-testid={stat.testId}
                  className="crystal-glass rounded-2xl px-2.5 py-2 text-center"
                >
                  <div className="relative z-10 text-sm sm:text-base font-black text-white tabular-nums leading-tight drop-shadow">
                    {stat.value}
                  </div>
                  <div className="relative z-10 text-[9px] font-extrabold uppercase tracking-wider text-white/90 truncate mt-0.5">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>

            {/* 5 Menu-Grade Glossy Crystal Tab Pills */}
            <div className="mt-3 pb-3 border-b border-white/20 flex items-center justify-start sm:justify-between gap-2 overflow-x-auto no-scrollbar shrink-0">
              {(
                [
                  {
                    id: 'categories' as SettingsHubTab,
                    label: 'Categories',
                    icon: <LayoutGrid className="w-3.5 h-3.5 text-sky-200" />,
                    ariaLabel: 'Categories tab',
                    testId: 'hub-tab-categories',
                  },
                  {
                    id: 'library' as SettingsHubTab,
                    label: 'Library',
                    icon: <Heart className="w-3.5 h-3.5 text-rose-200" />,
                    ariaLabel: 'Library and Player defaults tab',
                    testId: 'hub-tab-library',
                  },
                  {
                    id: 'id' as SettingsHubTab,
                    label: 'IPTV ID',
                    icon: <KeyRound className="w-3.5 h-3.5 text-amber-200" />,
                    ariaLabel: 'IPTV Xtream and M3U Login tab',
                    testId: 'hub-tab-id',
                  },
                  {
                    id: 'parental' as SettingsHubTab,
                    label: 'Parental',
                    icon: parentalLocked ? (
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-200" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-200" />
                    ),
                    ariaLabel: 'Parental Control tab',
                    testId: 'hub-tab-parental',
                  },
                  {
                    id: 'themes' as SettingsHubTab,
                    label: '500 Themes',
                    icon: <Palette className="w-3.5 h-3.5 text-fuchsia-200" />,
                    ariaLabel: '500 Crystal Themes tab',
                    testId: 'hub-tab-themes',
                  },
                ] as const
              ).map((tabItem) => {
                const isActive = settingsHubTab === tabItem.id;
                return (
                  <button
                    key={tabItem.id}
                    type="button"
                    data-testid={tabItem.testId}
                    aria-label={tabItem.ariaLabel}
                    aria-pressed={isActive}
                    onClick={() => {
                      if (tabItem.id === 'id') setLoginError(null);
                      if (tabItem.id === 'parental') setPinError(null);
                      setSettingsHubTab(tabItem.id);
                    }}
                    className={`menu-coral-pill h-10 px-3 sm:px-3.5 rounded-full flex items-center gap-2 text-xs font-black text-white whitespace-nowrap cursor-pointer active:scale-95 shrink-0 sm:flex-1 sm:justify-center ${
                      isActive ? 'menu-coral-pill-active' : ''
                    }`}
                  >
                    <span className="relative z-10 w-6 h-6 rounded-full crystal-orb flex items-center justify-center shrink-0">
                      {tabItem.icon}
                    </span>
                    <span className="relative z-10">{tabItem.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Body */}
            <div className="mt-3 flex-1 min-h-0 overflow-y-auto crystal-scroll pr-1">
              {/* TAB 1: CANONICAL CATEGORIES (India First, Adult Strictly Last Only When Unlocked) */}
              {settingsHubTab === 'categories' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter('ALL');
                        setBrowseOrientation('vertical');
                        setSettingsHubOpen(false);
                      }}
                      aria-label="All channels"
                      className={`menu-coral-pill h-10 px-4 rounded-full flex items-center gap-2 text-xs font-black text-white cursor-pointer active:scale-95 ${
                        categoryFilter === 'ALL' ? 'menu-coral-pill-active' : ''
                      }`}
                    >
                      <span className="relative z-10 w-6 h-6 rounded-full crystal-orb flex items-center justify-center shrink-0">
                        <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                      </span>
                      <span className="relative z-10">
                        All Channels ({sectionChannelsWithoutCat.length})
                      </span>
                    </button>

                    {catalogStats.adult > 0 && parentalLocked && (
                      <button
                        type="button"
                        onClick={() => setSettingsHubTab('parental')}
                        className="menu-coral-pill rounded-2xl px-3.5 py-2 text-left cursor-pointer active:scale-95"
                      >
                        <div className="relative z-10 text-[11px] font-extrabold text-white flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-amber-200" />
                          <span>{catalogStats.adult} Adult (18+) Hidden</span>
                        </div>
                        <div className="relative z-10 text-[9.5px] font-semibold text-white/85">
                          Locked by Parental PIN · Tap to manage
                        </div>
                      </button>
                    )}
                  </div>

                  {GROUP_ORDER.map((group) => {
                    const cats = groupedCategories.get(group) || [];
                    if (cats.length === 0) return null;
                    return (
                      <div key={group} className="space-y-2.5">
                        <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-white/95 border-b border-white/20 pb-1">
                          {GROUP_LABELS[group]}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {cats.map((cat) => {
                            const selected = categoryFilter === cat.id;
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => {
                                  setCategoryFilter(cat.id);
                                  setBrowseOrientation('vertical');
                                  setSettingsHubOpen(false);
                                }}
                                className={`menu-coral-pill rounded-2xl p-2.5 flex items-center gap-2.5 text-left cursor-pointer active:scale-95 ${
                                  selected ? 'menu-coral-pill-active' : ''
                                }`}
                              >
                                <span className="relative z-10 w-9 h-9 rounded-full crystal-orb flex items-center justify-center text-white shrink-0">
                                  {renderCategoryOrbIcon(cat.id)}
                                </span>
                                <div className="relative z-10 min-w-0 flex-1">
                                  <div className="text-[11px] font-extrabold leading-tight text-white truncate">
                                    {cat.label}
                                  </div>
                                  <div className="text-[9.5px] font-bold text-white/80 tabular-nums mt-0.5">
                                    {cat.count} ch
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 2: LIBRARY & IMPLAYER ENGINE DEFAULTS */}
              {settingsHubTab === 'library' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSection('FAV');
                        setBrowseOrientation('vertical');
                        setSettingsHubOpen(false);
                      }}
                      aria-label="Show Favorite channels"
                      className={`menu-coral-pill rounded-2xl p-3 flex items-center gap-2.5 text-left cursor-pointer active:scale-95 ${
                        section === 'FAV' ? 'menu-coral-pill-active' : ''
                      }`}
                    >
                      <span className="relative z-10 w-8 h-8 rounded-full crystal-orb flex items-center justify-center shrink-0">
                        <Heart className="w-4 h-4 text-rose-300" />
                      </span>
                      <div className="relative z-10 min-w-0">
                        <div className="text-xs font-black text-white truncate">Favorites</div>
                        <div className="text-[10px] font-bold text-white/80 tabular-nums">
                          {favorites.length} saved
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSection('RECENT');
                        setBrowseOrientation('vertical');
                        setSettingsHubOpen(false);
                      }}
                      aria-label="Show Recently watched channels"
                      className={`menu-coral-pill rounded-2xl p-3 flex items-center gap-2.5 text-left cursor-pointer active:scale-95 ${
                        section === 'RECENT' ? 'menu-coral-pill-active' : ''
                      }`}
                    >
                      <span className="relative z-10 w-8 h-8 rounded-full crystal-orb flex items-center justify-center shrink-0">
                        <Clock className="w-4 h-4 text-sky-200" />
                      </span>
                      <div className="relative z-10 min-w-0">
                        <div className="text-xs font-black text-white truncate">Recent</div>
                        <div className="text-[10px] font-bold text-white/80 tabular-nums">
                          {recents.length} watched
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setBrowseOrientation((o) =>
                          o === 'vertical' ? 'horizontal' : 'vertical'
                        );
                        setSettingsHubOpen(false);
                      }}
                      aria-label="Toggle 3D Wall or Player View"
                      className="menu-coral-pill rounded-2xl p-3 flex items-center gap-2.5 text-left cursor-pointer active:scale-95"
                    >
                      <span className="relative z-10 w-8 h-8 rounded-full crystal-orb flex items-center justify-center shrink-0">
                        {browseOrientation === 'vertical' ? (
                          <Play className="w-4 h-4 text-emerald-200" />
                        ) : (
                          <Grid2x2 className="w-4 h-4 text-amber-200" />
                        )}
                      </span>
                      <div className="relative z-10 min-w-0">
                        <div className="text-xs font-black text-white truncate">
                          {browseOrientation === 'vertical' ? 'Player View' : '3D Wall'}
                        </div>
                        <div className="text-[10px] font-bold text-white/80 truncate">
                          Switch view
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSettingsHubOpen(false);
                        onOpenSettings();
                      }}
                      aria-label="Open Global App Settings"
                      className="menu-coral-pill rounded-2xl p-3 flex items-center gap-2.5 text-left cursor-pointer active:scale-95"
                    >
                      <span className="relative z-10 w-8 h-8 rounded-full crystal-orb flex items-center justify-center shrink-0">
                        <SlidersHorizontal className="w-4 h-4 text-amber-200" />
                      </span>
                      <div className="relative z-10 min-w-0">
                        <div className="text-xs font-black text-white truncate">App Settings</div>
                        <div className="text-[10px] font-bold text-white/80 truncate">
                          Full menu
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* iMPlayer Engine Defaults */}
                  <div className="crystal-glass rounded-2xl p-4 space-y-3">
                    <div className="relative z-10 text-[11px] font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                      <Cpu className="w-4 h-4 text-amber-200" />
                      <span>iMPlayer Instant-Zap Defaults</span>
                    </div>

                    <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-extrabold uppercase text-white/85">
                          Decoder Engine
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {IMPLAYER_DECODERS.map((dec) => (
                            <button
                              key={dec.id}
                              type="button"
                              onClick={() => {
                                setImDecoder(dec.id);
                                onToast(`Default Decoder · ${dec.label}`);
                              }}
                              className={`menu-coral-pill h-10 px-4 rounded-full font-mono text-xs font-black text-white flex items-center justify-center cursor-pointer active:scale-95 ${
                                imDecoder === dec.id ? 'menu-coral-pill-active' : ''
                              }`}
                            >
                              <span className="relative z-10">{dec.short}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[10px] font-extrabold uppercase text-white/85">
                          Zap Buffer Mode
                        </div>
                        <div className="crystal-3d-input rounded-full px-3.5 py-2">
                          <select
                            value={imBufferMode}
                            onChange={(e) => {
                              setImBufferMode(e.target.value);
                              onToast(`Buffer · ${e.target.value}`);
                            }}
                            className="relative z-10 w-full bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
                          >
                            {IMPLAYER_BUFFERS.map((b) => (
                              <option key={b} value={b} className="text-purple-950">
                                {b}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[10px] font-extrabold uppercase text-white/85">
                          Player Engine
                        </div>
                        <div className="menu-coral-pill menu-coral-pill-active w-full h-10 rounded-full px-4 flex items-center text-xs font-black text-amber-100">
                          <span className="relative z-10">iMPlayer (Direct)</span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[10px] font-extrabold uppercase text-white/85">
                          Player User-Agent
                        </div>
                        <div className="crystal-3d-input rounded-full px-3.5 py-2">
                          <select
                            value={imUserAgent}
                            onChange={(e) => {
                              setImUserAgent(e.target.value);
                              onToast(`User-Agent · ${e.target.value.split('/')[0]}`);
                            }}
                            className="relative z-10 w-full bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
                          >
                            {IMPLAYER_USER_AGENTS.map((ua) => (
                              <option key={ua} value={ua} className="text-purple-950">
                                {ua.split('/')[0]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: REAL XTREAM CODES & M3U PLAYLIST LOGIN */}
              {settingsHubTab === 'id' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2.5 max-w-sm mx-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginTab('xtream');
                        setLoginError(null);
                      }}
                      aria-label="Xtream Codes login"
                      className={`menu-coral-pill h-10 px-4 rounded-full flex items-center justify-center gap-2 text-xs font-black text-white cursor-pointer active:scale-95 ${
                        loginTab === 'xtream' ? 'menu-coral-pill-active' : ''
                      }`}
                    >
                      <span className="relative z-10 w-6 h-6 rounded-full crystal-orb flex items-center justify-center shrink-0">
                        <KeyRound className="w-3.5 h-3.5 text-amber-200" />
                      </span>
                      <span className="relative z-10">Xtream ID</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginTab('m3u');
                        setLoginError(null);
                      }}
                      aria-label="M3U Playlist import"
                      className={`menu-coral-pill h-10 px-4 rounded-full flex items-center justify-center gap-2 text-xs font-black text-white cursor-pointer active:scale-95 ${
                        loginTab === 'm3u' ? 'menu-coral-pill-active' : ''
                      }`}
                    >
                      <span className="relative z-10 w-6 h-6 rounded-full crystal-orb flex items-center justify-center shrink-0">
                        <Link2 className="w-3.5 h-3.5 text-sky-200" />
                      </span>
                      <span className="relative z-10">M3U Link</span>
                    </button>
                  </div>

                  {loginError && (
                    <div className="rounded-2xl px-4 py-2.5 text-xs font-bold text-white border border-rose-200/80 bg-rose-500/45 backdrop-blur-md">
                      {loginError}
                    </div>
                  )}

                  {loginTab === 'xtream' ? (
                    <form onSubmit={handleSaveXtreamAccount} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="crystal-3d-input rounded-full px-4 py-2.5">
                          <input
                            type="text"
                            value={xtName}
                            onChange={(e) => setXtName(e.target.value)}
                            placeholder="Account Name (optional)"
                            className="relative z-10 w-full bg-transparent text-xs font-bold text-white placeholder:text-white/80 focus:outline-none"
                          />
                        </div>
                        <div className="crystal-3d-input rounded-full px-4 py-2.5">
                          <input
                            type="text"
                            value={xtServer}
                            onChange={(e) => {
                              const rawVal = e.target.value;
                              if (/username=.*password=/i.test(rawVal)) {
                                const parsed = extractXtreamFromPastedUrl(rawVal);
                                setXtServer(parsed.server);
                                if (parsed.username && !xtUser.trim()) setXtUser(parsed.username);
                                if (parsed.password && !xtPass.trim()) setXtPass(parsed.password);
                              } else {
                                setXtServer(rawVal);
                              }
                            }}
                            onPaste={(e) => {
                              const pasted = e.clipboardData.getData('text');
                              if (!pasted) return;
                              const parsed = extractXtreamFromPastedUrl(pasted);
                              if (parsed.username || parsed.password || /player_api|get\.php/i.test(pasted)) {
                                e.preventDefault();
                                setXtServer(parsed.server);
                                if (parsed.username && !xtUser.trim()) setXtUser(parsed.username);
                                if (parsed.password && !xtPass.trim()) setXtPass(parsed.password);
                              }
                            }}
                            placeholder="Server URL (http://host:port)"
                            required
                            className="relative z-10 w-full bg-transparent text-xs font-bold text-white placeholder:text-white/80 focus:outline-none"
                          />
                        </div>
                        <div className="crystal-3d-input rounded-full px-4 py-2.5">
                          <input
                            type="text"
                            value={xtUser}
                            onChange={(e) => setXtUser(e.target.value)}
                            placeholder="Username"
                            required
                            className="relative z-10 w-full bg-transparent text-xs font-bold text-white placeholder:text-white/80 focus:outline-none"
                          />
                        </div>
                        <div className="crystal-3d-input rounded-full px-4 py-2.5">
                          <input
                            type="password"
                            value={xtPass}
                            onChange={(e) => setXtPass(e.target.value)}
                            placeholder="Password"
                            required
                            className="relative z-10 w-full bg-transparent text-xs font-bold text-white placeholder:text-white/80 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setXtFormat('m3u8')}
                            className={`menu-coral-pill h-10 px-5 rounded-full text-xs font-black text-white flex items-center justify-center cursor-pointer active:scale-95 ${
                              xtFormat === 'm3u8' ? 'menu-coral-pill-active' : ''
                            }`}
                          >
                            <span className="relative z-10">HLS</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setXtFormat('ts')}
                            className={`menu-coral-pill h-10 px-5 rounded-full text-xs font-black text-white flex items-center justify-center cursor-pointer active:scale-95 ${
                              xtFormat === 'ts' ? 'menu-coral-pill-active' : ''
                            }`}
                          >
                            <span className="relative z-10">TS</span>
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={isConnecting}
                          className="menu-coral-pill menu-coral-pill-active h-11 px-6 rounded-full flex items-center justify-center gap-2 text-xs font-black text-white cursor-pointer disabled:opacity-50 active:scale-95"
                          aria-label="Connect Xtream Codes"
                          title="Connect Xtream Codes"
                        >
                          <span className="relative z-10 flex items-center gap-2">
                            {isConnecting ? (
                              <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                              <Check className="w-4 h-4" />
                            )}
                            <span>{isConnecting ? 'Connecting…' : 'Connect'}</span>
                          </span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleImportM3u} className="space-y-3">
                      <div className="crystal-3d-input rounded-2xl px-4 py-2.5">
                        <textarea
                          rows={4}
                          value={m3uInput}
                          onChange={(e) => setM3uInput(e.target.value)}
                          placeholder="Paste M3U playlist URL (https://.../playlist.m3u) or #EXTM3U content…"
                          className="relative z-10 w-full bg-transparent text-xs font-semibold text-white placeholder:text-white/80 focus:outline-none resize-none"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="menu-coral-pill h-10 px-4 rounded-full text-xs font-black text-white flex items-center gap-1.5 cursor-pointer active:scale-95">
                            <Upload className="w-3.5 h-3.5 relative z-10" />
                            <span className="relative z-10">Open Local .m3u</span>
                            <input
                              type="file"
                              accept=".m3u,.m3u8,.txt"
                              onChange={handleLocalM3uFileUpload}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            disabled={isConnecting}
                            onClick={() => void handleLoadGithubPackIntoIptv()}
                            className="menu-coral-pill h-10 px-4 rounded-full text-xs font-black text-white flex items-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50"
                          >
                            <DownloadCloud className="w-3.5 h-3.5 relative z-10 text-emerald-200" />
                            <span className="relative z-10">GitHub TV (1,300+)</span>
                          </button>
                        </div>
                        <button
                          type="submit"
                          disabled={isConnecting}
                          aria-label="Import M3U Playlist"
                          title="Import M3U Playlist"
                          className="menu-coral-pill menu-coral-pill-active h-10 px-5 rounded-full flex items-center gap-2 text-xs font-black text-white cursor-pointer active:scale-95 disabled:opacity-50"
                        >
                          <span className="relative z-10 flex items-center gap-1.5">
                            {isConnecting ? (
                              <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                              <Check className="w-4 h-4" />
                            )}
                            <span>Import</span>
                          </span>
                        </button>
                      </div>

                      {/* Optional Public IPTV-Org Directory (iptv-org/iptv) — adds alongside user's Xtream ID */}
                      <div className="pt-2.5 border-t border-white/20 space-y-2">
                        <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-cyan-200">
                          IPTV-Org Free Public Playlists (Optional)
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {(
                            [
                              { code: 'in', label: 'India' },
                              { code: 'us', label: 'USA' },
                              { code: 'gb', label: 'UK' },
                              { code: 'ca', label: 'Canada' },
                              { code: 'ae', label: 'UAE' },
                            ] as const
                          ).map((pack) => (
                            <button
                              key={pack.code}
                              type="button"
                              disabled={isConnecting}
                              onClick={() =>
                                void handleLoadIptvOrgPublicPack(pack.code, pack.label)
                              }
                              className="menu-coral-pill h-8 px-3 rounded-full text-[11px] font-black text-white flex items-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50"
                            >
                              <Globe2 className="w-3 h-3 relative z-10 text-cyan-200" />
                              <span className="relative z-10">IPTV-Org {pack.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </form>
                  )}

                  {/* Saved Xtream Accounts */}
                  {xtreamAccounts.length > 0 && (
                    <div className="space-y-2 pt-2.5 border-t border-white/20">
                      <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-white/95">
                        Saved IPTV Accounts ({xtreamAccounts.length})
                      </div>
                      {xtreamAccounts.map((acc) => (
                        <div
                          key={acc.id}
                          className="crystal-glass rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="relative z-10 min-w-0">
                            <div className="text-xs font-extrabold text-white truncate">
                              {acc.name}
                            </div>
                            <div className="text-[10px] font-medium text-white/85 truncate">
                              {acc.username} · {acc.server}
                            </div>
                          </div>
                          <div className="relative z-10 flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={isConnecting}
                              onClick={() =>
                                void connectXtreamCredentials({
                                  accountId: acc.id,
                                  accountName: acc.name,
                                  server: acc.server,
                                  username: acc.username,
                                  password: acc.password,
                                  format: acc.streamFormat,
                                  saveAccount: true,
                                })
                              }
                              aria-label={`Sync ${acc.name}`}
                              className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-95"
                            >
                              <RefreshCw className="w-3.5 h-3.5 relative z-10" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setXtreamAccounts((prev) =>
                                  prev.filter((x) => x.id !== acc.id)
                                );
                                setCustomChannels((prev) =>
                                  prev.filter((c) => c.xtreamAccountId !== acc.id)
                                );
                                if (xtreamMeta?.accountId === acc.id) {
                                  setXtreamMeta(null);
                                  setXtreamQueryItems([]);
                                  setXtreamQueryTotal(0);
                                  setXtreamQueryHasMore(false);
                                }
                                onToast(`Removed ${acc.name}`);
                              }}
                              aria-label={`Delete ${acc.name}`}
                              className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center text-rose-200 cursor-pointer active:scale-95"
                            >
                              <Trash2 className="w-3.5 h-3.5 relative z-10" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {customChannels.length > 0 && (
                    <div className="flex items-center justify-between pt-2.5 border-t border-white/20">
                      <span className="text-[11px] font-bold text-white/90">
                        Imported IPTV Catalog:{' '}
                        {(xtreamMeta
                          ? xtreamMeta.totals.live +
                            xtreamMeta.totals.movies +
                            xtreamMeta.totals.series
                          : customChannels.length
                        ).toLocaleString()}{' '}
                        items
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomChannels([]);
                          setXtreamMeta(null);
                          setXtreamQueryItems([]);
                          setXtreamQueryTotal(0);
                          setXtreamQueryHasMore(false);
                          onToast('Cleared imported IPTV channels');
                        }}
                        aria-label="Clear imported channels"
                        className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center text-rose-200 cursor-pointer active:scale-95"
                        title="Clear imported channels"
                      >
                        <Trash2 className="w-3.5 h-3.5 relative z-10" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: PARENTAL CONTROL (STRICT ADULT / XXX ISOLATION & PIN LOCK) */}
              {settingsHubTab === 'parental' && (
                <div data-testid="iptv-parental-panel" className="space-y-3.5">
                  <div className="crystal-glass rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div className="relative z-10 space-y-1">
                      <div className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-2">
                        {parentalLocked ? (
                          <Lock className="w-4 h-4 text-amber-200" />
                        ) : (
                          <Unlock className="w-4 h-4 text-rose-200" />
                        )}
                        <span>
                          {parentalLocked
                            ? 'Adult (18+ / XXX) LOCKED & Hidden'
                            : 'Adult (18+ / XXX) UNLOCKED (Last Category Only)'}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-white/85">
                        {catalogStats.adult} Adult / XXX channels detected and isolated from India
                        Entertainment, Movies &amp; Series.
                      </p>
                    </div>
                    {!parentalLocked && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateParental?.(true);
                          onToast('Adult (18+) Locked Immediately');
                        }}
                        className="relative z-10 menu-coral-pill menu-coral-pill-active h-10 px-4 rounded-full flex items-center gap-1.5 text-xs font-black text-white shrink-0 cursor-pointer active:scale-95"
                        aria-label="Lock Adult channels immediately"
                        title="Lock Now"
                      >
                        <Lock className="w-3.5 h-3.5 relative z-10" />
                        <span className="relative z-10">Lock Now</span>
                      </button>
                    )}
                  </div>

                  {pinError && (
                    <div className="rounded-2xl px-4 py-2 text-xs font-bold text-white border border-rose-200/80 bg-rose-500/45">
                      {pinError}
                    </div>
                  )}

                  {/* Verify PIN to Lock / Unlock */}
                  <form
                    onSubmit={handleToggleParentalPin}
                    className="crystal-glass rounded-2xl p-4 space-y-2.5"
                  >
                    <div className="relative z-10 text-[10.5px] font-extrabold uppercase tracking-wider text-white">
                      {parentalLocked
                        ? 'Enter 4-Digit PIN to Unlock Adult (18+)'
                        : 'Enter 4-Digit PIN to Lock Adult (18+)'}
                    </div>
                    <div className="relative z-10 flex items-center gap-2.5">
                      <div className="crystal-3d-input flex-1 rounded-full px-4 py-2.5">
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={pinInput}
                          onChange={(e) =>
                            setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                          placeholder={`PIN (Default: ${parentalPin})`}
                          aria-label="Parental Control PIN"
                          className="relative z-10 w-full bg-transparent text-xs font-mono font-bold tracking-widest text-white placeholder:text-white/80 focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        className="menu-coral-pill menu-coral-pill-active h-10 px-5 rounded-full flex items-center justify-center gap-1.5 text-xs font-black text-white cursor-pointer shrink-0 active:scale-95"
                        aria-label={
                          parentalLocked ? 'Unlock Parental Control' : 'Lock Parental Control'
                        }
                      >
                        <span className="relative z-10 flex items-center gap-1.5">
                          {parentalLocked ? (
                            <Unlock className="w-3.5 h-3.5" />
                          ) : (
                            <Lock className="w-3.5 h-3.5" />
                          )}
                          <span>{parentalLocked ? 'Unlock' : 'Lock'}</span>
                        </span>
                      </button>
                    </div>
                  </form>

                  {/* Change 4-Digit PIN */}
                  <form
                    onSubmit={handleChangeParentalPin}
                    className="crystal-glass rounded-2xl p-4 space-y-2.5"
                  >
                    <div className="relative z-10 text-[10.5px] font-extrabold uppercase tracking-wider text-white">
                      Change 4-Digit Parental PIN
                    </div>
                    <div className="relative z-10 flex items-center gap-2.5">
                      <div className="crystal-3d-input flex-1 rounded-full px-4 py-2.5">
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={newPinInput}
                          onChange={(e) =>
                            setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                          placeholder="New 4-digit PIN"
                          aria-label="New Parental PIN"
                          className="relative z-10 w-full bg-transparent text-xs font-mono font-bold tracking-widest text-white placeholder:text-white/80 focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        className="menu-coral-pill menu-coral-pill-active h-10 px-5 rounded-full flex items-center justify-center gap-1.5 text-xs font-black text-white cursor-pointer shrink-0 active:scale-95"
                        aria-label="Save new Parental PIN"
                      >
                        <Check className="w-3.5 h-3.5 relative z-10" />
                        <span className="relative z-10">Save</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 5: 500 APP-WIDE CRYSTAL COLOR THEMES — ROUNDED-SQUARE CARDS */}
              {settingsHubTab === 'themes' && (
                <div data-testid="iptv-themes-500-panel" className="space-y-3">
                  {/* Active Theme Header + Search + Randomize + Reset #001 */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="crystal-3d-input flex-1 min-w-[180px] rounded-full px-4 py-2 flex items-center gap-2">
                      <Search className="w-3.5 h-3.5 text-white shrink-0 relative z-10" />
                      <input
                        type="text"
                        value={themeSearch}
                        onChange={(e) => setThemeSearch(e.target.value)}
                        placeholder={`Search ${CRYSTAL_THEMES_500.length} crystal themes (#001–#500)…`}
                        aria-label="Search 500 crystal themes"
                        className="relative z-10 w-full bg-transparent text-xs font-bold text-white placeholder:text-white/80 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const rand =
                          CRYSTAL_THEMES_500[
                            Math.floor(Math.random() * CRYSTAL_THEMES_500.length)
                          ];
                        onSelectAppTheme?.(rand.id);
                        onToast(`Theme ${rand.code} · ${rand.name}`);
                      }}
                      aria-label="Random crystal theme"
                      title="Random Crystal Theme"
                      className="crystal-orb w-10 h-10 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-95 shrink-0"
                    >
                      <Shuffle className="w-4 h-4 relative z-10" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectAppTheme?.(DEFAULT_CRYSTAL_THEME_500.id);
                        onToast('Restored #001 Crystal Violet Rose');
                      }}
                      aria-label="Reset to Crystal Violet Rose theme"
                      title="Default #001 Crystal Violet Rose"
                      className="menu-coral-pill h-10 px-3.5 rounded-full flex items-center gap-1.5 text-[11px] font-black text-white cursor-pointer active:scale-95 shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5 relative z-10 text-amber-200" />
                      <span className="relative z-10">#001</span>
                    </button>
                  </div>

                  {/* 10 Vibrant Color Family Selectors (Menu Glossy Pills) */}
                  <WindowsMouseScrollRow
                    ariaLabel="Crystal theme families"
                    scrollStep={220}
                    innerClassName="gap-1.5 py-1"
                  >
                    <button
                      type="button"
                      onClick={() => setThemeFamily('ALL')}
                      className={`menu-coral-pill h-8 px-3.5 rounded-full text-[10.5px] font-black whitespace-nowrap cursor-pointer active:scale-95 shrink-0 ${
                        themeFamily === 'ALL' ? 'menu-coral-pill-active' : ''
                      }`}
                    >
                      <span className="relative z-10">All ({CRYSTAL_THEMES_500.length})</span>
                    </button>
                    {CRYSTAL_THEME_FAMILIES.map((fam) => (
                      <button
                        key={fam}
                        type="button"
                        onClick={() => setThemeFamily(fam)}
                        className={`menu-coral-pill h-8 px-3.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer active:scale-95 shrink-0 ${
                          themeFamily === fam ? 'menu-coral-pill-active' : ''
                        }`}
                      >
                        <span className="relative z-10">{fam}</span>
                      </button>
                    ))}
                  </WindowsMouseScrollRow>

                  <div className="flex items-center justify-between text-[11px] font-bold text-white/95 px-0.5">
                    <span>
                      Active: {activeTheme.code} · {activeTheme.name}
                    </span>
                    <span className="tabular-nums">
                      {Math.min(themePageLimit, filtered500Themes.length)} /{' '}
                      {filtered500Themes.length} Themes
                    </span>
                  </div>

                  {/* Rounded-Square Glossy Crystal Theme Cards (#001..#500) */}
                  <div
                    data-testid="themes-500-grid"
                    className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 pt-1"
                  >
                    {filtered500Themes.slice(0, themePageLimit).map((th) => {
                      const active = th.id === activeTheme.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          data-testid={`theme-orb-${th.id}`}
                          onClick={() => {
                            onSelectAppTheme?.(th.id);
                            onToast(`${th.code} · ${th.name}`);
                          }}
                          style={{
                            background: th.swatch,
                            boxShadow: active
                              ? `0 0 0 2.5px #FFFFFF, 0 12px 24px -6px rgba(0,0,0,0.58), 0 0 22px ${th.accentGlow}`
                              : '0 8px 18px -6px rgba(0,0,0,0.48), inset 0 1.5px 3px rgba(255,255,255,0.75)',
                          }}
                          className={`group relative aspect-square rounded-2xl overflow-hidden flex flex-col justify-between p-2 text-left cursor-pointer transition-transform duration-150 hover:scale-[1.04] active:scale-95 border-2 ${
                            active ? 'border-white scale-[1.03]' : 'border-white/65 hover:border-white'
                          }`}
                        >
                          {/* Top glossy crystal dome reflection */}
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-1 top-1 h-[42%] rounded-xl"
                            style={{
                              background:
                                'linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.12) 55%, rgba(255,255,255,0) 100%)',
                            }}
                          />
                          <div className="relative z-10 flex items-center justify-between gap-1 w-full">
                            <span className="px-1.5 py-0.5 rounded-lg bg-black/35 backdrop-blur-sm border border-white/40 text-[9px] font-mono font-black text-white">
                              {th.code}
                            </span>
                            {active && (
                              <span className="w-5 h-5 rounded-full bg-white text-slate-900 flex items-center justify-center shadow">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <div className="relative z-10 rounded-xl bg-black/42 backdrop-blur-md border border-white/25 px-2 py-1">
                            <div className="text-[10px] font-extrabold leading-tight text-white line-clamp-2 drop-shadow">
                              {th.name}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {themePageLimit < filtered500Themes.length && (
                    <div className="pt-2 flex justify-center">
                      <button
                        type="button"
                        onClick={() => setThemePageLimit((n) => n + 80)}
                        className="menu-coral-pill menu-coral-pill-active h-10 px-6 rounded-full text-xs font-black text-white cursor-pointer active:scale-95"
                      >
                        <span className="relative z-10">
                          Load More Themes ({filtered500Themes.length - themePageLimit} remaining)
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== XTREAM SERIES EPISODE PICKER MODAL ==================== */}
      {seriesModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Series Episodes"
          className="fixed inset-0 z-[96] flex items-center justify-center p-3 sm:p-5 bg-black/45 backdrop-blur-lg"
          onClick={() => setSeriesModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="menu-glass-shell w-full max-w-lg rounded-[28px] p-4 sm:p-5 text-white max-h-[82vh] flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/20 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                  {seriesModal.channel.name}
                </h3>
                <p className="text-[11px] font-medium text-white/80">
                  Select Season &amp; Episode
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSeriesModal(null)}
                aria-label="Close episodes"
                className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-95"
              >
                <X className="w-4 h-4 relative z-10" />
              </button>
            </div>

            <div className="mt-3 flex-1 min-h-0 overflow-y-auto crystal-scroll space-y-3">
              {seriesModal.loading ? (
                <div className="py-10 text-center text-xs font-bold text-white">
                  Loading seasons &amp; episodes…
                </div>
              ) : seriesModal.error ? (
                <div className="py-8 text-center text-xs font-bold text-rose-100">
                  {seriesModal.error}
                </div>
              ) : (
                <>
                  <WindowsMouseScrollRow
                    ariaLabel="Series seasons"
                    scrollStep={200}
                    innerClassName="gap-2 py-0.5"
                  >
                    {seriesModal.seasons.map((s) => (
                      <button
                        key={s.seasonNumber}
                        type="button"
                        onClick={() =>
                          setSeriesModal((cur) =>
                            cur ? { ...cur, activeSeason: s.seasonNumber } : null
                          )
                        }
                        className={`menu-coral-pill h-10 px-4 rounded-full text-xs font-black text-white shrink-0 flex items-center justify-center cursor-pointer active:scale-95 ${
                          seriesModal.activeSeason === s.seasonNumber
                            ? 'menu-coral-pill-active'
                            : ''
                        }`}
                      >
                        <span className="relative z-10">S{s.seasonNumber}</span>
                      </button>
                    ))}
                  </WindowsMouseScrollRow>

                  <div className="space-y-2">
                    {(
                      seriesModal.seasons.find(
                        (s) => s.seasonNumber === seriesModal.activeSeason
                      )?.episodes || []
                    ).map((ep) => (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() =>
                          handlePlaySeriesEpisode(
                            seriesModal.channel,
                            seriesModal.activeSeason,
                            ep
                          )
                        }
                        className="menu-coral-pill w-full rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer active:scale-95"
                      >
                        <div className="relative z-10 min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            E{ep.episodeNum} · {ep.title}
                          </div>
                        </div>
                        <span className="relative z-10 crystal-orb w-8 h-8 rounded-full flex items-center justify-center text-white shrink-0">
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5 relative z-10" />
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
