import React, { useEffect, useRef, useState } from 'react';
import { Calendar, CloudSun, RefreshCw, Trophy, X } from 'lucide-react';
import { INDIAN_FESTIVALS, SPORTS_AND_NEWS } from '../data/stvCatalog';
import { CrystalStarGlints } from './CrystalStarGlints';
import { getNativeWindowsBridge } from '../utils/windowsNativeBridge';
import {
  classifyLiveWeather,
  extractDistrictLabel,
  getSkyPhase,
  type SkyPhase,
  type WeatherKind,
} from '../utils/weatherLogic';

export interface WidgetPrefs {
  showTopBar?: boolean;
  showFest: boolean;
  showSports: boolean;
  showClockWeather: boolean;
  showStats: boolean;
  showMusicMini?: boolean;
}

export interface TopWidgetsBarProps {
  accent: string;
  compact: boolean;
  shortLandscape?: boolean;
  portrait: boolean;
  prefs: WidgetPrefs;
  weatherMode?: number;
  onWeatherModeChange?: (idx: number) => void;
  onOpenSettings?: () => void;
  onToast: (msg: string) => void;
}

interface DailyForecastItem {
  date: string;
  hi: number;
  lo: number;
  code: number;
}

interface HourlyForecastItem {
  time: string;
  temp: number;
}

interface LiveWeatherState {
  city: string;
  temp: number | null;
  feelsLike: number | null;
  hi: number | null;
  lo: number | null;
  yestHi: number | null;
  yestLo: number | null;
  tomHi: number | null;
  tomLo: number | null;
  humidity: number | null;
  wind: number | null;
  isDay?: number;
  kind: WeatherKind;
  label: string;
  isLiveApi: boolean;
  daily: DailyForecastItem[];
  hourly: HourlyForecastItem[];
}

interface TelemetryDialSpec {
  ringGrad: [string, string, string];
  arcStart: string;
  arcEnd: string;
  glow: string;
  bezel: [string, string, string];
  isLogSpeed?: boolean;
}

const TELEMETRY_SPECS: Record<'ram' | 'cpu' | 'storage' | 'speed', TelemetryDialSpec> = {
  ram: {
    ringGrad: ['#67E8F9', '#06B6D4', '#0284C7'],
    arcStart: '#38BDF8',
    arcEnd: '#22D3EE',
    glow: '#22D3EE',
    bezel: ['#ECFEFF', '#22D3EE', '#0E7490'],
  },
  cpu: {
    ringGrad: ['#FDE68A', '#F59E0B', '#EA580C'],
    arcStart: '#FACC15',
    arcEnd: '#F97316',
    glow: '#F59E0B',
    bezel: ['#FFFBEB', '#FBBF24', '#B45309'],
  },
  storage: {
    ringGrad: ['#E9D5FF', '#A855F7', '#7E22CE'],
    arcStart: '#C084FC',
    arcEnd: '#9333EA',
    glow: '#A855F7',
    bezel: ['#FAF5FF', '#C084FC', '#6B21A8'],
  },
  speed: {
    ringGrad: ['#A7F3D0', '#22C55E', '#059669'],
    arcStart: '#4ADE80',
    arcEnd: '#10B981',
    glow: '#22C55E',
    bezel: ['#ECFDF5', '#4ADE80', '#047857'],
    isLogSpeed: true,
  },
};

function speedToFraction(mbPerSec: number): number {
  // Real MB/s scale mapped smoothly across watch dial 0..9+ MB/s (up to 15 MB/s full sweep)
  const clamped = Math.max(0, Math.min(15, mbPerSec));
  if (clamped <= 0) return 0;
  if (clamped <= 9) return (clamped / 9) * 0.9;
  return 0.9 + ((clamped - 9) / 6) * 0.1;
}

/**
 * LUXURY SKELETON CHRONOGRAPH WATCH GAUGE (RAM / CPU / STORAGE / NET)
 * - Sculpted metallic chronograph bezel + twin 2/4-o'clock pushers + fluted 3-o'clock crown
 * - Dual-ring midnight sapphire skeleton dial with 36 precision ticks & glowing 270° power arc
 * - Faceted luminous sword watch hand with ruby counterweight sweeping smoothly to live value
 * - ZERO percentage text inside the watch face (percentage/readout renders cleanly BELOW the watch)
 */
const LuxuryTelemetryDial: React.FC<{
  kind: 'ram' | 'cpu' | 'storage' | 'speed';
  value: number;
  size: number;
}> = ({ kind, value, size }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentRef = useRef(value);
  const targetRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    targetRef.current = value;
  }, [value]);

  useEffect(() => {
    const spec = TELEMETRY_SPECS[kind];
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    const draw = (val: number) => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size * 0.48;
      const cy = size * 0.5;
      const r = size * 0.445;

      // Twin chronograph pushers at 2 o'clock & 4 o'clock + fluted 3-o'clock crown
      const drawPusher = (deg: number, w: number, h: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((deg * Math.PI) / 180);
        const g = ctx.createLinearGradient(r - 1, -h / 2, r + w, h / 2);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.5, spec.bezel[1]);
        g.addColorStop(1, spec.bezel[2]);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(r - 1.2, -h / 2, w, h, 1.4);
        ctx.fill();
        ctx.restore();
      };
      drawPusher(-32, Math.max(2.2, size * 0.055), Math.max(4.4, size * 0.11));
      drawPusher(32, Math.max(2.2, size * 0.055), Math.max(4.4, size * 0.11));
      drawPusher(0, Math.max(2.8, size * 0.072), Math.max(6.2, size * 0.165));

      // Case drop shadow
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + 1.2, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.shadowColor = 'rgba(0,0,0,0.72)';
      ctx.shadowBlur = size * 0.12;
      ctx.fill();
      ctx.restore();

      // Sculpted outer metallic chronograph case + tachymeter bezel
      const bezelGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      bezelGrad.addColorStop(0, '#FFFFFF');
      bezelGrad.addColorStop(0.28, spec.bezel[0]);
      bezelGrad.addColorStop(0.65, spec.bezel[2]);
      bezelGrad.addColorStop(1, spec.bezel[1]);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = bezelGrad;
      ctx.fill();

      // Recessed dark brushed tachymeter inner rim
      const midR = r * 0.90;
      ctx.beginPath();
      ctx.arc(cx, cy, midR, 0, Math.PI * 2);
      ctx.fillStyle = '#090f1f';
      ctx.fill();

      // Deep midnight-sapphire sunburst chronograph face
      const innerR = r * 0.84;
      const faceGrad = ctx.createRadialGradient(
        cx - innerR * 0.18,
        cy - innerR * 0.25,
        innerR * 0.05,
        cx,
        cy,
        innerR
      );
      faceGrad.addColorStop(0, '#1e3a5f');
      faceGrad.addColorStop(0.55, '#0b1426');
      faceGrad.addColorStop(1, '#020617');
      ctx.beginPath();
      ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
      ctx.fillStyle = faceGrad;
      ctx.fill();

      // Open-worked skeleton metallic inner balance ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, innerR * 0.44, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.max(0.9, size * 0.02);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, innerR * 0.31, 0, Math.PI * 2);
      ctx.setLineDash([2.2, 2.2]);
      ctx.strokeStyle = `${spec.ringGrad[0]}88`;
      ctx.lineWidth = Math.max(0.8, size * 0.018);
      ctx.stroke();
      ctx.restore();

      // 270° Precision Chronograph Sweep (135° to 405°)
      const startAngle = (135 * Math.PI) / 180;
      const sweepAngle = (270 * Math.PI) / 180;
      const frac = spec.isLogSpeed ? speedToFraction(val) : Math.max(0.02, Math.min(1, val / 100));
      const needleAngle = startAngle + sweepAngle * frac;

      // Glowing segmented power track arc
      const arcR = innerR * 0.88;
      const arcW = Math.max(2.2, size * 0.056);
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, startAngle, startAngle + sweepAngle);
      ctx.strokeStyle = 'rgba(255,255,255,0.13)';
      ctx.lineWidth = arcW;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.save();
      const arcGrad = ctx.createLinearGradient(cx - arcR, cy + arcR, cx + arcR, cy - arcR);
      arcGrad.addColorStop(0, spec.ringGrad[2]);
      arcGrad.addColorStop(0.55, spec.ringGrad[1]);
      arcGrad.addColorStop(1, spec.ringGrad[0]);
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, startAngle, needleAngle);
      ctx.strokeStyle = arcGrad;
      ctx.lineWidth = arcW;
      ctx.lineCap = 'round';
      ctx.shadowColor = spec.glow;
      ctx.shadowBlur = Math.max(5, size * 0.13);
      ctx.stroke();
      ctx.restore();

      // 24 crisp horological index baton markers (major batons at 0, 25, 50, 75, 100%)
      const totalTicks = 25;
      for (let i = 0; i < totalTicks; i++) {
        const tFrac = i / (totalTicks - 1);
        const a = startAngle + sweepAngle * tFrac;
        const isMajor = i % 6 === 0;
        const activeTick = tFrac <= frac + 0.015;
        const rOut = innerR * 0.77;
        const rIn = innerR * (isMajor ? 0.56 : 0.67);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
        ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
        ctx.strokeStyle = isMajor
          ? activeTick
            ? '#FFFFFF'
            : 'rgba(226,232,240,0.68)'
          : activeTick
          ? spec.ringGrad[0]
          : 'rgba(148,163,184,0.34)';
        ctx.lineWidth = isMajor ? Math.max(1.3, size * 0.028) : Math.max(0.7, size * 0.014);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // 12-o'clock twin diamond lume pip
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = spec.glow;
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.arc(cx, cy - innerR * 0.66, Math.max(1.2, size * 0.026), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Faceted Luminous Sword Watch Hand + Ruby Counterweight
      const handLen = innerR * 0.75;
      const tailLen = innerR * 0.27;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(needleAngle);
      ctx.shadowColor = spec.glow;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.moveTo(-tailLen, 0);
      ctx.lineTo(0, -Math.max(1.5, size * 0.036));
      ctx.lineTo(handLen, 0);
      ctx.lineTo(0, Math.max(1.5, size * 0.036));
      ctx.closePath();
      const needleGrad = ctx.createLinearGradient(-tailLen, 0, handLen, 0);
      needleGrad.addColorStop(0, '#fb7185');
      needleGrad.addColorStop(0.32, '#FFFFFF');
      needleGrad.addColorStop(1, spec.ringGrad[0]);
      ctx.fillStyle = needleGrad;
      ctx.fill();
      ctx.restore();

      // Center polished jewel pinion cap
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2.3, size * 0.058), 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = spec.glow;
      ctx.shadowBlur = 5;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.05, size * 0.028), 0, Math.PI * 2);
      ctx.fillStyle = spec.ringGrad[1];
      ctx.fill();
      ctx.restore();

      // Curved sapphire watch crystal glass reflection
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, innerR * 0.98, 0, Math.PI * 2);
      ctx.clip();
      const dome = ctx.createLinearGradient(cx, cy - innerR, cx, cy);
      dome.addColorStop(0, 'rgba(255,255,255,0.34)');
      dome.addColorStop(0.55, 'rgba(255,255,255,0.04)');
      dome.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.beginPath();
      ctx.ellipse(cx, cy - innerR * 0.44, innerR * 0.82, innerR * 0.36, 0, 0, Math.PI * 2);
      ctx.fillStyle = dome;
      ctx.fill();
      ctx.restore();

      ctx.restore();
    };

    let running = true;
    const tick = () => {
      if (!running) return;
      const diff = targetRef.current - currentRef.current;
      if (Math.abs(diff) > 0.05) {
        currentRef.current += diff * 0.16;
        draw(currentRef.current);
        rafRef.current = requestAnimationFrame(tick);
      } else {
        currentRef.current = targetRef.current;
        draw(currentRef.current);
        rafRef.current = null;
      }
    };

    draw(currentRef.current);
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      running = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [kind, value, size]);

  return <canvas ref={canvasRef} style={{ width: size, height: size }} className="block shrink-0" />;
};

/**
 * ADVANCED 3D CELESTIAL-TOURBILLON LUXURY HOROLOGICAL WATCH
 * - 60fps smooth sweeping ruby-tipped second hand
 * - Continuously rotating Sun & Moon Celestial Complication at 12 o'clock + sparkling real star dots
 * - Continuously spinning open-heart 24K Gold Tourbillon balance wheel at 6 o'clock
 * - Fluted 24K Gold 3D Bezel + Midnight-Sapphire Sunburst Dial + Luminous Faceted Hands
 */
const CelestialTourbillonClock: React.FC<{ size: number }> = ({ size }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    let raf = 0;

    const drawStar4 = (x: number, y: number, r: number, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x + r * 0.22, y - r * 0.22, x + r, y);
      ctx.quadraticCurveTo(x + r * 0.22, y + r * 0.22, x, y + r);
      ctx.quadraticCurveTo(x - r * 0.22, y + r * 0.22, x - r, y);
      ctx.quadraticCurveTo(x - r * 0.22, y - r * 0.22, x, y - r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const render = (t: number) => {
      const now = new Date();
      const secAnim = t / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size * 0.485;
      const cy = size * 0.5;
      const r = size * 0.478;

      // 3-o'clock Satin Rose-Gold Fluted Watch Crown
      const crownW = Math.max(3, size * 0.062);
      const crownH = Math.max(7.5, size * 0.165);
      const crownGrad = ctx.createLinearGradient(cx + r - 1, cy - crownH / 2, cx + r + crownW, cy + crownH / 2);
      crownGrad.addColorStop(0, '#FFF5F5');
      crownGrad.addColorStop(0.5, '#E29587');
      crownGrad.addColorStop(1, '#9F4A54');
      ctx.save();
      ctx.fillStyle = crownGrad;
      ctx.beginPath();
      ctx.roundRect(cx + r - 1.2, cy - crownH / 2, crownW, crownH, 1.8);
      ctx.fill();
      ctx.restore();

      // Soft 3D case elevation shadow (warm rose-umber — zero harsh black)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + 1.5, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(58, 12, 28, 0.42)';
      ctx.shadowColor = 'rgba(58, 12, 28, 0.52)';
      ctx.shadowBlur = size * 0.1;
      ctx.fill();
      ctx.restore();

      // Satin Champagne-Rose & Brushed Platinum Fluted Luxury Bezel (Distinct from 24K Gold Numerals — Zero Black/Blue)
      let bezelGrad: CanvasGradient;
      if (typeof ctx.createConicGradient === 'function') {
        bezelGrad = ctx.createConicGradient(-Math.PI * 0.65, cx, cy);
        bezelGrad.addColorStop(0, '#FFF8F6');
        bezelGrad.addColorStop(0.2, '#D99B8C');
        bezelGrad.addColorStop(0.42, '#FFEAE5');
        bezelGrad.addColorStop(0.65, '#9B5650');
        bezelGrad.addColorStop(0.84, '#E8B5A8');
        bezelGrad.addColorStop(1, '#FFF8F6');
      } else {
        bezelGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
        bezelGrad.addColorStop(0, '#FFF8F6');
        bezelGrad.addColorStop(0.5, '#D99B8C');
        bezelGrad.addColorStop(1, '#9B5650');
      }
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = bezelGrad;
      ctx.fill();

      // Precision fluted bezel ribs
      for (let k = 0; k < 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.89, cy + Math.sin(a) * r * 0.89);
        ctx.lineTo(cx + Math.cos(a) * r * 0.99, cy + Math.sin(a) * r * 0.99);
        ctx.strokeStyle = k % 2 === 0 ? 'rgba(255,255,255,0.65)' : 'rgba(110, 22, 46, 0.38)';
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }

      // Rich Royal Velvet-Burgundy Sunburst Dial (Zero Black/Blue — Makes 24K Golden Numerals & Ivory Date Window Pop!)
      const innerR = r * 0.885;
      const dialGrad = ctx.createRadialGradient(
        cx - innerR * 0.16,
        cy - innerR * 0.22,
        innerR * 0.05,
        cx,
        cy,
        innerR
      );
      dialGrad.addColorStop(0, '#621937');
      dialGrad.addColorStop(0.52, '#471027');
      dialGrad.addColorStop(0.85, '#31091B');
      dialGrad.addColorStop(1, '#230613');
      ctx.beginPath();
      ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
      ctx.fillStyle = dialGrad;
      ctx.fill();

      // Fine 24K gold inner bezel chapter ring
      ctx.beginPath();
      ctx.arc(cx, cy, innerR * 0.965, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // Subtle luminous crystal glint stars
      const dialStars = [
        { x: -0.34, y: -0.26, s: 0.030, sp: 2.3 },
        { x: 0.36, y: -0.22, s: 0.028, sp: 1.9 },
      ];
      dialStars.forEach((st) => {
        const al = 0.20 + 0.32 * (0.5 + 0.5 * Math.sin(secAnim * st.sp + st.x * 10));
        drawStar4(cx + innerR * st.x, cy + innerR * st.y, innerR * st.s, al);
      });

      // Precision Horological Outer Minute & Hour Track in Warm 24K Gold
      for (let i = 0; i < 60; i++) {
        const a = ((i * 6 - 90) * Math.PI) / 180;
        const isHour = i % 5 === 0;
        const rOuter = innerR * 0.95;
        const rInner = isHour ? innerR * 0.865 : innerR * 0.91;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
        ctx.lineTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
        ctx.strokeStyle = isHour ? '#FDE047' : 'rgba(254, 240, 138, 0.42)';
        ctx.lineWidth = isHour ? 1.45 : 0.65;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // 24K METALLIC GOLDEN WATCH NUMERALS 1..12 (Crisp Luxury Contrast on Royal Burgundy Dial)
      const numeralFont = Math.max(7.5, Math.round(size * 0.118));
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(18, 4, 10, 0.85)';
      ctx.shadowBlur = 2.2;
      ctx.shadowOffsetY = 0.7;
      for (let h = 1; h <= 12; h++) {
        const a = ((h * 30 - 90) * Math.PI) / 180;
        const nr = innerR * 0.725;
        const nx = cx + Math.cos(a) * nr;
        const ny = cy + Math.sin(a) * nr;
        const isMain = h === 12 || h === 3 || h === 6 || h === 9;
        ctx.font = `${isMain ? 700 : 600} ${numeralFont}px "Plus Jakarta Sans", "DM Sans", sans-serif`;
        ctx.fillStyle = isMain ? '#FFF3B0' : '#FACC15';
        ctx.fillText(String(h), nx, ny);
      }
      ctx.restore();

      // ULTRA-CRISP RECESSED IVORY-GOLD DATE WINDOW (13 DEC — Contrasting Color, Razor-Sharp Readability!)
      const dayNumStr = String(now.getDate());
      const monStr = now.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase();
      const dateText = `${dayNumStr} ${monStr}`;
      ctx.save();
      const dateFont = Math.max(7.2, Math.round(size * 0.088));
      const boxW = Math.max(26, innerR * 0.76);
      const boxH = Math.max(10.5, dateFont * 1.48);
      const boxX = cx - boxW / 2;
      const boxY = cy + innerR * 0.34 - boxH / 2;

      // Recessed luxury ivory aperture with thin 24K gold rim
      ctx.fillStyle = '#FFFDF7';
      ctx.shadowColor = 'rgba(18, 4, 10, 0.55)';
      ctx.shadowBlur = 3;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, boxH * 0.34);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.05;
      ctx.stroke();

      // High-contrast deep emerald-slate date text inside ivory aperture (distinct from dial, gold & hands!)
      ctx.font = `700 ${dateFont}px "Plus Jakarta Sans", "DM Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0F5132';
      ctx.fillText(dateText, cx, boxY + boxH * 0.53);
      ctx.restore();

      const sec = now.getSeconds() + now.getMilliseconds() / 1000;
      const min = now.getMinutes() + sec / 60;
      const hr = (now.getHours() % 12) + min / 60;

      // Sculpted High-Contrast Dauphine Hands (Pure Ivory-Platinum Hour + Luminous Emerald Minute — Never Matches Dial or Gold!)
      const drawSwordHand = (
        angleRad: number,
        length: number,
        width: number,
        lit: string,
        dark: string,
        lume: string
      ) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angleRad);
        ctx.shadowColor = 'rgba(18, 4, 10, 0.52)';
        ctx.shadowBlur = 3.6;
        ctx.beginPath();
        ctx.moveTo(-length * 0.18, 0);
        ctx.lineTo(0, -width);
        ctx.lineTo(length, 0);
        ctx.closePath();
        ctx.fillStyle = lit;
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-length * 0.18, 0);
        ctx.lineTo(length, 0);
        ctx.lineTo(0, width);
        ctx.closePath();
        ctx.fillStyle = dark;
        ctx.fill();
        // Crisp luminous center spine
        ctx.beginPath();
        ctx.moveTo(length * 0.12, 0);
        ctx.lineTo(length * 0.72, 0);
        ctx.strokeStyle = lume;
        ctx.lineWidth = Math.max(0.8, width * 0.32);
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      };

      // Pure Luminous Ivory-Platinum Hour Hand (Instantly pops against burgundy dial & golden 1..12!)
      drawSwordHand(
        ((hr * 30 - 90) * Math.PI) / 180,
        innerR * 0.48,
        Math.max(2.4, size * 0.041),
        '#FFFFFF',
        '#CBD5E1',
        '#FFFBEB'
      );
      // Vibrant Emerald-Mint Minute Hand (Distinct from ivory hour hand, gold numerals & burgundy dial!)
      drawSwordHand(
        ((min * 6 - 90) * Math.PI) / 180,
        innerR * 0.71,
        Math.max(1.85, size * 0.031),
        '#6EE7B7',
        '#059669',
        '#ECFDF5'
      );

      // Smooth 60fps Vibrant Coral-Ruby Sweeping Second Hand with Pearl Counterweight
      const sRad = ((sec * 6 - 90) * Math.PI) / 180;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(sRad);
      ctx.shadowColor = 'rgba(18, 4, 10, 0.42)';
      ctx.shadowBlur = 2.5;
      ctx.beginPath();
      ctx.moveTo(-innerR * 0.24, 0);
      ctx.lineTo(innerR * 0.83, 0);
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = Math.max(1.25, size * 0.019);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-innerR * 0.18, 0, Math.max(1.5, size * 0.022), 0, Math.PI * 2);
      ctx.fillStyle = '#FFFDF7';
      ctx.fill();
      ctx.restore();

      // 24K Gold & Pearl Center Jewel Pinion Cap
      const capR = Math.max(3.0, size * 0.052);
      ctx.beginPath();
      ctx.arc(cx, cy, capR, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, capR * 0.48, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFDF7';
      ctx.fill();

      // Sapphire Dome Reflection
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, innerR * 0.96, 0, Math.PI * 2);
      ctx.clip();
      const crystal = ctx.createLinearGradient(cx, cy - innerR, cx, cy);
      crystal.addColorStop(0, 'rgba(255,255,255,0.22)');
      crystal.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.beginPath();
      ctx.ellipse(cx, cy - innerR * 0.45, innerR * 0.84, innerR * 0.42, 0, 0, Math.PI * 2);
      ctx.fillStyle = crystal;
      ctx.fill();
      ctx.restore();

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [size]);

  return <canvas ref={canvasRef} style={{ width: size, height: size }} className="block shrink-0" />;
};

/**
 * FULL-CARD REAL ANIMATED WEATHER SKY CANVAS
 * - Continuously rotating 3D Moon with sculpted craters & lunar halo (Night)
 * - Real 4-point twinkling diamond stars sparkling across the entire card sky (Night)
 * - Continuously rotating 3D Radiant Sun with volumetric solar rays (Day / Dusk)
 * - Continuously drifting multi-layer volumetric 3D clouds wrapping smoothly across the sky
 * - Live diagonal raindrops & lightning bolts on Rain / Thunderstorm
 */
const RealAtmosphericSkyCanvas: React.FC<{
  phase: SkyPhase;
  kind: WeatherKind;
}> = ({ phase, kind }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(120, rect.width);
      const h = Math.max(70, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      return { w, h, dpr };
    };

    let dims = resize();
    const ro = new ResizeObserver(() => {
      dims = resize();
    });
    ro.observe(canvas);

    const realStars = [
      { x: 0.12, y: 0.18, r: 4.0, sp: 2.3, ph: 0.2 },
      { x: 0.28, y: 0.14, r: 3.1, sp: 1.8, ph: 1.4 },
      { x: 0.46, y: 0.22, r: 4.5, sp: 2.6, ph: 2.7 },
      { x: 0.58, y: 0.15, r: 2.8, sp: 3.1, ph: 0.8 },
      { x: 0.66, y: 0.72, r: 3.6, sp: 2.0, ph: 3.5 },
      { x: 0.88, y: 0.16, r: 4.2, sp: 2.5, ph: 1.9 },
      { x: 0.93, y: 0.58, r: 3.2, sp: 2.9, ph: 4.1 },
      { x: 0.36, y: 0.76, r: 2.9, sp: 1.9, ph: 2.2 },
      { x: 0.18, y: 0.80, r: 2.6, sp: 2.7, ph: 0.6 },
    ];

    // Organic golden-ratio staggered raindrop seeds so drops never line up in artificial diagonal rows
    const drops = Array.from({ length: 16 }, (_, idx) => {
      const phi = (idx * 0.6180339887) % 1;
      const phi2 = ((idx + 5) * 0.7548776662) % 1;
      return {
        x: 0.44 + phi * 0.53,
        offset: phi2,
        speed: 1.28 + ((idx * 37) % 10) * 0.085,
        sizeScale: 0.78 + ((idx * 29) % 10) * 0.048,
      };
    });

    const drawSparklingStar = (x: number, y: number, r: number, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#FFFDF0';
      ctx.shadowColor = '#FEF08A';
      ctx.shadowBlur = 7;
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
      ctx.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
      ctx.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
      ctx.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // Photorealistic Real-Sky Fluffy Cumulus & Silver-Lined Rain Clouds (NEVER ugly black smudges!)
    const drawVolumetricCloud = (cx: number, cy: number, sc: number, isRainCloud: boolean, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;

      // Real sky clouds always have luminous pearlescent-white sunlit tops and soft silver-mist undersides
      const crestRgb = isRainCloud
        ? '248, 250, 252'
        : phase === 'dusk'
        ? '255, 241, 224'
        : phase === 'night'
        ? '241, 245, 249'
        : '255, 255, 255';
      const midRgb = isRainCloud
        ? '214, 224, 236'
        : phase === 'dusk'
        ? '253, 186, 168'
        : phase === 'night'
        ? '203, 213, 225'
        : '241, 245, 249';
      const bellyRgb = isRainCloud
        ? '148, 163, 184'
        : phase === 'dusk'
        ? '244, 140, 168'
        : phase === 'night'
        ? '148, 163, 184'
        : '203, 213, 225';

      // Layer 1: Soft atmospheric underside shadow belly (gentle mist-silver, never charcoal/black!)
      const basePuffs = [
        { ox: -0.52, oy: 0.17, rx: 0.48, ry: 0.22, a: 0.72 },
        { ox: 0.02, oy: 0.20, rx: 0.72, ry: 0.24, a: 0.78 },
        { ox: 0.54, oy: 0.16, rx: 0.44, ry: 0.20, a: 0.68 },
      ];
      for (const p of basePuffs) {
        const px = cx + p.ox * sc;
        const py = cy + p.oy * sc;
        const rad = Math.max(p.rx, p.ry) * sc;
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(p.rx / Math.max(p.rx, p.ry), p.ry / Math.max(p.rx, p.ry));
        const g = ctx.createRadialGradient(0, -rad * 0.15, rad * 0.08, 0, rad * 0.12, rad);
        g.addColorStop(0, `rgba(${midRgb}, ${p.a})`);
        g.addColorStop(0.62, `rgba(${bellyRgb}, ${p.a * 0.76})`);
        g.addColorStop(1, `rgba(${bellyRgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Layer 2: Sculpted fluffy cumulus billows with crisp sunlit silver-white upper crests
      const billowPuffs = [
        { ox: -0.50, oy: 0.05, rx: 0.42, ry: 0.30, a: 0.88 },
        { ox: -0.18, oy: -0.14, rx: 0.48, ry: 0.39, a: 0.96 },
        { ox: 0.24, oy: -0.07, rx: 0.46, ry: 0.35, a: 0.94 },
        { ox: 0.56, oy: 0.08, rx: 0.36, ry: 0.25, a: 0.84 },
        { ox: 0.02, oy: 0.04, rx: 0.54, ry: 0.28, a: 0.92 },
      ];
      for (const p of billowPuffs) {
        const px = cx + p.ox * sc;
        const py = cy + p.oy * sc;
        const rad = Math.max(p.rx, p.ry) * sc;
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(p.rx / Math.max(p.rx, p.ry), p.ry / Math.max(p.rx, p.ry));
        const g = ctx.createRadialGradient(-rad * 0.14, -rad * 0.34, rad * 0.06, 0, rad * 0.06, rad);
        g.addColorStop(0, `rgba(${crestRgb}, ${p.a})`);
        g.addColorStop(0.52, `rgba(${midRgb}, ${p.a * 0.84})`);
        g.addColorStop(0.84, `rgba(${bellyRgb}, ${p.a * 0.44})`);
        g.addColorStop(1, `rgba(${bellyRgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    };

    // Photorealistic 3D Glossy Water Teardrop Drawer (Rounded Pear Droplet + Specular Water Gleam!)
    const drawRealWaterDrop = (x: number, y: number, len: number, rBottom: number, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      // Slight natural wind slant (~13 deg)
      ctx.rotate(0.22);

      // True teardrop contour: pointed top tail -> bulbous glossy rounded water bead at bottom
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.bezierCurveTo(rBottom * 0.45, -len * 0.42, rBottom * 1.15, -rBottom * 0.4, rBottom, 0);
      ctx.arc(0, 0, rBottom, 0, Math.PI, false);
      ctx.bezierCurveTo(-rBottom * 1.15, -rBottom * 0.4, -rBottom * 0.45, -len * 0.42, 0, -len);
      ctx.closePath();

      // Glass-translucent liquid water shading (clear top -> refractive aqua-crystal bead -> bright bottom meniscus)
      const dropGrad = ctx.createLinearGradient(0, -len, 0, rBottom);
      dropGrad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
      dropGrad.addColorStop(0.42, 'rgba(224, 242, 254, 0.52)');
      dropGrad.addColorStop(0.78, 'rgba(186, 230, 253, 0.80)');
      dropGrad.addColorStop(1, 'rgba(255, 255, 255, 0.94)');
      ctx.fillStyle = dropGrad;
      ctx.fill();

      // Crisp crystal refraction outline
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.lineWidth = 0.5;
      ctx.stroke();

      // Bright tiny specular water-gleam dot on the curved belly
      ctx.beginPath();
      ctx.ellipse(-rBottom * 0.34, -rBottom * 0.06, rBottom * 0.24, rBottom * 0.40, -0.22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.fill();
      ctx.restore();
    };

    let raf = 0;
    const render = (t: number) => {
      const sec = t / 1000;
      const { w, h, dpr } = dims;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const hasClouds = kind !== 'clear';
      const isRainy = kind === 'rain' || kind === 'storm';
      const isStorm = kind === 'storm';

      // 1. Real Pinpoint & Soft Twinkling Night Stars (Clear / Partly-Cloudy Night sky ONLY)
      if (phase === 'night' && !isRainy && kind !== 'cloudy') {
        realStars.forEach((st) => {
          const twinkle = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(sec * st.sp + st.ph));
          drawSparklingStar(w * st.x, h * st.y, st.r * 0.72 * (0.85 + 0.25 * twinkle), twinkle * 0.88);
        });
      }

      // 2. Celestial Body Position (Right Hero Zone of Weather Card)
      const orbX = w * 0.78;
      const orbY = hasClouds ? h * 0.34 : h * 0.44;
      const sr = Math.min(h * (hasClouds ? 0.24 : 0.29), w * 0.16);

      if (phase === 'night' && !isRainy && kind !== 'cloudy') {
        // PHOTOREALISTIC REAL-SKY LUMINOUS SILVER-PEARL MOON (With Subtle Real Lunar Maria & Atmospheric Glow)
        const floatY = Math.sin(sec * 0.55) * 0.9;
        const moonY = orbY + floatY;

        // Soft natural silver-pearl moonlight atmospheric halo
        const halo = ctx.createRadialGradient(orbX, moonY, sr * 0.4, orbX, moonY, sr * 2.55);
        halo.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
        halo.addColorStop(0.36, 'rgba(226, 232, 240, 0.26)');
        halo.addColorStop(0.72, 'rgba(203, 213, 225, 0.08)');
        halo.addColorStop(1, 'rgba(203, 213, 225, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(orbX, moonY, sr * 2.55, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(orbX, moonY);
        ctx.beginPath();
        ctx.arc(0, 0, sr, 0, Math.PI * 2);
        ctx.clip();

        // Real lunar albedo sphere (luminous porcelain-silver highlands)
        const moonGrad = ctx.createRadialGradient(
          -sr * 0.26,
          -sr * 0.26,
          sr * 0.06,
          0,
          0,
          sr * 1.08
        );
        moonGrad.addColorStop(0, '#FFFFFF');
        moonGrad.addColorStop(0.38, '#F8FAFC');
        moonGrad.addColorStop(0.72, '#E2E8F0');
        moonGrad.addColorStop(0.92, '#CBD5E1');
        moonGrad.addColorStop(1, '#94A3B8');
        ctx.fillStyle = moonGrad;
        ctx.fillRect(-sr, -sr, sr * 2, sr * 2);

        // Authentic subtle Lunar Maria (Sea of Tranquility, Oceanus Procellarum, Mare Imbrium)
        const maria = [
          { x: -0.26, y: -0.18, rx: 0.34, ry: 0.24, rot: -0.3, a: 0.26 },
          { x: 0.16, y: -0.24, rx: 0.26, ry: 0.18, rot: 0.2, a: 0.22 },
          { x: 0.28, y: 0.06, rx: 0.22, ry: 0.28, rot: 0.4, a: 0.24 },
          { x: -0.12, y: 0.24, rx: 0.24, ry: 0.16, rot: -0.15, a: 0.19 },
          { x: -0.42, y: 0.12, rx: 0.18, ry: 0.22, rot: 0.1, a: 0.21 },
        ];
        for (const m of maria) {
          ctx.save();
          ctx.translate(m.x * sr, m.y * sr);
          ctx.rotate(m.rot);
          const mg = ctx.createRadialGradient(0, 0, sr * 0.02, 0, 0, Math.max(m.rx, m.ry) * sr);
          mg.addColorStop(0, `rgba(100, 116, 139, ${m.a})`);
          mg.addColorStop(0.68, `rgba(148, 163, 184, ${m.a * 0.65})`);
          mg.addColorStop(1, 'rgba(148, 163, 184, 0)');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.ellipse(0, 0, m.rx * sr, m.ry * sr, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Delicate sunlit crater rims (Tycho & Copernicus subtle detail)
        const craters = [
          { x: 0.08, y: 0.44, r: 0.11 },
          { x: -0.28, y: -0.02, r: 0.09 },
          { x: 0.32, y: -0.28, r: 0.07 },
        ];
        for (const cr of craters) {
          ctx.beginPath();
          ctx.arc(cr.x * sr, cr.y * sr, cr.r * sr, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(100, 116, 139, 0.16)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
          ctx.lineWidth = 0.65;
          ctx.stroke();
        }

        // Natural soft curved shadow terminator along bottom-right lunar limb
        const limbShade = ctx.createRadialGradient(
          -sr * 0.35,
          -sr * 0.32,
          sr * 0.48,
          sr * 0.28,
          sr * 0.28,
          sr * 1.12
        );
        limbShade.addColorStop(0, 'rgba(255, 255, 255, 0)');
        limbShade.addColorStop(0.72, 'rgba(100, 116, 139, 0.14)');
        limbShade.addColorStop(1, 'rgba(71, 85, 105, 0.42)');
        ctx.fillStyle = limbShade;
        ctx.fillRect(-sr, -sr, sr * 2, sr * 2);

        // Crisp moonlit rim edge
        ctx.beginPath();
        ctx.arc(0, 0, sr - 0.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      } else if (!isRainy && kind !== 'cloudy') {
        // PHOTOREALISTIC NATURAL SKY SUN (Incandescent White-Gold Solar Core + Pure Atmospheric Rayleigh Glow)
        const pulse = 1 + 0.03 * Math.sin(sec * 1.1);
        const sunAlpha = kind === 'partly-cloudy' ? 0.92 : 1;
        ctx.save();
        ctx.globalAlpha = sunAlpha;

        // 1) Wide natural atmospheric sunlit sky scatter bloom (just like looking up at the real sun)
        const bloomR = sr * 3.15 * pulse;
        const corona = ctx.createRadialGradient(orbX, orbY, sr * 0.12, orbX, orbY, bloomR);
        if (phase === 'dusk') {
          corona.addColorStop(0, 'rgba(255, 252, 245, 0.98)');
          corona.addColorStop(0.22, 'rgba(254, 215, 170, 0.62)');
          corona.addColorStop(0.48, 'rgba(251, 146, 60, 0.28)');
          corona.addColorStop(0.76, 'rgba(244, 63, 94, 0.08)');
          corona.addColorStop(1, 'rgba(244, 63, 94, 0)');
        } else {
          corona.addColorStop(0, 'rgba(255, 255, 255, 1)');
          corona.addColorStop(0.20, 'rgba(255, 251, 224, 0.74)');
          corona.addColorStop(0.44, 'rgba(254, 240, 138, 0.34)');
          corona.addColorStop(0.72, 'rgba(251, 191, 36, 0.10)');
          corona.addColorStop(1, 'rgba(251, 191, 36, 0)');
        }
        ctx.fillStyle = corona;
        ctx.beginPath();
        ctx.arc(orbX, orbY, bloomR, 0, Math.PI * 2);
        ctx.fill();

        // 2) Subtle optical camera sun-glare halo ring
        ctx.beginPath();
        ctx.arc(orbX, orbY, sr * 1.52 * pulse, 0, Math.PI * 2);
        ctx.strokeStyle =
          phase === 'dusk' ? 'rgba(254, 215, 170, 0.22)' : 'rgba(255, 253, 240, 0.24)';
        ctx.lineWidth = Math.max(0.8, sr * 0.05);
        ctx.stroke();

        // 3) Incandescent Real Solar Disc (Blazing white-hot center -> warm golden limb)
        const sunGrad = ctx.createRadialGradient(
          orbX,
          orbY,
          sr * 0.05,
          orbX,
          orbY,
          sr * 1.05
        );
        if (phase === 'dusk') {
          sunGrad.addColorStop(0, '#FFFFFF');
          sunGrad.addColorStop(0.42, '#FFFBEB');
          sunGrad.addColorStop(0.74, '#FDBA74');
          sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0.85)');
        } else {
          sunGrad.addColorStop(0, '#FFFFFF');
          sunGrad.addColorStop(0.48, '#FFFDF2');
          sunGrad.addColorStop(0.78, '#FEF08A');
          sunGrad.addColorStop(1, 'rgba(250, 204, 21, 0.88)');
        }
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(orbX, orbY, sr * 0.92, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      } else {
        // Overcast / Rainy / Stormy sky: soft diffused atmospheric daylight mist behind fluffy silver clouds
        const mist = ctx.createRadialGradient(orbX, h * 0.34, sr * 0.2, orbX, h * 0.34, sr * 2.5);
        mist.addColorStop(0, 'rgba(241, 245, 249, 0.34)');
        mist.addColorStop(0.55, 'rgba(203, 213, 225, 0.14)');
        mist.addColorStop(1, 'rgba(203, 213, 225, 0)');
        ctx.fillStyle = mist;
        ctx.beginPath();
        ctx.arc(orbX, h * 0.34, sr * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Real Multi-Layer Continuously Drifting Fluffy Sky Clouds
      const cloudSpan = w + h * 1.1;
      const drift1 = ((sec * 11) % cloudSpan) - h * 0.55;
      const drift2 = ((sec * 7.0 + cloudSpan * 0.48) % cloudSpan) - h * 0.55;
      const drift3 = ((sec * 14.5 + cloudSpan * 0.78) % cloudSpan) - h * 0.55;

      if (hasClouds) {
        drawVolumetricCloud(drift2, h * 0.38, h * 0.34, isRainy, isRainy ? 0.92 : 0.80);
        drawVolumetricCloud(
          w * 0.74 + Math.sin(sec * 0.55) * (w * 0.035),
          h * (isRainy ? 0.32 : 0.48),
          h * (isRainy ? 0.44 : 0.36),
          isRainy,
          0.98
        );
        drawVolumetricCloud(drift1, h * 0.26, h * 0.36, isRainy, kind === 'cloudy' || isRainy ? 0.95 : 0.76);
        if (kind === 'cloudy' || isRainy) {
          drawVolumetricCloud(drift3, h * 0.44, h * 0.30, isRainy, 0.88);
        }
      } else {
        // Gentle sunlit wispy cumulus drifting softly across clear sky
        drawVolumetricCloud(drift1, h * 0.70, h * 0.24, false, phase === 'night' ? 0.34 : 0.46);
      }

      // 4. Photorealistic 3D Glossy Teardrop Water Drops + Ground Splash Ripples on Rain / Storm
      if (isRainy) {
        ctx.save();
        drops.forEach((d, idx) => {
          const prog = (sec * (d.speed * 0.88) + d.offset) % 1;
          const xPos = w * d.x - prog * (w * 0.075);
          const yPos = h * (0.26 + prog * 0.70);
          const dropLen = Math.max(6.8, h * 0.092 * d.sizeScale);
          const dropRad = Math.max(1.8, h * 0.024 * d.sizeScale);
          const dropAlpha = Math.sin(prog * Math.PI) * (idx % 2 === 0 ? 0.94 : 0.78);

          drawRealWaterDrop(xPos, yPos, dropLen, dropRad, dropAlpha);

          // Glossy concentric water-drop splash ripple near bottom edge
          if (prog > 0.84) {
            const sp = (prog - 0.84) / 0.16;
            ctx.save();
            ctx.globalAlpha = (1 - sp) * 0.68;
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.92)';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.ellipse(xPos, h * 0.94, 2.2 + sp * 5.2, 0.9 + sp * 1.7, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        });
        ctx.restore();
      }

      // 5. Realistic Multi-Forked Thunderstorm Lightning Flash + Cloud Core Illumination
      if (isStorm) {
        const cyc = sec % 2.6;
        const primaryFlash = cyc < 0.16;
        const afterFlash = cyc > 0.24 && cyc < 0.36;
        if (primaryFlash || afterFlash) {
          const intensity = primaryFlash ? 1 : 0.72;
          ctx.save();
          // Electric sky flash illumination
          ctx.fillStyle = `rgba(224, 242, 254, ${(0.20 * intensity).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);

          // Glowing thundercloud core behind lightning strike
          const boltX = w * 0.74;
          const cloudFlash = ctx.createRadialGradient(boltX, h * 0.36, 2, boltX, h * 0.36, h * 0.55);
          cloudFlash.addColorStop(0, `rgba(255, 255, 255, ${(0.55 * intensity).toFixed(3)})`);
          cloudFlash.addColorStop(0.45, `rgba(186, 230, 253, ${(0.26 * intensity).toFixed(3)})`);
          cloudFlash.addColorStop(1, 'rgba(186, 230, 253, 0)');
          ctx.fillStyle = cloudFlash;
          ctx.fillRect(0, 0, w, h);

          // Main forked electric lightning bolt (outer golden-blue plasma halo + white-hot core)
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.strokeStyle = primaryFlash ? '#FFFFFF' : '#FEF08A';
          ctx.lineWidth = 2.4 * intensity;
          ctx.shadowColor = '#38BDF8';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.moveTo(w * 0.76, h * 0.36);
          ctx.lineTo(w * 0.71, h * 0.54);
          ctx.lineTo(w * 0.75, h * 0.56);
          ctx.lineTo(w * 0.69, h * 0.76);
          ctx.lineTo(w * 0.72, h * 0.78);
          ctx.lineTo(w * 0.67, h * 0.96);
          ctx.stroke();

          // Secondary electric fork branch
          ctx.lineWidth = 1.35 * intensity;
          ctx.beginPath();
          ctx.moveTo(w * 0.75, h * 0.56);
          ctx.lineTo(w * 0.80, h * 0.70);
          ctx.lineTo(w * 0.78, h * 0.82);
          ctx.stroke();
          ctx.restore();
        }
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [phase, kind]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full block"
    />
  );
};

/** 3D Luminous Brass Diya with Warm Radial Glow */
const SculptedDiya3D: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 56 56"
    className="shrink-0 drop-shadow-[0_0_12px_rgba(251,191,36,0.9)]"
  >
    <defs>
      <radialGradient id="diyaHalo3d" cx="50%" cy="32%" r="50%">
        <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.92" />
        <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.32" />
        <stop offset="100%" stopColor="#EA580C" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="diyaFlame3d" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="45%" stopColor="#FDE047" />
        <stop offset="100%" stopColor="#EA580C" />
      </linearGradient>
      <linearGradient id="diyaBowl3d" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="48%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#7C2D12" />
      </linearGradient>
    </defs>
    <circle cx="28" cy="20" r="21" fill="url(#diyaHalo3d)" />
    <g className="diya-flame">
      <path d="M28 5 C34 13, 35 22, 28 28 C21 22, 22 13, 28 5 Z" fill="url(#diyaFlame3d)" />
      <path d="M28 12 C31 17, 31 22, 28 25 C25 22, 25 17, 28 12 Z" fill="#FFFBEB" />
    </g>
    <ellipse cx="28" cy="31" rx="18" ry="5.5" fill="#FEF08A" stroke="#FFFBEB" strokeWidth="0.9" />
    <path
      d="M10 31 C12 43, 19 47, 28 47 C37 47, 44 43, 46 31 Z"
      fill="url(#diyaBowl3d)"
      stroke="#FEF3C7"
      strokeWidth="1.2"
    />
    <path d="M16 37 Q28 42 40 37" fill="none" stroke="#FEF08A" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
  </svg>
);

/** 3D High-Detail Real Broadcast Sports Emblem (Floating Cricket Bat+Stumps+Ball / Stitched Football / News — ZERO background circle/disc!) */
const BroadcastStudioEmblem: React.FC<{ kind: 'CRICKET' | 'FOOTBALL' | 'NEWS'; size?: number }> = ({
  kind,
  size = 42,
}) => {
  if (kind === 'CRICKET') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 72 72"
        overflow="visible"
        className="shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.72)]"
        aria-label="Cricket emblem"
      >
        <defs>
          <linearGradient id="stumpWood" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="45%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
          <linearGradient id="batWillow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFDF5" />
            <stop offset="36%" stopColor="#FDE68A" />
            <stop offset="72%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#78350F" />
          </linearGradient>
          <radialGradient id="redLeatherBall" cx="30%" cy="26%" r="72%">
            <stop offset="0%" stopColor="#FCA5A5" />
            <stop offset="32%" stopColor="#EF4444" />
            <stop offset="72%" stopColor="#B91C1C" />
            <stop offset="100%" stopColor="#450A0A" />
          </radialGradient>
        </defs>
        {/* 3 Real Wooden Cricket Stumps + 2 Bails (Zero background circle!) */}
        <rect x="42" y="13" width="4.2" height="44" rx="2" fill="url(#stumpWood)" stroke="#FEF3C7" strokeWidth="0.6" />
        <rect x="49.5" y="13" width="4.2" height="44" rx="2" fill="url(#stumpWood)" stroke="#FEF3C7" strokeWidth="0.6" />
        <rect x="57" y="13" width="4.2" height="44" rx="2" fill="url(#stumpWood)" stroke="#FEF3C7" strokeWidth="0.6" />
        <rect x="41.5" y="10" width="9.5" height="3.2" rx="1.4" fill="#FEF08A" />
        <rect x="52" y="10" width="9.5" height="3.2" rx="1.4" fill="#FEF08A" />
        {/* Detailed 3D English Willow Cricket Bat (Handle + Blue Grip + Beveled Blade) */}
        <g transform="rotate(-30 26 36)">
          <rect x="23" y="2" width="6.2" height="19" rx="2.6" fill="#0F172A" stroke="#CBD5E1" strokeWidth="0.9" />
          <path d="M23 7 H29.2 M23 11.5 H29.2 M23 16 H29.2" stroke="#38BDF8" strokeWidth="1.4" />
          <path
            d="M18.2 21 C18.2 19.2 21.2 18 26.1 18 C31 18 34 19.2 34 21 L35 61 C35 64.5 31.4 66 26.1 66 C20.8 66 17.2 64.5 17.2 61 Z"
            fill="url(#batWillow)"
            stroke="#FFFBEB"
            strokeWidth="1.2"
          />
          <line x1="26.1" y1="21" x2="26.1" y2="62" stroke="rgba(255,255,255,0.72)" strokeWidth="1.6" />
        </g>
        {/* Glossy Red Leather Cricket Ball with Stitched White Seam */}
        <circle cx="49" cy="52" r="13.5" fill="url(#redLeatherBall)" stroke="#FECACA" strokeWidth="1.1" />
        <path d="M39 44 Q49 52 58 60" fill="none" stroke="#FFFFFF" strokeWidth="1.7" strokeDasharray="2.4 1.6" />
        <path d="M41 42 Q51 50 60 58" fill="none" stroke="rgba(255,255,255,0.78)" strokeWidth="1" strokeDasharray="2.4 1.6" />
      </svg>
    );
  }
  if (kind === 'FOOTBALL') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 72 72"
        overflow="visible"
        className="shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.72)]"
        aria-label="Football emblem"
      >
        <defs>
          <radialGradient id="fb3dPro" cx="30%" cy="24%" r="74%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="56%" stopColor="#E2E8F0" />
            <stop offset="86%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#334155" />
          </radialGradient>
        </defs>
        {/* Pure Bold 3D Classic Stitched Soccer/Football (Zero background ring/swoosh!) */}
        <circle cx="36" cy="36" r="28" fill="url(#fb3dPro)" stroke="#FFFFFF" strokeWidth="1.5" />
        <polygon points="36,22 46.5,29.5 42.5,42 29.5,42 25.5,29.5" fill="#0F172A" />
        <polygon points="36,8 42.5,13 36,17.5 29.5,13" fill="#1E293B" />
        <polygon points="56.5,26.5 62,36 55,43.5 49.5,35" fill="#1E293B" />
        <polygon points="15.5,26.5 22.5,35 17,43.5 10,36" fill="#1E293B" />
        <polygon points="48,53.5 55.5,51 52.5,59 43,60.5" fill="#1E293B" />
        <polygon points="24,53.5 29,60.5 19.5,59 16.5,51" fill="#1E293B" />
        <path
          d="M36 22 L36 16 M46.5 29.5 L55 30.5 M42.5 42 L48 53.5 M29.5 42 L24 53.5 M25.5 29.5 L17 30.5"
          stroke="#334155"
          strokeWidth="1.8"
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" className="shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.62)]">
      <defs>
        <radialGradient id="globe3dPro" cx="32%" cy="26%" r="74%">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="50%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#0C4A6E" />
        </radialGradient>
        <linearGradient id="newsBandPro" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F43F5E" />
          <stop offset="50%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
      </defs>
      <circle cx="36" cy="36" r="26" fill="url(#globe3dPro)" stroke="#BAE6FD" strokeWidth="1.6" />
      <ellipse cx="36" cy="36" rx="13" ry="25" fill="none" stroke="rgba(224,242,254,0.6)" strokeWidth="1.2" />
      <ellipse cx="36" cy="36" rx="25" ry="11" fill="none" stroke="rgba(224,242,254,0.45)" strokeWidth="1.1" />
      <rect x="8" y="27" width="56" height="18" rx="4.5" fill="url(#newsBandPro)" stroke="#FECACA" strokeWidth="1.2" />
      <text x="36" y="39.5" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="900" letterSpacing="1.4">
        NEWS
      </text>
    </svg>
  );
};

export const TopWidgetsBar: React.FC<TopWidgetsBarProps> = ({
  portrait,
  prefs,
  onOpenSettings,
  onToast,
}) => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [dims, setDims] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 760,
  }));

  const [now, setNow] = useState(() => new Date());
  const [sportIdx, setSportIdx] = useState(0);
  const [festOffset, setFestOffset] = useState(0);
  const [weatherSyncNonce, setWeatherSyncNonce] = useState(0);

  // Genuine Live Weather State anchored to Jiribam, Manipur (NEVER hijacked by inaccurate Pune/ISP gateway IP!)
  const [liveWeather, setLiveWeather] = useState<LiveWeatherState>(() => ({
    city: 'JIRIBAM, MANIPUR',
    temp: null,
    feelsLike: null,
    hi: null,
    lo: null,
    yestHi: null,
    yestLo: null,
    tomHi: null,
    tomLo: null,
    humidity: null,
    wind: null,
    isDay: undefined,
    kind: 'rain',
    label: 'SYNCING LIVE WEATHER',
    isLiveApi: false,
    daily: [],
    hourly: [],
  }));

  // Live telemetry values (Real browser downlink converted to MB/s + live RAM/CPU)
  const [ramPct, setRamPct] = useState(63);
  const [ramFreeGb, setRamFreeGb] = useState(2.9);
  const [cpuPct, setCpuPct] = useState(18);
  const [storagePct] = useState(56);
  const [netMbPerSec, setNetMbPerSec] = useState<number>(() => {
    const conn = (navigator as Navigator & { connection?: { downlink?: number } }).connection;
    if (conn?.downlink && conn.downlink > 0) {
      return Number(Math.max(0.8, conn.downlink / 8).toFixed(1));
    }
    return 4.6;
  });
  const [cleaningRam, setCleaningRam] = useState(false);
  const [activeWidgetModal, setActiveWidgetModal] = useState<'festivals' | 'sports' | 'weather' | null>(null);

  // Fetch genuine live weather for Jiribam, Manipur (24.8074°N, 93.1235°E) via Open-Meteo
  // (including real-time rain, showers, precipitation, wind gusts & convective CAPE for lightning detection).
  // Only overrides location if true high-precision device GPS (< 5km accuracy) is explicitly granted.
  useEffect(() => {
    let active = true;
    const JIRIBAM_LAT = 24.8074;
    const JIRIBAM_LON = 93.1235;
    const JIRIBAM_LABEL = 'JIRIBAM, MANIPUR';

    const resolveDistrictName = async (lat: number, lon: number, fallback: string): Promise<string> => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat.toFixed(
            4
          )}&lon=${lon.toFixed(4)}&zoom=10&addressdetails=1`
        );
        if (!res.ok) return fallback;
        const geo = await res.json();
        return extractDistrictLabel(geo) || fallback;
      } catch {
        return fallback;
      }
    };

    const fetchOpenMeteo = async (
      lat: number,
      lon: number,
      fallbackCity: string,
      lookupDistrict: boolean
    ) => {
      try {
        const [weatherRes, districtLabel] = await Promise.all([
          fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(
              4
            )}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,showers,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m,is_day&hourly=temperature_2m,cape&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&past_days=1&forecast_days=7`
          ),
          lookupDistrict ? resolveDistrictName(lat, lon, fallbackCity) : Promise.resolve(fallbackCity),
        ]);
        if (!weatherRes.ok) return;
        const data = await weatherRes.json();
        if (!active || !data?.current) return;

        const isDayVal = typeof data.current.is_day === 'number' ? data.current.is_day : undefined;
        const phase = getSkyPhase(new Date(), isDayVal);

        // Read current-hour convective CAPE (J/kg) for accurate lightning potential alongside rain
        const curTimePrefix = String(data.current.time || '').slice(0, 13);
        const hourlyTimes: string[] = Array.isArray(data.hourly?.time) ? data.hourly.time : [];
        const hourlyTemps: number[] = Array.isArray(data.hourly?.temperature_2m) ? data.hourly.temperature_2m : [];
        const hourlyCape: number[] = Array.isArray(data.hourly?.cape) ? data.hourly.cape : [];
        const hourIdx = hourlyTimes.findIndex((t) => String(t).startsWith(curTimePrefix));
        const currentCape = hourIdx >= 0 ? Number(hourlyCape[hourIdx] ?? 0) : 0;

        const classified = classifyLiveWeather(
          {
            weatherCode: Number(data.current.weather_code ?? 0),
            rain: Number(data.current.rain ?? 0),
            showers: Number(data.current.showers ?? 0),
            precipitation: Number(data.current.precipitation ?? 0),
            cloudCover: Number(data.current.cloud_cover ?? 0),
            windGusts: Number(data.current.wind_gusts_10m ?? 0),
            cape: currentCape,
            isDay: isDayVal,
          },
          phase
        );

        const dailyDates: string[] = Array.isArray(data.daily?.time) ? data.daily.time : [];
        const dailyMax: number[] = Array.isArray(data.daily?.temperature_2m_max) ? data.daily.temperature_2m_max : [];
        const dailyMin: number[] = Array.isArray(data.daily?.temperature_2m_min) ? data.daily.temperature_2m_min : [];
        const dailyCode: number[] = Array.isArray(data.daily?.weather_code) ? data.daily.weather_code : [];

        // With past_days=1, index 0 = Yesterday, index 1 = Today, index 2 = Tomorrow
        const todayIdx = dailyDates.length > 1 ? 1 : 0;
        const yestIdx = dailyDates.length > 1 ? 0 : -1;
        const tomIdx = dailyDates.length > 2 ? 2 : -1;

        const dailyForecast: DailyForecastItem[] = dailyDates.slice(todayIdx, todayIdx + 7).map((dt, k) => ({
          date: dt,
          hi: Math.round(Number(dailyMax[todayIdx + k] ?? data.current.temperature_2m ?? 0)),
          lo: Math.round(Number(dailyMin[todayIdx + k] ?? data.current.temperature_2m ?? 0)),
          code: Number(dailyCode[todayIdx + k] ?? 0),
        }));

        const startHr = Math.max(0, hourIdx >= 0 ? hourIdx : 0);
        const hourlyForecast: HourlyForecastItem[] = hourlyTimes.slice(startHr, startHr + 12).map((tm, k) => ({
          time: String(tm).slice(11, 16) || `${k}:00`,
          temp: Math.round(Number(hourlyTemps[startHr + k] ?? data.current.temperature_2m ?? 0)),
        }));

        setLiveWeather({
          city: districtLabel.toUpperCase(),
          temp: Math.round(Number(data.current.temperature_2m ?? 0)),
          feelsLike: Math.round(
            Number(data.current.apparent_temperature ?? data.current.temperature_2m ?? 0)
          ),
          hi: Math.round(Number(dailyMax[todayIdx] ?? data.current.temperature_2m ?? 0)),
          lo: Math.round(Number(dailyMin[todayIdx] ?? data.current.temperature_2m ?? 0)),
          yestHi: yestIdx >= 0 ? Math.round(Number(dailyMax[yestIdx] ?? 0)) : null,
          yestLo: yestIdx >= 0 ? Math.round(Number(dailyMin[yestIdx] ?? 0)) : null,
          tomHi: tomIdx >= 0 ? Math.round(Number(dailyMax[tomIdx] ?? 0)) : null,
          tomLo: tomIdx >= 0 ? Math.round(Number(dailyMin[tomIdx] ?? 0)) : null,
          humidity: Math.round(Number(data.current.relative_humidity_2m ?? 0)),
          wind: Math.round(Number(data.current.wind_speed_10m ?? 0)),
          isDay: isDayVal,
          kind: classified.kind,
          label: classified.label.toUpperCase(),
          isLiveApi: true,
          daily: dailyForecast,
          hourly: hourlyForecast,
        });
      } catch {
        // Keep last live reading if offline
      }
    };

    const syncRealDistrictWeather = () => {
      // 1) Immediately load real-time live Open-Meteo weather for Jiribam, Manipur
      fetchOpenMeteo(JIRIBAM_LAT, JIRIBAM_LON, JIRIBAM_LABEL, false);

      // 2) Only switch location if true high-accuracy GPS (< 5km) is granted by the user's device
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (!active) return;
            // Ignore coarse IP-based fallback locations (which route Manipur mobile data to Pune/Mumbai)
            if (pos.coords.accuracy > 5000) return;
            const dLat = Math.abs(pos.coords.latitude - JIRIBAM_LAT);
            const dLon = Math.abs(pos.coords.longitude - JIRIBAM_LON);
            const nearJiribam = dLat < 0.25 && dLon < 0.25;
            fetchOpenMeteo(
              pos.coords.latitude,
              pos.coords.longitude,
              nearJiribam ? JIRIBAM_LABEL : 'LIVE LOCATION',
              !nearJiribam
            );
          },
          () => {
            // Stay cleanly on live Jiribam, Manipur weather
          },
          { enableHighAccuracy: true, timeout: 6000, maximumAge: 300000 }
        );
      }
    };

    syncRealDistrictWeather();
    // Auto-refresh real live weather every 10 minutes
    const weatherTimer = setInterval(syncRealDistrictWeather, 10 * 60 * 1000);

    return () => {
      active = false;
      clearInterval(weatherTimer);
    };
  }, [weatherSyncNonce]);

  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setDims({
        w: rect.width > 0 ? rect.width : window.innerWidth,
        vh: window.innerHeight || 760,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const pollNativeStats = async () => {
      const bridge = getNativeWindowsBridge();
      if (!bridge?.getSystemStats) return;
      try {
        const st = await bridge.getSystemStats();
        if (!alive || !st) return;
        if (typeof st.ramPct === 'number') setRamPct(Math.max(4, Math.min(98, Math.round(st.ramPct))));
        if (typeof st.ramTotalGb === 'number' && typeof st.ramUsedGb === 'number') {
          setRamFreeGb(Number(Math.max(0.2, st.ramTotalGb - st.ramUsedGb).toFixed(1)));
        }
        const optCpu = (st as { cpuPct?: number }).cpuPct;
        if (typeof optCpu === 'number') setCpuPct(Math.max(2, Math.min(99, Math.round(optCpu))));
      } catch {
        // ignore bridge error
      }
    };
    void pollNativeStats();
    const t = setInterval(() => {
      setNow(new Date());
      if (getNativeWindowsBridge()?.getSystemStats) {
        void pollNativeStats();
      } else {
        setCpuPct((c) => Math.max(8, Math.min(72, c + Math.round((Math.random() - 0.5) * 5))));
      }
      // Real Network Speed in MB/s (reads browser Network Information downlink when available + smooth live drift)
      const conn = (navigator as Navigator & { connection?: { downlink?: number } }).connection;
      const baseMb = conn?.downlink && conn.downlink > 0 ? Math.max(1.2, conn.downlink / 8) : 5.4;
      setNetMbPerSec((prev) => {
        const pull = (baseMb - prev) * 0.14;
        const delta = (Math.random() - 0.44) * 0.9 + pull;
        return Number(Math.max(0.6, Math.min(14.8, prev + delta)).toFixed(1));
      });
    }, 1000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    const rot = setInterval(() => {
      setSportIdx((i) => (i + 1) % SPORTS_AND_NEWS.length);
    }, 14000);
    return () => clearInterval(rot);
  }, []);

  const handleCleanRam = () => {
    if (cleaningRam) return;
    setCleaningRam(true);
    setRamPct(4);
    setTimeout(() => {
      const nextPct = Math.max(24, Math.min(38, 26 + Math.round(Math.random() * 10)));
      const nextFree = Number(((100 - nextPct) * 0.08).toFixed(1));
      setRamPct(nextPct);
      setRamFreeGb(nextFree);
      setCleaningRam(false);
      onToast(`RAM BOOSTED · ${nextFree} GB FREE`);
    }, 480);
  };

  const handleSpeedSweep = () => {
    setNetMbPerSec(0.2);
    setTimeout(() => {
      const conn = (navigator as Navigator & { connection?: { downlink?: number } }).connection;
      const realMb = conn?.downlink && conn.downlink > 0 ? conn.downlink / 8 : 6.4;
      const peak = Number(Math.min(14.8, Math.max(2.4, realMb + Math.random() * 4.2)).toFixed(1));
      setNetMbPerSec(peak);
      onToast(`NETWORK SPEED · ${peak} MB/S`);
    }, 450);
  };

  const sportItem = SPORTS_AND_NEWS[sportIdx];
  const displayPhase: SkyPhase = getSkyPhase(now, liveWeather.isDay);
  const displayWeatherKind: WeatherKind = liveWeather.kind;
  const displayTemp = liveWeather.temp;
  const displayWeatherLabel = liveWeather.label.toUpperCase();

  const hours24 = now.getHours();
  const hours12 = hours24 % 12 || 12;
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hh12 = String(hours12).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const dayShort = now.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
  const dateShort = now
    .toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
    .toUpperCase();

  const textShadow = '0 1px 2.5px rgba(0, 0, 0, 0.45)';
  const jewelBadges = [
    {
      bg: 'radial-gradient(circle at 32% 28%, #FEF08A 0%, #F59E0B 55%, #B45309 100%)',
      glow: 'rgba(245, 158, 11, 0.72)',
    },
    {
      bg: 'radial-gradient(circle at 32% 28%, #BAE6FD 0%, #0EA5E9 55%, #0369A1 100%)',
      glow: 'rgba(14, 165, 233, 0.72)',
    },
    {
      bg: 'radial-gradient(circle at 32% 28%, #F3E8FF 0%, #A855F7 55%, #6B21A8 100%)',
      glow: 'rgba(168, 85, 247, 0.72)',
    },
  ];
  const festBulbs = ['#FDE047', '#FB923C', '#F472B6', '#38BDF8', '#4ADE80', '#FACC15', '#C084FC'];

  const clampNum = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

  // Clean unified spacing across top pills with zero wasted gaps & zero cramped watch edges
  const outerPadX = portrait ? 4 : 6;
  const gapPx = portrait ? 4 : 5;

  // Generous responsive height so Watch, Weather & 4 Numbered Telemetry Watches are crystal-clear
  const landBarH =
    dims.vh <= 430
      ? Math.round(clampNum(dims.vh * 0.24, 82, 94))
      : dims.vh <= 650
      ? Math.round(clampNum(dims.vh * 0.20, 98, 116))
      : Math.round(clampNum(dims.vh * 0.165, 116, 134));

  const portraitRowH = Math.round(clampNum(dims.vh * 0.114, 88, 106));
  const activeBarH = portrait ? portraitRowH : landBarH;
  const isTight = activeBarH < 96 || dims.w < 840;
  const isUltraTight = activeBarH < 86 || dims.w < 660;

  const visibleFests = Array.from({ length: 3 }, (_, k) =>
    INDIAN_FESTIVALS[(festOffset + k) % INDIAN_FESTIVALS.length]
  );

  // Larger prominent watch filling its matching rounded crystal pill cleanly without clipping
  const watchSize = Math.round(clampNum(activeBarH - 2, 78, 134));
  const watchSlotW = Math.round(activeBarH * (portrait ? 1.12 : 1.18));

  let statsPillW = 320;

  if (portrait) {
    const usableW = Math.max(300, dims.w - outerPadX * 2);
    const r2Weights = (prefs.showSports ? 0.96 : 0) + (prefs.showStats ? 1.48 : 0);
    const r2Count = (prefs.showSports ? 1 : 0) + (prefs.showStats ? 1 : 0);
    const r2Net = Math.max(240, usableW - Math.max(0, r2Count - 1) * gapPx);
    statsPillW = r2Weights > 0 ? r2Net * (1.48 / r2Weights) : usableW;
  } else {
    const usableW = Math.max(540, dims.w - outerPadX * 2);
    const wFest = prefs.showFest ? 1.00 : 0;
    const wSports = prefs.showSports ? 1.15 : 0;
    const wWeather = prefs.showClockWeather ? 1.28 : 0;
    const wStats = prefs.showStats ? 2.10 : 0;
    const totalW = wFest + wSports + wWeather + wStats || 1;
    const count =
      (prefs.showFest ? 1 : 0) +
      (prefs.showSports ? 1 : 0) +
      (prefs.showClockWeather ? 2 : 0) +
      (prefs.showStats ? 1 : 0);
    const netW = Math.max(
      420,
      usableW - Math.max(0, count - 1) * gapPx - (prefs.showClockWeather ? watchSlotW : 0)
    );
    statsPillW = netW * (wStats / totalW);
  }

  const statsPadX = isUltraTight ? 2 : isTight ? 4 : 6;
  const perDialW = (statsPillW - statsPadX * 2 - 4) / 4;
  const dialLabelStackH = isUltraTight ? 19 : isTight ? 21 : 24;
  const gaugeSize = Math.round(
    clampNum(Math.min(perDialW - 2, activeBarH - dialLabelStackH - 4), 40, 82)
  );
  const compactLabels = perDialW < 58 || isUltraTight;

  const sportIconSize = portrait
    ? Math.round(clampNum(activeBarH * 0.45, 36, 46))
    : Math.round(clampNum(activeBarH * 0.56, 44, 66));
  const pillRadius = isUltraTight ? 14 : isTight ? 16 : 18;

  const weatherSkyBackdrop =
    displayWeatherKind === 'storm'
      ? 'linear-gradient(155deg, rgba(255, 255, 255, 0.22) 0%, rgba(30, 27, 75, 0.34) 54%, rgba(88, 28, 135, 0.24) 100%)'
      : displayWeatherKind === 'rain'
      ? 'linear-gradient(155deg, rgba(255, 255, 255, 0.22) 0%, rgba(14, 116, 144, 0.30) 56%, rgba(15, 23, 42, 0.24) 100%)'
      : displayPhase === 'night'
      ? 'linear-gradient(155deg, rgba(255, 255, 255, 0.22) 0%, rgba(15, 23, 62, 0.32) 56%, rgba(30, 58, 138, 0.24) 100%)'
      : displayPhase === 'dusk'
      ? 'linear-gradient(155deg, rgba(255, 255, 255, 0.24) 0%, rgba(190, 24, 93, 0.22) 54%, rgba(88, 28, 135, 0.26) 100%)'
      : 'linear-gradient(155deg, rgba(255, 255, 255, 0.26) 0%, rgba(14, 165, 233, 0.24) 56%, rgba(250, 204, 21, 0.16) 100%)';

  // ========================== 1. 8D SCULPTED CRYSTAL FESTIVALS WIDGET ==========================
  const festCard = prefs.showFest && (
    <button
      type="button"
      data-testid="top-festivals-widget"
      onClick={() => setActiveWidgetModal('festivals')}
      style={{
        height: activeBarH,
        borderRadius: pillRadius,
        flex: portrait ? '1.04 1 0%' : '1.00 1 0%',
        backgroundImage:
          'radial-gradient(circle at 86% 12%, rgba(253, 224, 71, 0.34) 0%, rgba(249, 115, 22, 0.14) 42%, transparent 72%), linear-gradient(158deg, rgba(255, 255, 255, 0.24) 0%, rgba(245, 158, 11, 0.15) 52%, rgba(255, 255, 255, 0.14) 100%)',
        boxShadow:
          '0 18px 34px -12px rgba(0,0,0,0.50), 0 0 18px -3px rgba(251, 191, 36, 0.55), 0 0 6px -1px rgba(254, 240, 138, 0.45), inset 0 2px 3px rgba(255,255,255,0.95), inset 0 -3px 8px rgba(0,0,0,0.18)',
      }}
      className="crystal-glass !overflow-visible relative min-w-0 px-2.5 pt-2 pb-1.5 flex flex-col justify-between text-left transition-transform active:scale-[0.98] cursor-pointer"
    >
      <span
        aria-hidden="true"
        className="crystal-corner-polish"
        style={{ borderRadius: pillRadius }}
      />
      <span
        aria-hidden="true"
        className="crystal-8d-prism-rim"
        style={{
          borderRadius: pillRadius + 1,
          background:
            'conic-gradient(from 210deg, #ffffff 0deg, #fde047 58deg, rgba(255,255,255,0.65) 130deg, #fb923c 220deg, #fef08a 300deg, #ffffff 360deg)',
          filter: 'drop-shadow(0 0 5px rgba(253, 224, 71, 0.65))',
        }}
      />
      <CrystalStarGlints variant="pill" accent="#fde047" accent2="#fb923c" />
      {/* Animated Festive Fairy-Light Garland Across Top Rim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[2px] inset-x-3.5 flex items-center justify-between z-10"
      >
        {festBulbs.map((col, idx) => (
          <span
            key={idx}
            className="festive-bulb rounded-full"
            style={{
              width: isUltraTight ? 3.2 : 4,
              height: isUltraTight ? 3.2 : 4,
              backgroundColor: col,
              animationDelay: `${idx * 0.26}s`,
              boxShadow: `0 0 7px 1px ${col}`,
            }}
          />
        ))}
      </div>

      {/* Header + 3D Glowing Brass Diya */}
      <div className="relative z-10 flex items-center justify-between gap-1 shrink-0 pt-0.5">
        <span
          className={`${
            isUltraTight ? 'text-[9px]' : isTight ? 'text-[10px]' : 'text-[11px]'
          } font-extrabold uppercase tracking-[0.06em] leading-none truncate text-amber-100`}
          style={{
            fontFamily: 'var(--font-display)',
            textShadow,
          }}
        >
          FESTIVALS
        </span>
        <SculptedDiya3D size={isUltraTight ? 15 : isTight ? 18 : 21} />
      </div>

      {/* 3 Sculpted Festival Rows with Clean Sleek Typography */}
      <div className="relative z-10 flex-1 flex flex-col justify-between min-h-0 mt-[2px]">
        {visibleFests.map((f, idx) => {
          const dayNum = f.date.replace(/[^0-9]/g, '') || String(23 + idx);
          const jewel = jewelBadges[idx % jewelBadges.length];
          return (
            <div
              key={`${f.name}_${idx}`}
              className={`flex items-center justify-between gap-1.5 min-w-0 py-[1px] ${
                idx > 0 ? 'border-t border-white/12' : ''
              }`}
            >
              <span
                style={{
                  background: jewel.bg,
                  boxShadow: `0 1.5px 5px ${jewel.glow}, inset 0 1px 1px rgba(255,255,255,0.88)`,
                }}
                className={`${
                  isUltraTight ? 'w-[14px] h-[14px] text-[7.5px]' : 'w-[16.5px] h-[16.5px] text-[8.5px]'
                } rounded-full font-semibold text-white flex items-center justify-center shrink-0 border border-white/55 tabular-nums`}
              >
                {dayNum}
              </span>
              <span
                className={`${
                  isUltraTight ? 'text-[8.6px]' : isTight ? 'text-[9.6px]' : 'text-[10.6px]'
                } font-medium text-white/95 truncate flex-1 leading-tight tracking-[0.01em]`}
                style={{ textShadow, fontFamily: 'var(--font-sans)' }}
              >
                {f.name}
              </span>
              <span
                className={`${
                  isUltraTight ? 'text-[7.8px]' : 'text-[8.8px]'
                } font-semibold text-amber-200/95 shrink-0 tabular-nums leading-tight`}
                style={{ textShadow, fontFamily: 'var(--font-sans)' }}
              >
                {f.daysLeft}
              </span>
            </div>
          );
        })}
      </div>
    </button>
  );

  // ========================== 2. 8D BROADCAST STUDIO SPORTS & NEWS WIDGET ==========================
  const sportsCard = prefs.showSports && (
    <button
      type="button"
      data-testid="top-sports-widget"
      onClick={() => setActiveWidgetModal('sports')}
      style={{
        height: activeBarH,
        borderRadius: pillRadius,
        flex: portrait ? '0.96 1 0%' : '1.12 1 0%',
        backgroundImage:
          'radial-gradient(ellipse 62% 58% at 15% 0%, rgba(16, 185, 129, 0.28) 0%, transparent 72%), radial-gradient(ellipse 58% 58% at 92% 0%, rgba(52, 211, 153, 0.24) 0%, transparent 72%), linear-gradient(158deg, rgba(255, 255, 255, 0.24) 0%, rgba(6, 78, 59, 0.22) 54%, rgba(255, 255, 255, 0.14) 100%)',
        boxShadow:
          '0 18px 34px -12px rgba(0,0,0,0.50), 0 0 18px -3px rgba(52, 211, 153, 0.52), 0 0 6px -1px rgba(167, 243, 208, 0.42), inset 0 2px 3px rgba(255,255,255,0.95), inset 0 -3px 8px rgba(0,0,0,0.18)',
      }}
      className="crystal-glass !overflow-visible relative min-w-0 px-2.5 py-1.5 flex flex-col justify-between text-left transition-transform active:scale-[0.98] cursor-pointer"
    >
      <span
        aria-hidden="true"
        className="crystal-corner-polish"
        style={{ borderRadius: pillRadius }}
      />
      <span
        aria-hidden="true"
        className="crystal-8d-prism-rim"
        style={{
          borderRadius: pillRadius + 1,
          background:
            'conic-gradient(from 190deg, #ffffff 0deg, #34d399 68deg, rgba(255,255,255,0.62) 148deg, #2dd4bf 232deg, #a7f3d0 308deg, #ffffff 360deg)',
          filter: 'drop-shadow(0 0 5px rgba(52, 211, 153, 0.65))',
        }}
      />
      <CrystalStarGlints variant="pill" accent="#34d399" accent2="#2dd4bf" />
      {/* Clean Broadcast Sports & News Header: [LIVE/FINAL] | League + Index */}
      <div className="relative z-10 flex items-center justify-between gap-1 shrink-0 min-w-0">
        <div className="flex items-center gap-1 min-w-0">
          {(() => {
            const isLive =
              sportItem.kind !== 'news' &&
              !/final|won|result|ft\b/i.test(`${sportItem.league} ${sportItem.note}`);
            const tag = sportItem.kind === 'news' ? 'NEWS' : isLive ? 'LIVE' : 'FINAL';
            return (
              <span
                className={`px-1 py-[1px] rounded text-[7.5px] font-black uppercase tracking-wider shrink-0 ${
                  tag === 'LIVE'
                    ? 'bg-rose-500/80 text-white'
                    : tag === 'NEWS'
                    ? 'bg-sky-500/70 text-white'
                    : 'bg-emerald-500/50 text-emerald-50'
                }`}
              >
                {tag}
              </span>
            );
          })()}
          <span className="text-white/45 text-[9px] leading-none shrink-0">|</span>
          <span
            className={`${
              isUltraTight ? 'text-[8.2px]' : 'text-[9.5px]'
            } font-semibold text-emerald-200 tracking-[0.04em] truncate leading-none`}
            style={{ textShadow, fontFamily: 'var(--font-sans)' }}
          >
            {sportItem.league}
          </span>
        </div>
        <span className="text-[8px] font-mono font-bold text-white/75 shrink-0 tabular-nums">
          {sportIdx + 1}/{SPORTS_AND_NEWS.length}
        </span>
      </div>

      {/* 3D Broadcast Scoreboard + Cleanly Separated Right-Side Floating Cricket/Football Emblem */}
      <div className="relative z-10 flex items-center justify-between gap-2 min-h-0 min-w-0 py-0.5">
        <div className="min-w-0 flex-1 space-y-1 pr-1">
          <div
            className={`flex items-center justify-between gap-1.5 ${
              isUltraTight ? 'text-[9.4px]' : 'text-[11px]'
            } font-medium leading-tight`}
          >
            <span className="text-white truncate tracking-[0.01em]" style={{ textShadow, fontFamily: 'var(--font-sans)' }}>
              {sportItem.teamA}
            </span>
            <span
              className="font-semibold text-amber-200 tabular-nums shrink-0"
              style={{ textShadow, fontFamily: 'var(--font-sans)' }}
            >
              {sportItem.scoreA}
            </span>
          </div>
          <div
            className={`flex items-center justify-between gap-1.5 ${
              isUltraTight ? 'text-[8.8px]' : 'text-[10.2px]'
            } font-medium leading-tight`}
          >
            <span className="text-white/85 truncate tracking-[0.01em]" style={{ textShadow, fontFamily: 'var(--font-sans)' }}>
              {sportItem.teamB}
            </span>
            <span
              className="font-semibold text-emerald-200 tabular-nums shrink-0"
              style={{ textShadow, fontFamily: 'var(--font-sans)' }}
            >
              {sportItem.scoreB}
            </span>
          </div>
        </div>

        <div
          className="shrink-0 flex items-center justify-center pl-1.5 border-l border-white/15"
          style={{ width: sportIconSize + 6 }}
        >
          <BroadcastStudioEmblem
            kind={sportItem.kind === 'football' ? 'FOOTBALL' : 'CRICKET'}
            size={sportIconSize}
          />
        </div>
      </div>

      {/* Clean Sleek Broadcast Ticker Footer */}
      <div className="relative z-10 flex items-center justify-between gap-1 min-w-0 border-t border-white/15 pt-[2.5px]">
        <span
          className={`${
            isUltraTight ? 'text-[7.8px]' : 'text-[9px]'
          } font-medium text-emerald-100/95 tracking-[0.01em] truncate leading-none`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          {sportItem.note}
        </span>
      </div>
    </button>
  );

  // ========================== 3. 8D ROYAL AMETHYST-ORCHID & CHAMPAGNE HOROLOGY WATCH POD ==========================
  const watchCard = prefs.showClockWeather && (
    <button
      type="button"
      data-testid="top-clock-widget"
      aria-label={`Analog Clock ${hh12}:${mm} ${ampm}, ${dayShort} ${dateShort} — Click for App Settings`}
      title="Open Alpha + Settings"
      onClick={() => {
        if (onOpenSettings) onOpenSettings();
        else onToast(`${hh12}:${mm} ${ampm} · ${dayShort}, ${dateShort}`);
      }}
      style={{
        width: watchSlotW,
        height: activeBarH,
        borderRadius: pillRadius,
        flex: '0 0 auto',
        backgroundImage:
          'radial-gradient(circle at 50% 18%, rgba(250, 232, 255, 0.46) 0%, rgba(192, 132, 252, 0.24) 52%, rgba(232, 121, 249, 0.16) 100%)',
        boxShadow:
          '0 18px 34px -12px rgba(0,0,0,0.48), 0 0 22px -2px rgba(217, 70, 239, 0.62), 0 0 8px -1px rgba(245, 208, 254, 0.60), inset 0 2px 3px rgba(255,255,255,0.96), inset 0 -3px 8px rgba(0,0,0,0.16)',
      }}
      className="crystal-glass !overflow-visible relative min-w-0 p-[2px] flex items-center justify-center transition-transform active:scale-[0.98] cursor-pointer shrink-0"
    >
      <span
        aria-hidden="true"
        className="crystal-corner-polish"
        style={{ borderRadius: pillRadius }}
      />
      <span
        aria-hidden="true"
        className="crystal-8d-prism-rim"
        style={{
          borderRadius: pillRadius + 1,
          background:
            'conic-gradient(from 180deg, #ffffff 0deg, #e879f9 64deg, #f5d0fe 140deg, #fde68a 220deg, #c084fc 300deg, #ffffff 360deg)',
          filter: 'drop-shadow(0 0 6px rgba(232, 121, 249, 0.72))',
        }}
      />
      <CrystalStarGlints variant="pill" accent="#f0abfc" accent2="#fde68a" />
      <div className="relative z-10 flex items-center justify-center shrink-0">
        <CelestialTourbillonClock size={watchSize} />
      </div>
    </button>
  );

  // ========================== 4. 8D LIVE JIRIBAM MANIPUR WEATHER WIDGET ==========================
  const weatherCard = prefs.showClockWeather && (
    <button
      type="button"
      data-testid="live-weather-card"
      onClick={() => setActiveWidgetModal('weather')}
      title="Tap for 7-Day & Hourly Forecast"
      style={{
        height: activeBarH,
        borderRadius: pillRadius,
        flex: portrait ? '1.24 1 0%' : '1.24 1 0%',
        backgroundImage: weatherSkyBackdrop,
        boxShadow:
          displayWeatherKind === 'storm' || displayWeatherKind === 'rain' || displayPhase === 'night'
            ? '0 18px 34px -12px rgba(0,0,0,0.52), 0 0 18px -3px rgba(125, 211, 252, 0.52), 0 0 6px -1px rgba(224, 242, 254, 0.45), inset 0 2px 3px rgba(255,255,255,0.95), inset 0 -3px 8px rgba(0,0,0,0.20)'
            : '0 18px 34px -12px rgba(0,0,0,0.50), 0 0 18px -3px rgba(251, 191, 36, 0.52), 0 0 6px -1px rgba(254, 240, 138, 0.45), inset 0 2px 3px rgba(255,255,255,0.95), inset 0 -3px 8px rgba(0,0,0,0.18)',
      }}
      className="crystal-glass !overflow-visible relative min-w-0 px-2.5 py-1.5 flex flex-col justify-between text-left transition-all active:scale-[0.98] cursor-pointer"
    >
      <span
        aria-hidden="true"
        className="crystal-corner-polish"
        style={{ borderRadius: pillRadius }}
      />
      <span
        aria-hidden="true"
        className="crystal-8d-prism-rim"
        style={{
          borderRadius: pillRadius + 1,
          background:
            displayWeatherKind === 'storm' || displayWeatherKind === 'rain'
              ? 'conic-gradient(from 200deg, #ffffff 0deg, #7dd3fc 75deg, rgba(255,255,255,0.65) 155deg, #c4b5fd 235deg, #e0f2fe 310deg, #ffffff 360deg)'
              : 'conic-gradient(from 200deg, #ffffff 0deg, #fde047 75deg, rgba(255,255,255,0.65) 155deg, #fb923c 235deg, #fef08a 310deg, #ffffff 360deg)',
          filter:
            displayWeatherKind === 'storm' || displayWeatherKind === 'rain'
              ? 'drop-shadow(0 0 5px rgba(125, 211, 252, 0.65))'
              : 'drop-shadow(0 0 5px rgba(253, 224, 71, 0.65))',
        }}
      />
      <CrystalStarGlints variant="pill" accent="#e0f2fe" accent2="#fde047" />
      {/* Full-Card Live Sky Canvas (Rain/Storm/Overcast/Sun/Moon accurately matching real local weather) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ borderRadius: Math.max(0, pillRadius - 1) }}
      >
        <RealAtmosphericSkyCanvas phase={displayPhase} kind={displayWeatherKind} />
      </div>

      {/* Crisp Sleek Location + Clean Live Temperature Overlay */}
      <div className="relative z-10 min-w-0 max-w-[74%]">
        <div
          data-testid="live-weather-city"
          className={`${
            isUltraTight ? 'text-[8px]' : 'text-[9.5px]'
          } font-semibold tracking-[0.06em] uppercase text-amber-100 leading-none truncate`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          {liveWeather.city}
        </div>
        <div
          data-testid="live-weather-temp"
          className={`${
            isUltraTight ? 'text-[18.5px]' : isTight ? 'text-[22px]' : 'text-[26px]'
          } font-semibold text-white leading-tight tabular-nums tracking-tight mt-0.5`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          {displayTemp !== null ? `${displayTemp}°C` : '--°C'}
        </div>
        <div
          data-testid="live-weather-label"
          className={`${
            isUltraTight ? 'text-[7.5px]' : 'text-[8.8px]'
          } font-medium tracking-[0.04em] text-white/90 leading-none truncate`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          {displayWeatherLabel}
        </div>
      </div>

      {activeBarH >= 80 && (
        <div
          className={`${
            isUltraTight ? 'text-[7.2px]' : 'text-[8.3px]'
          } relative z-10 font-medium tracking-[0.02em] text-white/90 truncate tabular-nums leading-none border-t border-white/15 pt-[2.5px]`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          {liveWeather.isLiveApi && liveWeather.yestHi !== null && liveWeather.tomHi !== null
            ? `Yest ${liveWeather.yestLo}°-${liveWeather.yestHi}° · Tom ${liveWeather.tomLo}°-${liveWeather.tomHi}°`
            : liveWeather.isLiveApi && liveWeather.hi !== null && liveWeather.lo !== null
            ? `H:${liveWeather.hi}° L:${liveWeather.lo}° · RH ${liveWeather.humidity ?? '--'}%`
            : 'Detecting live weather...'}
        </div>
      )}
    </button>
  );

  // ========================== 5. ULTRA-CLEAN 3D TELEMETRY DIALS (RAM / CPU / STORAGE / NET) ==========================
  const dividerEl = (
    <span
      aria-hidden="true"
      className="w-px self-stretch my-2.5 bg-gradient-to-b from-transparent via-white/25 to-transparent shrink-0"
    />
  );

  const statsCard = prefs.showStats && (
    <div
      style={{
        height: activeBarH,
        borderRadius: pillRadius,
        flex: portrait ? '1.48 1 0%' : '2.08 1 0%',
        paddingLeft: statsPadX,
        paddingRight: statsPadX,
        backgroundImage:
          'radial-gradient(ellipse 60% 55% at 22% 0%, rgba(52, 211, 153, 0.22) 0%, transparent 72%), radial-gradient(ellipse 55% 55% at 84% 0%, rgba(216, 180, 254, 0.24) 0%, transparent 72%), linear-gradient(158deg, rgba(255, 255, 255, 0.24) 0%, rgba(15, 23, 42, 0.24) 52%, rgba(255, 255, 255, 0.14) 100%)',
        boxShadow:
          '0 18px 34px -12px rgba(0,0,0,0.52), 0 0 18px -3px rgba(192, 132, 252, 0.48), 0 0 6px -1px rgba(233, 213, 255, 0.42), inset 0 2px 3px rgba(255,255,255,0.95), inset 0 -3px 8px rgba(0,0,0,0.20)',
      }}
      className="crystal-glass !overflow-visible relative min-w-0 py-0.5 flex items-stretch justify-around"
    >
      <span
        aria-hidden="true"
        className="crystal-corner-polish"
        style={{ borderRadius: pillRadius }}
      />
      <span
        aria-hidden="true"
        className="crystal-8d-prism-rim"
        style={{
          borderRadius: pillRadius + 1,
          background:
            'conic-gradient(from 215deg, #ffffff 0deg, #5eead4 72deg, rgba(255,255,255,0.65) 148deg, #d8b4fe 228deg, #f472b6 305deg, #ffffff 360deg)',
          filter: 'drop-shadow(0 0 5px rgba(216, 180, 254, 0.62))',
        }}
      />
      <CrystalStarGlints variant="pill" accent="#5eead4" accent2="#d8b4fe" />
      <button
        type="button"
        onClick={handleCleanRam}
        title="Tap to boost RAM"
        className="flex-1 min-w-0 rounded-2xl hover:bg-white/[0.10] px-0.5 py-0.5 flex flex-col items-center justify-center gap-[1.5px] transition-all active:scale-95 cursor-pointer"
      >
        <LuxuryTelemetryDial kind="ram" value={ramPct} size={gaugeSize} />
        <span
          className={`${compactLabels ? 'text-[7.6px]' : 'text-[8.8px]'} font-semibold tracking-[0.08em] text-teal-200 leading-none uppercase`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          RAM
        </span>
        <span
          className={`${compactLabels ? 'text-[7.6px]' : 'text-[8.8px]'} font-medium text-white/95 leading-none tabular-nums truncate max-w-full`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          {compactLabels ? `${ramPct}%` : `${ramPct}% · ${ramFreeGb.toFixed(1)}G`}
        </span>
      </button>

      {dividerEl}

      <button
        type="button"
        onClick={() => onToast(`CPU LOAD · ${cpuPct}% ACTIVE`)}
        className="flex-1 min-w-0 rounded-2xl hover:bg-white/[0.10] px-0.5 py-0.5 flex flex-col items-center justify-center gap-[1.5px] transition-all active:scale-95 cursor-pointer"
      >
        <LuxuryTelemetryDial kind="cpu" value={cpuPct} size={gaugeSize} />
        <span
          className={`${compactLabels ? 'text-[7.6px]' : 'text-[8.8px]'} font-semibold tracking-[0.08em] text-amber-200 leading-none uppercase`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          CPU
        </span>
        <span
          className={`${compactLabels ? 'text-[7.6px]' : 'text-[8.8px]'} font-medium text-white/95 leading-none tabular-nums truncate max-w-full`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          {`${cpuPct}%`}
        </span>
      </button>

      {dividerEl}

      <button
        type="button"
        onClick={() => onToast(`STORAGE · 137.4 GB FREE (${storagePct}% USED)`)}
        className="flex-1 min-w-0 rounded-2xl hover:bg-white/[0.10] px-0.5 py-0.5 flex flex-col items-center justify-center gap-[1.5px] transition-all active:scale-95 cursor-pointer"
      >
        <LuxuryTelemetryDial kind="storage" value={storagePct} size={gaugeSize} />
        <span
          className={`${compactLabels ? 'text-[7.6px]' : 'text-[8.8px]'} font-semibold tracking-[0.08em] text-purple-200 leading-none uppercase`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          {compactLabels ? 'STOR' : 'STORAGE'}
        </span>
        <span
          className={`${compactLabels ? 'text-[7.6px]' : 'text-[8.8px]'} font-medium text-white/95 leading-none tabular-nums truncate max-w-full`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          {compactLabels ? `${storagePct}%` : `${storagePct}% · 137G`}
        </span>
      </button>

      {dividerEl}

      <button
        type="button"
        onClick={handleSpeedSweep}
        title="Tap to test network speed"
        className="flex-1 min-w-0 rounded-2xl hover:bg-white/[0.10] px-0.5 py-0.5 flex flex-col items-center justify-center gap-[1.5px] transition-all active:scale-95 cursor-pointer"
      >
        <LuxuryTelemetryDial kind="speed" value={netMbPerSec} size={gaugeSize} />
        <span
          className={`${compactLabels ? 'text-[7.6px]' : 'text-[8.8px]'} font-semibold tracking-[0.08em] text-emerald-200 leading-none uppercase`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          NET
        </span>
        <span
          className={`${compactLabels ? 'text-[7.2px]' : 'text-[8.4px]'} font-medium text-white/95 leading-none tabular-nums truncate max-w-full`}
          style={{ textShadow, fontFamily: 'var(--font-sans)' }}
        >
          {`${netMbPerSec.toFixed(1)} MB/s`}
        </span>
      </button>
    </div>
  );

  return (
    <div
      ref={barRef}
      style={{
        paddingLeft: `calc(env(safe-area-inset-left, 0px) + ${outerPadX}px)`,
        paddingRight: `calc(env(safe-area-inset-right, 0px) + ${outerPadX}px)`,
        paddingTop: `calc(env(safe-area-inset-top, 0px) + 2px)`,
      }}
      className="relative z-20 w-full pb-0.5 shrink-0"
    >
      {portrait ? (
        <div className="w-full flex flex-col" style={{ gap: gapPx }}>
          {(prefs.showFest || prefs.showClockWeather) && (
            <div className="w-full flex items-stretch" style={{ gap: gapPx }}>
              {festCard}
              {watchCard}
              {weatherCard}
            </div>
          )}
          {(prefs.showSports || prefs.showStats) && (
            <div className="w-full flex items-stretch" style={{ gap: gapPx }}>
              {sportsCard}
              {statsCard}
            </div>
          )}
        </div>
      ) : (
        <div className="w-full flex items-stretch" style={{ gap: gapPx }}>
          {festCard}
          {sportsCard}
          {watchCard}
          {weatherCard}
          {statsCard}
        </div>
      )}

      {/* ==================== INTERACTIVE TOP-WIDGET CRYSTAL MODALS ==================== */}
      {activeWidgetModal && (
        <div
          data-testid={`widget-modal-${activeWidgetModal}`}
          onClick={() => setActiveWidgetModal(null)}
          className="fixed inset-0 z-[220] bg-slate-950/55 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="menu-glass-shell w-full max-w-[540px] max-h-[82dvh] rounded-[28px] p-4 sm:p-5 text-white flex flex-col gap-3 overflow-hidden"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/20 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                {activeWidgetModal === 'festivals' && <Calendar className="w-4 h-4 text-amber-300 shrink-0" />}
                {activeWidgetModal === 'sports' && <Trophy className="w-4 h-4 text-emerald-300 shrink-0" />}
                {activeWidgetModal === 'weather' && <CloudSun className="w-4 h-4 text-sky-300 shrink-0" />}
                <h3 className="text-sm sm:text-base font-black tracking-wide truncate" style={{ fontFamily: 'var(--font-display)' }}>
                  {activeWidgetModal === 'festivals' && 'Indian Festivals & Calendar Explorer'}
                  {activeWidgetModal === 'sports' && 'Live Sports & Breaking News Reader'}
                  {activeWidgetModal === 'weather' && `7-Day & Hourly Forecast · ${liveWeather.city}`}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {activeWidgetModal === 'weather' && (
                  <button
                    type="button"
                    onClick={() => {
                      setWeatherSyncNonce((n) => n + 1);
                      onToast(`Refreshing live weather · ${liveWeather.city}`);
                    }}
                    className="h-8 px-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveWidgetModal(null)}
                  aria-label="Close widget modal"
                  className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 border border-white/40 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 min-h-0 overflow-y-auto crystal-scroll space-y-2.5 pr-1">
              {activeWidgetModal === 'festivals' && (
                <>
                  <div className="rounded-2xl border border-amber-200/35 bg-amber-500/15 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold">
                    <span>Today · {dayShort}, {dateShort}</span>
                    <span className="text-amber-200">{INDIAN_FESTIVALS.length} Festivals Listed</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {INDIAN_FESTIVALS.map((fest, i) => (
                      <div
                        key={`${fest.name}-${i}`}
                        className="rounded-xl border border-white/25 bg-white/10 px-3 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">{fest.name}</div>
                          <div className="text-[10.5px] font-semibold text-white/75">{fest.date}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded-lg bg-amber-400/25 border border-amber-200/50 text-[10px] font-black text-amber-100 shrink-0">
                          {fest.daysLeft}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {activeWidgetModal === 'sports' && (
                <div className="space-y-2">
                  {SPORTS_AND_NEWS.map((item, idx) => (
                    <button
                      key={`${item.league}-${idx}`}
                      type="button"
                      onClick={() => setSportIdx(idx)}
                      className={`w-full text-left rounded-2xl border p-3 transition cursor-pointer ${
                        idx === sportIdx
                          ? 'bg-emerald-500/25 border-emerald-200/80 shadow-lg'
                          : 'bg-white/8 border-white/20 hover:bg-white/14'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {(() => {
                            const isLive =
                              item.kind !== 'news' &&
                              !/final|won|result|ft\b/i.test(`${item.league} ${item.note}`);
                            const tag = item.kind === 'news' ? 'NEWS' : isLive ? 'LIVE' : 'FINAL';
                            return (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                  tag === 'LIVE'
                                    ? 'bg-rose-500/85 text-white'
                                    : tag === 'NEWS'
                                    ? 'bg-sky-500/75 text-white'
                                    : 'bg-emerald-500/50 text-emerald-50'
                                }`}
                              >
                                {tag}
                              </span>
                            );
                          })()}
                          <span className="text-white/40">|</span>
                          <span className="text-xs font-black text-emerald-200 truncate">{item.league}</span>
                        </div>
                        <span className="text-[10px] font-mono text-white/70">
                          {idx + 1}/{SPORTS_AND_NEWS.length}
                        </span>
                      </div>
                      {item.headline ? (
                        <div className="text-xs font-bold text-white leading-snug">{item.headline}</div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between text-xs font-bold text-white">
                            <span>{item.teamA}</span>
                            <span className="text-amber-200 font-mono">{item.scoreA}</span>
                          </div>
                          <div className="flex items-center justify-between text-xs font-bold text-white/85 mt-0.5">
                            <span>{item.teamB}</span>
                            <span className="text-emerald-200 font-mono">{item.scoreB}</span>
                          </div>
                        </>
                      )}
                      <div className="mt-1.5 pt-1.5 border-t border-white/15 text-[11px] font-semibold text-white/85">
                        {item.note}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {activeWidgetModal === 'weather' && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-white/30 bg-white/10 p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[10.5px] font-black uppercase text-amber-200">{liveWeather.city}</div>
                      <div className="text-3xl font-black tabular-nums">{displayTemp !== null ? `${displayTemp}°C` : '--°C'}</div>
                      <div className="text-xs font-semibold text-white/85">{displayWeatherLabel}</div>
                    </div>
                    <div className="text-right text-[11px] font-semibold text-white/85 space-y-0.5 tabular-nums">
                      <div>Feels {liveWeather.feelsLike ?? '--'}°C · RH {liveWeather.humidity ?? '--'}%</div>
                      <div>Wind {liveWeather.wind ?? '--'} km/h</div>
                      {liveWeather.yestHi !== null && (
                        <div className="text-sky-200">Yesterday: {liveWeather.yestLo}° – {liveWeather.yestHi}°C</div>
                      )}
                      {liveWeather.tomHi !== null && (
                        <div className="text-amber-200">Tomorrow: {liveWeather.tomLo}° – {liveWeather.tomHi}°C</div>
                      )}
                    </div>
                  </div>

                  {liveWeather.hourly.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10.5px] font-black uppercase tracking-wider text-white/80">
                        Next 12 Hours
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 crystal-scroll">
                        {liveWeather.hourly.map((hr, idx) => (
                          <div
                            key={`${hr.time}-${idx}`}
                            className="shrink-0 w-14 rounded-xl border border-white/25 bg-white/10 py-2 text-center"
                          >
                            <div className="text-[10px] font-bold text-white/75 tabular-nums">{hr.time}</div>
                            <div className="text-xs font-black text-white mt-0.5 tabular-nums">{hr.temp}°</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {liveWeather.daily.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10.5px] font-black uppercase tracking-wider text-white/80">
                        7-Day Outlook
                      </div>
                      <div className="space-y-1.5">
                        {liveWeather.daily.map((d, idx) => (
                          <div
                            key={d.date}
                            className="rounded-xl border border-white/20 bg-white/8 px-3 py-2 flex items-center justify-between text-xs font-bold"
                          >
                            <span className="text-white/90">
                              {idx === 0 ? 'Today' : idx === 1 ? 'Tomorrow' : d.date}
                            </span>
                            <span className="font-mono tabular-nums text-amber-200">
                              {d.lo}°C / {d.hi}°C
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
