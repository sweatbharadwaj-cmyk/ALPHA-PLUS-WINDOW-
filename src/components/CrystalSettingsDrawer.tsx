import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  CloudSun,
  Cpu,
  Film,
  Gauge,
  Globe,
  Heart,
  Home,
  Info,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  Mic,
  Moon,
  Music,
  PlaySquare,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Tv,
  Volume2,
  X,
  Youtube,
} from 'lucide-react';
import {
  AppMode,
  GLASS_THEMES,
  GlassThemeSpec,
  HOME_TILES,
  PILL_ACCENTS,
} from '../data/stvCatalog';
import { WidgetPrefs } from './TopWidgetsBar';
import { GoogleAccountProfile } from '../services/googleYouTubeAuth';
import { GoogleSignInButton } from './GoogleSignInButton';
import {
  ALPHA_FONT_SCALE_LABELS,
  AlphaFontScale,
  CRYSTAL_THEME_FAMILIES,
  CRYSTAL_THEMES_561,
  CrystalTheme561,
  CrystalThemeFamily,
  DEFAULT_CRYSTAL_THEME_561,
  filterCrystalThemes561,
} from '../utils/themeCatalog';
import { HOME_WHEEL_STYLES, HomeWheelStyle } from '../utils/wheelGeometry';
import { IMPLAYER_QUALITIES, IMPLAYER_RATIOS, ImPlayerQuality } from '../utils/iptvLogic';
import { getNativeWindowsBridge } from '../utils/windowsNativeBridge';
import { RainbowCrystalAppIcon } from './BrandMarks';

export interface ExtendedSettings {
  sponsorBlock: boolean;
  ytQuality: string;
  ytAutoPip: boolean;
  jioLang: string;
  jioEpgAuto: boolean;
  includeGithubMusicTv: boolean;
  audioEq: string;
  fastAudioZap: boolean;
  sleepTimerMin: number;
  swipeBackEnabled: boolean;
  weatherMode: number;
  offlineGestures: boolean;
  subtitleSize: string;
  parentalPin: string;
  githubM3uAutoSync: boolean;
  homeWheelStyle: HomeWheelStyle;
  glassOpacity: number;
  fontScale: AlphaFontScale;
  iptvQuality: ImPlayerQuality;
}

type MenuTab =
  | 'CONTROLS'
  | 'MODULES'
  | 'IPTV'
  | 'IPTV_CATS'
  | 'YTTV'
  | 'JIOTV'
  | 'SOTT_MUSIC'
  | 'RADIO'
  | 'OFFLINE'
  | 'PLAYBACK'
  | 'PARENTAL'
  | 'THEMES'
  | 'ABOUT';

interface CrystalSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  currentMode: AppMode;
  onSwitchMode: (mode: AppMode) => void;
  theme: GlassThemeSpec;
  onSelectTheme: (t: GlassThemeSpec) => void;
  activeCrystalTheme?: CrystalTheme561;
  onSelectAppTheme?: (themeId: string) => void;
  pillAccentIdx: number;
  onSelectPillAccent: (idx: number) => void;
  widgetPrefs: WidgetPrefs;
  onUpdateWidgets: (next: WidgetPrefs) => void;
  decoder: string;
  onSelectDecoder: (d: string) => void;
  aspectRatio: string;
  onSelectAspect: (a: string) => void;
  parentalLocked: boolean;
  onToggleParental: () => void;
  extended: ExtendedSettings;
  onUpdateExtended: (patch: Partial<ExtendedSettings>) => void;
  githubChannelCount: number;
  isSyncingGithub: boolean;
  onSyncGithubM3u: () => void;
  onImportCustomM3u: (input: string) => Promise<number>;
  onResetDefaults: () => void;
  googleUser: GoogleAccountProfile | null;
  googleToken: string | null;
  isSigningIn: boolean;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onOpenVoiceSearch: () => void;
  onToast: (msg: string) => void;
}

const GlossyToggle: React.FC<{ checked: boolean; color?: 'orange' | 'green' }> = ({
  checked,
}) => (
  <span
    className={`w-12 h-6 rounded-[9px] p-0.5 border flex items-center transition-all shrink-0 ${
      checked
        ? 'bg-white/26 border-white/95 justify-end shadow-[inset_0_1px_2px_rgba(255,255,255,0.9)]'
        : 'bg-white/8 border-white/45 justify-start'
    }`}
  >
    <span
      className={`w-[18px] h-[18px] rounded-[6px] transition-all shadow-[0_2px_6px_rgba(0,0,0,0.38)] ${
        checked ? 'bg-white' : 'bg-white/65'
      }`}
    />
  </span>
);

export const CrystalSettingsDrawer: React.FC<CrystalSettingsDrawerProps> = ({
  open,
  onClose,
  currentMode,
  onSwitchMode,
  theme,
  onSelectTheme,
  activeCrystalTheme = DEFAULT_CRYSTAL_THEME_561,
  onSelectAppTheme,
  pillAccentIdx,
  onSelectPillAccent,
  widgetPrefs,
  onUpdateWidgets,
  decoder,
  onSelectDecoder,
  aspectRatio,
  onSelectAspect,
  parentalLocked,
  onToggleParental,
  extended,
  onUpdateExtended,
  githubChannelCount,
  isSyncingGithub,
  onSyncGithubM3u,
  onImportCustomM3u,
  onResetDefaults,
  googleUser,
  googleToken,
  isSigningIn,
  onGoogleSignIn,
  onGoogleSignOut,
  onOpenVoiceSearch,
  onToast,
}) => {
  const [tab, setTab] = useState<MenuTab>('CONTROLS');
  const [memFreeGb, setMemFreeGb] = useState<number | null>(null);
  const [memTotalGb, setMemTotalGb] = useState<number | null>(null);
  const [memPct, setMemPct] = useState<number | null>(null);
  const [netLabel, setNetLabel] = useState<string>(() =>
    typeof navigator !== 'undefined' && navigator.onLine ? 'Online' : 'Offline'
  );
  const [boosting, setBoosting] = useState(false);
  const [m3uUrlDraft, setM3uUrlDraft] = useState('');
  const [importingM3u, setImportingM3u] = useState(false);
  const [pinEntry, setPinEntry] = useState('');
  const [pinMode, setPinMode] = useState<'verify' | 'change'>('verify');
  const [drawerThemeFamily, setDrawerThemeFamily] = useState<CrystalThemeFamily | 'ALL'>('ALL');
  const [drawerThemeSearch, setDrawerThemeSearch] = useState('');
  const [drawerThemeLimit, setDrawerThemeLimit] = useState(48);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const refreshSystemTelemetry = async () => {
      try {
        const bridge = getNativeWindowsBridge();
        if (bridge?.getSystemStats) {
          const st = await bridge.getSystemStats();
          const totalGb = st?.totalMemGb ?? st?.ramTotalGb ?? 0;
          const freeGb = st?.freeMemGb ?? Math.max(0, Number((totalGb - (st?.ramUsedGb ?? 0)).toFixed(1)));
          if (alive && st && totalGb > 0) {
            setMemFreeGb(freeGb);
            setMemTotalGb(totalGb);
            setMemPct(Math.max(1, Math.min(99, Math.round(st.ramPct))));
          }
        } else if (typeof performance !== 'undefined') {
          const mem = (performance as Performance & {
            memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
          }).memory;
          if (alive && mem && mem.jsHeapSizeLimit > 0) {
            const usedGb = mem.usedJSHeapSize / (1024 ** 3);
            const limitGb = mem.jsHeapSizeLimit / (1024 ** 3);
            setMemFreeGb(Math.max(0, Number((limitGb - usedGb).toFixed(2))));
            setMemTotalGb(Number(limitGb.toFixed(2)));
            setMemPct(Math.round((mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 100));
          }
        }
        const nav = navigator as Navigator & { connection?: { downlink?: number; effectiveType?: string } };
        if (alive) {
          if (!navigator.onLine) {
            setNetLabel('Offline');
          } else if (nav.connection?.downlink && nav.connection.downlink > 0) {
            setNetLabel(`${nav.connection.downlink.toFixed(1)} Mb/s`);
          } else if (nav.connection?.effectiveType) {
            setNetLabel(nav.connection.effectiveType.toUpperCase());
          } else {
            setNetLabel('Online');
          }
        }
      } catch {
        // Non-fatal
      }
    };
    refreshSystemTelemetry();
    const id = window.setInterval(refreshSystemTelemetry, 4000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [open]);

  if (!open) return null;

  const matched561 = filterCrystalThemes561(drawerThemeFamily, drawerThemeSearch);

  const handleBoostRam = async () => {
    if (boosting) return;
    setBoosting(true);
    try {
      const bridge = getNativeWindowsBridge();
      if (bridge?.clearCache) {
        await bridge.clearCache();
      }
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if (bridge?.getSystemStats) {
        const st = await bridge.getSystemStats();
        const totalGb = st?.totalMemGb ?? st?.ramTotalGb ?? 0;
        const freeGb = st?.freeMemGb ?? Math.max(0, Number((totalGb - (st?.ramUsedGb ?? 0)).toFixed(1)));
        if (st && totalGb > 0) {
          setMemFreeGb(freeGb);
          setMemTotalGb(totalGb);
          setMemPct(Math.round(st.ramPct));
          onToast(`Cache Cleared · ${freeGb.toFixed(1)} GB Free`);
          return;
        }
      }
      onToast('App Cache Cleared');
    } catch {
      onToast('App Cache Cleared');
    } finally {
      setBoosting(false);
    }
  };

  const handleImportM3uSubmit = async () => {
    if (!m3uUrlDraft.trim() || importingM3u) return;
    setImportingM3u(true);
    try {
      const count = await onImportCustomM3u(m3uUrlDraft);
      if (count > 0) setM3uUrlDraft('');
    } finally {
      setImportingM3u(false);
    }
  };

  const handlePinKey = (k: string) => {
    if (k === 'C') {
      setPinEntry('');
      return;
    }
    if (k === '⌫') {
      setPinEntry((p) => p.slice(0, -1));
      return;
    }
    if (pinEntry.length >= 4) return;
    const next = pinEntry + k;
    setPinEntry(next);
    if (next.length === 4) {
      window.setTimeout(() => {
        if (pinMode === 'change') {
          onUpdateExtended({ parentalPin: next });
          onToast('New 4-digit Parental PIN saved');
          setPinMode('verify');
        } else if (next === extended.parentalPin) {
          onToggleParental();
        } else {
          onToast(`Incorrect PIN (Default: ${extended.parentalPin})`);
        }
        setPinEntry('');
      }, 160);
    }
  };

  const sidebarItems: {
    id: MenuTab;
    label: string;
    orbTint: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'CONTROLS', label: 'Controls', orbTint: 'linear-gradient(135deg, rgba(251,191,36,0.55), rgba(245,158,11,0.35))', icon: <Home className="w-3.5 h-3.5 text-amber-200" /> },
    { id: 'MODULES', label: 'Modules', orbTint: 'linear-gradient(135deg, rgba(168,85,247,0.55), rgba(236,72,153,0.35))', icon: <LayoutGrid className="w-3.5 h-3.5 text-fuchsia-200" /> },
    { id: 'IPTV', label: 'IPTV & GitHub', orbTint: 'linear-gradient(135deg, rgba(250,204,21,0.55), rgba(234,88,12,0.35))', icon: <Tv className="w-3.5 h-3.5 text-yellow-200" /> },
    { id: 'IPTV_CATS', label: 'IPTV Categories', orbTint: 'linear-gradient(135deg, rgba(56,189,248,0.55), rgba(37,99,235,0.35))', icon: <Globe className="w-3.5 h-3.5 text-sky-200" /> },
    { id: 'YTTV', label: 'YouTube & YTTV', orbTint: 'linear-gradient(135deg, rgba(244,63,94,0.55), rgba(220,38,38,0.35))', icon: <Youtube className="w-3.5 h-3.5 text-rose-200" /> },
    { id: 'JIOTV', label: 'JioTV', orbTint: 'linear-gradient(135deg, rgba(236,72,153,0.55), rgba(190,24,93,0.35))', icon: <Smartphone className="w-3.5 h-3.5 text-pink-200" /> },
    { id: 'SOTT_MUSIC', label: 'S.OTT & Music', orbTint: 'linear-gradient(135deg, rgba(245,158,11,0.55), rgba(16,185,129,0.35))', icon: <Film className="w-3.5 h-3.5 text-amber-200" /> },
    { id: 'RADIO', label: 'Radio & Audio', orbTint: 'linear-gradient(135deg, rgba(251,113,133,0.55), rgba(139,92,246,0.35))', icon: <Radio className="w-3.5 h-3.5 text-rose-200" /> },
    { id: 'OFFLINE', label: 'Offline Player+', orbTint: 'linear-gradient(135deg, rgba(14,165,233,0.55), rgba(192,38,211,0.35))', icon: <Music className="w-3.5 h-3.5 text-cyan-200" /> },
    { id: 'PLAYBACK', label: 'Playback & Engine', orbTint: 'linear-gradient(135deg, rgba(20,184,166,0.55), rgba(59,130,246,0.35))', icon: <Settings className="w-3.5 h-3.5 text-teal-200" /> },
    { id: 'PARENTAL', label: 'Parental PIN', orbTint: 'linear-gradient(135deg, rgba(249,115,22,0.55), rgba(239,68,68,0.35))', icon: <Lock className="w-3.5 h-3.5 text-orange-200" /> },
    { id: 'THEMES', label: 'Themes & Weather', orbTint: 'linear-gradient(135deg, rgba(244,114,182,0.55), rgba(168,85,247,0.35))', icon: <Heart className="w-3.5 h-3.5 text-pink-200" /> },
    { id: 'ABOUT', label: 'About & Reset', orbTint: 'linear-gradient(135deg, rgba(99,102,241,0.55), rgba(56,189,248,0.35))', icon: <Info className="w-3.5 h-3.5 text-indigo-200" /> },
  ];

  const themeIdx = Math.max(0, GLASS_THEMES.findIndex((g) => g.id === theme.id));
  const cycleTheme = () => {
    const next = GLASS_THEMES[(themeIdx + 1) % GLASS_THEMES.length];
    onSelectTheme(next);
    onToast(`Theme: ${next.name}`);
  };

  const renderGoogleAccountCard = () => (
    <div className="rounded-[20px] border border-white/55 bg-white/8 p-3 flex flex-wrap items-center justify-between gap-3">
      {googleUser && googleToken ? (
        <>
          <div className="flex items-center gap-2.5 min-w-0">
            {googleUser.photoURL ? (
              <img
                src={googleUser.photoURL}
                alt={googleUser.displayName}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full border-2 border-white/80 object-cover shrink-0 shadow"
              />
            ) : (
              <div className="w-10 h-10 rounded-full crystal-orb border border-white/80 flex items-center justify-center text-sm font-black text-white shrink-0">
                {googleUser.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-white truncate">
                  {googleUser.displayName}
                </span>
                <span className="crystal-3d-pill crystal-3d-pill-active rounded-xl px-2.5 py-0.5 text-[9px] font-black text-white shrink-0">
                  <span className="relative z-10">CONNECTED</span>
                </span>
              </div>
              <div className="text-[10.5px] font-semibold text-white/85 truncate">
                {googleUser.email || 'Google & YouTube Synced'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoogleSignOut}
            className="menu-coral-pill h-9 px-3.5 rounded-2xl flex items-center gap-1.5 text-[11px] font-black text-white cursor-pointer active:scale-95 shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </>
      ) : (
        <>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-black text-white">
              {googleUser ? `Reconnect ${googleUser.displayName}` : 'Google & YouTube Account'}
            </div>
            <div className="text-[10.5px] font-semibold text-white/85 mt-0.5">
              Sign in with Google to sync real YouTube feed, search, subscriptions &amp; likes
            </div>
          </div>
          <GoogleSignInButton
            onClick={onGoogleSignIn}
            loading={isSigningIn}
            compact
            squareRound
            label={googleUser ? 'Reconnect Google' : 'Sign in with Google'}
          />
        </>
      )}
    </div>
  );

  return (
    <div
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)',
        paddingLeft: 'calc(env(safe-area-inset-left, 0px) + 8px)',
        paddingRight: 'calc(env(safe-area-inset-right, 0px) + 8px)',
        background: 'rgba(4, 8, 22, 0.36)',
      }}
      className="fixed inset-0 z-[200] backdrop-blur-md flex items-center justify-center overscroll-contain"
      onClick={onClose}
    >
      {/* Centered Floating Pure Clear Optical Crystal Glass Menu Modal */}
      <div
        data-testid="crystal-settings-drawer"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        style={{
          borderColor: activeCrystalTheme.panelBorder,
        }}
        className="menu-glass-shell w-full max-w-[940px] h-[min(700px,calc(100dvh-16px))] rounded-[24px] sm:rounded-[28px] p-2.5 sm:p-4 flex flex-col sm:flex-row gap-2.5 sm:gap-3 overflow-hidden text-white border"
      >
        {/* LEFT SIDEBAR (Desktop/Landscape) / TOP COMPACT SCROLLABLE BAR (Portrait Mobile) */}
        <div className="w-full sm:w-[225px] md:w-[250px] lg:w-[270px] shrink-0 flex flex-col gap-2 sm:min-h-0">
          <div className="flex items-center justify-between gap-2 px-1 shrink-0">
            <div className="flex items-center gap-2">
              <RainbowCrystalAppIcon size={28} />
              <div
                className="text-[13.5px] font-black tracking-wide text-white drop-shadow"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Menu &amp; Settings
              </div>
            </div>
            {/* Compact Mobile Portrait Home + Close */}
            <div className="flex sm:hidden items-center gap-1.5 shrink-0">
              {currentMode !== 'HOME' && (
                <button
                  type="button"
                  onClick={() => {
                    onSwitchMode('HOME');
                    onClose();
                  }}
                  className="menu-coral-pill h-8 px-2.5 rounded-xl flex items-center gap-1 text-[11px] font-black text-white cursor-pointer active:scale-95"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>Home</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Menu"
                className="menu-coral-pill w-8 h-8 rounded-xl flex items-center justify-center text-white cursor-pointer active:scale-95"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Tab Rail (Horizontal on mobile portrait, Vertical crystal-scroll on sm+) */}
          <div className="flex sm:flex-col sm:flex-1 min-h-0 overflow-x-auto sm:overflow-x-hidden sm:overflow-y-auto crystal-scroll gap-1.5 sm:space-y-1.5 sm:gap-0 sm:pr-1 rounded-[18px] sm:rounded-[22px] border border-white/30 p-1.5 sm:p-2 bg-gradient-to-b from-fuchsia-500/10 via-sky-500/5 to-transparent">
            {sidebarItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`menu-coral-pill shrink-0 sm:w-full h-9 rounded-2xl px-2.5 flex items-center gap-2 text-left cursor-pointer ${
                    active ? 'menu-coral-pill-active' : ''
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-[9px] border border-white/60 flex items-center justify-center shrink-0 shadow-sm"
                    style={{ background: item.orbTint }}
                  >
                    {item.icon}
                  </span>
                  <span className="text-[11.5px] sm:text-[12px] font-extrabold text-white whitespace-nowrap sm:truncate drop-shadow">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bottom Sidebar Row (Desktop / Landscape) */}
          <div className="hidden sm:grid grid-cols-2 gap-2 shrink-0 pt-0.5">
            <button
              type="button"
              onClick={() => {
                if (tab !== 'CONTROLS') setTab('CONTROLS');
                else if (currentMode !== 'HOME') {
                  onSwitchMode('HOME');
                  onClose();
                } else {
                  onClose();
                }
              }}
              className="menu-coral-pill h-9 rounded-2xl flex items-center justify-center gap-1 text-[12px] font-black text-white cursor-pointer active:scale-95"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>{tab !== 'CONTROLS' ? 'Back' : 'Home'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="menu-coral-pill h-9 rounded-2xl flex items-center justify-center gap-1 text-[12px] font-black text-white cursor-pointer active:scale-95"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* RIGHT CONTENT PANE (Full Smooth Vertical Scroll with Crystal Scrollbar) */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2.5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 px-0.5">
            <h2
              className="text-base sm:text-lg font-black text-white drop-shadow"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {tab === 'CONTROLS' && 'Controls & Quick Hub'}
              {tab === 'MODULES' && 'S.TV+ Modules & Apps'}
              {tab === 'IPTV' && 'IPTV Pro & GitHub M3U'}
              {tab === 'IPTV_CATS' && 'IPTV & Audio Categories'}
              {tab === 'YTTV' && 'YouTube & YT TV Pro'}
              {tab === 'JIOTV' && 'Jio TV+ Live Guide'}
              {tab === 'SOTT_MUSIC' && 'S.OTT+ & S.Music+ Audio'}
              {tab === 'RADIO' && 'Radio, Music TV & News Audio'}
              {tab === 'OFFLINE' && 'Offline Player+ HD'}
              {tab === 'PLAYBACK' && 'Playback & Video Engine'}
              {tab === 'PARENTAL' && 'Parental PIN Protection'}
              {tab === 'THEMES' && '561 Themes, Opacity & Weather'}
              {tab === 'ABOUT' && 'About Alpha + (Windows Edition)'}
            </h2>

            <div className="flex items-center gap-1.5 shrink-0">
              {memFreeGb !== null && (
                <span className="crystal-3d-pill rounded-xl px-2.5 py-0.5 text-[10.5px] font-extrabold text-white tabular-nums">
                  <span className="relative z-10">{memFreeGb.toFixed(1)} GB free</span>
                </span>
              )}
              <span className="crystal-3d-pill rounded-xl px-2.5 py-0.5 text-[10.5px] font-extrabold text-white tabular-nums">
                <span className="relative z-10">{githubChannelCount} Audio Ch</span>
              </span>
            </div>
          </div>

          {/* Smooth Scrollable Body — crystal-scroll guarantees touch + wheel scroll works cleanly! */}
          <div className="flex-1 min-h-0 overflow-y-auto crystal-scroll space-y-2.5 pr-1.5 pb-4">
            {/* ==================== 1. CONTROLS & QUICK HUB ==================== */}
            {tab === 'CONTROLS' && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleBoostRam}
                    className="menu-blue-pill h-10 rounded-2xl px-3.5 flex items-center gap-2.5 text-left cursor-pointer active:scale-[0.98]"
                  >
                    <span className="w-6 h-6 rounded-[9px] border border-white/60 bg-white/15 flex items-center justify-center shrink-0">
                      <Cpu className="w-3.5 h-3.5 text-white" />
                    </span>
                    <span className="text-xs sm:text-[13px] font-black text-white tabular-nums">
                      {memFreeGb !== null && memTotalGb !== null
                        ? `${memFreeGb.toFixed(1)} / ${memTotalGb.toFixed(1)} GB`
                        : 'Clear Cache'}
                    </span>
                  </button>

                  <div className="menu-teal-pill h-10 rounded-2xl px-3.5 flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-[9px] border border-white/60 bg-white/15 flex items-center justify-center shrink-0">
                      <Gauge className="w-3.5 h-3.5 text-white" />
                    </span>
                    <span className="text-xs sm:text-[13px] font-black text-white tabular-nums">
                      {netLabel}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-[20px] border border-sky-300/45 bg-gradient-to-br from-sky-500/20 via-indigo-500/12 to-slate-900/35 p-3 flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-extrabold tracking-wider text-sky-200 uppercase">
                        SYSTEM MEMORY
                      </span>
                      <button
                        type="button"
                        onClick={handleBoostRam}
                        className="menu-blue-pill rounded-xl px-2.5 py-0.5 text-[10px] font-black text-white cursor-pointer active:scale-95"
                      >
                        {boosting ? 'CLEANING…' : 'CLEAR CACHE'}
                      </button>
                    </div>
                    <div className="text-base font-black text-white tabular-nums drop-shadow">
                      {memFreeGb !== null ? `${memFreeGb.toFixed(1)} GB Free` : 'Live Monitor Ready'}
                    </div>
                    <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-cyan-300 to-sky-400"
                        style={{
                          width: `${memPct !== null ? Math.min(96, Math.max(8, memPct)) : 12}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="rounded-[20px] border border-emerald-300/45 bg-gradient-to-br from-emerald-500/20 via-teal-500/12 to-slate-900/35 p-3 flex flex-col justify-between gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-extrabold tracking-wider text-emerald-200 uppercase">
                        ADBLOCK &amp; FAST AUDIO
                      </span>
                      <span className="crystal-3d-pill crystal-3d-pill-active rounded-xl px-2.5 py-0.5 text-[10px] font-black text-white">
                        <span className="relative z-10">ACTIVE</span>
                      </span>
                    </div>
                    <div className="text-base font-black text-white drop-shadow">
                      Zero-Ad &amp; Instant Zap
                    </div>
                    <div className="text-[10.5px] font-semibold text-white/85 truncate">
                      {githubChannelCount} Audio Channels · Section: {currentMode}
                    </div>
                  </div>
                </div>

                {renderGoogleAccountCard()}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenVoiceSearch();
                    }}
                    className="menu-coral-pill rounded-2xl px-3 py-2.5 flex items-center gap-2 text-left cursor-pointer active:scale-[0.98]"
                  >
                    <span className="w-8 h-8 rounded-xl border border-white/60 bg-white/18 flex items-center justify-center shrink-0">
                      <Mic className="w-3.5 h-3.5 text-white" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white truncate">Voice</div>
                      <div className="text-[9.5px] font-semibold text-white/80 truncate">Speak command</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('IPTV');
                      onClose();
                    }}
                    className="menu-coral-pill rounded-2xl px-3 py-2.5 flex items-center gap-2 text-left cursor-pointer active:scale-[0.98]"
                  >
                    <span className="w-8 h-8 rounded-xl border border-white/60 bg-white/18 flex items-center justify-center shrink-0">
                      <Search className="w-3.5 h-3.5 text-white" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white truncate">Live TV</div>
                      <div className="text-[9.5px] font-semibold text-white/80 truncate">Find channels</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('HOME');
                      onClose();
                    }}
                    className="col-span-2 sm:col-span-1 menu-coral-pill rounded-2xl px-3 py-2.5 flex items-center gap-2 text-left cursor-pointer active:scale-[0.98]"
                  >
                    <span className="w-8 h-8 rounded-xl border border-white/60 bg-white/18 flex items-center justify-center shrink-0">
                      <Home className="w-3.5 h-3.5 text-white" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white truncate">Home Wheel</div>
                      <div className="text-[9.5px] font-semibold text-white/80 truncate">3D Launcher</div>
                    </div>
                  </button>
                </div>

                {/* HOME STYLE · GLASS OPACITY (0-100%) · GLOBAL FONT SCALE (S/M/B) */}
                <div className="rounded-[22px] border border-white/55 bg-white/10 p-3 space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-black tracking-wider uppercase text-white/90 px-1">
                      HOME WHEEL STYLE (3 MODES)
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {HOME_WHEEL_STYLES.map((st) => {
                        const active = (extended.homeWheelStyle || 'golden3d') === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => {
                              onUpdateExtended({ homeWheelStyle: st.id });
                              onToast(`Home Style · ${st.label}`);
                            }}
                            className={`menu-coral-pill rounded-2xl px-2.5 py-2 text-left cursor-pointer ${
                              active ? 'menu-coral-pill-active' : ''
                            }`}
                          >
                            <div className="text-[11px] font-black text-white truncate">{st.shortLabel}</div>
                            <div className="text-[9.5px] font-semibold text-amber-200/90 truncate">
                              {st.id === 'golden3d' ? '3D Spheres' : st.id === 'h9' ? 'Gold Bar' : '3:4 Glass Cards'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* 0% - 100% Drawer / Glass Opacity Slider */}
                    <div className="rounded-2xl border border-white/35 bg-white/8 px-3 py-2 space-y-1.5">
                      <div className="flex items-center justify-between text-[10.5px] font-black uppercase text-white/90">
                        <span>Glass Opacity</span>
                        <span className="font-mono text-amber-200 tabular-nums">
                          {extended.glassOpacity ?? 35}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={extended.glassOpacity ?? 35}
                        aria-label="Glass Opacity Percentage"
                        onChange={(e) => onUpdateExtended({ glassOpacity: Number(e.target.value) })}
                        className="w-full accent-amber-300 cursor-pointer"
                      />
                    </div>

                    {/* Global Font Scale (S / M / B) */}
                    <div className="rounded-2xl border border-white/35 bg-white/8 px-3 py-2 space-y-1.5">
                      <div className="flex items-center justify-between text-[10.5px] font-black uppercase text-white/90">
                        <span>Global Font Scale</span>
                        <span className="font-mono text-cyan-200">
                          {ALPHA_FONT_SCALE_LABELS[extended.fontScale || 'M']}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['S', 'M', 'B'] as const).map((sc) => {
                          const active = (extended.fontScale || 'M') === sc;
                          return (
                            <button
                              key={sc}
                              type="button"
                              onClick={() => {
                                onUpdateExtended({ fontScale: sc });
                                onToast(`Font Scale · ${ALPHA_FONT_SCALE_LABELS[sc]}`);
                              }}
                              className={`h-8 rounded-xl text-[11px] font-black cursor-pointer ${
                                active
                                  ? 'crystal-3d-pill-active text-amber-200'
                                  : 'crystal-3d-pill text-white/95'
                              }`}
                            >
                              <span className="relative z-10">{sc}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* HOME WIDGETS & NAVIGATION */}
                <div className="rounded-[22px] border border-white/55 bg-white/8 p-3 space-y-2">
                  <div className="text-[11px] font-black tracking-wider uppercase text-white/90 px-1">
                    HOME WIDGETS &amp; GESTURES
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWidgets({
                          ...widgetPrefs,
                          showTopBar: !(widgetPrefs.showTopBar ?? true),
                        })
                      }
                      className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-extrabold text-white">
                        <span className="w-2 h-2 rotate-45 rounded-[2px] bg-white/80 border border-white" />
                        <span>Top Widgets Bar</span>
                      </span>
                      <GlossyToggle checked={widgetPrefs.showTopBar ?? true} color="orange" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWidgets({
                          ...widgetPrefs,
                          showClockWeather: !widgetPrefs.showClockWeather,
                        })
                      }
                      className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-extrabold text-white">
                        <span className="w-2 h-2 rotate-45 rounded-[2px] bg-white/80 border border-white" />
                        <span>Weather &amp; 24K Watch Widget</span>
                      </span>
                      <GlossyToggle checked={widgetPrefs.showClockWeather} color="orange" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWidgets({
                          ...widgetPrefs,
                          showSports: !widgetPrefs.showSports,
                        })
                      }
                      className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-extrabold text-white">
                        <span className="w-2 h-2 rotate-45 rounded-[2px] bg-white/80 border border-white" />
                        <span>Cricket &amp; Sports Live Score</span>
                      </span>
                      <GlossyToggle checked={widgetPrefs.showSports} color="green" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWidgets({
                          ...widgetPrefs,
                          showFest: !widgetPrefs.showFest,
                        })
                      }
                      className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-extrabold text-white">
                        <span className="w-2 h-2 rotate-45 rounded-[2px] bg-white/80 border border-white" />
                        <span>Festival Calendar (त्योहार)</span>
                      </span>
                      <GlossyToggle checked={widgetPrefs.showFest} color="green" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWidgets({
                          ...widgetPrefs,
                          showStats: !widgetPrefs.showStats,
                        })
                      }
                      className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-extrabold text-white">
                        <span className="w-2 h-2 rotate-45 rounded-[2px] bg-white/80 border border-white" />
                        <span>RAM, CPU, Storage &amp; Net Gauges</span>
                      </span>
                      <GlossyToggle checked={widgetPrefs.showStats} color="orange" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWidgets({
                          ...widgetPrefs,
                          showMusicMini: !(widgetPrefs.showMusicMini ?? true),
                        })
                      }
                      className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-extrabold text-white">
                        <span className="w-2 h-2 rotate-45 rounded-[2px] bg-white/80 border border-white" />
                        <span>Bottom Crystal Music Control Orb</span>
                      </span>
                      <GlossyToggle checked={widgetPrefs.showMusicMini ?? true} color="orange" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateExtended({ swipeBackEnabled: !extended.swipeBackEnabled })
                      }
                      className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-extrabold text-white">
                        <span className="w-2 h-2 rotate-45 rounded-[2px] bg-white/80 border border-white" />
                        <span>Edge Swipe-Back to Home</span>
                      </span>
                      <GlossyToggle checked={extended.swipeBackEnabled} color="green" />
                    </button>

                    <button
                      type="button"
                      onClick={cycleTheme}
                      className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-extrabold text-white">
                        <span className="w-2 h-2 rotate-45 rounded-[2px] bg-white/80 border border-white" />
                        <span>Crystal Theme</span>
                      </span>
                      <span className="text-xs font-black text-amber-100">
                        {theme.name}
                      </span>
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* ==================== 2. MODULES & QUICK LAUNCH ==================== */}
            {tab === 'MODULES' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onSwitchMode('HOME');
                    onClose();
                  }}
                  className={`menu-coral-pill rounded-2xl p-3 text-left cursor-pointer ${
                    currentMode === 'HOME' ? 'menu-coral-pill-active' : ''
                  }`}
                >
                  <div className="text-xs font-black">Home 3D Wheel</div>
                  <div className="text-[10px] text-white/85">Crystal Launcher</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSwitchMode('CINEMA');
                    onClose();
                  }}
                  className={`menu-coral-pill rounded-2xl p-3 text-left cursor-pointer ${
                    currentMode === 'CINEMA' ? 'menu-coral-pill-active' : ''
                  }`}
                >
                  <div className="text-xs font-black">S.Cinema+ HD</div>
                  <div className="text-[10px] text-white/85">4K Movie Theater</div>
                </button>
                {HOME_TILES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSwitchMode(t.id);
                      onClose();
                    }}
                    className={`menu-coral-pill rounded-2xl p-3 text-left cursor-pointer ${
                      currentMode === t.id ? 'menu-coral-pill-active' : ''
                    }`}
                  >
                    <div className="text-xs font-black truncate">{t.name}</div>
                    <div className="text-[10px] text-white/85 truncate">{t.subtitle}</div>
                  </button>
                ))}
              </div>
            )}

            {/* ==================== 3. IPTV & GITHUB M3U ENGINE ==================== */}
            {tab === 'IPTV' && (
              <div className="space-y-3">
                <div className="rounded-[22px] border border-white/55 bg-white/10 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-black">GitHub iptv-org Live Audio &amp; TV</div>
                      <div className="text-[11px] text-white/80">
                        India Music TV (9XM, Zoom, E24, B4U), Regional &amp; Live News ({githubChannelCount} ready)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onSyncGithubM3u}
                      disabled={isSyncingGithub}
                      className="menu-coral-pill menu-coral-pill-active h-9 px-3.5 rounded-2xl flex items-center gap-1.5 text-xs font-black cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncingGithub ? 'animate-spin' : ''}`} />
                      <span>{isSyncingGithub ? 'Syncing…' : 'Sync Now'}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateExtended({ githubM3uAutoSync: !extended.githubM3uAutoSync })
                    }
                    className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between text-xs font-black cursor-pointer"
                  >
                    <span>Auto-Sync GitHub IPTV on Startup</span>
                    <GlossyToggle checked={extended.githubM3uAutoSync} color="green" />
                  </button>

                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] font-black uppercase text-amber-200 flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Import Custom GitHub M3U / Stream URL</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="crystal-3d-input rounded-2xl flex items-center flex-1 min-w-0 h-10 px-3.5">
                        <input
                          type="text"
                          value={m3uUrlDraft}
                          onChange={(e) => setM3uUrlDraft(e.target.value)}
                          placeholder="https://iptv-org.github.io/iptv/countries/in.m3u"
                          className="relative z-10 flex-1 min-w-0 bg-transparent text-xs font-bold text-white placeholder:text-white/75 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleImportM3uSubmit}
                        disabled={importingM3u}
                        className="menu-coral-pill menu-coral-pill-active h-10 px-4 rounded-2xl text-xs font-black cursor-pointer shrink-0 disabled:opacity-60"
                      >
                        {importingM3u ? 'Loading…' : 'Import'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('IPTV');
                      onClose();
                    }}
                    className="menu-coral-pill menu-coral-pill-active h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    Open IPTV Pro Video Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('RADIO');
                      onClose();
                    }}
                    className="menu-coral-pill h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    Open Fast Audio-Only Channels
                  </button>
                </div>
              </div>
            )}

            {/* ==================== 4. IPTV CATEGORIES ==================== */}
            {tab === 'IPTV_CATS' && (
              <div className="rounded-[22px] border border-white/55 bg-white/10 p-4 space-y-3">
                <div className="text-xs font-extrabold text-white/85">
                  Tap any category to jump straight into Live Channels or Fast Audio mode:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { name: 'Hindi Music TV', sub: '9XM · Zoom · E24 · B4U', mode: 'RADIO' as AppMode },
                    { name: 'Live News Audio', sub: 'Aaj Tak · ABP · NDTV · BBC', mode: 'RADIO' as AppMode },
                    { name: 'Regional Beats', sub: 'Bhojpuri · Punjabi · South', mode: 'RADIO' as AppMode },
                    { name: '4K Entertainment', sub: 'Star Plus · SAB · Colors', mode: 'IPTV' as AppMode },
                    { name: 'Live Sports HD', sub: 'Cricket · Football · DD', mode: 'JIOTV' as AppMode },
                    { name: '4K Movies VOD', sub: 'Hindi · Dual · Hollywood', mode: 'CINEMA' as AppMode },
                    { name: 'DD Free Dish', sub: 'S.TV National & News', mode: 'STV' as AppMode },
                    { name: 'English Music TV', sub: 'Trace · Clubbing · VH1', mode: 'SMUSIC' as AppMode },
                    { name: 'OTT Cinema Hub', sub: '30 India & World OTTs', mode: 'SOTT' as AppMode },
                    { name: 'Message+ All-in-One', sub: 'WhatsApp · Telegram · Discord · X', mode: 'MESSAGE' as AppMode },
                  ].map((cat) => (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => {
                        onSwitchMode(cat.mode);
                        onClose();
                        onToast(`Opening ${cat.name}`);
                      }}
                      className="menu-coral-pill rounded-2xl p-3 text-left cursor-pointer"
                    >
                      <div className="text-xs font-black truncate">{cat.name}</div>
                      <div className="text-[10px] text-white/80 truncate mt-0.5">{cat.sub}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ==================== 5. YOUTUBE & YTTV ==================== */}
            {tab === 'YTTV' && (
              <div className="space-y-3">
                {renderGoogleAccountCard()}
                <div className="rounded-[22px] border border-white/55 bg-white/10 p-3.5 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => onUpdateExtended({ sponsorBlock: !extended.sponsorBlock })}
                    className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between text-xs font-black cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-300" />
                      <span>Zero-Ad &amp; SponsorBlock Shield</span>
                    </span>
                    <GlossyToggle checked={extended.sponsorBlock} color="green" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdateExtended({ ytAutoPip: !extended.ytAutoPip })}
                    className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between text-xs font-black cursor-pointer"
                  >
                    <span>Auto Floating Mini PiP on Mode Switch</span>
                    <GlossyToggle checked={extended.ytAutoPip} color="orange" />
                  </button>

                  <div className="pt-1 space-y-1.5">
                    <div className="text-[11px] font-black uppercase text-white/85 px-1">
                      Preferred Video Quality
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {['4K HDR Auto', '1080p 60fps', '720p Fast', 'Data Saver'].map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => {
                            onUpdateExtended({ ytQuality: q });
                            onToast(`YT TV Quality: ${q}`);
                          }}
                          className={`menu-coral-pill h-9 rounded-xl text-[11px] font-black cursor-pointer ${
                            extended.ytQuality === q ? 'menu-coral-pill-active' : ''
                          }`}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSwitchMode('YTTV');
                    onClose();
                  }}
                  className="menu-coral-pill menu-coral-pill-active w-full h-11 rounded-2xl text-xs font-black cursor-pointer"
                >
                  Launch YT TV Ad-Free Pro
                </button>
              </div>
            )}

            {/* ==================== 6. JIOTV ==================== */}
            {tab === 'JIOTV' && (
              <div className="rounded-[22px] border border-white/55 bg-white/10 p-4 space-y-3">
                <div className="text-sm font-black">Jio TV+ Live Guide &amp; EPG Settings</div>
                <button
                  type="button"
                  onClick={() => onUpdateExtended({ jioEpgAuto: !extended.jioEpgAuto })}
                  className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between text-xs font-black cursor-pointer"
                >
                  <span>Auto-Sync Live EPG Program Guide</span>
                  <GlossyToggle checked={extended.jioEpgAuto} color="green" />
                </button>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-black uppercase text-white/85 px-1">
                    Default Channel Language Pack
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {['Hindi & All India', 'English HD', 'Bhojpuri & Punjabi', 'South India'].map(
                      (lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => {
                            onUpdateExtended({ jioLang: lang });
                            onToast(`JioTV Pack: ${lang}`);
                          }}
                          className={`menu-coral-pill h-10 rounded-2xl text-xs font-black cursor-pointer ${
                            extended.jioLang === lang ? 'menu-coral-pill-active' : ''
                          }`}
                        >
                          {lang}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSwitchMode('JIOTV');
                    onClose();
                  }}
                  className="menu-coral-pill menu-coral-pill-active w-full h-11 rounded-2xl text-xs font-black cursor-pointer"
                >
                  Launch Jio TV+ Live
                </button>
              </div>
            )}

            {/* ==================== 7. S.OTT & S.MUSIC ==================== */}
            {tab === 'SOTT_MUSIC' && (
              <div className="space-y-3">
                <div className="rounded-[22px] border border-white/55 bg-white/10 p-4 space-y-3">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateExtended({
                        includeGithubMusicTv: !extended.includeGithubMusicTv,
                      })
                    }
                    className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between text-xs font-black cursor-pointer"
                  >
                    <span>Show GitHub Live Music TV inside S.Music</span>
                    <GlossyToggle checked={extended.includeGithubMusicTv} color="green" />
                  </button>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-black uppercase text-white/85 px-1 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-emerald-300" />
                      <span>S.Music Audio Equalizer Profile</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {['Crystal Bass', 'Dolby Studio', 'Bollywood Club', 'Vocal Clear', 'Acoustic', 'Flat'].map(
                        (eq) => (
                          <button
                            key={eq}
                            type="button"
                            onClick={() => {
                              onUpdateExtended({ audioEq: eq });
                              onToast(`Equalizer: ${eq}`);
                            }}
                            className={`menu-coral-pill h-9 rounded-xl text-[11px] font-black cursor-pointer ${
                              extended.audioEq === eq ? 'menu-coral-pill-active' : ''
                            }`}
                          >
                            {eq}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('SOTT');
                      onClose();
                    }}
                    className="menu-coral-pill menu-coral-pill-active h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    Open S.OTT+ (30 Platforms)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('SMUSIC');
                      onClose();
                    }}
                    className="menu-coral-pill menu-coral-pill-active h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    Open S.Music+ &amp; Music TV
                  </button>
                </div>
              </div>
            )}

            {/* ==================== 8. RADIO, MUSIC TV & NEWS AUDIO ==================== */}
            {tab === 'RADIO' && (
              <div className="space-y-3">
                <div className="rounded-[22px] border border-white/55 bg-white/10 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-black">Fast Audio-Only Channel Engine</div>
                      <div className="text-[11px] text-white/80">
                        Instant low-latency audio lock for Hindi, English, Regional &amp; News TV
                      </div>
                    </div>
                    <Volume2 className="w-5 h-5 text-pink-300 shrink-0" />
                  </div>

                  <button
                    type="button"
                    onClick={() => onUpdateExtended({ fastAudioZap: !extended.fastAudioZap })}
                    className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between text-xs font-black cursor-pointer"
                  >
                    <span>Zero-Lag Audio-Only Mode (Skip Video)</span>
                    <GlossyToggle checked={extended.fastAudioZap} color="green" />
                  </button>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-black uppercase text-white/85 px-1 flex items-center gap-1.5">
                      <Moon className="w-3.5 h-3.5 text-amber-200" />
                      <span>Radio Sleep Timer</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[0, 15, 30, 45, 60].map((min) => (
                        <button
                          key={min}
                          type="button"
                          onClick={() => {
                            onUpdateExtended({ sleepTimerMin: min });
                            onToast(min === 0 ? 'Sleep Timer Off' : `Sleep Timer set: ${min} min`);
                          }}
                          className={`menu-coral-pill h-9 rounded-xl text-[11px] font-black cursor-pointer ${
                            extended.sleepTimerMin === min ? 'menu-coral-pill-active' : ''
                          }`}
                        >
                          {min === 0 ? 'Off' : `${min}m`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onSyncGithubM3u}
                    disabled={isSyncingGithub}
                    className="menu-coral-pill h-11 rounded-2xl px-4 flex items-center justify-center gap-2 text-xs font-black cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingGithub ? 'animate-spin' : ''}`} />
                    <span>{isSyncingGithub ? 'Syncing GitHub…' : 'Sync GitHub Music & News'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('RADIO');
                      onClose();
                    }}
                    className="menu-coral-pill menu-coral-pill-active h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    Open Radio &amp; News Audio
                  </button>
                </div>
              </div>
            )}

            {/* ==================== 9. OFFLINE PLAYER+ ==================== */}
            {tab === 'OFFLINE' && (
              <div className="space-y-3">
                <div className="rounded-[22px] border border-white/55 bg-white/10 p-4 space-y-3">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateExtended({ offlineGestures: !extended.offlineGestures })
                    }
                    className="menu-coral-pill w-full h-11 rounded-2xl px-4 flex items-center justify-between text-xs font-black cursor-pointer"
                  >
                    <span>Swipe Volume / Brightness &amp; Double-Tap Seek</span>
                    <GlossyToggle checked={extended.offlineGestures} color="green" />
                  </button>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-black uppercase text-white/85 px-1">
                      Subtitle Size
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {['Small', 'Medium', 'Large'].map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => {
                            onUpdateExtended({ subtitleSize: sz });
                            onToast(`Subtitles: ${sz}`);
                          }}
                          className={`menu-coral-pill h-9 rounded-xl text-xs font-black cursor-pointer ${
                            extended.subtitleSize === sz ? 'menu-coral-pill-active' : ''
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('OFFVIDEO');
                      onClose();
                    }}
                    className="menu-coral-pill menu-coral-pill-active h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    Open Video Player+ HD
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('OFFMUSIC');
                      onClose();
                    }}
                    className="menu-coral-pill menu-coral-pill-active h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    Open Music Player+ 3D
                  </button>
                </div>
              </div>
            )}

            {/* ==================== 10. PLAYBACK & ENGINE ==================== */}
            {tab === 'PLAYBACK' && (
              <div className="space-y-3">
                <div className="rounded-[22px] border border-white/55 bg-white/10 p-3 space-y-2">
                  <div className="text-[11px] font-black uppercase text-white/90 px-1">
                    Primary Video Engine
                  </div>
                  {[
                    'iMPlayer HW+ (Ultra-Fast Dual Core)',
                    'iMPlayer MPEG-TS Direct Engine',
                    'iMPlayer HLS Low-Latency Engine',
                    'iMPlayer Anti-Freeze Buffer Engine',
                  ].map((eng) => (
                    <button
                      key={eng}
                      type="button"
                      onClick={() => {
                        onSelectDecoder(eng);
                        onToast(`iMPlayer Engine: ${eng}`);
                      }}
                      className={`menu-coral-pill w-full h-10 rounded-2xl px-4 flex items-center justify-between text-xs font-black cursor-pointer ${
                        decoder === eng ? 'menu-coral-pill-active' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <PlaySquare className="w-3.5 h-3.5" />
                        <span>{eng}</span>
                      </span>
                      {decoder === eng && <Check className="w-4 h-4 text-amber-200" />}
                    </button>
                  ))}
                </div>

                <div className="rounded-[22px] border border-white/55 bg-white/10 p-3 space-y-2">
                  <div className="text-[11px] font-black uppercase text-white/90 px-1">
                    Default Aspect Ratio (Stretch Edge-to-Edge Default)
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {IMPLAYER_RATIOS.map((ar) => (
                      <button
                        key={ar}
                        type="button"
                        onClick={() => {
                          onSelectAspect(ar);
                          onToast(`Aspect Ratio: ${ar}`);
                        }}
                        className={`menu-coral-pill h-10 rounded-2xl text-xs font-black cursor-pointer ${
                          aspectRatio === ar ? 'menu-coral-pill-active' : ''
                        }`}
                      >
                        {ar}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-[22px] border border-white/55 bg-white/10 p-3 space-y-2">
                  <div className="text-[11px] font-black uppercase text-white/90 px-1">
                    IPTV+ Stream Quality (Includes 4K 2160p &amp; 2K 1440p)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {IMPLAYER_QUALITIES.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => {
                          onUpdateExtended({ iptvQuality: q });
                          onToast(`IPTV Quality · ${q}`);
                        }}
                        className={`menu-coral-pill h-10 rounded-2xl text-xs font-black cursor-pointer ${
                          (extended.iptvQuality || 'Auto (Best)') === q ? 'menu-coral-pill-active' : ''
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 11. PARENTAL PIN ==================== */}
            {tab === 'PARENTAL' && (
              <div className="rounded-[22px] border border-white/55 bg-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-black">Family Parental PIN Lock</div>
                    <div className="text-[11px] text-white/80">
                      {pinMode === 'change'
                        ? 'Enter a new 4-digit PIN to save'
                        : `Enter 4-digit PIN (default ${extended.parentalPin}) to ${
                            parentalLocked ? 'unlock' : 'lock'
                          }`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPinEntry('');
                      setPinMode((m) => (m === 'verify' ? 'change' : 'verify'));
                    }}
                    className="crystal-3d-pill rounded-xl px-3.5 py-1 text-[10.5px] font-black text-white cursor-pointer"
                  >
                    <span className="relative z-10">{pinMode === 'change' ? 'Cancel' : 'Change PIN'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-center gap-3 py-1">
                  {[0, 1, 2, 3].map((idx) => (
                    <span
                      key={idx}
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center text-base font-black ${
                        pinEntry.length > idx
                          ? 'crystal-3d-pill-active text-white'
                          : 'crystal-3d-pill text-white/60'
                      }`}
                    >
                      <span className="relative z-10">{pinEntry.length > idx ? '●' : '·'}</span>
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 max-w-[260px] mx-auto">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handlePinKey(k)}
                      className="menu-coral-pill h-10 rounded-2xl text-sm font-black cursor-pointer active:scale-95"
                    >
                      {k}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onToggleParental}
                  className="menu-coral-pill menu-coral-pill-active w-full h-11 rounded-2xl px-4 flex items-center justify-between text-xs font-black cursor-pointer"
                >
                  <span>{parentalLocked ? 'Parental Lock Active' : 'Parental Lock Disabled'}</span>
                  <GlossyToggle checked={parentalLocked} color="orange" />
                </button>
              </div>
            )}

            {/* ==================== 12. THEMES & WEATHER ==================== */}
            {tab === 'THEMES' && (
              <div className="space-y-3">
                <div className="rounded-[22px] border border-white/55 bg-white/10 p-3 space-y-1.5">
                  <div className="text-[11px] font-black uppercase text-white/90 px-1 flex items-center gap-1.5">
                    <CloudSun className="w-3.5 h-3.5 text-amber-200" />
                    <span>Live District Weather Sync</span>
                  </div>
                  <p className="text-[11px] font-semibold text-white/80 px-1 leading-relaxed">
                    Top weather widget automatically detects your real district &amp; live sky conditions (rain, clouds, sun, night). Tap the weather card anytime to refresh immediately.
                  </p>
                </div>

                <div className="rounded-[22px] border border-white/55 bg-white/12 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div className="text-[11px] font-black uppercase text-white">
                      {CRYSTAL_THEMES_561.length} Named Glass Themes ({activeCrystalTheme.code} · {activeCrystalTheme.name})
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectAppTheme?.(DEFAULT_CRYSTAL_THEME_561.id);
                        onToast(`Restored ${DEFAULT_CRYSTAL_THEME_561.code} ${DEFAULT_CRYSTAL_THEME_561.name}`);
                      }}
                      className="menu-coral-pill rounded-xl px-3 py-1 text-[10px] font-black cursor-pointer"
                    >
                      Default #001
                    </button>
                  </div>

                  {/* Quick Drawer Opacity Slider inside Themes tab */}
                  <div className="flex items-center gap-3 px-1">
                    <span className="text-[10.5px] font-black uppercase text-white/85 shrink-0">
                      Glass Opacity
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={extended.glassOpacity ?? 35}
                      aria-label="Theme Glass Opacity"
                      onChange={(e) => onUpdateExtended({ glassOpacity: Number(e.target.value) })}
                      className="flex-1 accent-amber-300 cursor-pointer"
                    />
                    <span className="text-[11px] font-mono font-black text-amber-200 w-9 text-right tabular-nums">
                      {extended.glassOpacity ?? 35}%
                    </span>
                  </div>

                  <div className="crystal-3d-input rounded-2xl flex items-center px-3.5 py-1.5">
                    <input
                      type="text"
                      value={drawerThemeSearch}
                      onChange={(e) => {
                        setDrawerThemeSearch(e.target.value);
                        setDrawerThemeLimit(48);
                      }}
                      placeholder={`Search ${CRYSTAL_THEMES_561.length} crystal themes (#001–#561)…`}
                      className="relative z-10 w-full bg-transparent text-xs font-bold text-white placeholder:text-white/75 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 crystal-scroll">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerThemeFamily('ALL');
                        setDrawerThemeLimit(48);
                      }}
                      className={`px-3 py-1 rounded-xl text-[10px] font-black whitespace-nowrap cursor-pointer ${
                        drawerThemeFamily === 'ALL'
                          ? 'crystal-3d-pill crystal-3d-pill-active text-white'
                          : 'crystal-3d-pill text-white/90'
                      }`}
                    >
                      <span className="relative z-10">All ({CRYSTAL_THEMES_561.length})</span>
                    </button>
                    {CRYSTAL_THEME_FAMILIES.map((fam) => (
                      <button
                        key={fam}
                        type="button"
                        onClick={() => {
                          setDrawerThemeFamily(fam);
                          setDrawerThemeLimit(48);
                        }}
                        className={`px-3 py-1 rounded-xl text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                          drawerThemeFamily === fam
                            ? 'crystal-3d-pill crystal-3d-pill-active text-white'
                            : 'crystal-3d-pill text-white/90'
                        }`}
                      >
                        <span className="relative z-10">{fam}</span>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-[280px] overflow-y-auto crystal-scroll pr-1">
                    {matched561.slice(0, drawerThemeLimit).map((th) => {
                      const active = th.id === activeCrystalTheme.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => {
                            onSelectAppTheme?.(th.id);
                            onToast(`${th.code} · ${th.name}`);
                          }}
                          style={{
                            background: th.swatch,
                            boxShadow: active
                              ? `0 0 0 2px #fff, 0 10px 20px -6px rgba(0,0,0,0.55), 0 0 18px ${th.accentGlow}`
                              : '0 6px 14px -4px rgba(0,0,0,0.42), inset 0 1.5px 3px rgba(255,255,255,0.72)',
                          }}
                          className={`group relative aspect-square rounded-2xl overflow-hidden flex flex-col justify-between p-1.5 text-left cursor-pointer transition-transform duration-150 hover:scale-[1.04] active:scale-95 border-2 ${
                            active ? 'border-white scale-[1.03]' : 'border-white/60 hover:border-white'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-1 top-1 h-[40%] rounded-xl"
                            style={{
                              background:
                                'linear-gradient(180deg, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.10) 55%, rgba(255,255,255,0) 100%)',
                            }}
                          />
                          <div className="relative z-10 flex items-center justify-between gap-1 w-full">
                            <span className="px-1.5 py-0.5 rounded-md bg-black/35 backdrop-blur-sm border border-white/35 text-[8.5px] font-mono font-black text-white">
                              {th.code}
                            </span>
                            {active && (
                              <span className="w-4 h-4 rounded-md bg-white text-slate-900 flex items-center justify-center shadow">
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <div className="relative z-10 rounded-lg bg-black/42 backdrop-blur-md border border-white/20 px-1.5 py-0.5">
                            <div className="text-[9px] font-extrabold leading-tight text-white line-clamp-2 drop-shadow">
                              {th.name}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {drawerThemeLimit < matched561.length && (
                    <button
                      type="button"
                      onClick={() => setDrawerThemeLimit((n) => n + 72)}
                      className="crystal-3d-pill w-full py-2 rounded-2xl text-[11px] font-black text-white cursor-pointer"
                    >
                      <span className="relative z-10">
                        Load More ({matched561.length - drawerThemeLimit} more themes)
                      </span>
                    </button>
                  )}
                </div>

                <div className="rounded-[22px] border border-white/55 bg-white/10 p-3 space-y-2">
                  <div className="text-[11px] font-black uppercase text-white/90 px-1">
                    Classic Glass Presets
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {GLASS_THEMES.map((gt) => (
                      <button
                        key={gt.id}
                        type="button"
                        onClick={() => onSelectTheme(gt)}
                        style={{
                          background: `linear-gradient(135deg, ${gt.bgTop}, ${gt.bgMid}, ${gt.bgBottom})`,
                        }}
                        className={`rounded-2xl border-2 p-2.5 text-left cursor-pointer ${
                          theme.id === gt.id ? 'border-amber-200 shadow-lg' : 'border-white/50'
                        }`}
                      >
                        <div className="text-xs font-black">{gt.name}</div>
                        <div className="text-[10px] text-white/85 capitalize">{gt.category}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-[22px] border border-white/55 bg-white/10 p-3 space-y-2">
                  <div className="text-[11px] font-black uppercase text-white/90 px-1">
                    Pill Accent
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {PILL_ACCENTS.map((pa, idx) => (
                      <button
                        key={pa.name}
                        type="button"
                        onClick={() => onSelectPillAccent(idx)}
                        style={{ background: `linear-gradient(135deg, ${pa.c1}, ${pa.c2})` }}
                        className={`menu-square-pill h-9 rounded-2xl px-3 text-xs font-black border-2 cursor-pointer ${
                          pillAccentIdx === idx ? 'border-white' : 'border-white/50 opacity-90'
                        }`}
                      >
                        {pa.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 13. ABOUT & RESET ==================== */}
            {tab === 'ABOUT' && (
              <div className="rounded-[22px] border border-white/55 bg-white/10 p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <RainbowCrystalAppIcon size={28} />
                    <span className="text-sm font-black">Alpha + (Windows Edition)</span>
                  </div>
                  <span className="crystal-3d-pill rounded-xl px-3 py-0.5 text-[10px] font-black text-white">
                    <span className="relative z-10">Made by Shwett Kumar</span>
                  </span>
                </div>
                <div className="text-white/85">
                  All-in-One Desktop Crystal Glass Entertainment Suite · 3 Home Wheel Styles · 561 Themes · 4K/2K IPTV+ · YouTube+ · S.Cinema+ · Offline Media+
                </div>
                <div className="space-y-1.5 text-white/90 leading-relaxed">
                  <p>• Use mouse wheel, arrow keys, or drag on the Home screen to spin Golden 3D, Horizontal 9, or Classic 3:4 glass cards.</p>
                  <p>• होम स्क्रीन पर माउस व्हील, कीबोर्ड एरो या ड्रैग करके 3D व्हील घुमाएँ और किसी भी ऐप पर क्लिक करके तुरंत खोलें।</p>
                  <p>• IPTV+ &amp; Offline Video+ default to Stretch edge-to-edge playback with 4K (2160p) &amp; 2K (1440p) quality modes.</p>
                  <p>• Message+ में WhatsApp, Telegram, Discord, Instagram, Facebook, X और सभी ऐप्स एक साथ चलते हैं।</p>
                </div>
                <button
                  type="button"
                  onClick={onResetDefaults}
                  className="menu-coral-pill w-full h-10 rounded-2xl flex items-center justify-center gap-2 text-xs font-black text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore All Settings to Default</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
