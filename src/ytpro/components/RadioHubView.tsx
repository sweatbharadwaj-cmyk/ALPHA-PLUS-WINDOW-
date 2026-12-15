import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Disc3,
  Film,
  Flame,
  Globe,
  Headphones,
  Heart,
  Loader2,
  Mic2,
  Minus,
  Music2,
  Newspaper,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Sun,
  Tv,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  RADIO_CATEGORIES,
  type RadioCategoryId,
  type RadioStation,
} from '../data/musicHubs';
import {
  ACOUSTIC_PRESETS,
  getAcousticPreset,
  type AcousticPresetId,
} from '../lib/audioFxEngine';
import { isYouTubeRadioStream } from '../../utils/radioCatalogLogic';
import { WindowsMouseScrollRow } from '../../components/WindowsMouseScrollRow';
import { COSMIC_THEMES, CosmicMusicStage } from './CosmicMusicStage';

interface RadioHubViewProps {
  stations: RadioStation[];
  isLoading: boolean;
  selectedCategory: RadioCategoryId;
  searchQuery: string;
  activeStation: RadioStation | null;
  isPlaying: boolean;
  isBuffering: boolean;
  statusMessage: string | null;
  eqPresetId: AcousticPresetId;
  volume: number;
  favoriteIds: Set<string>;
  subFilters?: string[];
  selectedSubFilter?: string;
  onSelectSubFilter?: (sub: string) => void;
  categorySubFiltersMap?: Record<string, string[]>;
  categoryCounts?: Record<string, number>;
  topHeaderSlot?: React.ReactNode;
  onSelectCategory: (category: RadioCategoryId) => void;
  onSearchRadio: (query: string) => void;
  onClearSearch: () => void;
  onPlayStation: (station: RadioStation) => void;
  onTogglePlay: () => void;
  onNextStation: () => void;
  onPrevStation: () => void;
  onToggleFavorite: (stationId: string) => void;
  onSelectEqPreset: (id: AcousticPresetId) => void;
  onChangeVolume: (vol: number) => void;
}

function renderRadioCatIcon(cat: RadioCategoryId) {
  switch (cat) {
    case 'HindiMusic':
      return <Music2 className="w-3.5 h-3.5" />;
    case 'Retro90s':
      return <Disc3 className="w-3.5 h-3.5" />;
    case 'HindiNews':
    case 'EnglishNews':
      return <Newspaper className="w-3.5 h-3.5" />;
    case 'Movies':
      return <Film className="w-3.5 h-3.5" />;
    case 'EnglishMusic':
      return <Globe className="w-3.5 h-3.5" />;
    case 'Punjabi':
    case 'Bhojpuri':
    case 'Haryanvi':
      return <Mic2 className="w-3.5 h-3.5" />;
    case 'Regional':
      return <Compass className="w-3.5 h-3.5" />;
    case 'Bhakti':
      return <Sun className="w-3.5 h-3.5" />;
    case 'AIR':
      return <Radio className="w-3.5 h-3.5" />;
    case 'IndiaFM':
      return <Headphones className="w-3.5 h-3.5" />;
    case 'Sports':
      return <Flame className="w-3.5 h-3.5" />;
    case 'MusicTV':
      return <Tv className="w-3.5 h-3.5" />;
    case 'All':
    default:
      return <Sparkles className="w-3.5 h-3.5" />;
  }
}

function LiveSignalBars({ active }: { active: boolean }) {
  return (
    <span className="inline-flex items-end gap-[2px] h-3.5" aria-hidden="true">
      <span
        className={`w-[2.5px] rounded-full bg-emerald-400 transition-all ${
          active ? 'animate-pulse h-3.5' : 'h-1.5'
        }`}
      />
      <span
        className={`w-[2.5px] rounded-full bg-cyan-300 transition-all ${
          active ? 'animate-bounce h-2.5' : 'h-2'
        }`}
      />
      <span
        className={`w-[2.5px] rounded-full bg-amber-300 transition-all ${
          active ? 'animate-pulse h-3' : 'h-1'
        }`}
      />
    </span>
  );
}

function getStationSourceBadge(station: RadioStation): { label: string; tone: string } {
  if (isYouTubeRadioStream(station.streamUrl)) {
    return {
      label: 'YT LIVE',
      tone: 'bg-rose-500/15 text-rose-700 border border-rose-500/30',
    };
  }
  if (station.channelType === 'air') {
    return {
      label: 'AIR',
      tone: 'bg-sky-500/15 text-sky-800 border border-sky-500/30',
    };
  }
  if (
    station.channelType === 'news-tv' ||
    station.channelType === 'music-tv' ||
    station.channelType === 'sports-tv'
  ) {
    return {
      label: 'LIVE AUDIO',
      tone: 'bg-indigo-500/15 text-indigo-800 border border-indigo-500/30',
    };
  }
  return {
    label: 'HD FM',
    tone: 'bg-emerald-500/15 text-emerald-800 border border-emerald-500/30',
  };
}

export function RadioHubView({
  stations,
  isLoading,
  selectedCategory,
  searchQuery,
  activeStation,
  isPlaying,
  isBuffering,
  statusMessage,
  eqPresetId,
  volume,
  favoriteIds,
  topHeaderSlot,
  onSelectCategory,
  onSearchRadio,
  onClearSearch,
  onPlayStation,
  onTogglePlay,
  onNextStation,
  onPrevStation,
  onToggleFavorite,
  onSelectEqPreset,
  onChangeVolume,
}: RadioHubViewProps) {
  const [localQuery, setLocalQuery] = useState(searchQuery);
  const [searchOpen, setSearchOpen] = useState(Boolean(searchQuery.trim()));
  const [themeIndex, setThemeIndex] = useState(2);
  const [wingStyleIndex, setWingStyleIndex] = useState(1);
  const [fxFeedback, setFxFeedback] = useState<string | null>(null);

  const fxTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const lastWheelTuneRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const activeCategoryMeta =
    RADIO_CATEGORIES.find((c) => c.id === selectedCategory) || RADIO_CATEGORIES[0];

  const activePreset = getAcousticPreset(eqPresetId);
  const activeTheme = COSMIC_THEMES[themeIndex % COSMIC_THEMES.length];

  useEffect(() => {
    setLocalQuery(searchQuery);
  }, [searchQuery]);

  // Auto-cycle Cosmic Radio Universe theme every 4.8s
  useEffect(() => {
    const id = window.setInterval(() => {
      setThemeIndex((prev) => (prev + 1) % COSMIC_THEMES.length);
    }, 4800);
    return () => window.clearInterval(id);
  }, []);

  // Auto-morph Side Headphone / Butterfly Crystal Wings every 3.8s
  useEffect(() => {
    const id = window.setInterval(() => {
      setWingStyleIndex((prev) => (prev + 1) % 5);
    }, 3800);
    return () => window.clearInterval(id);
  }, []);

  // Shift ambient aura when tuning to a new Radio station
  useEffect(() => {
    if (!activeStation) return;
    setThemeIndex((prev) => (prev + 1) % COSMIC_THEMES.length);
    setWingStyleIndex((prev) => (prev + 1) % 5);
  }, [activeStation?.id]);

  // Scroll / Wheel on the Radio Studio Stage tunes Next / Previous Channel smoothly
  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (stations.length < 2) return;
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(delta) < 26) return;
    const now = Date.now();
    if (now - lastWheelTuneRef.current < 420) return;
    lastWheelTuneRef.current = now;
    e.preventDefault();
    if (delta > 0) {
      onNextStation();
    } else {
      onPrevStation();
    }
  };

  // Touch Swipe on the Radio Studio Stage tunes Next / Previous Channel
  const handleStageTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleStageTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || stations.length < 2) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 44) return;
    if (absY >= absX) {
      if (dy < 0) onNextStation();
      else onPrevStation();
    } else {
      if (dx < 0) onNextStation();
      else onPrevStation();
    }
  };

  const handlePickEq = (id: AcousticPresetId) => {
    onSelectEqPreset(id);
    const preset = getAcousticPreset(id);
    setWingStyleIndex((prev) => (prev + 1) % 5);
    setFxFeedback(`${preset.label} · ${preset.tagline}`);
    if (fxTimerRef.current) window.clearTimeout(fxTimerRef.current);
    fxTimerRef.current = window.setTimeout(() => setFxFeedback(null), 2200);
  };

  const displayStation = activeStation || stations[0] || null;
  const currentStationIdx = displayStation
    ? stations.findIndex((s) => s.id === displayStation.id)
    : -1;
  const displaySourceBadge = displayStation ? getStationSourceBadge(displayStation) : null;

  return (
    <div className="relative space-y-3.5 sm:space-y-4">
      {topHeaderSlot}

      {/* Ultra-sheer ambient cosmic tint behind Radio Studio */}
      <div
        className="fixed inset-0 -z-10 pointer-events-none overflow-hidden opacity-[0.22] transition-all duration-[1800ms]"
        style={{ background: activeTheme.deckBg }}
        aria-hidden="true"
      />

      {/* ALL CATEGORY ROUND CRYSTAL PILLS DIRECTLY ON TOP + COMPACT SEARCH ICON */}
      <div
        data-testid="radio-toolbar"
        className="flex items-center gap-2"
      >
        <WindowsMouseScrollRow
          dataTestId="radio-category-strip"
          ariaLabel="Radio categories"
          className="flex-1 min-w-0 py-0.5"
          innerClassName="flex items-center gap-1.5 py-1 px-0.5"
          scrollStep={300}
        >
          {RADIO_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id && !searchQuery.trim();
            return (
              <button
                key={cat.id}
                type="button"
                data-testid={`radio-cat-pill-${cat.id}`}
                onClick={() => {
                  setLocalQuery('');
                  onSelectCategory(cat.id);
                }}
                className={`h-9 pl-1.5 pr-3 rounded-full flex items-center gap-1.5 shrink-0 cursor-pointer transition-all active:scale-95 border ${
                  active
                    ? 'crystal-orb-active text-amber-950 border-white shadow-[0_10px_24px_-10px_rgba(245,158,11,0.65)] scale-[1.02]'
                    : 'crystal-orb text-[#0F172A] border-white/70 hover:border-white hover:scale-[1.01]'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-white/90 text-amber-900 shadow-sm'
                      : 'bg-slate-900/10 text-slate-800'
                  }`}
                >
                  {renderRadioCatIcon(cat.id)}
                </span>
                <span className="text-[11.5px] sm:text-xs font-extrabold tracking-tight whitespace-nowrap">
                  {cat.label}
                </span>
              </button>
            );
          })}
        </WindowsMouseScrollRow>

        <button
          type="button"
          data-testid="radio-search-toggle"
          onClick={() => {
            setSearchOpen((open) => {
              const next = !open;
              if (next) {
                window.setTimeout(() => searchInputRef.current?.focus(), 40);
              } else if (!localQuery.trim()) {
                onClearSearch();
              }
              return next;
            });
          }}
          aria-label="Toggle radio search"
          aria-expanded={searchOpen}
          title="Search Radio Channels"
          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-all active:scale-95 ${
            searchOpen || searchQuery.trim()
              ? 'crystal-orb-active text-amber-950'
              : 'crystal-orb text-[#0F172A]'
          }`}
        >
          {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
        </button>
      </div>

      {/* COMPACT EXPANDABLE SEARCH INPUT */}
      {(searchOpen || Boolean(searchQuery.trim())) && (
        <form
          data-testid="radio-search-form"
          onSubmit={(e) => {
            e.preventDefault();
            const clean = localQuery.trim();
            if (!clean) onClearSearch();
            else onSearchRadio(clean);
          }}
          className="flex items-center gap-2 h-11 rounded-full crystal-sheer px-3.5 focus-within:border-white/95 shadow-[0_10px_24px_-12px_rgba(14,116,144,0.28)] transition-all"
        >
          <Search className="w-4 h-4 text-rose-600 shrink-0" />
          <input
            ref={searchInputRef}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            value={localQuery}
            onChange={(e) => {
              setLocalQuery(e.target.value);
              if (!e.target.value.trim()) onClearSearch();
              else onSearchRadio(e.target.value);
            }}
            placeholder="Search Bhakti, 90s, Bhojpuri, Haryanvi, Punjabi, Aaj Tak, AIR..."
            className="flex-1 min-w-0 bg-transparent text-[15px] sm:text-sm font-medium text-[#0F172A] placeholder:text-slate-600 focus:outline-none select-text touch-auto"
          />
          {localQuery && (
            <button
              type="button"
              onClick={() => {
                setLocalQuery('');
                onClearSearch();
              }}
              className="w-8 h-8 rounded-full crystal-orb text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Clear radio search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="submit"
            disabled={isLoading || !localQuery.trim()}
            className="w-8 h-8 rounded-full crystal-orb-active text-amber-950 flex items-center justify-center shrink-0 disabled:opacity-45 cursor-pointer"
            aria-label="Search radio stations"
            title="Search Radio Stations"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        </form>
      )}

      {/* FLAGSHIP WIDE RADIO STUDIO DECK (COL-SPAN-7) + SLEEK NARROW STATIONS LIST (COL-SPAN-5) */}
      <div className="grid grid-cols-1 landscape:grid-cols-12 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        <section
          data-testid="radio-player-deck"
          onWheel={handleStageWheel}
          onTouchStart={handleStageTouchStart}
          onTouchEnd={handleStageTouchEnd}
          className="order-1 landscape:col-span-7 landscape:sticky landscape:top-4 lg:col-span-7 lg:sticky lg:top-4 relative rounded-[2.2rem] overflow-hidden p-4 sm:p-6 border border-white/75 shadow-[0_28px_64px_-18px_rgba(15,23,42,0.58)] transition-all duration-[1800ms] touch-pan-x"
          style={{ background: activeTheme.deckBg }}
          aria-label="Live Radio Tuner Deck — Scroll or swipe to change channel"
        >
          <div className="relative z-10 space-y-3 sm:space-y-4 text-white">
            {/* CLEAN FLAGSHIP TOP STATUS BAR (NO Theme, NO Favorite, NO Up-Arrow buttons!) */}
            <div className="flex items-center justify-between gap-2">
              <div className="crystal-3d-pill inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full">
                <span
                  className={`relative z-10 w-2 h-2 rounded-full shrink-0 ${
                    isPlaying ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]' : 'bg-amber-300'
                  }`}
                />
                <span className="relative z-10 text-[11px] font-mono font-extrabold text-cyan-100 tracking-wider whitespace-nowrap">
                  {displayStation?.frequency || '98.3 FM'}
                </span>
                <span className="relative z-10 text-white/50">·</span>
                <span className="relative z-10 text-[10.5px] font-black uppercase tracking-widest text-white">
                  {isPlaying ? 'ON AIR' : 'LIVE RADIO'}
                </span>
              </div>

              <div className="crystal-3d-pill inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10.5px] font-mono font-extrabold text-white/95">
                {displaySourceBadge && (
                  <span className="relative z-10 uppercase tracking-wider text-amber-200">
                    {displaySourceBadge.label}
                  </span>
                )}
                {currentStationIdx >= 0 && stations.length > 0 && (
                  <>
                    <span className="relative z-10 text-white/50">·</span>
                    <span className="relative z-10 tabular-nums">
                      {currentStationIdx + 1}/{stations.length}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* COSMIC UNIVERSE + SPECTRUM + CONTINUOUSLY SPINNING ROUND CHANNEL LOGO DISC */}
            <CosmicMusicStage
              artworkUrl={displayStation?.favicon}
              title={displayStation?.name || 'S.TV+ Live Radio'}
              isPlaying={isPlaying}
              preset={activePreset}
              theme={activeTheme}
              wingStyleIndex={wingStyleIndex}
              compact={false}
              spinDisc={true}
              fallbackLabel={displayStation?.frequency || 'LIVE'}
              accentFrom={displayStation?.accentFrom}
              accentTo={displayStation?.accentTo}
            />

            {/* Station Name & Meta */}
            <div className="text-center space-y-1 px-2">
              <h2 className="text-lg sm:text-2xl font-black text-white leading-tight line-clamp-1 tracking-tight drop-shadow">
                {displayStation?.name || 'India Live FM Radio'}
              </h2>
              <p className="text-xs sm:text-[13px] font-semibold text-white/80 line-clamp-1">
                {displayStation
                  ? `${displayStation.language} · ${displayStation.tagline}`
                  : 'Hindi, 90s, Bhakti, Punjabi, Bhojpuri, News & Global Live Radio'}
              </p>
              <div className="text-[11px] font-mono font-bold text-cyan-200/95 h-4">
                {statusMessage ||
                  fxFeedback ||
                  (isBuffering
                    ? 'Connecting crystal audio stream...'
                    : `${activePreset.label} · Mouse wheel or buttons to tune`)}
              </div>
            </div>

            {/* Precision Analog FM Frequency Dial Strip */}
            <div className="px-2 sm:px-4 py-1">
              <div className="flex items-end justify-between gap-[3px] h-5 opacity-85" aria-hidden="true">
                {Array.from({ length: 33 }).map((_, idx) => {
                  const activeTick =
                    stations.length > 0 && currentStationIdx >= 0
                      ? Math.round((currentStationIdx / Math.max(1, stations.length - 1)) * 32)
                      : 16;
                  const isCenter = idx === activeTick;
                  const isMajor = idx % 4 === 0;
                  return (
                    <span
                      key={idx}
                      className={`flex-1 rounded-full transition-all duration-300 ${
                        isCenter
                          ? 'h-5 bg-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.95)]'
                          : isMajor
                            ? 'h-3 bg-white/55'
                            : 'h-1.5 bg-white/25'
                      }`}
                    />
                  );
                })}
              </div>
              <div className="flex justify-between text-[9.5px] font-mono text-white/60 pt-1">
                <span>88.0</span>
                <span>93.5</span>
                <span>98.3</span>
                <span>104.0</span>
                <span>108.8 MHz</span>
              </div>
            </div>

            {/* POLISHED ROUND 3D TRANSPORT CONTROLS */}
            <div className="flex items-center justify-center gap-4 pt-0.5">
              <button
                type="button"
                onClick={onPrevStation}
                className="w-12 h-12 rounded-full vision-3d-orb text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                aria-label="Previous radio station"
                title="Previous Station"
              >
                <SkipBack className="w-4.5 h-4.5 fill-current mx-icon-shadow" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeStation) {
                    onTogglePlay();
                  } else if (stations[0]) {
                    onPlayStation(stations[0]);
                  }
                }}
                className="w-16 h-16 rounded-full vision-3d-orb-active text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform shadow-[0_0_28px_rgba(56,189,248,0.55)]"
                aria-label={isPlaying ? 'Pause radio' : 'Play radio'}
                title={isPlaying ? 'Pause' : 'Play Live Radio'}
              >
                {isBuffering ? (
                  <Loader2 className="w-7 h-7 animate-spin mx-icon-shadow" />
                ) : isPlaying ? (
                  <Pause className="w-7 h-7 fill-current mx-icon-shadow" />
                ) : (
                  <Play className="w-7 h-7 fill-current ml-0.5 mx-icon-shadow" />
                )}
              </button>

              <button
                type="button"
                onClick={onNextStation}
                className="w-12 h-12 rounded-full vision-3d-orb text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                aria-label="Next radio station"
                title="Next Station"
              >
                <SkipForward className="w-4.5 h-4.5 fill-current mx-icon-shadow" />
              </button>
            </div>

            {/* ACOUSTIC SOUND PROFILES + VOLUME BAR */}
            <div className="pt-2.5 border-t border-white/20 space-y-3">
              <WindowsMouseScrollRow
                ariaLabel="Audio equalizer presets"
                innerClassName="flex items-start justify-start sm:justify-between gap-2 py-0.5 w-full"
                scrollStep={200}
              >
                {ACOUSTIC_PRESETS.map((preset) => {
                  const isActive = eqPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePickEq(preset.id)}
                      className="flex flex-col items-center gap-1 shrink-0 min-w-[50px] cursor-pointer"
                      aria-label={`${preset.label} radio mode`}
                      title={`${preset.label} · ${preset.tagline}`}
                    >
                      <span
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-[10px] font-mono font-extrabold tracking-tight transition-all ${
                          isActive
                            ? 'vision-3d-orb-active text-white scale-105'
                            : 'vision-3d-orb text-white/85 hover:scale-105'
                        }`}
                      >
                        <span className="mx-icon-shadow">{preset.shortLabel}</span>
                      </span>
                      <span
                        className={`text-[9.5px] font-bold whitespace-nowrap ${
                          isActive ? 'text-cyan-200' : 'text-white/70'
                        }`}
                      >
                        {preset.label.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </WindowsMouseScrollRow>

              {/* VOLUME CONTROL CONSOLE */}
              <div className="px-0.5 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onChangeVolume(volume === 0 ? 85 : 0)}
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                    volume === 0 ? 'vision-3d-orb-active text-rose-300' : 'vision-3d-orb text-white'
                  }`}
                  aria-label="Toggle radio mute"
                >
                  {volume === 0 ? (
                    <VolumeX className="w-4 h-4 mx-icon-shadow" />
                  ) : volume < 45 ? (
                    <Volume1 className="w-4 h-4 mx-icon-shadow" />
                  ) : (
                    <Volume2 className="w-4 h-4 mx-icon-shadow" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeVolume(Math.max(0, volume - 10))}
                  className="w-8 h-8 rounded-full vision-3d-orb text-white flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Volume down"
                >
                  <Minus className="w-3.5 h-3.5 mx-icon-shadow" />
                </button>
                <div className="relative flex-1 flex items-center h-8">
                  <div className="w-full h-2 rounded-full bg-white/22 relative">
                    <div
                      className="h-full rounded-full neon-progress-fill transition-[width] duration-150"
                      style={{ width: `${volume}%` }}
                    />
                    <span
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full neon-progress-thumb pointer-events-none"
                      style={{ left: `${volume}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={volume}
                    onChange={(e) => onChangeVolume(Number(e.target.value))}
                    aria-label="Radio volume"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onChangeVolume(Math.min(100, volume + 10))}
                  className="w-8 h-8 rounded-full vision-3d-orb text-white flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Volume up"
                >
                  <Plus className="w-3.5 h-3.5 mx-icon-shadow" />
                </button>
                <span className="text-[11px] font-mono tabular-nums font-extrabold text-white/90 min-w-[34px] text-right shrink-0">
                  {volume}%
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* SLEEK FLAGSHIP STATIONS LIST (NARROWER COL-SPAN-5) */}
        <div
          data-testid="radio-station-list"
          className="order-2 landscape:col-span-5 lg:col-span-5 space-y-3"
        >
          <section className="crystal-sheer rounded-[2rem] p-3 sm:p-4 space-y-2 border border-white/75 shadow-[0_20px_48px_-20px_rgba(15,23,42,0.28)]">
            <div className="px-2 pb-2.5 flex items-center justify-between gap-2 border-b border-slate-900/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full crystal-orb-active text-amber-950 flex items-center justify-center shrink-0 shadow-sm">
                  {renderRadioCatIcon(selectedCategory)}
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-[#0F172A] tracking-tight truncate">
                    {searchQuery.trim()
                      ? `Search · ${searchQuery}`
                      : activeCategoryMeta.label}
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-600 truncate">
                    {activeCategoryMeta.subtitle}
                  </p>
                </div>
              </div>
              <span className="h-7 px-2.5 rounded-full bg-slate-900/8 border border-white/80 text-[11px] text-slate-800 tabular-nums font-extrabold inline-flex items-center shrink-0">
                {isLoading ? 'Tuning...' : `${stations.length} live`}
              </span>
            </div>

            {isLoading ? (
              <div className="space-y-2 pt-1">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-2 rounded-2xl animate-pulse">
                    <div className="w-11 h-11 rounded-full bg-white/35 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 bg-white/35 rounded w-2/3" />
                      <div className="h-3 bg-white/20 rounded w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : stations.length === 0 ? (
              <div className="py-10 text-center text-sm font-semibold text-slate-700">
                No channels matched. Try Bhakti, 90s, Punjabi, Bhojpuri, or News.
              </div>
            ) : (
              <div className="max-h-[68vh] overflow-y-auto crystal-scroll pr-0.5 space-y-1">
                {stations.map((station) => {
                  const isCurrent = activeStation?.id === station.id;
                  const fav = favoriteIds.has(station.id);
                  const badge = getStationSourceBadge(station);
                  return (
                    <div
                      key={station.id}
                      className={`py-2 px-2 rounded-2xl flex items-center gap-2.5 transition-all border ${
                        isCurrent
                          ? 'bg-white/65 border-white shadow-[0_8px_20px_-10px_rgba(14,116,144,0.45)]'
                          : 'bg-white/15 border-transparent hover:bg-white/40 hover:border-white/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onPlayStation(station)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        {/* Round Station Medallion */}
                        <div
                          className="relative w-11 h-11 rounded-full shrink-0 flex items-center justify-center text-white font-mono text-[8.5px] leading-[1.08] font-extrabold border-2 border-white/85 shadow-[0_8px_18px_-6px_rgba(14,116,144,0.42)] overflow-hidden px-1 text-center"
                          style={{
                            background: `linear-gradient(135deg, ${station.accentFrom}, ${station.accentTo})`,
                          }}
                        >
                          {station.favicon ? (
                            <img
                              src={station.favicon}
                              alt=""
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                              className="w-full h-full object-cover bg-white/95 p-1 rounded-full"
                            />
                          ) : (
                            <span className="max-w-full break-words line-clamp-2">
                              {station.frequency.replace(' FM', '')}
                            </span>
                          )}
                          {isCurrent && (
                            <div className="absolute inset-0 bg-slate-950/50 flex items-center justify-center">
                              {isBuffering ? (
                                <Loader2 className="w-4 h-4 animate-spin text-white" />
                              ) : (
                                <LiveSignalBars active={isPlaying} />
                              )}
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`text-[13px] font-extrabold truncate ${
                                isCurrent ? 'text-amber-950' : 'text-[#0F172A]'
                              }`}
                            >
                              {station.name}
                            </span>
                            <span
                              className={`text-[8.5px] font-mono font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full shrink-0 ${badge.tone}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-slate-600 truncate mt-0.5">
                            {station.language} · {station.tagline}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleFavorite(station.id)}
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-90 ${
                          fav ? 'crystal-orb-active text-rose-600' : 'crystal-orb text-slate-600'
                        }`}
                        aria-label={fav ? 'Remove favorite' : 'Favorite station'}
                        title={fav ? 'Favorited' : 'Save favorite'}
                      >
                        <Heart className={`w-3.5 h-3.5 ${fav ? 'fill-current' : ''}`} />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          isCurrent ? onTogglePlay() : onPlayStation(station)
                        }
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-90 ${
                          isCurrent && isPlaying
                            ? 'crystal-orb-active text-amber-950'
                            : 'crystal-orb text-[#0F172A]'
                        }`}
                        aria-label={isCurrent && isPlaying ? `Pause ${station.name}` : `Play ${station.name}`}
                      >
                        {isCurrent && isBuffering ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : isCurrent && isPlaying ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
