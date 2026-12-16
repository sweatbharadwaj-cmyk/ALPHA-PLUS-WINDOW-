import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Disc3,
  Headphones,
  Heart,
  Home,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { COSMIC_THEMES, type CosmicTheme } from '../ytpro/components/CosmicMusicStage';
import {
  ACOUSTIC_PRESETS,
  getAcousticPreset,
  type AcousticPresetId,
  type AcousticPresetSpec,
} from '../ytpro/lib/audioFxEngine';
import type { RadioCategoryId } from '../ytpro/data/musicHubs';
import { RADIO_CATEGORY_TABS } from '../utils/radioCatalogLogic';
import { CrystalStarGlints } from './CrystalStarGlints';
import { LuxuryMenuCommandIcon } from './BrandMarks';
import { MacWindowCornerControls } from './MacWindowCornerControls';

export interface RadioWheelStation {
  id: string;
  name: string;
  frequency: string;
  language: string;
  tagline: string;
  favicon?: string;
  accentFrom: string;
  accentTo: string;
  channelType?: 'air' | 'fm' | 'music-tv' | 'news-tv' | 'sports-tv';
  subRegion?: string;
}

export interface RadioCosmicWheelViewProps {
  stations: RadioWheelStation[];
  activeStation: RadioWheelStation | null;
  isPlaying: boolean;
  isBuffering: boolean;
  isLoading?: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: RadioCategoryId;
  onSelectCategory: (cat: RadioCategoryId) => void;
  categoryCounts?: Record<string, number>;
  subFilters?: string[];
  selectedSubFilter?: string;
  onSelectSubFilter?: (sub: string) => void;
  favoriteIds: ReadonlySet<string>;
  onToggleFavorite: (id: string) => void;
  eqPresetId: AcousticPresetId;
  onSelectEqPreset: (id: AcousticPresetId) => void;
  volume: number;
  onChangeVolume: (vol: number) => void;
  onPlayStation: (station: RadioWheelStation) => void;
  onTogglePlay: () => void;
  onNextStation: () => void;
  onPrevStation: () => void;
  portrait?: boolean;
  isSyncingGithub?: boolean;
  onSyncGithubM3u?: () => void;
  onImportCustomM3u?: (input: string) => Promise<number>;
  backLabel?: string;
  onBackHome?: () => void;
  onOpenSettings?: () => void;
  onToast?: (msg: string) => void;
  embedded?: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function mod(i: number, n: number): number {
  return ((i % n) + n) % n;
}

interface WingStyleSpec {
  name: string;
  leftOuter: string;
  leftMid: string;
  leftInner: string;
  rightInner: string;
  rightMid: string;
  rightOuter: string;
}

const FULL_WING_STYLES: WingStyleSpec[] = [
  {
    name: 'Studio Headphones',
    leftOuter: 'w-6 h-24 sm:w-8 sm:h-36 rounded-l-[2.5rem] rounded-r-lg -mr-2.5',
    leftMid: 'w-9 h-40 sm:w-12 sm:h-56 rounded-l-[3rem] rounded-r-xl -mr-3.5',
    leftInner: 'w-12 h-52 sm:w-16 sm:h-72 rounded-l-[3.5rem] rounded-r-2xl',
    rightInner: 'w-12 h-52 sm:w-16 sm:h-72 rounded-r-[3.5rem] rounded-l-2xl',
    rightMid: 'w-9 h-40 sm:w-12 sm:h-56 rounded-r-[3rem] rounded-l-xl -ml-3.5',
    rightOuter: 'w-6 h-24 sm:w-8 sm:h-36 rounded-r-[2.5rem] rounded-l-lg -ml-2.5',
  },
  {
    name: 'Cosmic Butterfly',
    leftOuter: 'w-8 h-32 sm:w-11 sm:h-44 rounded-tl-[3.5rem] rounded-bl-[2.5rem] rounded-r-2xl -mr-3 -translate-y-2',
    leftMid: 'w-11 h-48 sm:w-14 sm:h-64 rounded-tl-[4rem] rounded-bl-[3rem] rounded-r-2xl -mr-4',
    leftInner: 'w-14 h-60 sm:w-18 sm:h-80 rounded-l-[4rem] rounded-r-2xl',
    rightInner: 'w-14 h-60 sm:w-18 sm:h-80 rounded-r-[4rem] rounded-l-2xl',
    rightMid: 'w-11 h-48 sm:w-14 sm:h-64 rounded-tr-[4rem] rounded-br-[3rem] rounded-l-2xl -ml-4',
    rightOuter: 'w-8 h-32 sm:w-11 sm:h-44 rounded-tr-[3.5rem] rounded-br-[2.5rem] rounded-l-2xl -ml-3 -translate-y-2',
  },
  {
    name: 'Soundwave Fins',
    leftOuter: 'w-5 h-28 sm:w-6 sm:h-40 rounded-full -mr-1.5',
    leftMid: 'w-7 h-44 sm:w-9 sm:h-60 rounded-full -mr-2',
    leftInner: 'w-9 h-60 sm:w-11 sm:h-80 rounded-full',
    rightInner: 'w-9 h-60 sm:w-11 sm:h-80 rounded-full',
    rightMid: 'w-7 h-44 sm:w-9 sm:h-60 rounded-full -ml-2',
    rightOuter: 'w-5 h-28 sm:w-6 sm:h-40 rounded-full -ml-1.5',
  },
  {
    name: 'Crescent Halos',
    leftOuter: 'w-7 h-20 sm:w-9 sm:h-28 rounded-full -mr-2.5 opacity-75',
    leftMid: 'w-10 h-36 sm:w-13 sm:h-48 rounded-l-full rounded-r-2xl -mr-3.5',
    leftInner: 'w-13 h-52 sm:w-16 sm:h-72 rounded-l-full rounded-r-3xl',
    rightInner: 'w-13 h-52 sm:w-16 sm:h-72 rounded-r-full rounded-l-3xl',
    rightMid: 'w-10 h-36 sm:w-13 sm:h-48 rounded-r-full rounded-l-2xl -ml-3.5',
    rightOuter: 'w-7 h-20 sm:w-9 sm:h-28 rounded-full -ml-2.5 opacity-75',
  },
  {
    name: 'Prism Speakers',
    leftOuter: 'w-7 h-32 sm:w-9 sm:h-44 rounded-2xl -mr-2.5 rotate-[-8deg]',
    leftMid: 'w-10 h-44 sm:w-12 sm:h-60 rounded-3xl -mr-3 rotate-[-4deg]',
    leftInner: 'w-13 h-56 sm:w-16 sm:h-76 rounded-l-[3rem] rounded-r-2xl',
    rightInner: 'w-13 h-56 sm:w-16 sm:h-76 rounded-r-[3rem] rounded-l-2xl',
    rightMid: 'w-10 h-44 sm:w-12 sm:h-60 rounded-3xl -ml-3 rotate-[4deg]',
    rightOuter: 'w-7 h-32 sm:w-9 sm:h-44 rounded-2xl -ml-2.5 rotate-[8deg]',
  },
];

interface StarParticle {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  alpha: number;
  twinklePhase: number;
  streak: boolean;
}

/**
 * Unobstructed Full-Viewport Cosmic Radio Stage:
 * - Concentric pulsing round shockwave rings + shooting stars + music-reactive spectrum bars
 * - Hero glowing Headphone Arch & auto-morphing Crystal Headphone / Butterfly Wings centered cleanly above the bottom wheel
 */
const CosmicRadioFullBackdrop: React.FC<{
  isPlaying: boolean;
  isBuffering: boolean;
  preset: AcousticPresetSpec;
  theme: CosmicTheme;
  wingStyleIndex: number;
  activeStation: RadioWheelStation | null;
  onCenterTogglePlay: () => void;
}> = ({ isPlaying, isBuffering, preset, theme, wingStyleIndex, activeStation, onCenterTogglePlay }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ isPlaying, preset, theme });
  propsRef.current = { isPlaying, preset, theme };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars: StarParticle[] = Array.from({ length: 88 }, (_, i) => ({
      angle: Math.random() * Math.PI * 2,
      radius: 30 + Math.random() * 680,
      speed: i % 5 === 0 ? 1.45 + Math.random() * 1.6 : 0.32 + Math.random() * 0.62,
      size: i % 5 === 0 ? 2.0 + Math.random() * 1.4 : 0.9 + Math.random() * 1.6,
      alpha: 0.35 + Math.random() * 0.65,
      twinklePhase: Math.random() * Math.PI * 2,
      streak: i % 5 === 0,
    }));

    let rafId = 0;
    let phase = 0;

    const render = () => {
      const { isPlaying: playing, preset: activePreset, theme: activeTheme } = propsRef.current;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth || window.innerWidth || 1280;
      const height = canvas.clientHeight || window.innerHeight || 720;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cx = width / 2;
      const cy = height * 0.41;
      const maxDim = Math.max(width, height);

      phase += playing ? 0.052 * (0.85 + activePreset.orbitSpeed * 0.28) : 0.015;
      ctx.clearRect(0, 0, width, height);

      // 1. Shifting Cosmic Nebula Clouds
      const orbitX = Math.cos(phase * 0.55) * (width * 0.14);
      const orbitY = Math.sin(phase * 0.45) * (height * 0.1);

      const neb1 = ctx.createRadialGradient(
        cx + orbitX,
        cy + orbitY,
        20,
        cx + orbitX,
        cy + orbitY,
        maxDim * 0.48
      );
      neb1.addColorStop(0, activeTheme.nebulaA);
      neb1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, width, height);

      const neb2 = ctx.createRadialGradient(
        cx - orbitX,
        cy - orbitY,
        20,
        cx - orbitX,
        cy - orbitY,
        maxDim * 0.48
      );
      neb2.addColorStop(0, activeTheme.nebulaB);
      neb2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb2;
      ctx.fillRect(0, 0, width, height);

      // 2. Concentric Round Sonic Shockwave Rings
      const pulseCount = playing
        ? activePreset.id === '3D Spatial' || activePreset.id === 'Bass Boost'
          ? 4
          : 3
        : 2;
      const baseRingR = Math.min(width, height) * 0.14;
      const ringSpread = Math.min(width, height) * 0.4;

      for (let r = 0; r < pulseCount; r++) {
        const progress = (phase * (playing ? 0.36 : 0.16) + r / pulseCount) % 1;
        const ringR =
          baseRingR + progress * ringSpread * Math.min(1.25, activePreset.bassPulseStrength);
        const ringAlpha = (1 - progress) * (playing ? 0.46 : 0.24);
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = r % 2 === 0 ? activeTheme.barMid : activeTheme.barTop;
        ctx.globalAlpha = Math.max(0, ringAlpha);
        ctx.lineWidth = playing ? 2.1 : 1.3;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 3. Shooting Stars & Cosmic Starfield
      const maxR = Math.hypot(width * 0.55, height * 0.58);
      for (const s of stars) {
        s.radius += s.speed * (playing ? 1.45 : 0.4);
        if (s.radius > maxR) {
          s.radius = 28 + Math.random() * 55;
          s.angle = Math.random() * Math.PI * 2;
        }
        const sx = cx + Math.cos(s.angle) * s.radius;
        const sy = cy + Math.sin(s.angle) * (s.radius * 0.78);
        const twinkle = 0.55 + 0.45 * Math.sin(phase * 2.1 + s.twinklePhase);
        const edgeFade =
          Math.min(1, (s.radius - 26) / 55) * Math.min(1, (maxR - s.radius) / 70);
        const alpha = Math.max(0, s.alpha * twinkle * edgeFade);

        if (s.streak && playing) {
          const tailLen = 14 + s.speed * 10;
          const tx = sx - Math.cos(s.angle) * tailLen;
          const ty = sy - Math.sin(s.angle) * (tailLen * 0.78);
          const grad = ctx.createLinearGradient(sx, sy, tx, ty);
          grad.addColorStop(0, activeTheme.starTint);
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tx, ty);
          ctx.strokeStyle = grad;
          ctx.globalAlpha = alpha * 0.85;
          ctx.lineWidth = s.size * 0.85;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
        ctx.fillStyle = activeTheme.starTint;
        ctx.globalAlpha = alpha;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 4. Symmetrical Up-and-Down Music-Reactive Spectrum Bars
      const barCount = 32;
      const totalSpan = Math.min(width * 0.88, 1080);
      const startX = (width - totalSpan) / 2;
      const step = totalSpan / barCount;
      const panCenter = activePreset.panSweep
        ? ((Math.sin(phase * activePreset.orbitSpeed) + 1) / 2) * (barCount - 1)
        : (barCount - 1) / 2;

      for (let i = 0; i < barCount; i++) {
        const wIdx = Math.floor((i / barCount) * activePreset.barWeights.length);
        const weight = activePreset.barWeights[wIdx] ?? 1;
        const distFromPan = Math.abs(i - panCenter);
        const panBoost = activePreset.panSweep ? Math.max(0.55, 1.35 - distFromPan * 0.09) : 1;

        const waveA = Math.sin(phase * 2.0 + i * 0.55);
        const waveB = Math.cos(phase * 3.1 - i * 0.38);
        const waveC = Math.sin(phase * 1.25 + i * 0.92);
        const dynamicEnergy = playing
          ? 0.22 + Math.abs(waveA * 0.45 + waveB * 0.35 + waveC * 0.2) * 0.78
          : 0.14 + Math.abs(waveA) * 0.14;

        const maxHalfH = Math.min(height * 0.28, 165);
        const halfBarH = Math.min(maxHalfH, Math.max(14, dynamicEnergy * maxHalfH * 0.86 * weight * panBoost));
        const x = startX + i * step + step * 0.25;
        const barW = Math.max(4, Math.min(11, step * 0.42));

        const barGrad = ctx.createLinearGradient(x, cy - halfBarH, x, cy + halfBarH);
        barGrad.addColorStop(0, activeTheme.barTop);
        barGrad.addColorStop(0.5, activeTheme.barMid);
        barGrad.addColorStop(1, activeTheme.barBottom);

        ctx.fillStyle = barGrad;
        ctx.globalAlpha = playing ? 0.58 : 0.28;
        ctx.beginPath();
        ctx.roundRect(x, cy - halfBarH, barW, halfBarH * 2, 999);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const wingSpec = FULL_WING_STYLES[wingStyleIndex % FULL_WING_STYLES.length];
  const centerGap = 176;
  const arcSize = 296;

  return (
    <div
      data-testid="radio-cosmic-backdrop"
      className="absolute inset-0 z-0 overflow-hidden transition-[background] duration-[1600ms]"
      style={{ background: theme.deckBg }}
    >
      {/* Full-Viewport Cosmic Universe + Round Pulse Rings + Shooting Stars + Spectrum Canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 w-full h-full object-cover" />

      {/* Centered Sculpted 3D Headphone Arch + Auto-Morphing Crystal Headphone / Butterfly Wings */}
      <div
        className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
        style={{ top: '41%' }}
      >
        <svg
          width={arcSize}
          height={arcSize}
          viewBox="0 0 360 360"
          className="absolute pointer-events-none opacity-85 transition-all duration-1000"
          style={{ filter: `drop-shadow(0 0 18px ${theme.barMid})` }}
        >
          <path
            d="M 44 192 A 136 136 0 0 1 316 192"
            fill="none"
            stroke="rgba(255,255,255,0.72)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M 56 188 A 124 124 0 0 1 304 188"
            fill="none"
            stroke={theme.barMid}
            strokeWidth="2.4"
            strokeDasharray="10 8"
            strokeLinecap="round"
            opacity="0.88"
          />
        </svg>

        {/* LEFT AUTO-MORPHING 3D HEADPHONE / CRYSTAL WING */}
        <div
          className={`pointer-events-none flex items-center transition-all duration-1000 ${
            isPlaying ? 'wing-eq-bounce' : ''
          }`}
        >
          <span
            className={`transition-all duration-1000 ease-out border border-white/75 backdrop-blur-md ${wingSpec.leftOuter}`}
            style={{ background: theme.wingGradient, boxShadow: theme.wingGlow, opacity: 0.62 }}
          />
          <span
            className={`transition-all duration-1000 ease-out border border-white/85 backdrop-blur-md ${wingSpec.leftMid}`}
            style={{ background: theme.wingGradient, boxShadow: theme.wingGlow, opacity: 0.8 }}
          />
          <span
            className={`transition-all duration-1000 ease-out border border-white/95 backdrop-blur-md ${wingSpec.leftInner}`}
            style={{ background: theme.wingGradient, boxShadow: theme.wingGlow, opacity: 0.92 }}
          />
        </div>

        {/* Center Acoustic Orb — Interactive Play/Pause Core */}
        <button
          type="button"
          onClick={onCenterTogglePlay}
          aria-label={isPlaying ? 'Pause radio' : 'Play radio'}
          className="group relative rounded-full shrink-0 flex flex-col items-center justify-center cursor-pointer transition-all duration-500 active:scale-95"
          style={{
            width: centerGap,
            height: centerGap,
            marginLeft: -16,
            marginRight: -16,
            boxShadow: `${theme.ringGlow}, inset 0 2px 8px rgba(255,255,255,0.38)`,
            border: '2px solid rgba(254,240,138,0.62)',
            background: activeStation
              ? `radial-gradient(circle at 32% 24%, ${activeStation.accentFrom}88 0%, ${activeStation.accentTo}66 56%, rgba(8,12,28,0.82) 100%)`
              : 'radial-gradient(circle, rgba(255,255,255,0.14) 0%, rgba(15,23,42,0.55) 100%)',
          }}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-2 rounded-full border border-dashed border-amber-200/60 ${
              isPlaying ? 'animate-[spin_14s_linear_infinite]' : ''
            }`}
          />
          <Headphones className="w-11 h-11 text-white drop-shadow-[0_4px_14px_rgba(0,0,0,0.65)] mb-1" />
          <span className="w-9 h-9 rounded-full crystal-orb flex items-center justify-center text-white">
            {isBuffering ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 fill-white" />
            ) : (
              <Play className="w-4 h-4 ml-0.5 fill-white" />
            )}
          </span>
        </button>

        {/* RIGHT AUTO-MORPHING 3D HEADPHONE / CRYSTAL WING */}
        <div
          className={`pointer-events-none flex items-center transition-all duration-1000 ${
            isPlaying ? 'wing-eq-bounce-alt' : ''
          }`}
        >
          <span
            className={`transition-all duration-1000 ease-out border border-white/95 backdrop-blur-md ${wingSpec.rightInner}`}
            style={{ background: theme.wingGradient, boxShadow: theme.wingGlow, opacity: 0.92 }}
          />
          <span
            className={`transition-all duration-1000 ease-out border border-white/85 backdrop-blur-md ${wingSpec.rightMid}`}
            style={{ background: theme.wingGradient, boxShadow: theme.wingGlow, opacity: 0.8 }}
          />
          <span
            className={`transition-all duration-1000 ease-out border border-white/75 backdrop-blur-md ${wingSpec.rightOuter}`}
            style={{ background: theme.wingGradient, boxShadow: theme.wingGlow, opacity: 0.62 }}
          />
        </div>
      </div>
    </div>
  );
};

/**
 * Compact Brushed Champagne-Gold Medallion Thumbnail for the Bottom Radio Wheel:
 * Station Name, Frequency, Country/Language & Live Status all live cleanly INSIDE the thumbnail orb itself!
 */
const CompactRadioStationMedallion: React.FC<{
  station: RadioWheelStation;
  size: number;
  isCenter: boolean;
  isPlayingThis: boolean;
  isBufferingThis: boolean;
}> = ({ station, size, isCenter, isPlayingThis, isBufferingThis }) => {
  const [imgBroken, setImgBroken] = useState(false);

  useEffect(() => {
    setImgBroken(false);
  }, [station.id, station.favicon]);

  const bezelPad = Math.max(3, Math.round(size * 0.068));
  const countryOrLang = (station.subRegion || station.language || 'FM').split('·')[0].trim().slice(0, 12);

  return (
    <div
      data-crystal-sphere-frame="true"
      style={{
        width: size,
        height: size,
        padding: bezelPad,
        background: isCenter
          ? 'conic-gradient(from 32deg, #fffbeb 0deg, #fde047 52deg, #c9973b 112deg, #fff6df 178deg, #b08b4c 245deg, #fef08a 310deg, #fffbeb 360deg)'
          : 'conic-gradient(from 32deg, #f6e7c6 0deg, #c9a667 60deg, #fff6df 130deg, #9f7b40 210deg, #e9cc92 290deg, #f6e7c6 360deg)',
        boxShadow: isCenter
          ? `0 12px 26px -6px rgba(0,0,0,0.72), 0 0 18px -2px rgba(254,240,185,0.68), 0 0 14px -3px ${station.accentFrom}88, inset 0 1.5px 2.5px rgba(255,253,242,0.96)`
          : `0 8px 18px -6px rgba(0,0,0,0.58), inset 0 1px 2px rgba(255,253,242,0.88)`,
      }}
      className="relative rounded-full overflow-hidden shrink-0 pointer-events-none select-none flex items-center justify-center border border-[#fff4d4]/85"
    >
      <div
        className="relative w-full h-full rounded-full overflow-hidden flex flex-col items-center justify-between"
        style={{
          background: `radial-gradient(circle at 30% 22%, ${station.accentFrom} 0%, ${station.accentTo} 64%, #090d1f 100%)`,
          boxShadow: 'inset 0 2px 5px rgba(255,255,255,0.4), inset 0 -4px 10px rgba(0,0,0,0.72)',
        }}
      >
        {/* Top Live Status / Frequency Micro-Pill Inside Thumbnail */}
        <div className="relative z-20 pt-1.5 px-2 flex items-center justify-center gap-1">
          {isBufferingThis ? (
            <Loader2 className="w-2.5 h-2.5 animate-spin text-sky-200" />
          ) : isPlayingThis ? (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_#34d399]" />
          ) : null}
          <span className="text-[7.5px] sm:text-[8px] font-mono font-black tracking-wider text-amber-200 uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] truncate max-w-[70px]">
            {isPlayingThis ? 'ON AIR' : (station.frequency || 'LIVE').slice(0, 9)}
          </span>
        </div>

        {/* Center Artwork / Vinyl Emblem */}
        <div className="relative z-10 flex items-center justify-center flex-1 min-h-0">
          {station.favicon && !imgBroken ? (
            <img
              src={station.favicon}
              alt={station.name}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setImgBroken(true)}
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full object-cover bg-white/95 p-0.5 shadow-md ${
                isPlayingThis ? 'animate-[spin_10s_linear_infinite]' : ''
              }`}
            />
          ) : (
            <Headphones className="w-6 h-6 sm:w-7 sm:h-7 text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]" />
          )}
        </div>

        {/* Lower Frosted Band Inside Thumbnail — Name + Country/Language strictly INSIDE orb */}
        <div
          className="relative z-20 w-full px-2 pt-1 pb-2 text-center flex flex-col items-center"
          style={{
            background:
              'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.62) 38%, rgba(0,0,0,0.88) 100%)',
          }}
        >
          <span
            className="text-[8.5px] sm:text-[9.5px] font-black text-white leading-tight truncate max-w-[82%]"
            style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
          >
            {station.name}
          </span>
          <span className="text-[7px] sm:text-[7.5px] font-bold text-amber-200/95 truncate max-w-[76%] leading-tight">
            {countryOrLang}
          </span>
        </div>

        {/* Curved Top Dome Gloss Reflection */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-[2%] left-[18%] right-[18%] h-[18%] rounded-full z-30"
          style={{
            background:
              'radial-gradient(ellipse 64% 78% at 50% 8%, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0) 100%)',
          }}
        />
      </div>
    </div>
  );
};

/**
 * Redesigned Radio View:
 * - Top: 100% CLEAN (only tiny translucent MacBook-style corner window/back pill — ZERO search bar at top!)
 * - Full Center: Open Cosmic Round Rings + Auto-Morphing Glowing Headphone/Wings visual
 * - Bottom Row: Left Home Orb · CENTER Compact Horizontal 3D Radio Wheel (with station name/country INSIDE each thumbnail) · Right Flagship Menu Orb
 * - Inside Menu Drawer: Search Bar + Voice Search (auto-filters & tunes!) + Categories, Favorites, Volume, EQ, Stage & Sync
 */
export const RadioCosmicWheelView: React.FC<RadioCosmicWheelViewProps> = ({
  stations,
  activeStation,
  isPlaying,
  isBuffering,
  isLoading = false,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  categoryCounts,
  subFilters = [],
  selectedSubFilter = 'All',
  onSelectSubFilter,
  favoriteIds,
  onToggleFavorite,
  eqPresetId,
  onSelectEqPreset,
  volume,
  onChangeVolume,
  onPlayStation,
  onTogglePlay,
  onNextStation,
  onPrevStation,
  portrait = false,
  isSyncingGithub = false,
  onSyncGithubM3u,
  onImportCustomM3u,
  backLabel,
  onBackHome,
  onOpenSettings,
  onToast,
  embedded = false,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [customM3uInput, setCustomM3uInput] = useState('');
  const [themeIndex, setThemeIndex] = useState(0);
  const [wingStyleIndex, setWingStyleIndex] = useState(0);
  const [voiceListening, setVoiceListening] = useState(false);

  const visibleStations = useMemo(() => {
    if (!favoritesOnly) return stations;
    return stations.filter((s) => favoriteIds.has(s.id));
  }, [stations, favoritesOnly, favoriteIds]);

  const n = visibleStations.length;
  const activePreset = getAcousticPreset(eqPresetId);
  const cosmicTheme = COSMIC_THEMES[themeIndex % COSMIC_THEMES.length];

  useEffect(() => {
    const id = window.setInterval(() => {
      setThemeIndex((prev) => (prev + 1) % COSMIC_THEMES.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setWingStyleIndex((prev) => (prev + 1) % FULL_WING_STYLES.length);
    }, 4200);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!activeStation?.id) return;
    setThemeIndex((prev) => (prev + 1) % COSMIC_THEMES.length);
    setWingStyleIndex((prev) => (prev + 1) % FULL_WING_STYLES.length);
  }, [activeStation?.id]);

  // ==================== COMPACT BOTTOM HORIZONTAL 3D WHEEL ENGINE ====================
  const wheelDockRef = useRef<HTMLDivElement | null>(null);
  const [dockW, setDockW] = useState(() =>
    typeof window !== 'undefined' ? Math.max(240, window.innerWidth - 150) : 920
  );

  const initialIdx = useMemo(() => {
    if (!activeStation || n === 0) return 0;
    const idx = visibleStations.findIndex((s) => s.id === activeStation.id);
    return idx >= 0 ? idx : 0;
  }, [activeStation?.id, n]);

  const posRef = useRef<number>(initialIdx);
  const targetRef = useRef<number>(initialIdx);
  const velRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const zapDebounceRef = useRef<number | null>(null);

  const [renderPos, setRenderPos] = useState<number>(initialIdx);
  const [renderVel, setRenderVel] = useState<number>(0);

  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const downXRef = useRef(0);
  const dragStartPosRef = useRef(0);
  const dragMovedRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const velocitySamplesRef = useRef<{ x: number; t: number }[]>([]);
  const wheelAccumRef = useRef(0);
  const lastWheelAtRef = useRef(0);

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    const el = wheelDockRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setDockW(rect.width);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const kickSpring = () => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = 0;

    const tick = (now: number) => {
      if (draggingRef.current) {
        lastTimeRef.current = now;
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      const dt =
        lastTimeRef.current === 0
          ? 0.016
          : Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const k = 720;
      const c = 2 * Math.sqrt(k) * 0.95;
      const steps = Math.max(1, Math.ceil(dt / 0.008));
      const h = dt / steps;

      let p = posRef.current;
      let v = velRef.current;
      const t = targetRef.current;

      for (let i = 0; i < steps; i++) {
        const acc = k * (t - p) - c * v;
        v += acc * h;
        p += v * h;
      }

      posRef.current = p;
      velRef.current = v;

      if (Math.abs(t - p) < 0.0008 && Math.abs(v) < 0.012) {
        posRef.current = t;
        velRef.current = 0;
        rafRef.current = null;
        setRenderPos(t);
        setRenderVel(0);
      } else {
        setRenderPos(p);
        setRenderVel(v);
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (zapDebounceRef.current !== null) window.clearTimeout(zapDebounceRef.current);
    };
  }, []);

  useEffect(() => {
    if (n === 0) return;
    const targetIdx = activeStation
      ? Math.max(0, visibleStations.findIndex((s) => s.id === activeStation.id))
      : 0;
    const safeIdx = clamp(targetIdx, 0, n - 1);
    posRef.current = safeIdx;
    targetRef.current = safeIdx;
    velRef.current = 0;
    setRenderPos(safeIdx);
    setRenderVel(0);
  }, [n, selectedCategory, selectedSubFilter, favoritesOnly, searchQuery]);

  useEffect(() => {
    if (n === 0 || !activeStation) return;
    const idx = visibleStations.findIndex((s) => s.id === activeStation.id);
    if (idx < 0) return;
    const cur = mod(Math.round(targetRef.current), n);
    if (idx !== cur) {
      let d = mod(idx - cur, n);
      if (d > n / 2) d -= n;
      targetRef.current = Math.round(targetRef.current) + d;
      kickSpring();
    }
  }, [activeStation?.id, n]);

  const scheduleTuneIfPlaying = (rawTarget: number) => {
    if (n === 0 || !isPlayingRef.current) return;
    const idx = mod(Math.round(rawTarget), n);
    const targetSt = visibleStations[idx];
    if (!targetSt || targetSt.id === activeStation?.id) return;
    if (zapDebounceRef.current !== null) {
      window.clearTimeout(zapDebounceRef.current);
    }
    zapDebounceRef.current = window.setTimeout(() => {
      zapDebounceRef.current = null;
      onPlayStation(targetSt);
    }, 220);
  };

  const stepWheel = (dir: number) => {
    if (menuOpen || n <= 1) return;
    targetRef.current = Math.round(targetRef.current) + dir;
    if (targetRef.current - posRef.current > 2.6) posRef.current = targetRef.current - 2.6;
    if (posRef.current - targetRef.current > 2.6) posRef.current = targetRef.current + 2.6;
    scheduleTuneIfPlaying(targetRef.current);
    kickSpring();
  };

  const moveToIndex = (tileIdx: number) => {
    if (menuOpen || n <= 1) return;
    const cur = mod(Math.round(targetRef.current), n);
    let d = mod(tileIdx - cur, n);
    if (d > n / 2) d -= n;
    if (d === 0) return;
    targetRef.current = Math.round(targetRef.current) + d;
    scheduleTuneIfPlaying(targetRef.current);
    kickSpring();
  };

  const handleLaunchStation = (st: RadioWheelStation) => {
    if (activeStation?.id === st.id && isPlaying) {
      onTogglePlay();
    } else {
      onPlayStation(st);
    }
  };

  useEffect(() => {
    if (menuOpen || n === 0) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepWheel(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepWheel(-1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const idx = mod(Math.round(targetRef.current), n);
        const st = visibleStations[idx];
        if (st) handleLaunchStation(st);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen, n, visibleStations, activeStation?.id, isPlaying]);

  // Compact bottom orb dimensions fitting cleanly between Home (left) and Menu (right)
  const orbSize = portrait ? 96 : Math.round(clamp(dockW * 0.145, 96, 122));
  const perCardPx = Math.round(orbSize * 0.86);
  const maxHalfSpan = dockW < 420 ? 2 : dockW < 760 ? 3 : 4;

  const handlePointerDown = (e: React.PointerEvent) => {
    if (menuOpen || n === 0) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    draggingRef.current = true;
    pointerIdRef.current = e.pointerId;
    dragMovedRef.current = false;
    downXRef.current = e.clientX;
    dragStartPosRef.current = posRef.current;
    velocitySamplesRef.current = [{ x: e.clientX, t: performance.now() }];
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (menuOpen || !draggingRef.current || pointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - downXRef.current;
    if (!dragMovedRef.current && Math.abs(dx) < 8) return;

    if (!dragMovedRef.current) {
      dragMovedRef.current = true;
      downXRef.current = e.clientX;
      dragStartPosRef.current = posRef.current;
      velRef.current = 0;
      velocitySamplesRef.current = [{ x: e.clientX, t: performance.now() }];
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    const now = performance.now();
    const samples = velocitySamplesRef.current;
    samples.push({ x: e.clientX, t: now });
    while (samples.length > 6 && now - samples[0].t > 120) samples.shift();

    const nextPos = dragStartPosRef.current - (e.clientX - downXRef.current) / perCardPx;
    posRef.current = nextPos;
    targetRef.current = Math.round(nextPos);
    velRef.current = 0;
    setRenderPos(nextPos);
    setRenderVel(0);
  };

  const finishDrag = (e?: React.PointerEvent) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e && pointerIdRef.current === e.pointerId) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    pointerIdRef.current = null;

    if (dragMovedRef.current) {
      suppressClickUntilRef.current = performance.now() + 200;
      const samples = velocitySamplesRef.current;
      let fv = 0;
      if (samples.length >= 2) {
        const first = samples[0];
        const last = samples[samples.length - 1];
        const dtSec = (last.t - first.t) / 1000;
        if (dtSec > 0.008) {
          fv = clamp(-((last.x - first.x) / dtSec) / perCardPx, -18, 18);
        }
      }
      const fly = Math.abs(fv) > 1.2 ? fv * 0.26 : 0;
      targetRef.current = Math.round(posRef.current + fly);
      velRef.current = fv;
      scheduleTuneIfPlaying(targetRef.current);
      kickSpring();
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (menuOpen || n <= 1) return;
    const now = performance.now();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (delta === 0) return;
    if (
      now - lastWheelAtRef.current > 180 ||
      (wheelAccumRef.current !== 0 && Math.sign(delta) !== Math.sign(wheelAccumRef.current))
    ) {
      wheelAccumRef.current = 0;
    }
    lastWheelAtRef.current = now;
    wheelAccumRef.current += delta;
    if (Math.abs(wheelAccumRef.current) >= 24) {
      const dir = wheelAccumRef.current > 0 ? 1 : -1;
      const steps = clamp(Math.floor(Math.abs(wheelAccumRef.current) / 24), 1, 5);
      wheelAccumRef.current = (Math.abs(wheelAccumRef.current) % 24) * dir;
      stepWheel(dir * steps);
    }
  };

  // Voice Search inside Radio Menu Drawer (speak -> auto-search & auto-select station!)
  const handleVoiceSearch = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      onToast?.('Voice search is not supported in this browser — type to search');
      return;
    }
    try {
      const rec = new SR();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setVoiceListening(true);
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript?.trim() || '';
        if (spoken) {
          onSearchChange(spoken);
          onToast?.(`Radio Search · "${spoken}"`);
          setMenuOpen(false);
        }
      };
      rec.onerror = () => setVoiceListening(false);
      rec.onend = () => setVoiceListening(false);
      rec.start();
    } catch {
      setVoiceListening(false);
    }
  };

  const activeRoundedIdx = n > 0 ? mod(Math.round(renderPos), n) : 0;
  const centeredStation = visibleStations[activeRoundedIdx] || activeStation || null;

  const visibleIndices = useMemo(() => {
    if (n === 0) return [] as number[];
    const totalW = maxHalfSpan * 2 + 1;
    if (n <= totalW) return Array.from({ length: n }, (_, i) => i);
    const seen = new Set<number>();
    const out: number[] = [];
    const base = Math.round(renderPos);
    for (let offset = -maxHalfSpan; offset <= maxHalfSpan; offset++) {
      const idx = mod(base + offset, n);
      if (!seen.has(idx)) {
        seen.add(idx);
        out.push(idx);
      }
    }
    return out;
  }, [n, maxHalfSpan, Math.round(renderPos)]);

  const activeCategoryLabel = favoritesOnly
    ? 'Favorites'
    : RADIO_CATEGORY_TABS.find((t) => t.id === selectedCategory)?.shortLabel || 'All';

  return (
    <div
      data-testid="stv-radio-hub"
      className={`relative w-full ${
        embedded ? 'h-[calc(100vh-130px)] min-h-[540px] rounded-[28px]' : 'h-full'
      } flex flex-col overflow-hidden text-white select-none`}
    >
      {/* TINY TRANSLUCENT MACBOOK-STYLE TOP-RIGHT CORNER WINDOW & BACK PILL */}
      {!embedded && (
        <MacWindowCornerControls
          onBack={onBackHome}
          backLabel={backLabel || 'Back to Home'}
          position="top-right"
          testId="radio-mac-corner-pill"
        />
      )}

      {/* UNOBSTRUCTED FULL-SCREEN COSMIC ROUND PULSE + HEADPHONE WINGS + SPECTRUM STAGE */}
      <CosmicRadioFullBackdrop
        isPlaying={isPlaying}
        isBuffering={isBuffering}
        preset={activePreset}
        theme={cosmicTheme}
        wingStyleIndex={wingStyleIndex}
        activeStation={activeStation || centeredStation}
        onCenterTogglePlay={() => {
          if (activeStation) onTogglePlay();
          else if (centeredStation) onPlayStation(centeredStation);
        }}
      />

      {/* OPEN VISUAL STAGE SPACER (lets the glowing headphone & round pulse shine unobstructed!) */}
      <div className="flex-1 min-h-0 pointer-events-none" />

      {/* BOTTOM DOCK ROW: [COMPACT 3D HORIZONTAL RADIO WHEEL] · [MENU ORB (RIGHT)] */}
      <div
        style={{
          paddingLeft: 'calc(env(safe-area-inset-left, 0px) + 12px)',
          paddingRight: 'calc(env(safe-area-inset-right, 0px) + 12px)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)',
        }}
        className="relative z-30 shrink-0 w-full flex items-end justify-between gap-2 sm:gap-3"
      >

        {/* CENTER (Between Home & Menu): Compact 3D Horizontal Radio Wheel with Station Info INSIDE Each Orb */}
        <div
          ref={wheelDockRef}
          data-testid="radio-wheel-stage"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onWheel={handleWheel}
          className="relative flex-1 min-w-0 h-[126px] sm:h-[144px] flex items-center justify-center overflow-hidden touch-pan-y cursor-grab active:cursor-grabbing"
        >
          {isLoading ? (
            <div className="crystal-orb px-4 py-2 rounded-full flex items-center gap-2 text-xs font-bold text-white">
              <Loader2 className="w-4 h-4 animate-spin text-amber-200" />
              <span>Tuning live radio…</span>
            </div>
          ) : n === 0 ? (
            <button
              type="button"
              onClick={() => {
                setFavoritesOnly(false);
                onSearchChange('');
                onSelectCategory('All');
              }}
              className="menu-coral-pill menu-coral-pill-active h-10 px-5 rounded-full text-xs font-black text-white cursor-pointer flex items-center gap-2"
            >
              <Radio className="w-4 h-4" />
              <span>No match · Show All Stations</span>
            </button>
          ) : (
            <div className="relative w-full h-full">
              {visibleIndices.map((i) => {
                const st = visibleStations[i];
                if (!st) return null;

                let u = i - renderPos;
                if (n > 1) u -= n * Math.round(u / n);
                const a = Math.abs(u);
                if (a > maxHalfSpan + 0.6) return null;

                const sign = u < 0 ? -1 : 1;
                const scale =
                  a <= 1
                    ? 1 - 0.16 * a
                    : Math.max(0.56, 0.84 - 0.1 * (a - 1));
                const stepX = orbSize * 0.92;
                const x =
                  sign *
                  (a <= 1
                    ? stepX * a
                    : stepX + (a - 1) * (orbSize * 0.64));
                const rotY =
                  a < 0.01 ? 0 : -sign * Math.min(48, 28 + (a - 1) * 9) + clamp(-renderVel * 1.4, -5, 5);
                const opacity = clamp(1 - Math.max(0, a - (maxHalfSpan - 0.4)) * 0.75, 0, 1);
                const zIndex = Math.round(120 - a * 18);
                const isCenter = i === activeRoundedIdx && a < 0.35;
                const isThisActive = activeStation?.id === st.id;
                const isThisPlaying = isThisActive && isPlaying;
                const isThisBuffering = isThisActive && isBuffering;

                return (
                  <button
                    key={st.id}
                    type="button"
                    data-wheel-slot={isCenter ? 'center' : 'flank'}
                    onClick={() => {
                      if (menuOpen || performance.now() < suppressClickUntilRef.current) return;
                      if (isCenter) {
                        handleLaunchStation(st);
                      } else {
                        moveToIndex(i);
                      }
                    }}
                    aria-label={
                      isCenter
                        ? isThisPlaying
                          ? `Pause ${st.name}`
                          : `Play ${st.name}`
                        : `Select ${st.name}`
                    }
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      width: orbSize,
                      height: orbSize,
                      marginLeft: -orbSize / 2,
                      marginTop: -orbSize / 2,
                      zIndex,
                      opacity,
                      transform:
                        a < 0.001
                          ? 'scale(1)'
                          : `translate3d(${x.toFixed(1)}px, ${Math.min(8, a * 2.5).toFixed(1)}px, 0px) perspective(560px) rotateY(${rotY.toFixed(1)}deg) scale(${scale.toFixed(3)})`,
                    }}
                    className="group rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-none will-change-transform"
                  >
                    <CompactRadioStationMedallion
                      station={st}
                      size={orbSize}
                      isCenter={isCenter}
                      isPlayingThis={isThisPlaying}
                      isBufferingThis={isThisBuffering}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Corner: Flagship Home-Style Glossy Menu Orb (Search + Categories + EQ inside!) */}
        <button
          type="button"
          data-testid="radio-corner-menu-btn"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen(true);
          }}
          aria-label="Open Radio Menu, Search & Categories"
          title="Radio Menu · Search, Voice, Categories, Favorites & EQ"
          className="crystal-orb relative w-12 h-12 sm:w-14 sm:h-14 rounded-full flex flex-col items-center justify-center gap-0.5 text-white hover:scale-105 active:scale-95 cursor-pointer transition-all shrink-0 mb-2 !overflow-visible"
        >
          <CrystalStarGlints variant="orb" accent="#fde047" orbSize={52} />
          <span className="relative z-10 flex items-center justify-center">
            <LuxuryMenuCommandIcon size={20} />
          </span>
          <span className="relative z-10 text-[8.5px] font-extrabold text-white/95 leading-none">
            Menu
          </span>
          {Boolean(searchQuery || favoritesOnly || selectedCategory !== 'All') && (
            <span
              aria-hidden="true"
              className="absolute top-1 right-1 z-20 w-2.5 h-2.5 rounded-full bg-amber-300 border border-white shadow-[0_0_8px_#fff]"
            />
          )}
        </button>
      </div>

      {/* GLOSSY CRYSTAL RADIO MENU DRAWER (SEARCH + VOICE + CATEGORIES + EQ + VOLUME + SYNC) */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Radio Menu"
          data-testid="radio-corner-menu-drawer"
          className="fixed inset-0 z-[80] flex justify-end bg-black/55 backdrop-blur-sm"
          onClick={() => setMenuOpen(false)}
          onWheel={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="menu-glass-shell crystal-scroll h-full w-full max-w-[360px] p-4 flex flex-col gap-4 overflow-y-auto overscroll-contain text-white"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-2.5 border-b border-white/15 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center shrink-0">
                  <LuxuryMenuCommandIcon size={18} />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-black tracking-wide truncate">Radio Menu</div>
                  <div className="text-[10.5px] font-semibold text-white/75 truncate">
                    {activeCategoryLabel} · {visibleStations.length} channels
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close radio menu"
                className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 0. Instant Radio Search + Voice Search Inside Menu (Auto-Filters & Shows Results) */}
            <div className="space-y-2">
              <div className="text-[11px] font-extrabold text-amber-200 uppercase tracking-wider">
                Search &amp; Voice Tune
              </div>
              <div className="flex items-center gap-2">
                <div className="crystal-3d-input rounded-full flex items-center gap-2 h-10 px-3.5 flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-amber-200 relative z-10 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search Radio, Bhakti, 90s, Punjabi, AIR…"
                    aria-label="Search radio channels"
                    className="relative z-10 flex-1 min-w-0 bg-transparent text-xs font-bold text-white placeholder:text-white/70 focus:outline-none select-text"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      aria-label="Clear radio search"
                      className="relative z-10 text-white/80 hover:text-white cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleVoiceSearch}
                  aria-label="Voice search radio"
                  title="Speak station name to search automatically"
                  className={`crystal-orb w-10 h-10 rounded-full flex items-center justify-center cursor-pointer shrink-0 active:scale-90 ${
                    voiceListening ? 'text-rose-300 animate-pulse' : 'text-amber-200'
                  }`}
                >
                  {voiceListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              </div>
              {searchQuery && visibleStations.length > 0 && (
                <div className="max-h-32 overflow-y-auto crystal-scroll space-y-1 pt-0.5">
                  {visibleStations.slice(0, 6).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        onPlayStation(st);
                        setMenuOpen(false);
                      }}
                      className="w-full rounded-xl px-3 py-1.5 bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-between gap-2 text-left text-xs font-bold cursor-pointer"
                    >
                      <span className="truncate">{st.name}</span>
                      <span className="text-[10px] text-amber-200 shrink-0">{st.language}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 1. Now Playing & Audio Console */}
            <div className="crystal-glass rounded-2xl p-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-white truncate">
                    {activeStation?.name || centeredStation?.name || 'Select a station'}
                  </div>
                  <div className="text-[10.5px] font-semibold text-white/75 truncate">
                    {(activeStation || centeredStation)?.frequency || 'FM'} ·{' '}
                    {(activeStation || centeredStation)?.language || 'Live Audio'}
                  </div>
                </div>
                {(activeStation || centeredStation) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = activeStation || centeredStation;
                      if (target) onToggleFavorite(target.id);
                    }}
                    aria-label="Toggle favorite station"
                    className={`crystal-orb w-9 h-9 rounded-full flex items-center justify-center cursor-pointer shrink-0 ${
                      favoriteIds.has((activeStation || centeredStation)!.id)
                        ? 'text-rose-400'
                        : 'text-white/85'
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        favoriteIds.has((activeStation || centeredStation)!.id)
                          ? 'fill-current'
                          : ''
                      }`}
                    />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onPrevStation}
                  aria-label="Previous station"
                  className="crystal-orb w-10 h-10 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90"
                >
                  <SkipBack className="w-4 h-4 fill-white" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeStation) onTogglePlay();
                    else if (centeredStation) onPlayStation(centeredStation);
                  }}
                  aria-label={isPlaying ? 'Pause radio' : 'Play radio'}
                  className="crystal-orb w-12 h-12 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90"
                >
                  {isBuffering ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-5 h-5 fill-white" />
                  ) : (
                    <Play className="w-5 h-5 ml-0.5 fill-white" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onNextStation}
                  aria-label="Next station"
                  className="crystal-orb w-10 h-10 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90"
                >
                  <SkipForward className="w-4 h-4 fill-white" />
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onChangeVolume(volume === 0 ? 85 : 0)}
                  aria-label="Toggle mute"
                  className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0"
                >
                  {volume === 0 ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                  ) : volume < 45 ? (
                    <Volume1 className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  aria-label="Radio volume"
                  className="flex-1 accent-amber-400 cursor-pointer"
                />
                <span className="text-[11px] font-mono font-extrabold tabular-nums text-white/90 w-9 text-right">
                  {volume}%
                </span>
              </div>
            </div>

            {/* 2. Categories & Favorites */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-amber-200 uppercase tracking-wider">
                  Categories
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFavoritesOnly((v) => !v);
                    setMenuOpen(false);
                  }}
                  className={`menu-coral-pill h-7 px-3 rounded-full flex items-center gap-1.5 text-[10.5px] font-black cursor-pointer ${
                    favoritesOnly ? 'menu-coral-pill-active text-white' : 'text-white/90'
                  }`}
                >
                  <Heart className={`w-3 h-3 ${favoritesOnly ? 'fill-white' : ''}`} />
                  <span>Favorites ({favoriteIds.size})</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {RADIO_CATEGORY_TABS.map((cat) => {
                  const active = !favoritesOnly && selectedCategory === cat.id;
                  const count = categoryCounts?.[cat.id];
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      data-testid={`radio-menu-cat-${cat.id}`}
                      onClick={() => {
                        setFavoritesOnly(false);
                        onSelectCategory(cat.id);
                        onSelectSubFilter?.('All');
                        setMenuOpen(false);
                        onToast?.(`Radio · ${cat.label}`);
                      }}
                      className={`menu-coral-pill rounded-full px-3 py-2 flex items-center justify-between gap-1.5 text-left text-[11px] font-black cursor-pointer ${
                        active ? 'menu-coral-pill-active text-white' : 'text-white/90'
                      }`}
                    >
                      <span className="truncate">{cat.shortLabel}</span>
                      <span className="flex items-center gap-1 shrink-0 text-[10px] opacity-85 tabular-nums">
                        {typeof count === 'number' ? count : null}
                        {active && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {subFilters.length > 1 && onSelectSubFilter && (
                <div className="pt-2 space-y-1.5">
                  <div className="text-[10.5px] font-extrabold text-cyan-200 uppercase tracking-wider">
                    Sub-Categories
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {subFilters.map((sub) => {
                      const active = selectedSubFilter === sub;
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => {
                            setFavoritesOnly(false);
                            onSelectSubFilter(sub);
                            setMenuOpen(false);
                          }}
                          className={`menu-coral-pill h-8 px-3 rounded-full text-[11px] font-black cursor-pointer ${
                            active ? 'menu-coral-pill-active text-white' : 'text-white/90'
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

            {/* 3. Acoustic Sound Modes (EQ) */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-200 uppercase tracking-wider">
                <Sliders className="w-3.5 h-3.5" />
                <span>Audio Equalizer</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ACOUSTIC_PRESETS.map((p) => {
                  const active = eqPresetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onSelectEqPreset(p.id);
                        setWingStyleIndex((prev) => (prev + 1) % FULL_WING_STYLES.length);
                      }}
                      className={`menu-coral-pill h-8 px-3 rounded-full text-[11px] font-black cursor-pointer ${
                        active ? 'menu-coral-pill-active text-white' : 'text-white/90'
                      }`}
                    >
                      {p.label.split(' ')[0]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Cosmic Headphone Stage Controls */}
            <div className="crystal-glass rounded-2xl p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-200 uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Cosmic Headphone Stage</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setThemeIndex((prev) => (prev + 1) % COSMIC_THEMES.length)}
                  className="menu-coral-pill h-8 px-3 rounded-full text-[11px] font-black text-white/95 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Disc3 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{cosmicTheme.name.split(' ')[0]}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setWingStyleIndex((prev) => (prev + 1) % FULL_WING_STYLES.length)
                  }
                  className="menu-coral-pill h-8 px-3 rounded-full text-[11px] font-black text-white/95 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Headphones className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {FULL_WING_STYLES[wingStyleIndex % FULL_WING_STYLES.length].name.split(' ')[0]}
                  </span>
                </button>
              </div>
            </div>

            {/* 5. GitHub Audio Sync & Custom M3U */}
            {(onSyncGithubM3u || onImportCustomM3u) && (
              <div className="crystal-glass rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-white/90 uppercase tracking-wider">
                    GitHub Audio Sync
                  </span>
                  {onSyncGithubM3u && (
                    <button
                      type="button"
                      onClick={onSyncGithubM3u}
                      disabled={isSyncingGithub}
                      className="menu-coral-pill h-7 px-3 rounded-full text-[10.5px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3 h-3 ${isSyncingGithub ? 'animate-spin' : ''}`} />
                      <span>{isSyncingGithub ? 'Syncing…' : 'Sync Live'}</span>
                    </button>
                  )}
                </div>
                {onImportCustomM3u && (
                  <div className="flex items-center gap-1.5">
                    <div className="crystal-3d-input rounded-full flex items-center flex-1 min-w-0 h-9 px-3">
                      <input
                        type="text"
                        value={customM3uInput}
                        onChange={(e) => setCustomM3uInput(e.target.value)}
                        placeholder="Paste .m3u / .m3u8 URL…"
                        className="relative z-10 flex-1 min-w-0 bg-transparent text-[11px] font-bold text-white placeholder:text-white/70 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!customM3uInput.trim()) return;
                        const added = await onImportCustomM3u(customM3uInput);
                        if (added > 0) setCustomM3uInput('');
                      }}
                      className="menu-coral-pill menu-coral-pill-active h-9 px-3.5 rounded-full text-[11px] font-black cursor-pointer shrink-0"
                    >
                      Add
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 6. Footer Navigation (Back · Home · Settings) */}
            {(onBackHome || onOpenSettings) && (
              <div className="mt-auto grid grid-cols-3 gap-2 pt-2 border-t border-white/15">
                {onBackHome && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onBackHome();
                      }}
                      className="menu-blue-pill rounded-full px-2.5 py-2.5 flex items-center justify-center gap-1 text-xs font-black text-white cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 text-cyan-200" />
                      <span>Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onBackHome();
                      }}
                      className="menu-coral-pill menu-coral-pill-active rounded-full px-2.5 py-2.5 flex items-center justify-center gap-1 text-xs font-black text-white cursor-pointer"
                    >
                      <Home className="w-3.5 h-3.5 text-amber-200" />
                      <span>{backLabel || 'Home'}</span>
                    </button>
                  </>
                )}
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenSettings();
                    }}
                    className="menu-teal-pill rounded-full px-2.5 py-2.5 flex items-center justify-center gap-1 text-xs font-black text-white cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-emerald-200" />
                    <span>Settings</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
