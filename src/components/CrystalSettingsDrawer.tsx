import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Cpu,
  Disc,
  Gauge,
  Globe,
  Heart,
  Home,
  Info,
  Link2,
  Lock,
  LogOut,
  MapPin,
  Mic,
  Moon,
  PartyPopper,
  PlaySquare,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Volume2,
  X,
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
import { HomeWheelStyle } from '../utils/wheelGeometry';
import {
  IMPLAYER_QUALITIES,
  IMPLAYER_RATIOS,
  ImPlayerQuality,
  resolveMenuTabForMode,
} from '../utils/iptvLogic';
import { getNativeWindowsBridge } from '../utils/windowsNativeBridge';
import {
  LuxuryMenuCommandIcon,
  MEDALLION_ASSETS,
  RainbowCrystalAppIcon,
} from './BrandMarks';
import { CrystalStarGlints } from './CrystalStarGlints';
import { computeUpcomingFestivals } from '../utils/festivalCalendar';
import {
  classifyLiveWeather,
  extractDistrictLabel,
  getSkyPhase,
  type WeatherKind,
} from '../utils/weatherLogic';

export type HomeWheelPreset =
  | 'golden'
  | 'round_a'
  | 'round_b'
  | 'round_c'
  | 'square'
  | 'square_round'
  | 'square_luxe'
  | 'square_glass';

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
  homeWheelPreset?: HomeWheelPreset;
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
  | 'YTMUSIC'
  | 'RADIO'
  | 'OFFLINE'
  | 'JIOTV'
  | 'SOTT_MUSIC'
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
  onOpenQuickSearch?: () => void;
  onToast: (msg: string) => void;
}

interface BentoForecastDay {
  label: string;
  hi: number;
  lo: number;
  rainProb: number;
  kind: WeatherKind;
}

interface BentoWeatherState {
  city: string;
  condition: string;
  kind: WeatherKind;
  feelsLike: number | null;
  humidity: number | null;
  windKmh: number | null;
  days: BentoForecastDay[];
}

const WHEEL_STYLE_ORBS: {
  preset: HomeWheelPreset;
  styleId: HomeWheelStyle;
  title: string;
  sub: string;
  group: 'round' | 'square';
}[] = [
  // Row 1: All Round wheel styles grouped together (4 distinct medallion finishes)
  { preset: 'golden', styleId: 'golden3d', title: 'Golden', sub: '24K 3D Ring', group: 'round' },
  { preset: 'round_a', styleId: 'round_a', title: 'Round A', sub: 'Arctic Ice', group: 'round' },
  { preset: 'round_b', styleId: 'round_b', title: 'Round B', sub: 'Emerald Gold', group: 'round' },
  { preset: 'round_c', styleId: 'round_c', title: 'Round C', sub: 'Neon Prism', group: 'round' },
  // Row 2: All Square wheel styles grouped together (4 distinct card frames)
  { preset: 'square', styleId: 'classic', title: 'Square', sub: 'Sapphire', group: 'square' },
  { preset: 'square_round', styleId: 'square_round', title: 'Square Round', sub: 'Pearl + Coin', group: 'square' },
  { preset: 'square_luxe', styleId: 'square_luxe', title: 'Square Luxe', sub: 'Obsidian Gold', group: 'square' },
  { preset: 'square_glass', styleId: 'square_glass', title: 'Square Glass', sub: 'Crystal 3:4', group: 'square' },
];

function renderWheelStyleMiniGlyph(styleId: HomeWheelStyle) {
  if (styleId === 'golden3d') {
    return (
      <span
        className="w-7 h-7 rounded-full border-2 border-amber-200 shadow-[0_0_10px_rgba(253,224,71,0.8)] flex items-center justify-center"
        style={{
          background: 'radial-gradient(circle at 30% 25%, #fffbeb 0%, #f59e0b 55%, #78350f 100%)',
        }}
      >
        <span className="w-2.5 h-2.5 rounded-full bg-white/90" />
      </span>
    );
  }
  if (styleId === 'round_a') {
    return (
      <span
        className="w-7 h-7 rounded-full border-2 border-sky-200 shadow-[0_0_10px_rgba(56,189,248,0.85)] flex items-center justify-center"
        style={{
          background: 'radial-gradient(circle at 30% 25%, #f0f9ff 0%, #38bdf8 55%, #0c4a6e 100%)',
        }}
      >
        <span className="w-2.5 h-2.5 rounded-full border border-white/80 bg-cyan-200/70" />
      </span>
    );
  }
  if (styleId === 'round_b') {
    return (
      <span
        className="w-7 h-7 rounded-full border-2 border-amber-200 shadow-[0_0_10px_rgba(16,185,129,0.85)] flex items-center justify-center"
        style={{
          background: 'radial-gradient(circle at 30% 25%, #ecfdf5 0%, #10b981 56%, #064e3b 100%)',
        }}
      >
        <span className="w-2.5 h-2.5 rounded-full bg-amber-300 shadow" />
      </span>
    );
  }
  if (styleId === 'round_c') {
    return (
      <span
        className="w-7 h-7 rounded-full border-2 border-dashed border-fuchsia-200 shadow-[0_0_11px_rgba(232,121,249,0.9)] flex items-center justify-center"
        style={{
          background: 'radial-gradient(circle at 30% 25%, #fdf4ff 0%, #e879f9 50%, #701a75 100%)',
        }}
      >
        <span className="w-2.5 h-2.5 rounded-full bg-pink-200" />
      </span>
    );
  }
  if (styleId === 'classic') {
    return (
      <span
        className="w-6 h-7 rounded-md border border-sky-200/90 flex flex-col justify-end overflow-hidden shadow-[0_0_8px_rgba(56,189,248,0.6)]"
        style={{
          background: 'linear-gradient(160deg, rgba(56,189,248,0.7) 0%, rgba(15,23,42,0.85) 100%)',
        }}
      >
        <span className="w-full h-2 bg-white/30 border-t border-white/40" />
      </span>
    );
  }
  if (styleId === 'square_round') {
    return (
      <span
        className="w-6 h-7 rounded-xl border border-white/85 flex items-center justify-center shadow-[0_0_8px_rgba(255,255,255,0.45)]"
        style={{
          background: 'linear-gradient(160deg, rgba(254,243,199,0.52) 0%, rgba(236,72,153,0.42) 100%)',
        }}
      >
        <span className="w-4 h-4 rounded-lg border border-white/85 bg-white/15 flex items-center justify-center">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-amber-300" />
        </span>
      </span>
    );
  }
  if (styleId === 'square_luxe') {
    return (
      <span
        className="w-6 h-7 rounded-[5px] border-2 border-amber-300 flex items-center justify-center shadow-[0_0_9px_rgba(245,158,11,0.7)]"
        style={{
          background: 'linear-gradient(160deg, #1c1917 0%, #09090b 65%, #451a03 100%)',
        }}
      >
        <span className="w-3 h-3.5 rounded-[2px] border border-amber-300/75" />
      </span>
    );
  }
  return (
    <span
      className="w-6 h-7 rounded-lg p-[1.5px] flex items-center justify-center shadow-[0_0_8px_rgba(255,255,255,0.45)]"
      style={{
        background:
          'conic-gradient(from 180deg, #93c5fd 0deg, #c084fc 60deg, #f472b6 125deg, #fde047 205deg, #6ee7b7 285deg, #93c5fd 360deg)',
      }}
    >
      <span
        className="w-full h-full rounded-[6px] flex items-center justify-center"
        style={{ background: 'rgba(255,255,255,0.08)' }}
      >
        <span className="w-3 h-3 rounded-[3px] bg-amber-200/85" />
      </span>
    </span>
  );
}

function resolveActiveWheelPreset(extended: ExtendedSettings): HomeWheelPreset {
  if (extended.homeWheelPreset) return extended.homeWheelPreset;
  const style = extended.homeWheelStyle as string | undefined;
  if (style === 'classic') return 'square';
  if (style === 'square_round') return 'square_round';
  if (style === 'square_luxe') return 'square_luxe';
  if (style === 'square_glass') return 'square_glass';
  if (style === 'round_a' || style === 'h9') return 'round_a';
  if (style === 'round_b') return 'round_b';
  if (style === 'round_c') return 'round_c';
  return 'golden';
}

const LimePillSwitch: React.FC<{ checked: boolean }> = ({ checked }) => (
  <span
    className={`relative z-10 w-[44px] h-[22px] rounded-full p-[2px] border flex items-center transition-all shrink-0 ${
      checked
        ? 'bg-gradient-to-b from-amber-200 via-yellow-400 to-amber-500 border-amber-100 justify-end shadow-[inset_0_1px_2px_rgba(255,255,255,0.85),0_2px_8px_rgba(0,0,0,0.35)]'
        : 'bg-black/45 border-white/35 justify-start shadow-[inset_0_1px_3px_rgba(0,0,0,0.65)]'
    }`}
  >
    <span
      className={`w-[16px] h-[16px] rounded-full transition-all shadow-[0_1.5px_4px_rgba(0,0,0,0.45)] ${
        checked ? 'bg-white' : 'bg-white/60'
      }`}
    />
  </span>
);

const LimeToggleBar: React.FC<{
  label: string;
  checked: boolean;
  onClick: () => void;
  leftIcon?: React.ReactNode;
}> = ({ label, checked, onClick, leftIcon }) => (
  <button
    type="button"
    onClick={onClick}
    className={`${
      checked ? 'menu-lime-toggle' : 'menu-lime-toggle-off'
    } w-full h-10 rounded-full px-4 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99]`}
  >
    <span className="relative z-10 flex items-center gap-2.5 text-[12px] font-extrabold text-white truncate">
      {leftIcon || (
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            checked ? 'bg-lime-100 shadow-[0_0_6px_rgba(255,255,255,0.9)]' : 'bg-white/40'
          }`}
        />
      )}
      <span className="truncate">{label}</span>
    </span>
    <LimePillSwitch checked={checked} />
  </button>
);

const YtMusicDiscArt: React.FC<{ size?: number }> = ({ size = 46 }) => (
  <div
    style={{ width: size, height: size }}
    className="relative rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-rose-500 via-red-700 to-neutral-950"
  >
    <div className="w-[74%] h-[74%] rounded-full border border-white/35 bg-gradient-to-tr from-black/80 via-rose-600/45 to-amber-200/35 flex items-center justify-center shadow-inner">
      <div className="w-[46%] h-[46%] rounded-full bg-rose-500 border border-white/75 flex items-center justify-center shadow">
        <Disc className="w-3.5 h-3.5 text-white" />
      </div>
    </div>
  </div>
);

function renderWeatherIcon(kind: WeatherKind, sizeClass = 'w-6 h-6') {
  if (kind === 'storm') return <CloudLightning className={`${sizeClass} text-amber-200 drop-shadow`} />;
  if (kind === 'rain') return <CloudRain className={`${sizeClass} text-sky-200 drop-shadow`} />;
  if (kind === 'cloudy') return <Cloud className={`${sizeClass} text-white drop-shadow`} />;
  if (kind === 'partly-cloudy') return <CloudSun className={`${sizeClass} text-amber-200 drop-shadow`} />;
  return <Sun className={`${sizeClass} text-amber-300 drop-shadow-[0_0_8px_rgba(253,224,71,0.75)]`} />;
}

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
  onOpenQuickSearch,
  onToast,
}) => {
  const [tab, setTab] = useState<MenuTab>('CONTROLS');
  const [now, setNow] = useState<Date>(() => new Date());
  const [bentoWeather, setBentoWeather] = useState<BentoWeatherState>({
    city: 'Jiribam',
    condition: 'Partly cloudy',
    kind: 'partly-cloudy',
    feelsLike: null,
    humidity: null,
    windKmh: null,
    days: [
      { label: 'Today', hi: 24, lo: 13, rainProb: 0, kind: 'partly-cloudy' },
      { label: 'Tomorrow', hi: 23, lo: 14, rainProb: 0, kind: 'partly-cloudy' },
      { label: 'Day after', hi: 22, lo: 12, rainProb: 0, kind: 'clear' },
    ],
  });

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

  // Section-aware tab initialization whenever Settings drawer opens
  useEffect(() => {
    if (!open) return;
    setTab(resolveMenuTabForMode(currentMode) as MenuTab);
  }, [open, currentMode]);

  // Live clock tick inside open drawer
  useEffect(() => {
    if (!open) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, [open]);

  // Real Open-Meteo weather + 3-day forecast + district resolution for 3x2 Bento Card
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const JIRIBAM_LAT = 24.8074;
    const JIRIBAM_LON = 93.1235;

    const resolveCity = async (lat: number, lon: number, fallback: string): Promise<string> => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&zoom=10&addressdetails=1`
        );
        if (!res.ok) return fallback;
        const geo = await res.json();
        const label = extractDistrictLabel(geo);
        if (!label) return fallback;
        const short = label.split(',')[0].trim();
        return short.charAt(0).toUpperCase() + short.slice(1).toLowerCase();
      } catch {
        return fallback;
      }
    };

    const loadForecast = async (lat: number, lon: number, fallbackCity: string, lookupCity: boolean) => {
      try {
        const [res, city] = await Promise.all([
          fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(
              4
            )}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,showers,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m,is_day&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&timezone=auto&forecast_days=4`
          ),
          lookupCity ? resolveCity(lat, lon, fallbackCity) : Promise.resolve(fallbackCity),
        ]);
        if (!res.ok) return;
        const data = await res.json();
        if (!alive || !data?.current) return;

        const isDayVal = typeof data.current.is_day === 'number' ? data.current.is_day : 1;
        const phase = getSkyPhase(new Date(), isDayVal);
        const classified = classifyLiveWeather(
          {
            weatherCode: Number(data.current.weather_code ?? 0),
            rain: Number(data.current.rain ?? 0),
            showers: Number(data.current.showers ?? 0),
            precipitation: Number(data.current.precipitation ?? 0),
            cloudCover: Number(data.current.cloud_cover ?? 0),
            windGusts: Number(data.current.wind_gusts_10m ?? 0),
            isDay: isDayVal,
          },
          phase
        );

        const dMax: number[] = Array.isArray(data.daily?.temperature_2m_max) ? data.daily.temperature_2m_max : [];
        const dMin: number[] = Array.isArray(data.daily?.temperature_2m_min) ? data.daily.temperature_2m_min : [];
        const dCode: number[] = Array.isArray(data.daily?.weather_code) ? data.daily.weather_code : [];
        const dRain: number[] = Array.isArray(data.daily?.precipitation_probability_max)
          ? data.daily.precipitation_probability_max
          : [];

        const labels = ['Today', 'Tomorrow', 'Day after'];
        const days: BentoForecastDay[] = labels.map((lbl, idx) => {
          const dayClassified = classifyLiveWeather(
            {
              weatherCode: Number(dCode[idx] ?? 0),
              rain: 0,
              showers: 0,
              precipitation: 0,
              cloudCover: 0,
              windGusts: 0,
              isDay: 1,
            },
            'day'
          );
          return {
            label: lbl,
            hi: Math.round(Number(dMax[idx] ?? data.current.temperature_2m ?? 24)),
            lo: Math.round(Number(dMin[idx] ?? data.current.temperature_2m ?? 13)),
            rainProb: Math.max(0, Math.min(100, Math.round(Number(dRain[idx] ?? 0)))),
            kind: dayClassified.kind,
          };
        });

        setBentoWeather({
          city,
          condition: classified.label,
          kind: classified.kind,
          feelsLike: Math.round(Number(data.current.apparent_temperature ?? data.current.temperature_2m ?? 0)),
          humidity: Math.round(Number(data.current.relative_humidity_2m ?? 0)),
          windKmh: Math.round(Number(data.current.wind_speed_10m ?? 0)),
          days,
        });
      } catch {
        // Non-fatal offline fallback keeps last reading
      }
    };

    void loadForecast(JIRIBAM_LAT, JIRIBAM_LON, 'Jiribam', false);

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!alive || pos.coords.accuracy > 5000) return;
          const dLat = Math.abs(pos.coords.latitude - JIRIBAM_LAT);
          const dLon = Math.abs(pos.coords.longitude - JIRIBAM_LON);
          const nearJiribam = dLat < 0.25 && dLon < 0.25;
          void loadForecast(
            pos.coords.latitude,
            pos.coords.longitude,
            nearJiribam ? 'Jiribam' : 'Live Area',
            !nearJiribam
          );
        },
        () => {},
        { enableHighAccuracy: true, timeout: 4500, maximumAge: 300000 }
      );
    }

    return () => {
      alive = false;
    };
  }, [open]);

  // Live system stats polling while open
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
            const usedGb = mem.usedJSHeapSize / 1024 ** 3;
            const limitGb = mem.jsHeapSizeLimit / 1024 ** 3;
            setMemFreeGb(Math.max(0, Number((limitGb - usedGb).toFixed(2))));
            setMemTotalGb(Number(limitGb.toFixed(2)));
            setMemPct(Math.round((mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 100));
          }
        }
        const nav = navigator as Navigator & { connection?: { downlink?: number; effectiveType?: string } };
        if (alive) {
          if (!navigator.onLine) setNetLabel('Offline');
          else if (nav.connection?.downlink && nav.connection.downlink > 0) {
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
    void refreshSystemTelemetry();
    const id = window.setInterval(() => void refreshSystemTelemetry(), 4000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [open]);

  if (!open) return null;

  const matched561 = filterCrystalThemes561(drawerThemeFamily, drawerThemeSearch);
  const upcomingFestivals = computeUpcomingFestivals(now);
  const nextFestival = upcomingFestivals[0];
  const anyRainSoon = bentoWeather.days.some((d) => d.rainProb >= 40);
  const activeWheelPreset = resolveActiveWheelPreset(extended);

  const dateLine1 = now.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
  const timeLine2 = `${now.getFullYear()} · ${now.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })}`;

  const handleBoostRam = async () => {
    if (boosting) return;
    setBoosting(true);
    try {
      const bridge = getNativeWindowsBridge();
      if (bridge?.clearCache) await bridge.clearCache();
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

  // Exact 14-Orb 2x7 Sidebar Grid from Attached Reference Screenshots
  const sidebarOrbs: {
    id: MenuTab;
    label: string;
    renderArt: () => React.ReactNode;
  }[] = [
    {
      id: 'CONTROLS',
      label: 'Controls',
      renderArt: () => <Home className="w-5 h-5 text-white fill-white/90 drop-shadow" />,
    },
    {
      id: 'MODULES',
      label: 'Modules',
      renderArt: () => <LuxuryMenuCommandIcon size={24} />,
    },
    {
      id: 'IPTV',
      label: 'IPTV',
      renderArt: () => (
        <img src={MEDALLION_ASSETS.IPTV} alt="IPTV" className="w-full h-full object-cover scale-105" />
      ),
    },
    {
      id: 'IPTV_CATS',
      label: 'IPTV Cats',
      renderArt: () => <PlaySquare className="w-5 h-5 text-white drop-shadow" />,
    },
    {
      id: 'YTTV',
      label: 'YouTube',
      renderArt: () => (
        <img src={MEDALLION_ASSETS.YOUTUBE} alt="YouTube" className="w-full h-full object-cover scale-115" />
      ),
    },
    {
      id: 'YTMUSIC',
      label: 'YT Music',
      renderArt: () => <YtMusicDiscArt size={48} />,
    },
    {
      id: 'RADIO',
      label: 'Radio',
      renderArt: () => (
        <img src={MEDALLION_ASSETS.RADIO} alt="Radio" className="w-full h-full object-cover scale-105" />
      ),
    },
    {
      id: 'OFFLINE',
      label: 'Offline+',
      renderArt: () => (
        <img
          src={MEDALLION_ASSETS.MUSIC_PLAYER}
          alt="Offline+"
          className="w-full h-full object-cover scale-115"
        />
      ),
    },
    {
      id: 'JIOTV',
      label: 'JioTV',
      renderArt: () => (
        <img src={MEDALLION_ASSETS.JIOTV} alt="JioTV" className="w-full h-full object-cover scale-115" />
      ),
    },
    {
      id: 'SOTT_MUSIC',
      label: 'S.OTT',
      renderArt: () => (
        <img src={MEDALLION_ASSETS.SOTT} alt="S.OTT" className="w-full h-full object-cover scale-115" />
      ),
    },
    {
      id: 'PLAYBACK',
      label: 'Playback',
      renderArt: () => <Settings className="w-5 h-5 text-white drop-shadow" />,
    },
    {
      id: 'PARENTAL',
      label: 'Parental',
      renderArt: () => <Lock className="w-5 h-5 text-white fill-white/85 drop-shadow" />,
    },
    {
      id: 'THEMES',
      label: 'Themes',
      renderArt: () => <Heart className="w-5 h-5 text-rose-400 fill-rose-500 drop-shadow" />,
    },
    {
      id: 'ABOUT',
      label: 'About',
      renderArt: () => <Info className="w-5 h-5 text-white drop-shadow" />,
    },
  ];

  // Exact 8 Quick 360° Launchers (4x2 Medallion Orb Grid)
  const quickLaunchers: {
    title: string;
    sub?: string;
    targetMode: AppMode;
    renderMedallion: () => React.ReactNode;
  }[] = [
    {
      title: 'YouTube',
      sub: 'YT TV',
      targetMode: 'YTTV',
      renderMedallion: () => (
        <img src={MEDALLION_ASSETS.YOUTUBE} alt="YouTube" className="w-full h-full object-cover scale-115" />
      ),
    },
    {
      title: 'YT Music',
      targetMode: 'SMUSIC',
      renderMedallion: () => <YtMusicDiscArt size={54} />,
    },
    {
      title: 'Radio',
      sub: 'Live FM',
      targetMode: 'RADIO',
      renderMedallion: () => (
        <img src={MEDALLION_ASSETS.RADIO} alt="Radio" className="w-full h-full object-cover scale-105" />
      ),
    },
    {
      title: 'Offline Player',
      sub: 'Local Media',
      targetMode: 'OFFVIDEO',
      renderMedallion: () => (
        <img
          src={MEDALLION_ASSETS.MUSIC_PLAYER}
          alt="Offline Player"
          className="w-full h-full object-cover scale-115"
        />
      ),
    },
    {
      title: 'IPTV+',
      targetMode: 'IPTV',
      renderMedallion: () => (
        <img src={MEDALLION_ASSETS.IPTV} alt="IPTV+" className="w-full h-full object-cover scale-105" />
      ),
    },
    {
      title: 'JioTV+',
      sub: 'Live TV',
      targetMode: 'JIOTV',
      renderMedallion: () => (
        <img src={MEDALLION_ASSETS.JIOTV} alt="JioTV+" className="w-full h-full object-cover scale-115" />
      ),
    },
    {
      title: 'S.OTT+',
      targetMode: 'SOTT',
      renderMedallion: () => (
        <img src={MEDALLION_ASSETS.SOTT} alt="S.OTT+" className="w-full h-full object-cover scale-115" />
      ),
    },
    {
      title: 'S.Music+',
      targetMode: 'SMUSIC',
      renderMedallion: () => (
        <img src={MEDALLION_ASSETS.SMUSIC} alt="S.Music+" className="w-full h-full object-cover scale-105" />
      ),
    },
  ];

  const themeIdx = Math.max(0, GLASS_THEMES.findIndex((g) => g.id === theme.id));
  const cycleTheme = () => {
    const next = GLASS_THEMES[(themeIdx + 1) % GLASS_THEMES.length];
    onSelectTheme(next);
    onToast(`Theme: ${next.name}`);
  };

  const renderGoogleAccountCard = () => (
    <div className="menu-obsidian-card rounded-[20px] p-3 flex flex-wrap items-center justify-between gap-3">
      {googleUser && googleToken ? (
        <>
          <div className="flex items-center gap-2.5 min-w-0">
            {googleUser.photoURL ? (
              <img
                src={googleUser.photoURL}
                alt={googleUser.displayName}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full border-2 border-amber-200/80 object-cover shrink-0 shadow"
              />
            ) : (
              <div className="w-10 h-10 rounded-full menu-orb-gold flex items-center justify-center text-sm font-black text-white shrink-0">
                {googleUser.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-white truncate">{googleUser.displayName}</span>
                <span className="menu-coral-pill menu-coral-pill-active rounded-xl px-2.5 py-0.5 text-[9px] font-black text-white shrink-0">
                  <span className="relative z-10">CONNECTED</span>
                </span>
              </div>
              <div className="text-[10.5px] font-semibold text-white/80 truncate">
                {googleUser.email || 'Google & YouTube Synced'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoogleSignOut}
            className="menu-obsidian-pill h-9 px-3.5 rounded-2xl flex items-center gap-1.5 text-[11px] font-black text-white cursor-pointer active:scale-95 shrink-0"
          >
            <LogOut className="w-3.5 h-3.5 relative z-10" />
            <span className="relative z-10">Sign Out</span>
          </button>
        </>
      ) : (
        <>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-black text-white">
              {googleUser ? `Reconnect ${googleUser.displayName}` : 'Google & YouTube Account'}
            </div>
            <div className="text-[10.5px] font-semibold text-white/75 mt-0.5">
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
        background: 'rgba(6, 8, 8, 0.44)',
      }}
      className="fixed inset-0 z-[200] backdrop-blur-md flex items-center justify-center overscroll-contain"
      onClick={onClose}
    >
      {/* Centered Smoked Obsidian-Olive Frosted Glass Menu Modal */}
      <div
        data-testid="crystal-settings-drawer"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="menu-glass-shell w-full max-w-[940px] h-[min(700px,calc(100dvh-16px))] rounded-[24px] sm:rounded-[28px] p-3 sm:p-4 flex flex-col sm:flex-row gap-3 overflow-hidden text-white border"
      >
        {/* LEFT SIDEBAR: 2x7 Crystal Orb Grid + Bottom < and X Orbs */}
        <div className="w-full sm:w-[228px] md:w-[248px] shrink-0 flex flex-col gap-2 sm:min-h-0">
          <div className="flex items-center justify-between gap-2 px-1 shrink-0">
            <div
              className="text-[13.5px] font-black tracking-wide text-white drop-shadow"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Menu &amp; Settings
            </div>

            {/* Compact Mobile Header Orbs (< sm) */}
            <div className="flex sm:hidden items-center gap-2 shrink-0">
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
                aria-label="Back"
                className="menu-orb-gold w-8 h-8 flex items-center justify-center text-white cursor-pointer active:scale-95"
              >
                <ChevronLeft className="w-4 h-4 relative z-10" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Menu"
                className="menu-orb-rose w-8 h-8 flex items-center justify-center text-white cursor-pointer active:scale-95"
              >
                <X className="w-4 h-4 relative z-10" />
              </button>
            </div>
          </div>

          {/* 2-Column x 7-Row Sidebar Orb Rail */}
          <div className="menu-obsidian-card flex sm:grid sm:grid-cols-2 sm:flex-1 min-h-0 overflow-x-auto sm:overflow-x-hidden sm:overflow-y-auto crystal-scroll gap-3 sm:gap-y-2.5 sm:gap-x-1.5 rounded-[20px] sm:rounded-[22px] p-2 sm:p-2.5 content-start">
            {sidebarOrbs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className="group relative shrink-0 flex flex-col items-center justify-start gap-1 py-0.5 cursor-pointer focus-visible:outline-none"
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 w-14 h-14 rounded-full bg-amber-300/25 blur-md"
                    />
                  )}
                  <span className="relative inline-flex items-center justify-center">
                    <CrystalStarGlints
                      variant="orb"
                      orbSize={46}
                      isCenter={active}
                      accent="#fef08a"
                      accent2="#ffffff"
                    />
                    <span
                      className={`menu-orb-crystal w-[44px] h-[44px] sm:w-[46px] sm:h-[46px] flex items-center justify-center overflow-hidden group-hover:scale-105 group-active:scale-95 ${
                        active ? 'menu-orb-crystal-active scale-[1.03]' : ''
                      }`}
                    >
                      <span className="relative z-10 w-full h-full flex items-center justify-center overflow-hidden rounded-full">
                        {item.renderArt()}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`relative z-10 text-[10px] leading-tight whitespace-nowrap ${
                      active ? 'font-extrabold text-white' : 'font-semibold text-white/80 group-hover:text-white'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bottom Centered Circular < and ✕ Orbs (Desktop) */}
          <div className="hidden sm:flex items-center justify-center gap-3.5 shrink-0 pt-0.5">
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
              aria-label={tab !== 'CONTROLS' ? 'Back to Controls' : 'Back to Home'}
              title={tab !== 'CONTROLS' ? 'Back to Controls' : 'Back / Home'}
              className="relative inline-flex items-center justify-center cursor-pointer group active:scale-95"
            >
              <CrystalStarGlints variant="orb" orbSize={38} accent="#fde047" />
              <span className="menu-orb-gold w-9 h-9 flex items-center justify-center text-white group-hover:scale-105">
                <ChevronLeft className="w-4 h-4 relative z-10" />
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Menu"
              title="Close Menu"
              className="relative inline-flex items-center justify-center cursor-pointer group active:scale-95"
            >
              <CrystalStarGlints variant="orb" orbSize={38} accent="#fb7185" />
              <span className="menu-orb-rose w-9 h-9 flex items-center justify-center text-white group-hover:scale-105">
                <X className="w-4 h-4 relative z-10" />
              </span>
            </button>
          </div>
        </div>

        {/* RIGHT PANE */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2.5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 px-0.5">
            <h2
              className="text-base sm:text-[17px] font-black text-white tracking-tight drop-shadow"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {tab === 'CONTROLS' && 'Controls & Quick Hub'}
              {tab === 'MODULES' && 'S.TV+ Modules & Apps'}
              {tab === 'IPTV' && 'IPTV Pro & GitHub M3U'}
              {tab === 'IPTV_CATS' && 'IPTV & Audio Categories'}
              {tab === 'YTTV' && 'YouTube & YT TV Pro'}
              {tab === 'YTMUSIC' && 'YT Music & S.Music+'}
              {tab === 'JIOTV' && 'Jio TV+ Live Guide'}
              {tab === 'SOTT_MUSIC' && 'S.OTT+ & S.Music+ Audio'}
              {tab === 'RADIO' && 'Radio, Music TV & News Audio'}
              {tab === 'OFFLINE' && 'Offline Player+ HD'}
              {tab === 'PLAYBACK' && 'Playback & Video Engine'}
              {tab === 'PARENTAL' && 'Parental PIN Protection'}
              {tab === 'THEMES' && '561 Themes, Opacity & Weather'}
              {tab === 'ABOUT' && 'About Alpha + (Windows Edition)'}
            </h2>

            {tab !== 'CONTROLS' && (
              <div className="flex items-center gap-1.5 shrink-0">
                {memFreeGb !== null && (
                  <span className="menu-obsidian-pill rounded-xl px-2.5 py-0.5 text-[10.5px] font-extrabold text-white tabular-nums">
                    <span className="relative z-10">{memFreeGb.toFixed(1)} GB free</span>
                  </span>
                )}
                <span className="menu-obsidian-pill rounded-xl px-2.5 py-0.5 text-[10.5px] font-extrabold text-white tabular-nums">
                  <span className="relative z-10">{githubChannelCount} Audio Ch</span>
                </span>
              </div>
            )}
          </div>

          {/* Smooth Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto crystal-scroll space-y-3 pr-1.5 pb-4">
            {/* ==================== 1. CONTROLS & QUICK HUB ==================== */}
            {tab === 'CONTROLS' && (
              <>
                {/* 3x2 Live Weather, Location & Festival Bento Card */}
                <div className="menu-obsidian-card rounded-[20px] p-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    {/* Tile 1: Location & Date/Time */}
                    <div className="menu-bento-blue rounded-[16px] p-2.5 min-h-[104px] flex flex-col items-center justify-center text-center gap-1">
                      <MapPin className="relative z-10 w-6 h-6 fill-rose-500 text-rose-100 drop-shadow" />
                      <div className="relative z-10 text-sm sm:text-[15px] font-extrabold text-white leading-tight truncate max-w-full">
                        {bentoWeather.city}
                      </div>
                      <div className="relative z-10 text-[10px] sm:text-[10.5px] font-semibold text-white/90 leading-snug">
                        <div>{dateLine1}</div>
                        <div className="tabular-nums">{timeLine2}</div>
                      </div>
                    </div>

                    {/* Tile 2: Sky Condition + Feels / Humidity / Wind */}
                    <div className="menu-bento-teal rounded-[16px] p-2.5 min-h-[104px] flex flex-col items-center justify-center text-center gap-1">
                      <span className="relative z-10">{renderWeatherIcon(bentoWeather.kind, 'w-6 h-6')}</span>
                      <div className="relative z-10 text-xs sm:text-[14px] font-extrabold text-white leading-tight truncate max-w-full">
                        {bentoWeather.condition}
                      </div>
                      <div className="relative z-10 text-[10px] sm:text-[10.5px] font-semibold text-white/90 leading-snug">
                        {bentoWeather.feelsLike !== null ? (
                          <>
                            <div>
                              Feels {bentoWeather.feelsLike}° · {bentoWeather.humidity ?? 0}%
                            </div>
                            <div>· Wind {bentoWeather.windKmh ?? 0} km/h</div>
                          </>
                        ) : (
                          <div>Live Telemetry Ready</div>
                        )}
                      </div>
                    </div>

                    {/* Tile 3: Next Festival & Rain Outlook */}
                    <div className="menu-bento-plum rounded-[16px] p-2.5 min-h-[104px] flex flex-col items-center justify-center text-center gap-1">
                      <PartyPopper className="relative z-10 w-6 h-6 text-amber-300 drop-shadow" />
                      <div className="relative z-10 text-[11px] sm:text-[12px] font-extrabold text-white leading-tight line-clamp-2">
                        {nextFestival
                          ? nextFestival.daysLeft === 'Today'
                            ? `${nextFestival.name} Today!`
                            : nextFestival.daysLeft === 'Tomorrow'
                            ? `${nextFestival.name} Tomorrow`
                            : `${nextFestival.name} in ${nextFestival.daysLeft}`
                          : 'Festivals Ready'}
                      </div>
                      <div className="relative z-10 text-[11px] sm:text-[12px] font-extrabold text-white/95">
                        {anyRainSoon ? 'Rain expected soon' : 'No rain soon'}
                      </div>
                    </div>

                    {/* Tiles 4-6: Today / Tomorrow / Day after */}
                    {bentoWeather.days.map((d) => (
                      <div
                        key={d.label}
                        className="menu-bento-forecast rounded-[16px] p-2.5 min-h-[102px] flex flex-col items-center justify-center text-center gap-0.5"
                      >
                        <span className="relative z-10 mb-0.5">{renderWeatherIcon(d.kind, 'w-7 h-7')}</span>
                        <div className="relative z-10 text-[11px] sm:text-[12px] font-extrabold text-white leading-tight">
                          {d.label}
                        </div>
                        <div className="relative z-10 text-[12px] sm:text-[13px] font-black text-white tabular-nums leading-tight">
                          {d.hi}°/{d.lo}°
                        </div>
                        <div className="relative z-10 text-[10px] sm:text-[10.5px] font-semibold text-white/85 tabular-nums">
                          Rain {d.rainProb}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* HOME WHEEL STYLE: 4x2 Orb Grid (Round Grouped Top, Square Grouped Bottom) + Show Weather */}
                <div className="menu-obsidian-card rounded-[20px] p-3 space-y-3">
                  <div className="text-[11px] font-black tracking-wider uppercase text-white/90 px-0.5">
                    HOME WHEEL STYLE
                  </div>

                  <div className="grid grid-cols-4 gap-2 sm:gap-3">
                    {WHEEL_STYLE_ORBS.map((opt) => {
                      const active = activeWheelPreset === opt.preset;
                      return (
                        <button
                          key={opt.preset}
                          type="button"
                          onClick={() => {
                            onUpdateExtended({
                              homeWheelStyle: opt.styleId,
                              homeWheelPreset: opt.preset,
                            });
                            onToast(`Home Wheel · ${opt.title}`);
                          }}
                          className="group relative flex flex-col items-center justify-start gap-1 py-0.5 cursor-pointer focus-visible:outline-none"
                        >
                          {active && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 w-16 h-16 rounded-full bg-amber-300/30 blur-md"
                            />
                          )}
                          <span className="relative inline-flex items-center justify-center">
                            <CrystalStarGlints
                              variant="orb"
                              orbSize={52}
                              isCenter={active}
                              accent="#fef08a"
                              accent2="#ffffff"
                            />
                            <span
                              className={`menu-orb-crystal w-12 h-12 sm:w-[52px] sm:h-[52px] flex items-center justify-center group-hover:scale-105 group-active:scale-95 ${
                                active ? 'menu-orb-crystal-active scale-[1.03]' : ''
                              }`}
                            >
                              <span className="relative z-10 flex items-center justify-center">
                                {renderWheelStyleMiniGlyph(opt.styleId)}
                              </span>
                            </span>
                          </span>
                          <div className="relative z-10 text-center leading-tight mt-0.5">
                            <div
                              className={`text-[10.5px] sm:text-[11px] truncate ${
                                active ? 'font-black text-white' : 'font-bold text-white/90'
                              }`}
                            >
                              {opt.title}
                            </div>
                            <div
                              className={`text-[9px] font-extrabold truncate ${
                                active ? 'text-cyan-300' : 'text-cyan-300/90'
                              }`}
                            >
                              {active ? 'Active' : opt.sub}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Full-width Show Weather Olive-Lime Toggle Bar */}
                  <LimeToggleBar
                    label="Show Weather"
                    checked={widgetPrefs.showClockWeather}
                    onClick={() =>
                      onUpdateWidgets({
                        ...widgetPrefs,
                        showClockWeather: !widgetPrefs.showClockWeather,
                      })
                    }
                  />

                  {/* Compact Glass Opacity & Font Scale Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
                    <div className="menu-obsidian-pill rounded-2xl px-3.5 py-2 space-y-1">
                      <div className="relative z-10 flex items-center justify-between text-[10.5px] font-black uppercase text-white/90">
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
                        className="relative z-10 w-full accent-lime-400 cursor-pointer"
                      />
                    </div>

                    <div className="menu-obsidian-pill rounded-2xl px-3.5 py-2 space-y-1">
                      <div className="relative z-10 flex items-center justify-between text-[10.5px] font-black uppercase text-white/90">
                        <span>Global Font Scale</span>
                        <span className="font-mono text-cyan-200">
                          {ALPHA_FONT_SCALE_LABELS[extended.fontScale || 'M']}
                        </span>
                      </div>
                      <div className="relative z-10 grid grid-cols-3 gap-1.5">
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
                              className={`h-7 rounded-xl text-[11px] font-black cursor-pointer ${
                                active
                                  ? 'menu-coral-pill menu-coral-pill-active text-white'
                                  : 'menu-obsidian-pill text-white/85'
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

                {/* Voice Search & Quick Search Side-by-Side Obsidian-Gold Pills */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenVoiceSearch();
                    }}
                    className="menu-obsidian-pill h-12 rounded-2xl px-3 flex items-center gap-3 text-left cursor-pointer active:scale-[0.98]"
                  >
                    <span className="relative z-10 w-8 h-8 rounded-full bg-gradient-to-b from-amber-100 to-amber-300 border border-white flex items-center justify-center shrink-0 shadow">
                      <Mic className="w-4 h-4 text-neutral-900" />
                    </span>
                    <div className="relative z-10 min-w-0">
                      <div className="text-xs font-black text-white truncate">Voice Search</div>
                      <div className="text-[10px] font-semibold text-white/75 truncate">
                        Speak channel or movie
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenQuickSearch) {
                        onOpenQuickSearch();
                      } else {
                        onSwitchMode('IPTV');
                      }
                      onClose();
                    }}
                    className="menu-obsidian-pill h-12 rounded-2xl px-3 flex items-center gap-3 text-left cursor-pointer active:scale-[0.98]"
                  >
                    <span className="relative z-10 w-8 h-8 rounded-full bg-gradient-to-b from-lime-100 to-lime-300 border border-white flex items-center justify-center shrink-0 shadow">
                      <Search className="w-4 h-4 text-neutral-900" />
                    </span>
                    <div className="relative z-10 min-w-0">
                      <div className="text-xs font-black text-white truncate">Quick Search</div>
                      <div className="text-[10px] font-semibold text-white/75 truncate">
                        Find channels &amp; VOD
                      </div>
                    </div>
                  </button>
                </div>

                {/* QUICK 360° LAUNCHERS (YOUTUBE, YT MUSIC, RADIO & OFFLINE) */}
                <div className="menu-obsidian-card rounded-[20px] p-3 space-y-2.5">
                  <div className="text-[10.5px] sm:text-[11px] font-black tracking-wider uppercase text-white/90 px-0.5">
                    QUICK 360° LAUNCHERS (YOUTUBE, YT MUSIC, RADIO &amp; OFFLINE)
                  </div>

                  <div className="grid grid-cols-4 gap-2 sm:gap-3">
                    {quickLaunchers.map((item) => {
                      const active = currentMode === item.targetMode;
                      return (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => {
                            onSwitchMode(item.targetMode);
                            onClose();
                          }}
                          className="group relative flex flex-col items-center justify-start gap-1 py-0.5 cursor-pointer focus-visible:outline-none"
                        >
                          <span className="relative inline-flex items-center justify-center">
                            <CrystalStarGlints
                              variant="orb"
                              orbSize={54}
                              isCenter={active}
                              accent="#fef08a"
                              accent2="#ffffff"
                            />
                            <span
                              className={`menu-orb-crystal w-12 h-12 sm:w-[54px] sm:h-[54px] flex items-center justify-center overflow-hidden group-hover:scale-105 group-active:scale-95 ${
                                active ? 'menu-orb-crystal-active' : ''
                              }`}
                            >
                              <span className="relative z-10 w-full h-full flex items-center justify-center overflow-hidden rounded-full">
                                {item.renderMedallion()}
                              </span>
                            </span>
                          </span>
                          <div className="relative z-10 text-center leading-tight mt-0.5">
                            <div className="text-[10.5px] sm:text-[11px] font-bold text-white truncate">
                              {item.title}
                            </div>
                            {item.sub && (
                              <div className="text-[9px] font-extrabold text-cyan-300 truncate">
                                {item.sub}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* HOME WIDGETS & WALLPAPER */}
                <div className="menu-obsidian-card rounded-[20px] p-3 space-y-2">
                  <div className="text-[11px] font-black tracking-wider uppercase text-white/90 px-0.5">
                    HOME WIDGETS &amp; WALLPAPER
                  </div>

                  <div className="space-y-2">
                    <LimeToggleBar
                      label="Top Widgets Bar"
                      checked={widgetPrefs.showTopBar ?? true}
                      onClick={() =>
                        onUpdateWidgets({
                          ...widgetPrefs,
                          showTopBar: !(widgetPrefs.showTopBar ?? true),
                        })
                      }
                    />
                    <LimeToggleBar
                      label="Weather & Watch Widget"
                      checked={widgetPrefs.showClockWeather}
                      onClick={() =>
                        onUpdateWidgets({
                          ...widgetPrefs,
                          showClockWeather: !widgetPrefs.showClockWeather,
                        })
                      }
                    />
                    <LimeToggleBar
                      label="Cricket & Sports Score"
                      checked={widgetPrefs.showSports}
                      onClick={() =>
                        onUpdateWidgets({
                          ...widgetPrefs,
                          showSports: !widgetPrefs.showSports,
                        })
                      }
                    />
                    <LimeToggleBar
                      label="Festival Calendar"
                      checked={widgetPrefs.showFest}
                      onClick={() =>
                        onUpdateWidgets({
                          ...widgetPrefs,
                          showFest: !widgetPrefs.showFest,
                        })
                      }
                    />
                    <LimeToggleBar
                      label="RAM & Speed Pill"
                      checked={widgetPrefs.showStats}
                      onClick={() =>
                        onUpdateWidgets({
                          ...widgetPrefs,
                          showStats: !widgetPrefs.showStats,
                        })
                      }
                    />
                    <LimeToggleBar
                      label="Music Mini-Player"
                      checked={widgetPrefs.showMusicMini ?? true}
                      onClick={() =>
                        onUpdateWidgets({
                          ...widgetPrefs,
                          showMusicMini: !(widgetPrefs.showMusicMini ?? true),
                        })
                      }
                    />
                    <LimeToggleBar
                      label="Edge Swipe-Back to Home"
                      checked={extended.swipeBackEnabled}
                      onClick={() =>
                        onUpdateExtended({ swipeBackEnabled: !extended.swipeBackEnabled })
                      }
                    />
                    <button
                      type="button"
                      onClick={cycleTheme}
                      className="menu-obsidian-pill w-full h-10 rounded-full px-4 flex items-center justify-between cursor-pointer active:scale-[0.99]"
                    >
                      <span className="relative z-10 flex items-center gap-2.5 text-[12px] font-extrabold text-white">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />
                        <span>Crystal Theme</span>
                      </span>
                      <span className="relative z-10 text-xs font-black text-amber-200">
                        {theme.name}
                      </span>
                    </button>
                  </div>
                </div>

                {/* System Memory & Google Account Card */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleBoostRam}
                    className="menu-obsidian-pill h-10 rounded-2xl px-3.5 flex items-center justify-between gap-2 text-left cursor-pointer active:scale-[0.98]"
                  >
                    <span className="relative z-10 flex items-center gap-2 text-xs font-black text-white truncate">
                      <Cpu className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                      <span className="tabular-nums truncate">
                        {memFreeGb !== null && memTotalGb !== null
                          ? `${memFreeGb.toFixed(1)} / ${memTotalGb.toFixed(1)} GB`
                          : 'Clear Cache'}
                      </span>
                    </span>
                    <span className="relative z-10 text-[10px] font-black text-lime-300 uppercase shrink-0">
                      {boosting ? 'Cleaning…' : 'Boost'}
                    </span>
                  </button>

                  <div className="menu-obsidian-pill h-10 rounded-2xl px-3.5 flex items-center justify-between gap-2">
                    <span className="relative z-10 flex items-center gap-2 text-xs font-black text-white">
                      <Gauge className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      <span className="tabular-nums">{netLabel}</span>
                    </span>
                    <span className="relative z-10 text-[10px] font-extrabold text-white/75 tabular-nums">
                      {memPct !== null ? `${memPct}% RAM` : `${githubChannelCount} Ch`}
                    </span>
                  </div>
                </div>

                {renderGoogleAccountCard()}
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
                  <div className="relative z-10 text-xs font-black">Home 3D Wheel</div>
                  <div className="relative z-10 text-[10px] text-white/85">Crystal Launcher</div>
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
                  <div className="relative z-10 text-xs font-black">S.Cinema+ HD</div>
                  <div className="relative z-10 text-[10px] text-white/85">4K Movie Theater</div>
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
                    <div className="relative z-10 text-xs font-black truncate">{t.name}</div>
                    <div className="relative z-10 text-[10px] text-white/85 truncate">{t.subtitle}</div>
                  </button>
                ))}
              </div>
            )}

            {/* ==================== 3. IPTV & GITHUB M3U ENGINE ==================== */}
            {tab === 'IPTV' && (
              <div className="space-y-3">
                <div className="menu-obsidian-card rounded-[20px] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-black">GitHub iptv-org Live Audio &amp; TV</div>
                      <div className="text-[11px] text-white/75">
                        India Music TV (9XM, Zoom, E24, B4U), Regional &amp; Live News ({githubChannelCount} ready)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onSyncGithubM3u}
                      disabled={isSyncingGithub}
                      className="menu-coral-pill menu-coral-pill-active h-9 px-3.5 rounded-2xl flex items-center gap-1.5 text-xs font-black cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 relative z-10 ${isSyncingGithub ? 'animate-spin' : ''}`} />
                      <span className="relative z-10">{isSyncingGithub ? 'Syncing…' : 'Sync Now'}</span>
                    </button>
                  </div>

                  <LimeToggleBar
                    label="Auto-Sync GitHub IPTV on Startup"
                    checked={extended.githubM3uAutoSync}
                    onClick={() =>
                      onUpdateExtended({ githubM3uAutoSync: !extended.githubM3uAutoSync })
                    }
                  />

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
                          className="relative z-10 flex-1 min-w-0 bg-transparent text-xs font-bold text-white placeholder:text-white/65 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleImportM3uSubmit}
                        disabled={importingM3u}
                        className="menu-coral-pill menu-coral-pill-active h-10 px-4 rounded-2xl text-xs font-black cursor-pointer shrink-0 disabled:opacity-60"
                      >
                        <span className="relative z-10">{importingM3u ? 'Loading…' : 'Import'}</span>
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
                    <span className="relative z-10">Open IPTV Pro Video Grid</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('RADIO');
                      onClose();
                    }}
                    className="menu-obsidian-pill h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    <span className="relative z-10">Open Fast Audio-Only Channels</span>
                  </button>
                </div>
              </div>
            )}

            {/* ==================== 4. IPTV CATEGORIES ==================== */}
            {tab === 'IPTV_CATS' && (
              <div className="menu-obsidian-card rounded-[20px] p-4 space-y-3">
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
                      className="menu-obsidian-pill rounded-2xl p-3 text-left cursor-pointer"
                    >
                      <div className="relative z-10 text-xs font-black truncate">{cat.name}</div>
                      <div className="relative z-10 text-[10px] text-white/75 truncate mt-0.5">{cat.sub}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ==================== 5. YOUTUBE & YTTV ==================== */}
            {tab === 'YTTV' && (
              <div className="space-y-3">
                {renderGoogleAccountCard()}
                <div className="menu-obsidian-card rounded-[20px] p-3.5 space-y-2.5">
                  <LimeToggleBar
                    label="Zero-Ad & SponsorBlock Shield"
                    checked={extended.sponsorBlock}
                    leftIcon={<ShieldCheck className="w-4 h-4 text-lime-100 shrink-0" />}
                    onClick={() => onUpdateExtended({ sponsorBlock: !extended.sponsorBlock })}
                  />

                  <LimeToggleBar
                    label="Auto Floating Mini PiP on Mode Switch"
                    checked={extended.ytAutoPip}
                    onClick={() => onUpdateExtended({ ytAutoPip: !extended.ytAutoPip })}
                  />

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
                          <span className="relative z-10">{q}</span>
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
                  <span className="relative z-10">Launch YT TV Ad-Free Pro</span>
                </button>
              </div>
            )}

            {/* ==================== 5B. YT MUSIC & S.MUSIC+ ==================== */}
            {tab === 'YTMUSIC' && (
              <div className="space-y-3">
                <div className="menu-obsidian-card rounded-[20px] p-4 space-y-3">
                  <LimeToggleBar
                    label="Show GitHub Live Music TV inside YT Music & S.Music+"
                    checked={extended.includeGithubMusicTv}
                    onClick={() =>
                      onUpdateExtended({
                        includeGithubMusicTv: !extended.includeGithubMusicTv,
                      })
                    }
                  />

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-black uppercase text-white/85 px-1 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-lime-300" />
                      <span>Audio Equalizer Profile</span>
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
                            <span className="relative z-10">{eq}</span>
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
                      onSwitchMode('SMUSIC');
                      onClose();
                    }}
                    className="menu-coral-pill menu-coral-pill-active h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    <span className="relative z-10">Open S.Music+ &amp; YT Music</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('RADIO');
                      onClose();
                    }}
                    className="menu-obsidian-pill h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    <span className="relative z-10">Open Live FM &amp; Music TV</span>
                  </button>
                </div>
              </div>
            )}

            {/* ==================== 6. JIOTV ==================== */}
            {tab === 'JIOTV' && (
              <div className="menu-obsidian-card rounded-[20px] p-4 space-y-3">
                <div className="text-sm font-black">JioTV+ Android TV Native Server</div>
                <p className="text-[11px] font-semibold text-white/80 leading-relaxed">
                  Connect directly with your Jio mobile number + SMS OTP inside the JioTV+ section
                  to load your real JioTV Android TV catalog and live channels.
                </p>
                <LimeToggleBar
                  label="Auto-Sync Live EPG Program Guide"
                  checked={extended.jioEpgAuto}
                  onClick={() => onUpdateExtended({ jioEpgAuto: !extended.jioEpgAuto })}
                />

                <button
                  type="button"
                  onClick={() => {
                    onSwitchMode('JIOTV');
                    onClose();
                  }}
                  className="menu-coral-pill menu-coral-pill-active w-full h-11 rounded-2xl text-xs font-black cursor-pointer"
                >
                  <span className="relative z-10">Open JioTV+ OTP Sign In</span>
                </button>
              </div>
            )}

            {/* ==================== 7. S.OTT & S.MUSIC ==================== */}
            {tab === 'SOTT_MUSIC' && (
              <div className="space-y-3">
                <div className="menu-obsidian-card rounded-[20px] p-4 space-y-3">
                  <LimeToggleBar
                    label="Show GitHub Live Music TV inside S.Music"
                    checked={extended.includeGithubMusicTv}
                    onClick={() =>
                      onUpdateExtended({
                        includeGithubMusicTv: !extended.includeGithubMusicTv,
                      })
                    }
                  />

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-black uppercase text-white/85 px-1 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-lime-300" />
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
                            <span className="relative z-10">{eq}</span>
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
                    <span className="relative z-10">Open S.OTT+ (30 Platforms)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('SMUSIC');
                      onClose();
                    }}
                    className="menu-coral-pill menu-coral-pill-active h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    <span className="relative z-10">Open S.Music+ &amp; Music TV</span>
                  </button>
                </div>
              </div>
            )}

            {/* ==================== 8. RADIO, MUSIC TV & NEWS AUDIO ==================== */}
            {tab === 'RADIO' && (
              <div className="space-y-3">
                <div className="menu-obsidian-card rounded-[20px] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-black">Fast Audio-Only Channel Engine</div>
                      <div className="text-[11px] text-white/75">
                        Instant low-latency audio lock for Hindi, English, Regional &amp; News TV
                      </div>
                    </div>
                    <Volume2 className="w-5 h-5 text-lime-300 shrink-0" />
                  </div>

                  <LimeToggleBar
                    label="Zero-Lag Audio-Only Mode (Skip Video)"
                    checked={extended.fastAudioZap}
                    onClick={() => onUpdateExtended({ fastAudioZap: !extended.fastAudioZap })}
                  />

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
                          <span className="relative z-10">{min === 0 ? 'Off' : `${min}m`}</span>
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
                    className="menu-obsidian-pill h-11 rounded-2xl px-4 flex items-center justify-center gap-2 text-xs font-black cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 relative z-10 ${isSyncingGithub ? 'animate-spin' : ''}`} />
                    <span className="relative z-10">{isSyncingGithub ? 'Syncing GitHub…' : 'Sync GitHub Music & News'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('RADIO');
                      onClose();
                    }}
                    className="menu-coral-pill menu-coral-pill-active h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    <span className="relative z-10">Open Radio &amp; News Audio</span>
                  </button>
                </div>
              </div>
            )}

            {/* ==================== 9. OFFLINE PLAYER+ ==================== */}
            {tab === 'OFFLINE' && (
              <div className="space-y-3">
                <div className="menu-obsidian-card rounded-[20px] p-4 space-y-3">
                  <LimeToggleBar
                    label="Swipe Volume / Brightness & Double-Tap Seek"
                    checked={extended.offlineGestures}
                    onClick={() =>
                      onUpdateExtended({ offlineGestures: !extended.offlineGestures })
                    }
                  />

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
                          <span className="relative z-10">{sz}</span>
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
                    <span className="relative z-10">Open Video Player+ HD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchMode('OFFMUSIC');
                      onClose();
                    }}
                    className="menu-coral-pill menu-coral-pill-active h-11 rounded-2xl px-4 text-xs font-black cursor-pointer"
                  >
                    <span className="relative z-10">Open Music Player+ 3D</span>
                  </button>
                </div>
              </div>
            )}

            {/* ==================== 10. PLAYBACK & ENGINE ==================== */}
            {tab === 'PLAYBACK' && (
              <div className="space-y-3">
                <div className="menu-obsidian-card rounded-[20px] p-3 space-y-2">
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
                      <span className="relative z-10 flex items-center gap-2">
                        <PlaySquare className="w-3.5 h-3.5" />
                        <span>{eng}</span>
                      </span>
                      {decoder === eng && <Check className="relative z-10 w-4 h-4 text-amber-200" />}
                    </button>
                  ))}
                </div>

                <div className="menu-obsidian-card rounded-[20px] p-3 space-y-2">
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
                        <span className="relative z-10">{ar}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="menu-obsidian-card rounded-[20px] p-3 space-y-2">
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
                        <span className="relative z-10">{q}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 11. PARENTAL PIN ==================== */}
            {tab === 'PARENTAL' && (
              <div className="menu-obsidian-card rounded-[20px] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-black">Family Parental PIN Lock</div>
                    <div className="text-[11px] text-white/75">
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
                    className="menu-obsidian-pill rounded-xl px-3.5 py-1.5 text-[10.5px] font-black text-white cursor-pointer"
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
                          ? 'menu-coral-pill menu-coral-pill-active text-white'
                          : 'menu-obsidian-pill text-white/60'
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
                      className="menu-obsidian-pill h-10 rounded-2xl text-sm font-black cursor-pointer active:scale-95"
                    >
                      <span className="relative z-10">{k}</span>
                    </button>
                  ))}
                </div>

                <LimeToggleBar
                  label={parentalLocked ? 'Parental Lock Active' : 'Parental Lock Disabled'}
                  checked={parentalLocked}
                  onClick={onToggleParental}
                />
              </div>
            )}

            {/* ==================== 12. THEMES & WEATHER ==================== */}
            {tab === 'THEMES' && (
              <div className="space-y-3">
                <div className="menu-obsidian-card rounded-[20px] p-3 space-y-1.5">
                  <div className="text-[11px] font-black uppercase text-white/90 px-1 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                    <span>Live District Weather Sync</span>
                  </div>
                  <p className="text-[11px] font-semibold text-white/75 px-1 leading-relaxed">
                    Top weather widget &amp; Control Hub Bento automatically detect your real district &amp; live sky conditions (rain, clouds, sun, night). Tap the weather card anytime to refresh immediately.
                  </p>
                </div>

                <div className="menu-obsidian-card rounded-[20px] p-3 space-y-2.5">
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
                      className="menu-obsidian-pill rounded-xl px-3 py-1 text-[10px] font-black cursor-pointer"
                    >
                      <span className="relative z-10">Default #001</span>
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
                      className="flex-1 accent-lime-400 cursor-pointer"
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
                      className="relative z-10 w-full bg-transparent text-xs font-bold text-white placeholder:text-white/70 focus:outline-none"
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
                          ? 'menu-coral-pill menu-coral-pill-active text-white'
                          : 'menu-obsidian-pill text-white/90'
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
                            ? 'menu-coral-pill menu-coral-pill-active text-white'
                            : 'menu-obsidian-pill text-white/90'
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
                      className="menu-obsidian-pill w-full py-2 rounded-2xl text-[11px] font-black text-white cursor-pointer"
                    >
                      <span className="relative z-10">
                        Load More ({matched561.length - drawerThemeLimit} more themes)
                      </span>
                    </button>
                  )}
                </div>

                <div className="menu-obsidian-card rounded-[20px] p-3 space-y-2">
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

                <div className="menu-obsidian-card rounded-[20px] p-3 space-y-2">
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
              <div className="menu-obsidian-card rounded-[20px] p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <RainbowCrystalAppIcon size={28} />
                    <span className="text-sm font-black">Alpha + (Windows Edition)</span>
                  </div>
                  <span className="menu-obsidian-pill rounded-xl px-3 py-0.5 text-[10px] font-black text-white">
                    <span className="relative z-10">Made by Shwett Kumar</span>
                  </span>
                </div>
                <div className="text-white/85">
                  All-in-One Desktop Crystal Glass Entertainment Suite · Round &amp; Square 3D Wheels · 561 Themes · 4K/2K IPTV+ · YouTube+ · S.Cinema+ · Offline Media+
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
                  className="menu-obsidian-pill w-full h-10 rounded-2xl flex items-center justify-center gap-2 text-xs font-black text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">Restore All Settings to Default</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
