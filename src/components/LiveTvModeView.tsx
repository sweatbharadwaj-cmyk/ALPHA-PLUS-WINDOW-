import React, { useEffect, useMemo, useState } from 'react';
import {
  Baby,
  Check,
  Clapperboard,
  Clock,
  Compass,
  Cpu,
  DownloadCloud,
  Film,
  Flame,
  Globe2,
  Grid2x2,
  Heart,
  Home,
  KeyRound,
  Layers,
  LayoutGrid,
  Link2,
  Lock,
  Music,
  Newspaper,
  Palette,
  Play,
  Radio,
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
import { CrystalHexGem, CrystalOrbButton } from './CrystalOrbButton';
import { CosmicStarfield } from './CosmicStarfield';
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
  filterIptvChannels,
  getXtreamHlsFallbackUrl,
  parseIptvM3uText,
  pushRecentChannel,
  stepWheelIndex,
  validateXtreamCredentials,
} from '../utils/iptvLogic';
import {
  CRYSTAL_THEME_FAMILIES,
  CRYSTAL_THEMES_500,
  CrystalTheme500,
  CrystalThemeFamily,
  DEFAULT_CRYSTAL_THEME_500,
  filterCrystalThemes500,
} from '../utils/themeCatalog';

interface LiveTvModeViewProps {
  mode: AppMode;
  portrait: boolean;
  accent: string;
  decoder: string;
  aspectRatio: string;
  activeTheme?: CrystalTheme500;
  onSelectAppTheme?: (themeId: string) => void;
  parentalLocked?: boolean;
  parentalPin?: string;
  onUpdateParental?: (locked: boolean, newPin?: string) => void;
  onCycleAspect: () => void;
  onBackHome: () => void;
  onOpenRadio: () => void;
  onOpenSettings: () => void;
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
const DEAD_CH_STORAGE_KEY = 'stv_iptv_dead_channels_v2';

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

/** Radiant Translucent Crystal Round Orb Button — ZERO black/dark fill! */
const CrystalHeaderOrb: React.FC<{
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  theme: CrystalTheme500;
  onClick: () => void;
  ariaLabel: string;
  testId?: string;
  badgeDot?: boolean;
}> = ({ label, icon, active = false, theme, onClick, ariaLabel, testId, badgeDot = false }) => (
  <button
    type="button"
    data-testid={testId}
    onClick={onClick}
    aria-label={ariaLabel}
    aria-pressed={active}
    className="group flex flex-col items-center gap-1 shrink-0 cursor-pointer focus-visible:outline-none"
  >
    <span
      style={{
        background: active
          ? `conic-gradient(from 215deg, #FFFFFF 0deg, ${theme.accent} 70deg, #FDE68A 150deg, ${theme.accentSecondary} 245deg, #FFFFFF 360deg)`
          : `conic-gradient(from 210deg, rgba(255,255,255,0.88) 0deg, ${theme.accent}99 95deg, rgba(255,255,255,0.48) 190deg, ${theme.accentSecondary}aa 285deg, rgba(255,255,255,0.88) 360deg)`,
        padding: active ? '2px' : '1.5px',
        boxShadow: active
          ? `0 10px 24px -5px rgba(58,12,86,0.45), 0 0 20px -2px ${theme.accentGlow}`
          : `0 8px 18px -6px rgba(58,12,86,0.36), 0 0 12px -4px ${theme.accentGlow}`,
      }}
      className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-200 group-hover:scale-105 group-active:scale-95 ${
        active ? 'scale-[1.06]' : ''
      }`}
    >
      <span
        style={{
          background: active ? theme.orbActive : theme.orbIdle,
          backdropFilter: 'blur(18px) saturate(185%)',
          WebkitBackdropFilter: 'blur(18px) saturate(185%)',
          boxShadow: active
            ? 'inset 0 2px 5px rgba(255,255,255,0.72), inset 0 -2px 5px rgba(88,18,128,0.35)'
            : 'inset 0 1.5px 4px rgba(255,255,255,0.58), inset 0 -2px 4px rgba(88,18,128,0.28)',
        }}
        className="relative w-full h-full rounded-full flex items-center justify-center overflow-hidden text-white"
      >
        {/* Specular crystal dome reflection */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-[1.5px] inset-x-[16%] h-[38%] rounded-full"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.04) 100%)',
          }}
        />
        <span className="relative z-10 flex items-center justify-center drop-shadow-[0_1px_4px_rgba(68,14,96,0.55)]">
          {icon}
        </span>
      </span>

      {badgeDot && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-300 border border-white shadow-[0_0_8px_rgba(253,224,71,0.95)]"
        />
      )}
    </span>

    <span
      className={`text-[9.5px] sm:text-[10px] font-bold tracking-wide leading-none whitespace-nowrap transition-colors ${
        active ? 'text-white' : 'text-white/90 group-hover:text-white'
      }`}
      style={{ textShadow: '0 1px 6px rgba(56,12,86,0.68)' }}
    >
      {label}
    </span>
  </button>
);

export const LiveTvModeView: React.FC<LiveTvModeViewProps> = ({
  mode,
  portrait,
  accent,
  activeTheme = DEFAULT_CRYSTAL_THEME_500,
  onSelectAppTheme,
  parentalLocked = true,
  parentalPin = '1234',
  onUpdateParental,
  onBackHome,
  onOpenRadio,
  onOpenSettings,
  onToast,
}) => {
  const [browseOrientation, setBrowseOrientation] = useState<IptvBrowseOrientation>('vertical');
  const [showWheelOverlay, setShowWheelOverlay] = useState(true);
  const [section, setSection] = useState<IptvBrowseSection>('LIVE');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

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
  const [deadChannelIds, setDeadChannelIds] = useState<string[]>(() =>
    safeLoadJson<string[]>(DEAD_CH_STORAGE_KEY, [])
  );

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
      localStorage.setItem(DEAD_CH_STORAGE_KEY, JSON.stringify(deadChannelIds.slice(0, 400)));
    } catch {
      // ignore quota
    }
  }, [deadChannelIds]);

  useEffect(() => {
    try {
      localStorage.setItem(XTREAM_STORAGE_KEY, JSON.stringify(xtreamAccounts));
    } catch {
      // ignore quota
    }
  }, [xtreamAccounts]);

  // Quota-safe persistence for large real Xtream catalogs (up to 1,400 channels with graceful fallback)
  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_CH_STORAGE_KEY, JSON.stringify(customChannels.slice(0, 1400)));
    } catch {
      try {
        localStorage.setItem(CUSTOM_CH_STORAGE_KEY, JSON.stringify(customChannels.slice(0, 650)));
      } catch {
        try {
          localStorage.setItem(CUSTOM_CH_STORAGE_KEY, JSON.stringify(customChannels.slice(0, 220)));
        } catch {
          // ignore if storage is completely full
        }
      }
    }
  }, [customChannels]);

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

  const deadChannelSet = useMemo(() => new Set(deadChannelIds), [deadChannelIds]);

  const filteredChannels = useMemo(() => {
    const list = filterIptvChannels({
      allChannels: baseChannels,
      section,
      query,
      favorites,
      recents,
      categoryFilter,
      parentalLocked,
    });
    if (section === 'RECENT' || deadChannelSet.size === 0) return list;
    // Dead-Last Auto-Sort: working fast streams stay first; broken/offline links demote cleanly to bottom
    const liveList: TvChannel[] = [];
    const deadList: TvChannel[] = [];
    for (const ch of list) {
      if (deadChannelSet.has(ch.id)) deadList.push(ch);
      else liveList.push(ch);
    }
    return deadList.length > 0 ? [...liveList, ...deadList] : list;
  }, [baseChannels, section, query, favorites, recents, categoryFilter, parentalLocked, deadChannelSet]);

  const filtered500Themes = useMemo(
    () => filterCrystalThemes500(themeFamily, themeSearch),
    [themeFamily, themeSearch]
  );

  const [activeChannelId, setActiveChannelId] = useState<string>(() => filteredChannels[0]?.id || '');
  const [lastChannelId, setLastChannelId] = useState<string | null>(null);
  const [multiViewOpen, setMultiViewOpen] = useState(false);
  const [secondaryChannelId, setSecondaryChannelId] = useState<string | null>(null);
  const [playingEpisodeOverride, setPlayingEpisodeOverride] = useState<TvChannel | null>(null);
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
    return (
      filteredChannels.find((c) => c.id === activeChannelId) ||
      filteredChannels[0] ||
      sectionChannelsWithoutCat[0] ||
      null
    );
  }, [playingEpisodeOverride, filteredChannels, sectionChannelsWithoutCat, activeChannelId]);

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

  const handleMarkChannelDead = (id: string) => {
    setDeadChannelIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleMarkChannelAlive = (id: string) => {
    setDeadChannelIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev));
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
    setActiveChannelId(ch.id);
    setRecents((prev) => pushRecentChannel(prev, ch.id));
    setBrowseOrientation('horizontal');
    setShowWheelOverlay(keepWheelOpen);
    onToast(`iMPlayer · ${ch.name}`);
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
      const payload = (await res.json()) as {
        error?: string;
        live?: Array<{
          id: string;
          number: number;
          name: string;
          category: string;
          logoUrl?: string;
          streamUrl: string;
          fallbackUrl?: string;
        }>;
        movies?: Array<{
          id: string;
          number: number;
          name: string;
          category: string;
          logoUrl?: string;
          streamUrl: string;
          fallbackUrl?: string;
        }>;
        series?: Array<{
          id: string;
          seriesId?: string;
          number: number;
          name: string;
          category: string;
          logoUrl?: string;
          streamUrl: string;
        }>;
      };

      if (!res.ok) {
        setLoginError(payload.error || 'Unable to connect to Xtream server');
        setIsConnecting(false);
        return false;
      }

      const mapItems = (
        items: Array<{
          id: string;
          seriesId?: string;
          number: number;
          name: string;
          category: string;
          logoUrl?: string;
          streamUrl: string;
          fallbackUrl?: string;
        }>,
        fallbackCat: string,
        mediaKind: 'live' | 'movie' | 'series'
      ): TvChannel[] =>
        items.map((item, idx) => ({
          id: `${item.id}_${params.accountId}_${idx}`,
          number: item.number || idx + 1,
          name: item.name,
          language: 'IPTV',
          category: item.category || fallbackCat,
          source: 'IPTV',
          hd: /4k|uhd|fhd|hd|1080/i.test(item.name),
          nowPlaying: `${params.accountName} · ${item.category || fallbackCat}`,
          nextUp: mediaKind === 'live' ? 'Live IPTV Stream' : 'On Demand',
          progress: 50,
          accent: ACCENT_PALETTE[idx % ACCENT_PALETTE.length],
          streamUrl: item.streamUrl,
          fallbackUrl: item.fallbackUrl || getXtreamHlsFallbackUrl(item.streamUrl),
          logoUrl: item.logoUrl,
          mediaKind,
          seriesId: item.seriesId,
          xtreamAccountId: params.accountId,
        }));

      const imported: TvChannel[] = [
        ...mapItems(payload.live || [], 'Live TV', 'live'),
        ...mapItems(payload.movies || [], 'Movies', 'movie'),
        ...mapItems(payload.series || [], 'Series', 'series'),
      ];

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
      onToast(
        `Xtream Connected · ${payload.live?.length || 0} Live · ${payload.movies?.length || 0} Movies · ${payload.series?.length || 0} Series`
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
      setLoginError('Paste an M3U playlist URL or #EXTINF playlist text');
      return;
    }

    setIsConnecting(true);
    let text = raw;
    if (/^https?:\/\//i.test(raw) && !raw.includes('\n')) {
      try {
        const res = await fetch('/api/iptv/m3u', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: raw }),
        });
        const data = (await res.json()) as { text?: string; error?: string };
        if (res.ok && data.text) {
          text = data.text;
        } else if (!/\.(m3u8|mp4|ts|mkv)(\?|$)/i.test(raw)) {
          setLoginError(data.error || 'Could not download M3U playlist from that URL');
          setIsConnecting(false);
          return;
        }
      } catch {
        if (!/\.(m3u8|mp4|ts|mkv)(\?|$)/i.test(raw)) {
          setLoginError('Network error downloading M3U playlist');
          setIsConnecting(false);
          return;
        }
      }
    }
    setIsConnecting(false);

    const parsed = parseIptvM3uText(text, '');
    if (parsed.length === 0) {
      setLoginError('No valid http(s) streams found in M3U input');
      return;
    }

    setCustomChannels((prev) => [...parsed, ...prev]);
    setActiveChannelId(parsed[0].id);
    setM3uInput('');
    setSettingsHubOpen(false);
    setSection('LIVE');
    setBrowseOrientation('vertical');
    onToast(`Imported ${parsed.length} real IPTV channels`);
  };

  // STRICTLY 4 CENTER NAVIGATION ORBS (Live TV · Movies · Series · Radio)
  const centerTabs: {
    id: IptvBrowseSection;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'LIVE', label: 'Live TV', icon: <Tv className="w-[17px] h-[17px]" /> },
    { id: 'MOVIES', label: 'Movies', icon: <Clapperboard className="w-[17px] h-[17px]" /> },
    { id: 'SERIES', label: 'Series', icon: <Layers className="w-[17px] h-[17px]" /> },
    { id: 'RADIO', label: 'Radio', icon: <Radio className="w-[17px] h-[17px]" /> },
  ];

  const isIptvEmpty = mode === 'IPTV' && customChannels.length === 0;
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
          background: `radial-gradient(circle at 22% 8%, rgba(255,255,255,0.08) 0%, transparent 45%), radial-gradient(circle at 82% 88%, ${activeTheme.accentGlow} 0%, transparent 52%)`,
        }}
      />

      {/* ==================== MINIMALIST 7-ORB RADIANT CRYSTAL HEADER ==================== */}
      {/* Left: Home (1) · Center: Live TV, Movies, Series, Radio (4) · Right: Search, Settings (2) */}
      <header
        data-testid="iptv-luxury-header"
        className="relative z-30 shrink-0 px-2.5 sm:px-5 pt-2.5 pb-2 grid grid-cols-[auto_1fr_auto] items-start gap-2 sm:gap-4"
      >
        {/* Left Orb: Home */}
        <div className="flex items-start shrink-0">
          <CrystalHeaderOrb
            label="Home"
            icon={<Home className="w-[17px] h-[17px]" />}
            theme={activeTheme}
            onClick={onBackHome}
            ariaLabel="Back to Home"
            testId="iptv-home-btn"
          />
        </div>

        {/* Center 4 Orbs: Live TV · Movies · Series · Radio */}
        <nav
          aria-label="IPTV sections"
          data-testid="iptv-section-tabs"
          className="flex items-start justify-center gap-2.5 sm:gap-5 min-w-0"
        >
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
        </nav>

        {/* Right 2 Orbs: Search & Unified Settings Hub */}
        <div className="flex items-start gap-2 sm:gap-3 shrink-0">
          <CrystalHeaderOrb
            label="Search"
            icon={<Search className="w-[17px] h-[17px]" />}
            active={searchOpen || Boolean(query)}
            theme={activeTheme}
            onClick={() => setSearchOpen((s) => !s)}
            ariaLabel="Toggle channel search"
            testId="iptv-search-btn"
          />
          <CrystalHeaderOrb
            label="Settings"
            icon={<Settings className="w-[17px] h-[17px]" />}
            active={settingsHubOpen}
            badgeDot={hasActiveSubFilter}
            theme={activeTheme}
            onClick={() => openHubAt(isIptvEmpty ? 'id' : 'categories')}
            ariaLabel="Open IPTV Settings Hub"
            testId="iptv-settings-hub-btn"
          />
        </div>
      </header>

      {/* Expandable Crystal Glass Search Bar */}
      {searchOpen && (
        <div className="relative z-20 shrink-0 px-3 sm:px-5 pb-2">
          <div
            className="rounded-2xl px-3.5 py-2 flex items-center gap-2.5 max-w-md mx-auto border shadow-[0_12px_30px_rgba(68,14,96,0.34)]"
            style={{
              background: activeTheme.panelBg,
              borderColor: activeTheme.panelBorder,
              backdropFilter: 'blur(18px) saturate(185%)',
              WebkitBackdropFilter: 'blur(18px) saturate(185%)',
            }}
          >
            <Search className="w-4 h-4 text-white shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Indian 4K, Movies, Sports, Regional, Bhakti…"
              aria-label="Search IPTV channels"
              className="w-full bg-transparent text-xs sm:text-sm font-semibold text-white placeholder:text-white/70 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="vision-3d-orb w-7 h-7 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODE ACTION BAR (S.TV GITHUB SYNC — 360° CRYSTAL ORBS ONLY) ==================== */}
      {mode === 'STV' && browseOrientation === 'vertical' && (
        <div className="relative z-20 shrink-0 px-3 sm:px-5 pb-2">
          <div
            data-testid="stv-github-bar"
            className="rounded-2xl px-4 py-2 border flex items-center justify-between gap-3"
            style={{
              background: activeTheme.panelBg,
              borderColor: activeTheme.panelBorder,
              backdropFilter: 'blur(18px) saturate(185%)',
              WebkitBackdropFilter: 'blur(18px) saturate(185%)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-300 shadow-[0_0_10px_#6ee7b7] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-white truncate">
                  S.SmartTV GitHub Live ·{' '}
                  {githubTvLoading
                    ? 'Loading verified channels…'
                    : `${baseChannels.length.toLocaleString()} Real Channels`}
                </div>
                <div className="text-[10.5px] font-medium text-white/80 truncate">
                  India Hindi · Pakistan Hindi/Urdu · Sports · News · Movies · Devotional
                  {githubTvMeta.liveSyncedCount > 0
                    ? ` (+${githubTvMeta.liveSyncedCount} freshly synced)`
                    : ''}
                </div>
              </div>
            </div>
            <CrystalOrbButton
              label={githubTvSyncing ? 'Syncing' : 'Sync'}
              icon={<RefreshCw className={`w-4 h-4 ${githubTvSyncing ? 'animate-spin' : ''}`} />}
              size="sm"
              active
              disabled={githubTvSyncing}
              theme={activeTheme}
              testId="stv-sync-github-btn"
              ariaLabel="Sync Live GitHub Channels"
              onClick={() => void loadGithubTvCatalog(true)}
            />
          </div>
        </div>
      )}

      {/* ==================== WINDOWS MOUSE-SCROLLABLE 3D CRYSTAL HEX-GEM CATEGORY BAR (ZERO CAPSULES!) ==================== */}
      {!isIptvEmpty && browseOrientation === 'vertical' && orderedCategories.length > 1 && (
        <div className="relative z-20 shrink-0 px-3 sm:px-5 pb-2">
          <WindowsMouseScrollRow
            dataTestId="livetv-category-strip"
            ariaLabel="Channel categories"
            scrollStep={280}
            innerClassName="gap-2 py-1"
          >
            <CrystalHexGem
              label="All"
              count={sectionChannelsWithoutCat.length.toLocaleString()}
              active={categoryFilter === 'ALL'}
              theme={activeTheme}
              onClick={() => setCategoryFilter('ALL')}
            />
            {orderedCategories.slice(0, 32).map((cat) => (
              <CrystalHexGem
                key={cat.id}
                label={cat.label}
                count={cat.count}
                active={categoryFilter === cat.id}
                theme={activeTheme}
                onClick={() => setCategoryFilter(cat.id)}
              />
            ))}
          </WindowsMouseScrollRow>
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
                  <span
                    className="w-14 h-14 rounded-full flex items-center justify-center text-white transition-transform group-hover:scale-108 group-active:scale-95"
                    style={{
                      background: 'linear-gradient(135deg, #10b981, #0ea5e9)',
                      border: `1.5px solid ${activeTheme.panelBorder}`,
                      boxShadow: `0 10px 24px -6px rgba(16,185,129,0.55), inset 0 2px 3px rgba(255,255,255,0.75)`,
                    }}
                  >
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
          ) : (
            /* VERTICAL MODE: Original 3D Curved Cylinder Sphere Gallery */
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="flex-1 min-h-0">
                <IptvChannelWheel3D
                  channels={filteredChannels}
                  activeChannelId={activeChannel?.id ?? null}
                  orientation="vertical"
                  portrait={portrait}
                  favorites={favorites}
                  onToggleFavorite={handleToggleFavorite}
                  onSelectAndPlay={(ch) => handleSelectAndPlay(ch, true)}
                />
              </div>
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
                    onStreamDead={() => handleMarkChannelDead(activeChannel.id)}
                    onStreamAlive={() => handleMarkChannelAlive(activeChannel.id)}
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
                    bottomOverlay={
                      <IptvChannelWheel3D
                        channels={activePool}
                        activeChannelId={activeChannel.id}
                        orientation="horizontal"
                        portrait={portrait}
                        favorites={favorites}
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

      {/* ==================== PRO CRYSTAL SETTINGS HUB (LIVE COUNTS · CATEGORIES · LIBRARY · IPTV ID · PARENTAL · 500 THEMES) ==================== */}
      {settingsHubOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="IPTV Settings Hub"
          data-testid="iptv-settings-hub"
          className="fixed inset-0 z-[95] flex items-center justify-center p-2.5 sm:p-5 backdrop-blur-md"
          style={{
            background: 'rgba(66, 16, 98, 0.34)',
          }}
          onClick={() => setSettingsHubOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[28px] p-4 sm:p-5 text-white max-h-[88vh] flex flex-col border shadow-[0_28px_72px_rgba(68,14,96,0.48)]"
            style={{
              background: activeTheme.panelBg,
              borderColor: activeTheme.panelBorder,
              backdropFilter: 'blur(26px) saturate(190%)',
              WebkitBackdropFilter: 'blur(26px) saturate(190%)',
            }}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-2.5 border-b border-white/25 shrink-0">
              <div className="min-w-0">
                <h2
                  className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-white truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  S.TV+ Pro Settings
                </h2>
                <p className="text-[11px] font-semibold text-white/85 truncate">
                  {activeTheme.code} · {activeTheme.name} · iMPlayer Engine
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsHubOpen(false)}
                aria-label="Close IPTV Settings Hub"
                className="vision-3d-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Catalog Counts Strip (Total · Live TV · Movies · Series · Favorites · Adult Status) */}
            <div
              data-testid="iptv-live-counts-bar"
              className="mt-2.5 grid grid-cols-3 sm:grid-cols-6 gap-1.5 pb-2.5 border-b border-white/20 shrink-0"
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
                  className="rounded-2xl px-2 py-1.5 text-center border border-white/25 bg-white/14"
                >
                  <div className="text-sm font-black text-white tabular-nums leading-tight">
                    {stat.value}
                  </div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-white/85 truncate">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>

            {/* 5 Luminous Crystal Round Tab Orbs */}
            <div className="mt-3 pb-2.5 border-b border-white/20 flex items-center justify-around gap-1.5 shrink-0">
              <CrystalHeaderOrb
                label="Categories"
                icon={<LayoutGrid className="w-4 h-4" />}
                active={settingsHubTab === 'categories'}
                theme={activeTheme}
                ariaLabel="Categories tab"
                testId="hub-tab-categories"
                onClick={() => setSettingsHubTab('categories')}
              />
              <CrystalHeaderOrb
                label="Library"
                icon={<Heart className="w-4 h-4" />}
                active={settingsHubTab === 'library'}
                theme={activeTheme}
                ariaLabel="Library and Player defaults tab"
                testId="hub-tab-library"
                onClick={() => setSettingsHubTab('library')}
              />
              <CrystalHeaderOrb
                label="IPTV ID"
                icon={<KeyRound className="w-4 h-4" />}
                active={settingsHubTab === 'id'}
                theme={activeTheme}
                ariaLabel="IPTV Xtream and M3U Login tab"
                testId="hub-tab-id"
                onClick={() => {
                  setLoginError(null);
                  setSettingsHubTab('id');
                }}
              />
              <CrystalHeaderOrb
                label="Parental"
                icon={
                  parentalLocked ? (
                    <ShieldCheck className="w-4 h-4" />
                  ) : (
                    <ShieldAlert className="w-4 h-4" />
                  )
                }
                active={settingsHubTab === 'parental'}
                theme={activeTheme}
                ariaLabel="Parental Control tab"
                testId="hub-tab-parental"
                onClick={() => {
                  setPinError(null);
                  setSettingsHubTab('parental');
                }}
              />
              <CrystalHeaderOrb
                label="500 Themes"
                icon={<Palette className="w-4 h-4" />}
                active={settingsHubTab === 'themes'}
                theme={activeTheme}
                ariaLabel="500 Crystal Themes tab"
                testId="hub-tab-themes"
                onClick={() => setSettingsHubTab('themes')}
              />
            </div>

            {/* Scrollable Body */}
            <div className="mt-3 flex-1 min-h-0 overflow-y-auto crystal-scroll pr-1">
              {/* TAB 1: CANONICAL CATEGORIES (India First, Adult Strictly Last Only When Unlocked) */}
              {settingsHubTab === 'categories' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <CrystalHeaderOrb
                      label={`All (${sectionChannelsWithoutCat.length})`}
                      icon={<Sparkles className="w-4 h-4" />}
                      active={categoryFilter === 'ALL'}
                      theme={activeTheme}
                      ariaLabel="All channels"
                      onClick={() => {
                        setCategoryFilter('ALL');
                        setBrowseOrientation('vertical');
                        setSettingsHubOpen(false);
                      }}
                    />
                    {catalogStats.adult > 0 && parentalLocked && (
                      <button
                        type="button"
                        onClick={() => setSettingsHubTab('parental')}
                        className="rounded-2xl px-3 py-2 text-left border border-white/25 bg-white/12 hover:bg-white/20 transition-colors cursor-pointer"
                      >
                        <div className="text-[10.5px] font-extrabold text-white flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-amber-200" />
                          <span>{catalogStats.adult} Adult (18+) Hidden</span>
                        </div>
                        <div className="text-[9.5px] font-medium text-white/80">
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
                        <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-white/90 border-b border-white/20 pb-1">
                          {GROUP_LABELS[group]}
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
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
                                className="group flex flex-col items-center gap-1.5 text-center cursor-pointer"
                              >
                                <span
                                  style={{
                                    background: selected
                                      ? `conic-gradient(from 215deg, #FFFFFF, ${activeTheme.accent}, #FDE68A, ${activeTheme.accentSecondary}, #FFFFFF)`
                                      : `conic-gradient(from 210deg, rgba(255,255,255,0.8), ${cat.accent}bb, rgba(255,255,255,0.8))`,
                                    padding: selected ? '2px' : '1.5px',
                                    boxShadow: selected
                                      ? `0 8px 18px -4px ${activeTheme.accentGlow}`
                                      : '0 4px 12px -4px rgba(68,14,96,0.32)',
                                  }}
                                  className="w-11 h-11 rounded-full flex items-center justify-center transition-transform group-hover:scale-105"
                                >
                                  <span
                                    style={{
                                      background: selected
                                        ? activeTheme.orbActive
                                        : activeTheme.orbIdle,
                                    }}
                                    className="w-full h-full rounded-full flex items-center justify-center text-white"
                                  >
                                    {renderCategoryOrbIcon(cat.id)}
                                  </span>
                                </span>
                                <span className="text-[10px] font-bold leading-tight text-white line-clamp-2">
                                  {cat.label}
                                </span>
                                <span className="text-[9px] font-bold text-white/80 tabular-nums -mt-1">
                                  {cat.count}
                                </span>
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
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-1">
                    <CrystalHeaderOrb
                      label={`Favorites (${favorites.length})`}
                      icon={<Heart className="w-4 h-4" />}
                      active={section === 'FAV'}
                      theme={activeTheme}
                      ariaLabel="Show Favorite channels"
                      onClick={() => {
                        setSection('FAV');
                        setBrowseOrientation('vertical');
                        setSettingsHubOpen(false);
                      }}
                    />
                    <CrystalHeaderOrb
                      label={`Recent (${recents.length})`}
                      icon={<Clock className="w-4 h-4" />}
                      active={section === 'RECENT'}
                      theme={activeTheme}
                      ariaLabel="Show Recently watched channels"
                      onClick={() => {
                        setSection('RECENT');
                        setBrowseOrientation('vertical');
                        setSettingsHubOpen(false);
                      }}
                    />
                    <CrystalHeaderOrb
                      label={browseOrientation === 'vertical' ? 'Player View' : '3D Wall'}
                      icon={
                        browseOrientation === 'vertical' ? (
                          <Play className="w-4 h-4" />
                        ) : (
                          <Grid2x2 className="w-4 h-4" />
                        )
                      }
                      theme={activeTheme}
                      ariaLabel="Toggle 3D Wall or Player View"
                      onClick={() => {
                        setBrowseOrientation((o) =>
                          o === 'vertical' ? 'horizontal' : 'vertical'
                        );
                        setSettingsHubOpen(false);
                      }}
                    />
                    <CrystalHeaderOrb
                      label="App Settings"
                      icon={<SlidersHorizontal className="w-4 h-4" />}
                      theme={activeTheme}
                      ariaLabel="Open Global App Settings"
                      onClick={() => {
                        setSettingsHubOpen(false);
                        onOpenSettings();
                      }}
                    />
                  </div>

                  {/* iMPlayer Engine Defaults */}
                  <div className="rounded-2xl p-3.5 border border-white/25 bg-white/12 space-y-3">
                    <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-amber-200" />
                      <span>iMPlayer Instant-Zap Defaults</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase text-white/80">
                          Decoder Engine
                        </div>
                        <div className="flex items-center gap-2">
                          {IMPLAYER_DECODERS.map((dec) => (
                            <button
                              key={dec.id}
                              type="button"
                              onClick={() => {
                                setImDecoder(dec.id);
                                onToast(`Default Decoder · ${dec.label}`);
                              }}
                              style={{
                                background:
                                  imDecoder === dec.id
                                    ? activeTheme.orbActive
                                    : activeTheme.orbIdle,
                                borderColor: activeTheme.panelBorder,
                              }}
                              className="w-11 h-11 rounded-full border font-mono text-[10.5px] font-extrabold text-white flex items-center justify-center cursor-pointer"
                            >
                              {dec.short}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase text-white/80">
                          Zap Buffer Mode
                        </div>
                        <select
                          value={imBufferMode}
                          onChange={(e) => {
                            setImBufferMode(e.target.value);
                            onToast(`Buffer · ${e.target.value}`);
                          }}
                          className="w-full rounded-xl px-2.5 py-2 text-xs font-semibold text-white border border-white/30 bg-white/15 focus:outline-none"
                        >
                          {IMPLAYER_BUFFERS.map((b) => (
                            <option key={b} value={b} className="text-purple-950">
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase text-white/80">
                          Stream Format
                        </div>
                        <select
                          value={imStreamFormat}
                          onChange={(e) => {
                            setImStreamFormat(e.target.value);
                            onToast(`Format · ${e.target.value}`);
                          }}
                          className="w-full rounded-xl px-2.5 py-2 text-xs font-semibold text-white border border-white/30 bg-white/15 focus:outline-none"
                        >
                          {IMPLAYER_STREAM_FORMATS.map((fmt) => (
                            <option key={fmt} value={fmt} className="text-purple-950">
                              {fmt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase text-white/80">
                          Player User-Agent
                        </div>
                        <select
                          value={imUserAgent}
                          onChange={(e) => {
                            setImUserAgent(e.target.value);
                            onToast(`User-Agent · ${e.target.value.split('/')[0]}`);
                          }}
                          className="w-full rounded-xl px-2.5 py-2 text-xs font-semibold text-white border border-white/30 bg-white/15 focus:outline-none"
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
              )}

              {/* TAB 3: REAL XTREAM CODES & M3U PLAYLIST LOGIN */}
              {settingsHubTab === 'id' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-center gap-8 pb-1">
                    <CrystalHeaderOrb
                      label="Xtream ID"
                      icon={<KeyRound className="w-4 h-4" />}
                      active={loginTab === 'xtream'}
                      theme={activeTheme}
                      ariaLabel="Xtream Codes login"
                      onClick={() => {
                        setLoginTab('xtream');
                        setLoginError(null);
                      }}
                    />
                    <CrystalHeaderOrb
                      label="M3U Link"
                      icon={<Link2 className="w-4 h-4" />}
                      active={loginTab === 'm3u'}
                      theme={activeTheme}
                      ariaLabel="M3U Playlist import"
                      onClick={() => {
                        setLoginTab('m3u');
                        setLoginError(null);
                      }}
                    />
                  </div>

                  {loginError && (
                    <div className="rounded-2xl px-3.5 py-2.5 text-xs font-bold text-white border border-rose-200/70 bg-rose-500/45">
                      {loginError}
                    </div>
                  )}

                  {loginTab === 'xtream' ? (
                    <form onSubmit={handleSaveXtreamAccount} className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={xtName}
                          onChange={(e) => setXtName(e.target.value)}
                          placeholder="Account Name (optional)"
                          className="rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-white placeholder:text-white/70 border border-white/30 bg-white/14 focus:outline-none focus:border-white"
                        />
                        <input
                          type="text"
                          value={xtServer}
                          onChange={(e) => setXtServer(e.target.value)}
                          placeholder="Server URL (http://host:port)"
                          required
                          className="rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-white placeholder:text-white/70 border border-white/30 bg-white/14 focus:outline-none focus:border-white"
                        />
                        <input
                          type="text"
                          value={xtUser}
                          onChange={(e) => setXtUser(e.target.value)}
                          placeholder="Username"
                          required
                          className="rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-white placeholder:text-white/70 border border-white/30 bg-white/14 focus:outline-none focus:border-white"
                        />
                        <input
                          type="password"
                          value={xtPass}
                          onChange={(e) => setXtPass(e.target.value)}
                          placeholder="Password"
                          required
                          className="rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-white placeholder:text-white/70 border border-white/30 bg-white/14 focus:outline-none focus:border-white"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setXtFormat('m3u8')}
                            style={{
                              background:
                                xtFormat === 'm3u8'
                                  ? activeTheme.orbActive
                                  : activeTheme.orbIdle,
                            }}
                            className="w-11 h-11 rounded-full border border-white/40 text-[10px] font-extrabold text-white flex items-center justify-center cursor-pointer"
                          >
                            HLS
                          </button>
                          <button
                            type="button"
                            onClick={() => setXtFormat('ts')}
                            style={{
                              background:
                                xtFormat === 'ts'
                                  ? activeTheme.orbActive
                                  : activeTheme.orbIdle,
                            }}
                            className="w-11 h-11 rounded-full border border-white/40 text-[10px] font-extrabold text-white flex items-center justify-center cursor-pointer"
                          >
                            TS
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={isConnecting}
                          style={{
                            background: activeTheme.orbActive,
                            border: `1.5px solid ${activeTheme.panelBorder}`,
                            boxShadow: `0 10px 24px -6px ${activeTheme.accentGlow}`,
                          }}
                          className="w-12 h-12 rounded-full flex items-center justify-center text-white cursor-pointer disabled:opacity-50 hover:scale-105 transition-transform"
                          aria-label="Connect Xtream Codes"
                          title="Connect Xtream Codes"
                        >
                          {isConnecting ? (
                            <RefreshCw className="w-5 h-5 animate-spin" />
                          ) : (
                            <Check className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleImportM3u} className="space-y-3">
                      <textarea
                        rows={4}
                        value={m3uInput}
                        onChange={(e) => setM3uInput(e.target.value)}
                        placeholder="Paste M3U playlist URL (https://.../playlist.m3u) or #EXTM3U content…"
                        className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-white placeholder:text-white/70 border border-white/30 bg-white/14 focus:outline-none focus:border-white"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <label className="px-3.5 py-2 rounded-2xl border border-white/35 bg-white/15 hover:bg-white/25 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Open Local .m3u File</span>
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
                            className="px-3.5 py-2 rounded-2xl border border-emerald-200/45 bg-emerald-500/35 hover:bg-emerald-500/50 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <DownloadCloud className="w-3.5 h-3.5" />
                            <span>Load GitHub TV (1,300+)</span>
                          </button>
                        </div>
                        <button
                          type="submit"
                          disabled={isConnecting}
                          style={{
                            background: activeTheme.orbActive,
                            border: `1.5px solid ${activeTheme.panelBorder}`,
                          }}
                          className="w-12 h-12 rounded-full flex items-center justify-center text-white cursor-pointer disabled:opacity-50 hover:scale-105 transition-transform"
                          aria-label="Import M3U Playlist"
                          title="Import M3U Playlist"
                        >
                          {isConnecting ? (
                            <RefreshCw className="w-5 h-5 animate-spin" />
                          ) : (
                            <Check className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Saved Xtream Accounts */}
                  {xtreamAccounts.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/20">
                      <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-white/90">
                        Saved IPTV Accounts ({xtreamAccounts.length})
                      </div>
                      {xtreamAccounts.map((acc) => (
                        <div
                          key={acc.id}
                          className="rounded-2xl px-3 py-2 border border-white/25 bg-white/12 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-white truncate">
                              {acc.name}
                            </div>
                            <div className="text-[10px] font-medium text-white/80 truncate">
                              {acc.username} · {acc.server}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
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
                              className="vision-3d-orb w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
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
                                onToast(`Removed ${acc.name}`);
                              }}
                              aria-label={`Delete ${acc.name}`}
                              className="vision-3d-orb w-8 h-8 rounded-full flex items-center justify-center text-rose-100 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {customChannels.length > 0 && (
                    <div className="flex items-center justify-between pt-2 border-t border-white/20">
                      <span className="text-[11px] font-semibold text-white/85">
                        Imported IPTV Catalog: {customChannels.length} items
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomChannels([]);
                          onToast('Cleared imported IPTV channels');
                        }}
                        aria-label="Clear imported channels"
                        className="vision-3d-orb w-8 h-8 rounded-full flex items-center justify-center text-rose-100 cursor-pointer"
                        title="Clear imported channels"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: PARENTAL CONTROL (STRICT ADULT / XXX ISOLATION & PIN LOCK) */}
              {settingsHubTab === 'parental' && (
                <div data-testid="iptv-parental-panel" className="space-y-4">
                  <div className="rounded-2xl p-4 border border-white/25 bg-white/14 flex items-center justify-between gap-3">
                    <div className="space-y-1">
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
                        {catalogStats.adult} Adult / XXX channels detected and isolated from India Entertainment, Movies &amp; Series.
                      </p>
                    </div>
                    {!parentalLocked && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateParental?.(true);
                          onToast('Adult (18+) Locked Immediately');
                        }}
                        style={{ background: activeTheme.orbActive }}
                        className="w-11 h-11 rounded-full border border-white/50 flex items-center justify-center text-white shrink-0 cursor-pointer"
                        aria-label="Lock Adult channels immediately"
                        title="Lock Now"
                      >
                        <Lock className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {pinError && (
                    <div className="rounded-2xl px-3.5 py-2 text-xs font-bold text-white border border-rose-200/70 bg-rose-500/45">
                      {pinError}
                    </div>
                  )}

                  {/* Verify PIN to Lock / Unlock */}
                  <form
                    onSubmit={handleToggleParentalPin}
                    className="rounded-2xl p-3.5 border border-white/25 bg-white/12 space-y-2.5"
                  >
                    <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-white">
                      {parentalLocked
                        ? 'Enter 4-Digit PIN to Unlock Adult (18+)'
                        : 'Enter 4-Digit PIN to Lock Adult (18+)'}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder={`PIN (Default: ${parentalPin})`}
                        aria-label="Parental Control PIN"
                        className="flex-1 rounded-2xl px-3.5 py-2.5 text-xs font-mono font-bold tracking-widest text-white placeholder:text-white/70 border border-white/30 bg-white/14 focus:outline-none focus:border-white"
                      />
                      <button
                        type="submit"
                        style={{
                          background: activeTheme.orbActive,
                          border: `1.5px solid ${activeTheme.panelBorder}`,
                        }}
                        className="w-11 h-11 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0 hover:scale-105 transition-transform"
                        aria-label={parentalLocked ? 'Unlock Parental Control' : 'Lock Parental Control'}
                      >
                        {parentalLocked ? (
                          <Unlock className="w-4 h-4" />
                        ) : (
                          <Lock className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </form>

                  {/* Change 4-Digit PIN */}
                  <form
                    onSubmit={handleChangeParentalPin}
                    className="rounded-2xl p-3.5 border border-white/25 bg-white/12 space-y-2.5"
                  >
                    <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-white">
                      Change 4-Digit Parental PIN
                    </div>
                    <div className="flex items-center gap-2.5">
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
                        className="flex-1 rounded-2xl px-3.5 py-2.5 text-xs font-mono font-bold tracking-widest text-white placeholder:text-white/70 border border-white/30 bg-white/14 focus:outline-none focus:border-white"
                      />
                      <button
                        type="submit"
                        style={{
                          background: activeTheme.orbIdle,
                          border: `1.5px solid ${activeTheme.panelBorder}`,
                        }}
                        className="w-11 h-11 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0 hover:scale-105 transition-transform"
                        aria-label="Save new Parental PIN"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 5: 500 APP-WIDE CRYSTAL COLOR THEMES (ZERO BLACK!) */}
              {settingsHubTab === 'themes' && (
                <div data-testid="iptv-themes-500-panel" className="space-y-3">
                  {/* Active Theme Header + Search + Randomize + Reset #001 */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex-1 min-w-[170px] rounded-2xl px-3 py-2 flex items-center gap-2 border border-white/30 bg-white/14">
                      <Search className="w-3.5 h-3.5 text-white shrink-0" />
                      <input
                        type="text"
                        value={themeSearch}
                        onChange={(e) => setThemeSearch(e.target.value)}
                        placeholder={`Search ${CRYSTAL_THEMES_500.length} crystal themes (#001–#500)…`}
                        aria-label="Search 500 crystal themes"
                        className="w-full bg-transparent text-xs font-semibold text-white placeholder:text-white/75 focus:outline-none"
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
                      style={{ background: activeTheme.orbActive }}
                      className="w-9 h-9 rounded-full border border-white/45 flex items-center justify-center text-white cursor-pointer hover:scale-105 transition-transform shrink-0"
                    >
                      <Shuffle className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectAppTheme?.(DEFAULT_CRYSTAL_THEME_500.id);
                        onToast('Restored #001 Crystal Violet Rose');
                      }}
                      aria-label="Reset to Crystal Violet Rose theme"
                      title="Default #001 Crystal Violet Rose"
                      style={{ background: DEFAULT_CRYSTAL_THEME_500.swatch }}
                      className="w-9 h-9 rounded-full border-2 border-white flex items-center justify-center text-white cursor-pointer hover:scale-105 transition-transform shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* 10 Vibrant Color Family Selectors */}
                  <WindowsMouseScrollRow
                    ariaLabel="Crystal theme families"
                    scrollStep={220}
                    innerClassName="gap-1.5 py-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setThemeFamily('ALL')}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-extrabold whitespace-nowrap border cursor-pointer transition-colors shrink-0 ${
                        themeFamily === 'ALL'
                          ? 'bg-white/30 border-white text-white'
                          : 'bg-white/10 border-white/25 text-white/85 hover:bg-white/20'
                      }`}
                    >
                      All ({CRYSTAL_THEMES_500.length})
                    </button>
                    {CRYSTAL_THEME_FAMILIES.map((fam) => (
                      <button
                        key={fam}
                        type="button"
                        onClick={() => setThemeFamily(fam)}
                        className={`px-2.5 py-1 rounded-xl text-[10px] font-bold whitespace-nowrap border cursor-pointer transition-colors shrink-0 ${
                          themeFamily === fam
                            ? 'bg-white/30 border-white text-white'
                            : 'bg-white/10 border-white/25 text-white/85 hover:bg-white/20'
                        }`}
                      >
                        {fam}
                      </button>
                    ))}
                  </WindowsMouseScrollRow>

                  <div className="flex items-center justify-between text-[10.5px] font-bold text-white/90">
                    <span>
                      Active: {activeTheme.code} · {activeTheme.name}
                    </span>
                    <span className="tabular-nums">
                      {Math.min(themePageLimit, filtered500Themes.length)} /{' '}
                      {filtered500Themes.length} Themes
                    </span>
                  </div>

                  {/* Circular Crystal Swatch Orb Grid (#001..#500) */}
                  <div
                    data-testid="themes-500-grid"
                    className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 pt-1"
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
                          className="group flex flex-col items-center gap-1 text-center cursor-pointer"
                        >
                          <span
                            style={{
                              background: th.swatch,
                              boxShadow: active
                                ? `0 0 0 2.5px #FFFFFF, 0 0 18px ${th.accentGlow}`
                                : '0 6px 14px -4px rgba(58,12,86,0.42), inset 0 2px 4px rgba(255,255,255,0.65)',
                            }}
                            className={`w-11 h-11 rounded-full flex items-center justify-center transition-transform group-hover:scale-108 border border-white/60 ${
                              active ? 'scale-108' : ''
                            }`}
                          >
                            {active ? (
                              <Check className="w-4 h-4 text-white drop-shadow" />
                            ) : (
                              <span className="text-[9px] font-mono font-black text-white drop-shadow">
                                {th.code}
                              </span>
                            )}
                          </span>
                          <span className="text-[9px] font-bold leading-tight text-white/95 line-clamp-1 w-full">
                            {th.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {themePageLimit < filtered500Themes.length && (
                    <div className="pt-2 flex justify-center">
                      <button
                        type="button"
                        onClick={() => setThemePageLimit((n) => n + 80)}
                        style={{ background: activeTheme.orbActive }}
                        className="px-4 py-2 rounded-2xl border border-white/45 text-[11px] font-extrabold text-white cursor-pointer hover:scale-105 transition-transform"
                      >
                        Load More Themes ({filtered500Themes.length - themePageLimit} remaining)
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
          className="fixed inset-0 z-[96] flex items-center justify-center p-3 sm:p-5 backdrop-blur-md"
          style={{ background: 'rgba(66, 16, 98, 0.36)' }}
          onClick={() => setSeriesModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[28px] p-4 sm:p-5 text-white max-h-[82vh] flex flex-col border shadow-[0_28px_70px_rgba(68,14,96,0.48)]"
            style={{
              background: activeTheme.panelBg,
              borderColor: activeTheme.panelBorder,
              backdropFilter: 'blur(24px) saturate(185%)',
              WebkitBackdropFilter: 'blur(24px) saturate(185%)',
            }}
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
                className="vision-3d-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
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
                        style={{
                          background:
                            seriesModal.activeSeason === s.seasonNumber
                              ? activeTheme.orbActive
                              : activeTheme.orbIdle,
                        }}
                        className="w-11 h-11 rounded-full border border-white/40 text-[10px] font-extrabold text-white shrink-0 flex items-center justify-center cursor-pointer"
                      >
                        S{s.seasonNumber}
                      </button>
                    ))}
                  </WindowsMouseScrollRow>

                  <div className="space-y-1.5">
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
                        className="w-full rounded-2xl px-3.5 py-2.5 border border-white/20 bg-white/12 hover:bg-white/22 flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            E{ep.episodeNum} · {ep.title}
                          </div>
                        </div>
                        <span
                          style={{ background: activeTheme.orbActive }}
                          className="w-8 h-8 rounded-full border border-white/45 flex items-center justify-center text-white shrink-0"
                        >
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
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
