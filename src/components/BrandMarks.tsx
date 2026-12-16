import React, { useEffect, useRef, useState } from 'react';
import iconYttv from '../assets/images/yttv_gold_medallion_nb3_1797153273941.jpg';
import iconStv from '../assets/images/stv_real_v5_1797074844433.jpg';
import iconSmusic from '../assets/images/smusic_real_v5_1797074845859.jpg';
import iconIptv from '../assets/images/iptv_real_v5_1797074844128.jpg';
import iconJiotv from '../assets/images/jiotv_gold_medallion_nb3_1797153272402.jpg';
import iconSott from '../assets/images/sott_orb_v2_1797070023532.jpg';
import iconMusicPlayer from '../assets/images/musicplayer_orb_v2_1797070025887.jpg';
import iconVideoPlayer from '../assets/images/videoplayer_orb_v2_1797070027119.jpg';
import iconRadioMusic from '../assets/images/icon_radio_music.png';
import iconMessagePlus from '../assets/images/message_plus_medallion_1797234295188.jpg';
import iconRainbowCrystal from '../assets/images/rainbow_crystal_icon_1797336874326.jpg';

/** Flagship Rainbow Crystal Prism App Icon for Alpha + (Home Menu, Settings, Windows App) */
export const RainbowCrystalAppIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 38,
  className = '',
}) => (
  <span
    style={{
      width: size,
      height: size,
      padding: '1.5px',
      background:
        'conic-gradient(from 200deg, rgba(255,255,255,0.96) 0deg, rgba(125,211,252,0.85) 60deg, rgba(196,181,253,0.85) 120deg, rgba(249,168,212,0.85) 180deg, rgba(253,224,71,0.85) 240deg, rgba(134,239,172,0.85) 300deg, rgba(255,255,255,0.96) 360deg)',
      boxShadow:
        '0 8px 18px -6px rgba(0,0,0,0.45), inset 0 1px 2px rgba(255,255,255,0.95)',
    }}
    className={`relative inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden select-none ${className}`}
  >
    <span className="relative w-full h-full rounded-full overflow-hidden block">
      <img
        src={iconRainbowCrystal}
        alt="Alpha + Rainbow Crystal Prism Icon"
        width={size}
        height={size}
        draggable={false}
        className="w-full h-full object-cover scale-[1.12] pointer-events-none select-none"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            'radial-gradient(ellipse 68% 34% at 50% 8%, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.06) 54%, transparent 100%)',
        }}
      />
    </span>
  </span>
);

/** Flagship Home Luxury 3D Crystal Command Matrix Emblem for Menu & Settings */
export const LuxuryMenuCommandIcon: React.FC<{ size?: number }> = ({ size = 21 }) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] shrink-0"
    >
      <defs>
        <linearGradient id={`${uid}_a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#A5F3FC" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id={`${uid}_b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#F472B6" />
          <stop offset="100%" stopColor="#A855F7" />
        </linearGradient>
        <linearGradient id={`${uid}_c`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DCFCE7" />
          <stop offset="55%" stopColor="#4ADE80" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      {/* 4 Sculpted Faceted Crystal Tiles */}
      <rect x="7" y="7" width="14" height="14" rx="4.5" fill={`url(#${uid}_a)`} stroke="#FFFFFF" strokeWidth="1.2" />
      <rect x="27" y="7" width="14" height="14" rx="7" fill={`url(#${uid}_b)`} stroke="#FFFFFF" strokeWidth="1.2" />
      <rect x="7" y="27" width="14" height="14" rx="7" fill={`url(#${uid}_c)`} stroke="#FFFFFF" strokeWidth="1.2" />
      <rect x="27" y="27" width="14" height="14" rx="4.5" fill="#FFFFFF" fillOpacity="0.92" stroke="#E0F2FE" strokeWidth="1.2" />
      {/* Center Diamond Star Pivot */}
      <path
        d="M24 18.5 L25.6 22.4 L29.5 24 L25.6 25.6 L24 29.5 L22.4 25.6 L18.5 24 L22.4 22.4 Z"
        fill="#FFFBEB"
      />
    </svg>
  );
};

const NANO_BANANA_ICONS: Record<
  string,
  { src: string; alt: string; roundScale?: number; goldenBezel?: boolean }
> = {
  YOUTUBE: { src: iconYttv, alt: 'YT TV brushed gold 3D medallion', roundScale: 1.18 },
  STV: { src: iconStv, alt: 'S.TV Smart TV Hub medallion', roundScale: 1.11 },
  S_ONLINE_MUSIC: { src: iconSmusic, alt: 'S.MUSIC emerald medallion', roundScale: 1.04 },
  IPTV: { src: iconIptv, alt: 'IPTV golden medallion', roundScale: 1.07 },
  JIOTV: { src: iconJiotv, alt: 'Jio TV+ brushed gold 3D medallion', roundScale: 1.18 },
  S_OTT: { src: iconSott, alt: 'S.OTT golden cinema medallion', roundScale: 1.18 },
  MESSAGE_PLUS: { src: iconMessagePlus, alt: 'Message+ brushed gold 3D medallion', roundScale: 1.25 },
  OFFLINE_MUSIC: { src: iconMusicPlayer, alt: 'Music Player+ golden vinyl medallion', roundScale: 1.18 },
  OFFLINE_VIDEO: { src: iconVideoPlayer, alt: 'Video Player+ golden reel medallion', roundScale: 1.07 },
  RADIO: { src: iconRadioMusic, alt: 'Radio & Music golden retro medallion', roundScale: 1.03, goldenBezel: true },
};

export const MEDALLION_ASSETS = {
  YOUTUBE: iconYttv,
  STV: iconStv,
  SMUSIC: iconSmusic,
  IPTV: iconIptv,
  JIOTV: iconJiotv,
  SOTT: iconSott,
  MUSIC_PLAYER: iconMusicPlayer,
  VIDEO_PLAYER: iconVideoPlayer,
  RADIO: iconRadioMusic,
  MESSAGE_PLUS: iconMessagePlus,
  RAINBOW: iconRainbowCrystal,
} as const;

interface BrandMarkProps {
  brand: string;
  size?: number;
  round?: boolean;
}

/** Utility: rounded rectangle path */
function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Utility: 4-point diamond star sparkle */
function drawSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color = '#FFFBEB',
  alpha = 0.95
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = r * 1.4;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Utility: 5-point 3D faceted star */
function drawFiveStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string | CanvasGradient,
  stroke?: string
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.2, outerR * 0.08);
    ctx.stroke();
  }
}

/** Utility: 3D metallic circular "+" medallion badge */
function drawPlusMedallion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rimColors: [string, string, string],
  coreColors: [string, string],
  plusColor = '#FFFBEB'
) {
  ctx.save();
  // Cast drop shadow
  ctx.shadowColor = 'rgba(0,0,0,0.62)';
  ctx.shadowBlur = r * 0.55;
  ctx.shadowOffsetY = r * 0.2;

  // Outer metallic rim
  const rimGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rimGrad.addColorStop(0, rimColors[0]);
  rimGrad.addColorStop(0.5, rimColors[1]);
  rimGrad.addColorStop(1, rimColors[2]);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.restore();

  // Inner core
  const innerR = r * 0.8;
  const coreGrad = ctx.createRadialGradient(
    cx - innerR * 0.3,
    cy - innerR * 0.3,
    innerR * 0.1,
    cx,
    cy,
    innerR
  );
  coreGrad.addColorStop(0, coreColors[0]);
  coreGrad.addColorStop(1, coreColors[1]);
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.fillStyle = coreGrad;
  ctx.fill();

  // Convex glass reflection
  const gloss = ctx.createLinearGradient(cx, cy - innerR, cx, cy + innerR * 0.1);
  gloss.addColorStop(0, 'rgba(255,255,255,0.48)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath();
  ctx.ellipse(cx, cy - innerR * 0.36, innerR * 0.72, innerR * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = gloss;
  ctx.fill();

  // Embossed "+" symbol
  ctx.save();
  ctx.strokeStyle = plusColor;
  ctx.lineWidth = r * 0.28;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.48)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  const arm = innerR * 0.54;
  ctx.beginPath();
  ctx.moveTo(cx, cy - arm);
  ctx.lineTo(cx, cy + arm);
  ctx.moveTo(cx - arm, cy);
  ctx.lineTo(cx + arm, cy);
  ctx.stroke();
  ctx.restore();
}

/** Shared squircle glass specular finish & metallic outer bevel */
function finishSquircleGlass(
  ctx: CanvasRenderingContext2D,
  pad: number,
  inner: number,
  radius: number,
  rimColor = 'rgba(255,255,255,0.78)',
  topGlossAlpha = 0.28
) {
  // Subtle top liquid-glass meniscus arc
  ctx.save();
  roundRectPath(ctx, pad, pad, inner, inner, radius);
  ctx.clip();
  const topGloss = ctx.createLinearGradient(0, pad, 0, pad + inner * 0.44);
  topGloss.addColorStop(0, `rgba(255,255,255,${topGlossAlpha})`);
  topGloss.addColorStop(0.55, `rgba(255,255,255,${topGlossAlpha * 0.24})`);
  topGloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath();
  ctx.ellipse(
    pad + inner / 2,
    pad + inner * 0.08,
    inner * 0.72,
    inner * 0.36,
    0,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = topGloss;
  ctx.fill();

  // Bottom caustic bounce
  const botGloss = ctx.createLinearGradient(0, pad + inner * 0.78, 0, pad + inner);
  botGloss.addColorStop(0, 'rgba(255,255,255,0)');
  botGloss.addColorStop(1, 'rgba(255,255,255,0.22)');
  ctx.fillStyle = botGloss;
  ctx.fillRect(pad, pad + inner * 0.78, inner, inner * 0.22);
  ctx.restore();

  // Crisp outer 3D bevel rim
  roundRectPath(ctx, pad + 1.5, pad + 1.5, inner - 3, inner - 3, radius - 1.5);
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 3.2;
  ctx.stroke();
}

/**
 * Master 3D Studio Canvas Icon Painter (256x256 logical coordinate space)
 * Faithfully matches and elevates all 9 icons from the user's S.TV+ launcher screenshot
 */
function paintBrandIcon(ctx: CanvasRenderingContext2D, brand: string) {
  const S = 256;
  const pad = 10;
  const inner = S - pad * 2;
  const radius = 52;
  const cx = S / 2;
  const cy = S / 2;

  ctx.clearRect(0, 0, S, S);

  // Soft volumetric base shadow underneath squircle
  ctx.save();
  roundRectPath(ctx, pad, pad + 3, inner, inner, radius);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 9;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fill();
  ctx.restore();

  // Begin clipped squircle interior
  ctx.save();
  roundRectPath(ctx, pad, pad, inner, inner, radius);
  ctx.clip();

  switch (brand) {
    // =========================================================================
    // 1. YT TV — Golden-Crimson Sunburst, Filmstrip, Chrome TV Play, Cast & "+"
    // =========================================================================
    case 'YOUTUBE': {
      const bg = ctx.createRadialGradient(cx, cy - 6, 12, cx, cy, inner * 0.74);
      bg.addColorStop(0, '#FFFDE0');
      bg.addColorStop(0.24, '#FBBF24');
      bg.addColorStop(0.55, '#DC2626');
      bg.addColorStop(0.84, '#991B1B');
      bg.addColorStop(1, '#5B0D0D');
      ctx.fillStyle = bg;
      ctx.fillRect(pad, pad, inner, inner);

      // Dramatic volumetric golden sunburst beams
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        ctx.save();
        ctx.translate(cx, cy - 4);
        ctx.rotate(a);
        const ray = ctx.createLinearGradient(0, 0, 0, -155);
        ray.addColorStop(0, 'rgba(255,251,210,0.62)');
        ray.addColorStop(0.55, 'rgba(251,191,36,0.22)');
        ray.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = ray;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-12, -155);
        ctx.lineTo(12, -155);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Swirling 3D metallic filmstrip ribbon wrapping behind bottom-left & right
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 6;
      const filmGrad = ctx.createLinearGradient(12, 160, 244, 196);
      filmGrad.addColorStop(0, '#5C2214');
      filmGrad.addColorStop(0.28, '#FDE68A');
      filmGrad.addColorStop(0.52, '#7C2D12');
      filmGrad.addColorStop(0.78, '#FDBA74');
      filmGrad.addColorStop(1, '#451A03');
      ctx.beginPath();
      ctx.moveTo(-8, 164);
      ctx.bezierCurveTo(60, 224, 150, 148, 264, 166);
      ctx.lineTo(264, 206);
      ctx.bezierCurveTo(154, 192, 62, 260, -8, 202);
      ctx.closePath();
      ctx.fillStyle = filmGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,245,205,0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Sprocket perforations along the filmstrip
      ctx.fillStyle = 'rgba(40, 12, 8, 0.85)';
      for (let t = 0.06; t <= 0.94; t += 0.075) {
        const x = -8 + t * 272;
        const y = 178 + Math.sin(t * Math.PI * 1.9) * 20;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.cos(t * Math.PI * 1.9) * 0.24);
        ctx.fillRect(-5, -13, 10, 6);
        ctx.fillRect(-5, 7, 10, 6);
        ctx.restore();
      }
      ctx.restore();

      // Top-right 3D Broadcast/Cast signal waves
      ctx.save();
      ctx.shadowColor = 'rgba(90, 0, 0, 0.65)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
      const castX = 186;
      const castY = 74;
      [48, 32, 16].forEach((rad, idx) => {
        ctx.beginPath();
        ctx.arc(castX, castY, rad, -Math.PI * 0.48, -0.02);
        ctx.strokeStyle = idx === 0 ? '#FFFFFF' : '#FFE4E6';
        ctx.lineWidth = idx === 2 ? 7 : 8.5;
        ctx.lineCap = 'round';
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.arc(castX + 3, castY - 3, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();

      // Center 3D Brushed-Chrome Metallic TV Frame
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.68)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 12;
      const chromeFrame = ctx.createLinearGradient(42, 62, 214, 186);
      chromeFrame.addColorStop(0, '#FFFFFF');
      chromeFrame.addColorStop(0.24, '#E2E8F0');
      chromeFrame.addColorStop(0.5, '#94A3B8');
      chromeFrame.addColorStop(0.76, '#F8FAFC');
      chromeFrame.addColorStop(1, '#475569');
      roundRectPath(ctx, 42, 66, 166, 118, 32);
      ctx.fillStyle = chromeFrame;
      ctx.fill();
      ctx.restore();

      // Inner dark bezel lip
      roundRectPath(ctx, 50, 74, 150, 102, 25);
      ctx.fillStyle = '#450A0A';
      ctx.fill();

      // Glossy 3D Crimson TV Screen
      const screenGrad = ctx.createLinearGradient(54, 78, 54, 174);
      screenGrad.addColorStop(0, '#FF5C5C');
      screenGrad.addColorStop(0.35, '#E11D48');
      screenGrad.addColorStop(0.75, '#B91C1C');
      screenGrad.addColorStop(1, '#7F1D1D');
      roundRectPath(ctx, 54, 78, 142, 94, 21);
      ctx.fillStyle = screenGrad;
      ctx.fill();

      // Liquid glass dome curve on screen
      ctx.save();
      roundRectPath(ctx, 54, 78, 142, 94, 21);
      ctx.clip();
      const sGloss = ctx.createLinearGradient(0, 78, 0, 130);
      sGloss.addColorStop(0, 'rgba(255,255,255,0.48)');
      sGloss.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.beginPath();
      ctx.ellipse(125, 86, 86, 36, 0, 0, Math.PI * 2);
      ctx.fillStyle = sGloss;
      ctx.fill();
      ctx.restore();

      // 3D Sculpted White Play Triangle
      ctx.save();
      ctx.shadowColor = 'rgba(60, 0, 0, 0.58)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 6;
      const playGrad = ctx.createLinearGradient(106, 98, 156, 152);
      playGrad.addColorStop(0, '#FFFFFF');
      playGrad.addColorStop(0.7, '#F1F5F9');
      playGrad.addColorStop(1, '#CBD5E1');
      ctx.beginPath();
      ctx.moveTo(106, 99);
      ctx.lineTo(156, 125);
      ctx.lineTo(106, 151);
      ctx.closePath();
      ctx.fillStyle = playGrad;
      ctx.fill();
      ctx.restore();

      // Golden diamond sparkles & stars
      drawFiveStar(ctx, 74, 42, 10, 4.5, '#FEF08A');
      drawFiveStar(ctx, 144, 214, 9, 4, '#FDE68A');
      drawSparkle(ctx, 36, 94, 14, '#FFFBEB');
      drawSparkle(ctx, 214, 142, 11, '#FEF08A');
      drawSparkle(ctx, 52, 210, 9, '#FFFBEB', 0.8);
      break;
    }

    // =========================================================================
    // 2. S.MUSIC — Emerald-Jade Velvet, 24K Gold Frame, Vinyl, Gold Headphones, Clef
    // =========================================================================
    case 'S_ONLINE_MUSIC': {
      const bg = ctx.createRadialGradient(cx, cy, 14, cx, cy, inner * 0.78);
      bg.addColorStop(0, '#0D6E52');
      bg.addColorStop(0.45, '#054434');
      bg.addColorStop(0.85, '#032920');
      bg.addColorStop(1, '#021B15');
      ctx.fillStyle = bg;
      ctx.fillRect(pad, pad, inner, inner);

      // Radiant emerald halo behind vinyl
      const aura = ctx.createRadialGradient(cx, cy + 4, 20, cx, cy + 4, 104);
      aura.addColorStop(0, 'rgba(52, 211, 153, 0.7)');
      aura.addColorStop(0.55, 'rgba(16, 185, 129, 0.25)');
      aura.addColorStop(1, 'rgba(5, 150, 105, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 104, 0, Math.PI * 2);
      ctx.fill();

      // Ornate gold double inner frame
      roundRectPath(ctx, pad + 11, pad + 11, inner - 22, inner - 22, radius - 10);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.62)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Glossy 3D Vinyl Record Disc
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.72)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      const vGrad = ctx.createRadialGradient(cx - 18, cy - 18, 6, cx, cy + 8, 66);
      vGrad.addColorStop(0, '#374151');
      vGrad.addColorStop(0.35, '#111827');
      vGrad.addColorStop(0.75, '#064E3B');
      vGrad.addColorStop(1, '#022C22');
      ctx.beginPath();
      ctx.arc(cx, cy + 8, 66, 0, Math.PI * 2);
      ctx.fillStyle = vGrad;
      ctx.fill();
      ctx.restore();

      // Concentric metallic vinyl grooves + light reflection wedge
      [56, 46, 36, 26].forEach((gr, idx) => {
        ctx.beginPath();
        ctx.arc(cx, cy + 8, gr, 0, Math.PI * 2);
        ctx.strokeStyle =
          idx % 2 === 0 ? 'rgba(253, 230, 138, 0.36)' : 'rgba(110, 231, 183, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      });

      // Swinging emerald-gold sound ribbon around bottom
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + 8, 78, 0.15 * Math.PI, 0.85 * Math.PI);
      const ribGrad = ctx.createLinearGradient(44, 180, 212, 180);
      ribGrad.addColorStop(0, 'rgba(52,211,153,0)');
      ribGrad.addColorStop(0.5, 'rgba(253,224,71,0.85)');
      ribGrad.addColorStop(1, 'rgba(52,211,153,0)');
      ctx.strokeStyle = ribGrad;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();

      // Sculpted 24K Gold Headphones Arch
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.68)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 8;
      const goldBand = ctx.createLinearGradient(50, 48, 206, 172);
      goldBand.addColorStop(0, '#FFFBEB');
      goldBand.addColorStop(0.28, '#FACC15');
      goldBand.addColorStop(0.55, '#B45309');
      goldBand.addColorStop(0.8, '#FDE047');
      goldBand.addColorStop(1, '#78350F');
      ctx.beginPath();
      ctx.arc(cx, cy + 6, 76, Math.PI * 1.02, -Math.PI * 0.02);
      ctx.strokeStyle = goldBand;
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Inner emerald neon trim along headband
      ctx.beginPath();
      ctx.arc(cx, cy + 6, 68, Math.PI * 1.06, -Math.PI * 0.06);
      ctx.strokeStyle = '#6EE7B7';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Left & Right 3D Metallic Gold Earcups
      const drawEarCup = (x: number, isLeft: boolean) => {
        const cupGrad = ctx.createLinearGradient(x, 114, x + 32, 184);
        cupGrad.addColorStop(0, '#FFFBEB');
        cupGrad.addColorStop(0.32, '#FBBF24');
        cupGrad.addColorStop(0.68, '#92400E');
        cupGrad.addColorStop(1, '#FDE047');
        roundRectPath(ctx, x, 114, 30, 68, 15);
        ctx.fillStyle = cupGrad;
        ctx.fill();
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Cushion pad
        roundRectPath(ctx, isLeft ? x + 22 : x - 6, 120, 14, 56, 7);
        ctx.fillStyle = '#064E3B';
        ctx.fill();
      };
      drawEarCup(40, true);
      drawEarCup(186, false);
      ctx.restore();

      // Center Radiant 3D Golden Treble Clef / Music Emblem
      ctx.save();
      ctx.shadowColor = '#FDE047';
      ctx.shadowBlur = 18;
      const clefGrad = ctx.createLinearGradient(104, 72, 152, 186);
      clefGrad.addColorStop(0, '#FFFBEB');
      clefGrad.addColorStop(0.45, '#FDE047');
      clefGrad.addColorStop(1, '#D97706');
      ctx.strokeStyle = clefGrad;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(136, 72);
      ctx.bezierCurveTo(156, 74, 154, 108, 126, 122);
      ctx.bezierCurveTo(100, 134, 102, 166, 128, 168);
      ctx.bezierCurveTo(152, 170, 156, 142, 134, 136);
      ctx.bezierCurveTo(118, 132, 116, 150, 128, 152);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(134, 68);
      ctx.lineTo(126, 184);
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 6.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(118, 184, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#FDE047';
      ctx.fill();
      ctx.restore();

      drawSparkle(ctx, 64, 64, 11, '#A7F3D0');
      drawSparkle(ctx, 198, 66, 12, '#FEF08A');
      drawSparkle(ctx, 186, 206, 9, '#6EE7B7');
      break;
    }

    // =========================================================================
    // 3. S.OTT — Luminous 24K Gold Clapperboard, Sculpted 3D Star & Filmstrip
    // =========================================================================
    case 'S_OTT': {
      const bg = ctx.createRadialGradient(90, 68, 14, cx, cy, inner * 0.84);
      bg.addColorStop(0, '#FFFCE0');
      bg.addColorStop(0.32, '#FACC15');
      bg.addColorStop(0.68, '#D97706');
      bg.addColorStop(1, '#78350F');
      ctx.fillStyle = bg;
      ctx.fillRect(pad, pad, inner, inner);

      // Sunbeams
      for (let i = 0; i < 12; i++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((i / 12) * Math.PI * 2);
        ctx.fillStyle = 'rgba(255,251,220,0.18)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-14, -150);
        ctx.lineTo(14, -150);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Filmstrip ribbon curling around lower left
      ctx.save();
      ctx.shadowColor = 'rgba(70,30,0,0.55)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(10, 174);
      ctx.quadraticCurveTo(90, 214, 184, 182);
      ctx.lineTo(184, 214);
      ctx.quadraticCurveTo(92, 246, 10, 208);
      ctx.closePath();
      ctx.fillStyle = '#451A03';
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      for (let k = 0; k < 8; k++) {
        ctx.fillRect(22 + k * 20, 192 + Math.sin(k * 0.6) * 10, 9, 6);
      }
      ctx.restore();

      // 3D Clapperboard Slate Body
      ctx.save();
      ctx.shadowColor = 'rgba(69, 26, 3, 0.65)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 10;

      // Hinged upper clapper arm (tilted open)
      ctx.save();
      ctx.translate(54, 86);
      ctx.rotate(-0.2);
      const barGrad = ctx.createLinearGradient(0, -28, 148, 0);
      barGrad.addColorStop(0, '#5C2C0C');
      barGrad.addColorStop(0.5, '#3B1806');
      barGrad.addColorStop(1, '#78350F');
      roundRectPath(ctx, 0, -28, 148, 28, 7);
      ctx.fillStyle = barGrad;
      ctx.fill();
      ctx.save();
      roundRectPath(ctx, 0, -28, 148, 28, 7);
      ctx.clip();
      ctx.fillStyle = '#FDE047';
      for (let s = 14; s < 148; s += 30) {
        ctx.beginPath();
        ctx.moveTo(s, -28);
        ctx.lineTo(s + 14, -28);
        ctx.lineTo(s + 2, 0);
        ctx.lineTo(s - 12, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      roundRectPath(ctx, 0, -28, 148, 28, 7);
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();

      // Main slate board
      const slateGrad = ctx.createLinearGradient(52, 88, 206, 202);
      slateGrad.addColorStop(0, '#6B3410');
      slateGrad.addColorStop(0.45, '#3F1D08');
      slateGrad.addColorStop(1, '#261004');
      roundRectPath(ctx, 54, 92, 148, 108, 16);
      ctx.fillStyle = slateGrad;
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Slate top stripe bar
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(58, 96, 140, 12);
      ctx.restore();

      // Sculpted 3D Golden Star centered on slate
      ctx.save();
      ctx.shadowColor = 'rgba(250, 204, 21, 0.8)';
      ctx.shadowBlur = 16;
      const starGrad = ctx.createLinearGradient(96, 114, 160, 186);
      starGrad.addColorStop(0, '#FFFBEB');
      starGrad.addColorStop(0.42, '#FDE047');
      starGrad.addColorStop(0.8, '#F59E0B');
      starGrad.addColorStop(1, '#B45309');
      drawFiveStar(ctx, 128, 152, 36, 15, starGrad, '#FFFBEB');
      ctx.restore();

      drawSparkle(ctx, 206, 48, 14, '#FFFBEB');
      drawSparkle(ctx, 42, 134, 11, '#FEF08A');
      drawSparkle(ctx, 202, 206, 10, '#FFFBEB');
      break;
    }

    // =========================================================================
    // 4. JIO TV — Ruby-Pink Squircle, Domed "Jio" Sphere + Golden Broadcast Tower + "+"
    // =========================================================================
    case 'JIOTV': {
      const bg = ctx.createRadialGradient(84, 62, 16, cx, cy, inner * 0.85);
      bg.addColorStop(0, '#FF8FA3');
      bg.addColorStop(0.35, '#F43F5E');
      bg.addColorStop(0.75, '#BE123C');
      bg.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = bg;
      ctx.fillRect(pad, pad, inner, inner);

      // Left-Center 3D Gold-Rimmed Ruby "Jio" Sphere
      const jx = 104;
      const jy = 128;
      ctx.save();
      ctx.shadowColor = 'rgba(80, 0, 18, 0.65)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 9;
      const ringGrad = ctx.createLinearGradient(34, 56, 172, 198);
      ringGrad.addColorStop(0, '#FFFBEB');
      ringGrad.addColorStop(0.35, '#FDE047');
      ringGrad.addColorStop(0.7, '#D97706');
      ringGrad.addColorStop(1, '#FEF3C7');
      ctx.beginPath();
      ctx.arc(jx, jy, 68, 0, Math.PI * 2);
      ctx.fillStyle = ringGrad;
      ctx.fill();
      ctx.restore();

      const orbGrad = ctx.createRadialGradient(jx - 20, jy - 24, 8, jx, jy, 61);
      orbGrad.addColorStop(0, '#FF6B81');
      orbGrad.addColorStop(0.45, '#DC2626');
      orbGrad.addColorStop(0.85, '#991B1B');
      orbGrad.addColorStop(1, '#6B0F1A');
      ctx.beginPath();
      ctx.arc(jx, jy, 61, 0, Math.PI * 2);
      ctx.fillStyle = orbGrad;
      ctx.fill();

      const orbGloss = ctx.createLinearGradient(jx, jy - 60, jx, jy - 6);
      orbGloss.addColorStop(0, 'rgba(255,255,255,0.52)');
      orbGloss.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.beginPath();
      ctx.ellipse(jx, jy - 28, 44, 22, 0, 0, Math.PI * 2);
      ctx.fillStyle = orbGloss;
      ctx.fill();

      ctx.save();
      ctx.shadowColor = 'rgba(70, 0, 10, 0.6)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.font = '900 58px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('Jio', jx, jy + 4);
      ctx.restore();

      // Right 3D Golden Broadcast Radio Tower + Signal Waves (exact image_1a24a2f0.png detail)
      const tx = 196;
      const ty = 74;
      ctx.save();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      // Signal arcs left & right of tower tip
      [16, 28, 40].forEach((rad) => {
        ctx.beginPath();
        ctx.arc(tx, ty, rad, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
      });
      // Tower truss
      const towerGrad = ctx.createLinearGradient(tx - 16, ty, tx + 16, 174);
      towerGrad.addColorStop(0, '#FFFBEB');
      towerGrad.addColorStop(0.5, '#F59E0B');
      towerGrad.addColorStop(1, '#78350F');
      ctx.strokeStyle = towerGrad;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(tx, ty + 4);
      ctx.lineTo(tx - 16, 162);
      ctx.moveTo(tx, ty + 4);
      ctx.lineTo(tx + 16, 162);
      ctx.moveTo(tx - 8, 114);
      ctx.lineTo(tx + 8, 114);
      ctx.moveTo(tx - 12, 138);
      ctx.lineTo(tx + 12, 138);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tx, ty + 2, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFBEB';
      ctx.fill();
      ctx.restore();

      drawSparkle(ctx, 48, 56, 12, '#FFFBEB');
      drawSparkle(ctx, 52, 206, 11, '#FDE68A');
      break;
    }

    // =========================================================================
    // 5. IPTV — Exact 3 Fanned Luxury Cards: MOVIES · LIVE TV (24K Gold) · SPORTS
    // =========================================================================
    case 'IPTV': {
      const bg = ctx.createRadialGradient(cx, cy - 18, 10, cx, cy, inner * 0.82);
      bg.addColorStop(0, '#302418');
      bg.addColorStop(0.55, '#19130D');
      bg.addColorStop(1, '#0D0906');
      ctx.fillStyle = bg;
      ctx.fillRect(pad, pad, inner, inner);

      // Ornate double 24K gold inset rim
      roundRectPath(ctx, pad + 11, pad + 11, inner - 22, inner - 22, radius - 10);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Warm golden radial ambient glow behind cards
      const glow = ctx.createRadialGradient(cx, cy + 4, 8, cx, cy + 4, 96);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.50)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 96, 0, Math.PI * 2);
      ctx.fill();

      // Glowing gold backing diamond card
      ctx.save();
      ctx.translate(cx, cy + 12);
      ctx.rotate(-0.36);
      const backG = ctx.createLinearGradient(-46, -54, 46, 54);
      backG.addColorStop(0, '#FFFBEB');
      backG.addColorStop(0.5, '#F59E0B');
      backG.addColorStop(1, '#92400E');
      roundRectPath(ctx, -44, -56, 88, 112, 14);
      ctx.fillStyle = backG;
      ctx.fill();
      ctx.restore();

      // Helper for the left (MOVIES) & right (SPORTS) obsidian-gold cards
      const drawSideCard = (tx: number, ty: number, rot: number, label: string, kind: 'movies' | 'sports') => {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(rot);
        ctx.shadowColor = 'rgba(0,0,0,0.75)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 8;
        const cg = ctx.createLinearGradient(-34, -46, 34, 46);
        cg.addColorStop(0, '#2B2118');
        cg.addColorStop(1, '#120D08');
        roundRectPath(ctx, -34, -46, 68, 92, 11);
        ctx.fillStyle = cg;
        ctx.fill();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Crisp mini gold icon
        ctx.strokeStyle = '#FEF08A';
        ctx.fillStyle = '#FEF08A';
        ctx.lineWidth = 2.2;
        if (kind === 'movies') {
          roundRectPath(ctx, -14, -22, 28, 20, 4);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-14, -14);
          ctx.lineTo(14, -14);
          ctx.stroke();
        } else {
          roundRectPath(ctx, -15, -22, 30, 20, 4);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, -12, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#FEF3C7';
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, 24);
        ctx.restore();
      };

      drawSideCard(74, 142, -0.24, 'MOVIES', 'movies');
      drawSideCard(182, 144, 0.22, 'SPORTS', 'sports');

      // Center Hero 24K Gold Card: "LIVE TV"
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.72)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 10;
      const heroGrad = ctx.createLinearGradient(88, 62, 168, 178);
      heroGrad.addColorStop(0, '#FFFDF0');
      heroGrad.addColorStop(0.32, '#FDE047');
      heroGrad.addColorStop(0.75, '#D97706');
      heroGrad.addColorStop(1, '#92400E');
      roundRectPath(ctx, 90, 62, 76, 108, 13);
      ctx.fillStyle = heroGrad;
      ctx.fill();
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // TV Antenna + Play Screen Icon in dark espresso
      ctx.strokeStyle = '#1F1308';
      ctx.fillStyle = '#1F1308';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(128, 92);
      ctx.lineTo(118, 80);
      ctx.moveTo(128, 92);
      ctx.lineTo(138, 80);
      ctx.stroke();
      roundRectPath(ctx, 109, 92, 38, 27, 6);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(124, 99);
      ctx.lineTo(135, 105.5);
      ctx.lineTo(124, 112);
      ctx.closePath();
      ctx.fillStyle = '#FEF08A';
      ctx.fill();

      ctx.font = '900 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#1F1308';
      ctx.textAlign = 'center';
      ctx.fillText('LIVE TV', cx, 142);
      ctx.restore();

      drawSparkle(ctx, 56, 62, 10, '#FEF08A');
      drawSparkle(ctx, 200, 66, 10, '#FFFBEB');
      break;
    }

    // =========================================================================
    // 6. MUSIC PLAYER+ — Electric Sky Crystal, Silver Vinyl, 3D Neon Note & "+"
    // =========================================================================
    case 'OFFLINE_MUSIC': {
      const bg = ctx.createLinearGradient(pad, pad, S - pad, S - pad);
      bg.addColorStop(0, '#67E8F9');
      bg.addColorStop(0.36, '#0EA5E9');
      bg.addColorStop(0.74, '#0284C7');
      bg.addColorStop(1, '#1D4ED8');
      ctx.fillStyle = bg;
      ctx.fillRect(pad, pad, inner, inner);

      // Luminous center glow
      const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 112);
      glow.addColorStop(0, 'rgba(224, 242, 254, 0.72)');
      glow.addColorStop(0.6, 'rgba(56, 189, 248, 0.25)');
      glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(pad, pad, inner, inner);

      // Equalizer bars along bottom
      const eqHeights = [18, 32, 24, 42, 28, 52, 36, 44, 26, 34, 22, 16];
      eqHeights.forEach((eh, idx) => {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
        roundRectPath(ctx, 32 + idx * 16, 228 - eh, 9, eh, 4);
        ctx.fill();
      });

      // Chrome-Dark 3D Vinyl Record behind note
      ctx.save();
      ctx.shadowColor = 'rgba(7, 30, 80, 0.65)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 8;
      const vinyl = ctx.createRadialGradient(142, 116, 10, 144, 128, 74);
      vinyl.addColorStop(0, '#E2E8F0');
      vinyl.addColorStop(0.24, '#475569');
      vinyl.addColorStop(0.45, '#0F172A');
      vinyl.addColorStop(0.75, '#334155');
      vinyl.addColorStop(1, '#0F172A');
      ctx.beginPath();
      ctx.arc(144, 128, 72, 0, Math.PI * 2);
      ctx.fillStyle = vinyl;
      ctx.fill();
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Grooves
      [58, 46, 34].forEach((gr) => {
        ctx.beginPath();
        ctx.arc(144, 128, gr, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      });

      // Center brushed silver hub
      const hub = ctx.createRadialGradient(138, 122, 2, 144, 128, 22);
      hub.addColorStop(0, '#FFFFFF');
      hub.addColorStop(0.55, '#7DD3FC');
      hub.addColorStop(1, '#1E3A8A');
      ctx.beginPath();
      ctx.arc(144, 128, 22, 0, Math.PI * 2);
      ctx.fillStyle = hub;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(144, 128, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.restore();

      // Glowing golden-cyan audio waveform slicing horizontally across vinyl
      ctx.save();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      for (let x = 34; x <= 222; x += 6) {
        const amp = Math.sin(x * 0.14) * Math.sin(((x - 34) / 188) * Math.PI) * 18;
        if (x === 34) ctx.moveTo(x, 134 + amp);
        else ctx.lineTo(x, 134 + amp);
      }
      ctx.stroke();
      ctx.restore();

      // Sculpted 3D Holographic Beamed Musical Note
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.72)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      const noteGrad = ctx.createLinearGradient(56, 46, 152, 194);
      noteGrad.addColorStop(0, '#FFFFFF');
      noteGrad.addColorStop(0.32, '#E879F9');
      noteGrad.addColorStop(0.65, '#38BDF8');
      noteGrad.addColorStop(1, '#E0F2FE');

      // Top beam bar
      ctx.beginPath();
      ctx.moveTo(78, 72);
      ctx.lineTo(156, 52);
      ctx.lineTo(156, 76);
      ctx.lineTo(78, 96);
      ctx.closePath();
      ctx.fillStyle = noteGrad;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Left & Right Stems
      ctx.fillStyle = noteGrad;
      roundRectPath(ctx, 76, 72, 16, 106, 6);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 140, 54, 16, 102, 6);
      ctx.fill();
      ctx.stroke();

      // Left & Right Note Heads
      ctx.save();
      ctx.translate(66, 178);
      ctx.rotate(-0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 18, 0, 0, Math.PI * 2);
      ctx.fillStyle = noteGrad;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(130, 158);
      ctx.rotate(-0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, 25, 17, 0, 0, Math.PI * 2);
      ctx.fillStyle = noteGrad;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
      ctx.restore();

      // Floating mini notes top right
      drawSparkle(ctx, 206, 52, 12, '#FFFFFF');
      drawSparkle(ctx, 48, 56, 10, '#E0F2FE');
      break;
    }

    // =========================================================================
    // 7. VIDEO PLAYER+ — Royal Magenta-Violet Film Reel, Strip, Ruby Play & "+"
    // =========================================================================
    case 'OFFLINE_VIDEO': {
      const bg = ctx.createLinearGradient(pad, pad, S - pad, S - pad);
      bg.addColorStop(0, '#F472B6');
      bg.addColorStop(0.42, '#9333EA');
      bg.addColorStop(0.82, '#581C87');
      bg.addColorStop(1, '#3B0764');
      ctx.fillStyle = bg;
      ctx.fillRect(pad, pad, inner, inner);

      // Luminous violet halo
      const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, 110);
      halo.addColorStop(0, 'rgba(245, 208, 254, 0.55)');
      halo.addColorStop(1, 'rgba(147, 51, 234, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(pad, pad, inner, inner);

      // 3D Brushed-Chrome Cinema Film Reel
      ctx.save();
      ctx.shadowColor = 'rgba(30, 0, 60, 0.72)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 10;
      const reelGrad = ctx.createLinearGradient(44, 44, 206, 206);
      reelGrad.addColorStop(0, '#FFFFFF');
      reelGrad.addColorStop(0.35, '#E9D5FF');
      reelGrad.addColorStop(0.68, '#7E22CE');
      reelGrad.addColorStop(1, '#F5D0FE');
      ctx.beginPath();
      ctx.arc(122, 126, 78, 0, Math.PI * 2);
      ctx.fillStyle = reelGrad;
      ctx.fill();

      // Inner dark reel chamber
      ctx.beginPath();
      ctx.arc(122, 126, 66, 0, Math.PI * 2);
      ctx.fillStyle = '#3B0764';
      ctx.fill();

      // 5 Reel cutouts
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - 0.3;
        ctx.beginPath();
        ctx.arc(122 + Math.cos(a) * 44, 126 + Math.sin(a) * 44, 14, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
        ctx.fill();
        ctx.strokeStyle = '#F5D0FE';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();

      // Sweeping Diagonal Metallic Filmstrip
      ctx.save();
      ctx.translate(128, 128);
      ctx.rotate(-0.62);
      ctx.shadowColor = 'rgba(0,0,0,0.58)';
      ctx.shadowBlur = 12;
      const stripGrad = ctx.createLinearGradient(-130, -24, 130, 24);
      stripGrad.addColorStop(0, '#E2E8F0');
      stripGrad.addColorStop(0.5, '#64748B');
      stripGrad.addColorStop(1, '#F8FAFC');
      roundRectPath(ctx, -125, -22, 250, 44, 6);
      ctx.fillStyle = stripGrad;
      ctx.fill();
      ctx.fillStyle = '#3B0764';
      for (let sx = -112; sx <= 104; sx += 22) {
        ctx.fillRect(sx, -17, 11, 7);
        ctx.fillRect(sx, 10, 11, 7);
      }
      ctx.restore();

      // Hero 3D Glossy Ruby-White Play Button
      ctx.save();
      ctx.shadowColor = 'rgba(59, 7, 100, 0.78)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      const pOuter = ctx.createLinearGradient(88, 78, 174, 174);
      pOuter.addColorStop(0, '#FFFFFF');
      pOuter.addColorStop(0.5, '#F43F5E');
      pOuter.addColorStop(1, '#9F1239');
      ctx.beginPath();
      ctx.moveTo(92, 82);
      ctx.lineTo(176, 126);
      ctx.lineTo(92, 170);
      ctx.closePath();
      ctx.fillStyle = pOuter;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4.5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Inner crisp white play core
      ctx.beginPath();
      ctx.moveTo(106, 99);
      ctx.lineTo(154, 126);
      ctx.lineTo(106, 153);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();

      drawSparkle(ctx, 50, 56, 13, '#F5D0FE');
      drawSparkle(ctx, 206, 62, 12, '#FFFBEB');
      break;
    }

    // =========================================================================
    // 8. RADIO & MUSIC — Rose-Gold Sunset Retro Brass Radio + Floating Notes
    // =========================================================================
    case 'RADIO': {
      const bg = ctx.createLinearGradient(pad, pad, S - pad, S - pad);
      bg.addColorStop(0, '#FBBF24');
      bg.addColorStop(0.45, '#EC4899');
      bg.addColorStop(0.85, '#7C3AED');
      bg.addColorStop(1, '#4C1D95');
      ctx.fillStyle = bg;
      ctx.fillRect(pad, pad, inner, inner);

      // Glowing golden antenna
      ctx.save();
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(64, 96);
      ctx.lineTo(184, 42);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(186, 41, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFBEB';
      ctx.fill();
      ctx.restore();

      // 3D Retro Rose-Gold Brass Radio Body
      ctx.save();
      ctx.shadowColor = 'rgba(60, 10, 40, 0.68)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 12;
      const bodyGrad = ctx.createLinearGradient(34, 86, 222, 204);
      bodyGrad.addColorStop(0, '#FFFBEB');
      bodyGrad.addColorStop(0.28, '#FBBF24');
      bodyGrad.addColorStop(0.62, '#D97706');
      bodyGrad.addColorStop(1, '#78350F');
      roundRectPath(ctx, 36, 88, 184, 114, 24);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();

      // Recessed inner bronze faceplate
      roundRectPath(ctx, 48, 100, 160, 90, 16);
      ctx.fillStyle = '#581C1C';
      ctx.fill();

      // Left Perforated Speaker Grille
      ctx.save();
      const spkGrad = ctx.createRadialGradient(90, 138, 6, 94, 145, 36);
      spkGrad.addColorStop(0, '#78350F');
      spkGrad.addColorStop(1, '#291206');
      ctx.beginPath();
      ctx.arc(94, 145, 35, 0, Math.PI * 2);
      ctx.fillStyle = spkGrad;
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.lineWidth = 2;
      for (let r = 10; r <= 26; r += 8) {
        ctx.beginPath();
        ctx.arc(94, 145, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Backlit Warm Frequency Dial Window
      roundRectPath(ctx, 140, 112, 56, 26, 7);
      const dialGrad = ctx.createLinearGradient(140, 112, 140, 138);
      dialGrad.addColorStop(0, '#FFFBEB');
      dialGrad.addColorStop(1, '#FDE68A');
      ctx.fillStyle = dialGrad;
      ctx.fill();
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Dial tick marks + red needle
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.4;
      for (let tx = 148; tx <= 188; tx += 8) {
        ctx.beginPath();
        ctx.moveTo(tx, 118);
        ctx.lineTo(tx, 132);
        ctx.stroke();
      }
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(168, 112);
      ctx.lineTo(168, 138);
      ctx.stroke();

      // Twin 3D Metallic Rotary Knobs
      [154, 184].forEach((kx) => {
        const kGrad = ctx.createRadialGradient(kx - 3, 162, 1, kx, 166, 12);
        kGrad.addColorStop(0, '#FFFFFF');
        kGrad.addColorStop(0.5, '#FDE047');
        kGrad.addColorStop(1, '#92400E');
        ctx.beginPath();
        ctx.arc(kx, 166, 12, 0, Math.PI * 2);
        ctx.fillStyle = kGrad;
        ctx.fill();
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      });

      // Floating glowing golden music notes above radio
      ctx.save();
      ctx.fillStyle = '#FFFBEB';
      ctx.shadowColor = '#FDE047';
      ctx.shadowBlur = 10;
      ctx.font = '900 32px serif';
      ctx.fillText('♫', 146, 74);
      ctx.font = '900 24px serif';
      ctx.fillText('♪', 94, 68);
      ctx.restore();

      drawSparkle(ctx, 50, 58, 12, '#FFFBEB');
      drawSparkle(ctx, 206, 62, 11, '#FEF08A');
      break;
    }

    // =========================================================================
    // 9. S.TV — Exact image_c6d9c028.png: Fanned OTT Tiles + Gold Ring + "TV+" + Film Ribbon
    // =========================================================================
    case 'STV':
    default: {
      const bg = ctx.createLinearGradient(pad, pad, S - pad, S - pad);
      bg.addColorStop(0, '#EC4899');
      bg.addColorStop(0.42, '#9333EA');
      bg.addColorStop(0.85, '#6D28D9');
      bg.addColorStop(1, '#4C1D95');
      ctx.fillStyle = bg;
      ctx.fillRect(pad, pad, inner, inner);

      // 5 Fanned Mini OTT Tiles peeking behind top of golden ring
      const miniTiles = [
        { x: 56, y: 74, rot: -0.52, bg: '#0284C7', label: 'HD', txt: '#FFFFFF' },
        { x: 88, y: 50, rot: -0.25, bg: '#18181B', label: 'N', txt: '#EF4444' },
        { x: 128, y: 42, rot: 0, bg: '#38BDF8', label: 'prime', txt: '#0F172A' },
        { x: 168, y: 52, rot: 0.25, bg: '#1E1B4B', label: '★', txt: '#FDE047' },
        { x: 198, y: 76, rot: 0.5, bg: '#312E81', label: '▶', txt: '#FFFFFF' },
      ];
      miniTiles.forEach((mt) => {
        ctx.save();
        ctx.translate(mt.x, mt.y);
        ctx.rotate(mt.rot);
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 10;
        roundRectPath(ctx, -22, -22, 44, 44, 10);
        ctx.fillStyle = mt.bg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = mt.label === 'prime' ? '900 12px sans-serif' : '900 20px sans-serif';
        ctx.fillStyle = mt.txt;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(mt.label, 0, 1);
        ctx.restore();
      });

      // Center Large 24K Gold Ring + Violet Dome
      ctx.save();
      ctx.shadowColor = 'rgba(46, 16, 101, 0.72)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 10;
      const ringGrad = ctx.createLinearGradient(58, 66, 198, 206);
      ringGrad.addColorStop(0, '#FFFBEB');
      ringGrad.addColorStop(0.35, '#FDE047');
      ringGrad.addColorStop(0.75, '#B45309');
      ringGrad.addColorStop(1, '#FEF08A');
      ctx.beginPath();
      ctx.arc(cx, 134, 68, 0, Math.PI * 2);
      ctx.fillStyle = ringGrad;
      ctx.fill();

      const coreGrad = ctx.createRadialGradient(cx - 16, 114, 10, cx, 134, 58);
      coreGrad.addColorStop(0, '#C084FC');
      coreGrad.addColorStop(0.55, '#7E22CE');
      coreGrad.addColorStop(1, '#4C1D95');
      ctx.beginPath();
      ctx.arc(cx, 134, 57, 0, Math.PI * 2);
      ctx.fillStyle = coreGrad;
      ctx.fill();
      ctx.restore();

      // Bold 3D Sculpted Gold "TV+" inside Ring
      ctx.save();
      ctx.shadowColor = 'rgba(46, 16, 101, 0.85)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      ctx.font = '900 58px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tvGrad = ctx.createLinearGradient(cx, 100, cx, 164);
      tvGrad.addColorStop(0, '#FFFBEB');
      tvGrad.addColorStop(0.45, '#FDE047');
      tvGrad.addColorStop(0.85, '#F59E0B');
      tvGrad.addColorStop(1, '#B45309');
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeText('TV+', cx, 135);
      ctx.fillStyle = tvGrad;
      ctx.fillText('TV+', cx, 135);
      ctx.restore();

      // Sweeping 3D Golden Ribbon & Filmstrip Wrapping Across Bottom
      ctx.save();
      ctx.shadowColor = 'rgba(30, 0, 50, 0.65)';
      ctx.shadowBlur = 14;
      const rib = ctx.createLinearGradient(22, 152, 232, 184);
      rib.addColorStop(0, '#78350F');
      rib.addColorStop(0.3, '#FFFBEB');
      rib.addColorStop(0.55, '#F59E0B');
      rib.addColorStop(0.82, '#FEF08A');
      rib.addColorStop(1, '#92400E');
      ctx.beginPath();
      ctx.moveTo(22, 156);
      ctx.bezierCurveTo(78, 224, 174, 224, 234, 154);
      ctx.strokeStyle = rib;
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();

      drawSparkle(ctx, 42, 118, 11, '#FEF08A');
      drawSparkle(ctx, 214, 118, 12, '#FFFBEB');
      break;
    }
  }

  ctx.restore(); // end squircle clip

  // Finish with glossy curved glass dome + crisp metallic rim
  const rimByBrand: Record<string, string> = {
    YOUTUBE: 'rgba(254, 240, 138, 0.72)',
    S_ONLINE_MUSIC: 'rgba(253, 224, 71, 0.85)',
    S_OTT: 'rgba(255, 251, 235, 0.85)',
    JIOTV: 'rgba(254, 240, 138, 0.78)',
    IPTV: 'rgba(253, 224, 71, 0.86)',
    OFFLINE_MUSIC: 'rgba(224, 242, 254, 0.88)',
    OFFLINE_VIDEO: 'rgba(245, 208, 254, 0.86)',
    RADIO: 'rgba(254, 243, 199, 0.86)',
    STV: 'rgba(254, 240, 138, 0.84)',
  };
  finishSquircleGlass(ctx, pad, inner, radius, rimByBrand[brand] || 'rgba(255,255,255,0.8)', 0.3);

  // Overlapping corner 3D "+" medallions (drawn outside squircle clip for real 3D pop!)
  if (brand === 'YOUTUBE') {
    drawPlusMedallion(
      ctx,
      194,
      194,
      36,
      ['#FFFBEB', '#F59E0B', '#78350F'],
      ['#DC2626', '#7F1D1D'],
      '#FFFBEB'
    );
  } else if (brand === 'OFFLINE_MUSIC') {
    drawPlusMedallion(
      ctx,
      196,
      194,
      34,
      ['#FFFFFF', '#BAE6FD', '#0369A1'],
      ['#0284C7', '#1E3A8A'],
      '#FFFFFF'
    );
  } else if (brand === 'JIOTV') {
    drawPlusMedallion(
      ctx,
      196,
      194,
      30,
      ['#FFFBEB', '#FDE047', '#B45309'],
      ['#E11D48', '#881337'],
      '#FFFBEB'
    );
  } else if (brand === 'OFFLINE_VIDEO') {
    drawPlusMedallion(
      ctx,
      198,
      196,
      28,
      ['#FFFBEB', '#FDE047', '#92400E'],
      ['#9333EA', '#4C1D95'],
      '#FEF08A'
    );
  }
}

/**
 * Ultra-3D Nano Banana App Icon Component (with resilient High-DPI Canvas fallback)
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ brand, size = 140, round = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const asset = NANO_BANANA_ICONS[brand];

  useEffect(() => {
    setImgFailed(false);
  }, [brand]);

  useEffect(() => {
    if (asset && !imgFailed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const px = Math.max(128, Math.round(size * dpr));
    canvas.width = px;
    canvas.height = px;

    ctx.save();
    const scale = px / 256;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    paintBrandIcon(ctx, brand);
    ctx.restore();
  }, [brand, size, asset, imgFailed]);

  if (asset && !imgFailed) {
    if (round) {
      if (asset.goldenBezel) {
        const bezelPad = Math.max(4, Math.round(size * 0.088));
        return (
          <div
            style={{
              width: size,
              height: size,
              padding: bezelPad,
              background:
                'conic-gradient(from 32deg, #f6e7c6 0deg, #c9a667 44deg, #fff6df 92deg, #9f7b40 145deg, #e9cc92 198deg, #b08b4c 252deg, #fff4d8 308deg, #f6e7c6 360deg)',
              boxShadow:
                '0 14px 28px -6px rgba(32, 12, 8, 0.48), 0 0 14px -2px rgba(254, 240, 185, 0.45), inset 0 2px 3px rgba(255, 253, 242, 0.96), inset 0 -2px 4px rgba(108, 76, 28, 0.65)',
            }}
            className="relative rounded-full overflow-hidden shrink-0 pointer-events-none select-none border border-[#fff4d4]/80"
          >
            {/* Fine machined inner groove ring matching S.OTT / Radio / Video Player golden bezels */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[3.5%] rounded-full border border-[#7c5821]/45"
              style={{
                boxShadow:
                  'inset 0 1px 1.5px rgba(255,250,235,0.75), 0 0 0 1px rgba(255,244,210,0.45)',
              }}
            />
            <div
              className="relative w-full h-full rounded-full overflow-hidden"
              style={{
                boxShadow:
                  '0 0 0 1.5px #7c561e, 0 0 0 3px #f6dfaa, inset 0 4px 10px rgba(0, 0, 0, 0.45)',
              }}
            >
              <img
                src={asset.src}
                alt={asset.alt}
                width={size}
                height={size}
                draggable={false}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                style={{
                  width: '100%',
                  height: '100%',
                  transform: `scale(${asset.roundScale ?? 1.03})`,
                }}
                className="block object-cover pointer-events-none select-none"
              />
              {/* Subtle curved optical glass dome specular sheen */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full"
                style={{
                  background:
                    'radial-gradient(ellipse 68% 32% at 50% 6%, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.06) 54%, rgba(255,255,255,0) 100%)',
                }}
              />
            </div>
          </div>
        );
      }

      return (
        <div
          style={{
            width: size,
            height: size,
            padding: '1.8px',
            background:
              'conic-gradient(from 210deg, rgba(255,255,255,0.95) 0deg, rgba(147,197,253,0.72) 60deg, rgba(216,180,254,0.72) 120deg, rgba(251,182,206,0.72) 180deg, rgba(254,240,138,0.72) 240deg, rgba(167,243,208,0.72) 300deg, rgba(255,255,255,0.95) 360deg)',
            boxShadow:
              '0 12px 24px -8px rgba(0, 0, 0, 0.36), inset 0 1.5px 3px rgba(255, 255, 255, 0.92)',
          }}
          className="relative rounded-full overflow-hidden shrink-0 pointer-events-none select-none"
        >
          <div className="relative w-full h-full rounded-full overflow-hidden">
            <img
              src={asset.src}
              alt={asset.alt}
              width={size}
              height={size}
              draggable={false}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              style={{
                width: '100%',
                height: '100%',
                transform: `scale(${asset.roundScale ?? 1.07})`,
              }}
              className="block object-cover pointer-events-none select-none"
            />
            {/* Pure optical water-drop top specular dome reflection */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                background:
                  'radial-gradient(ellipse 68% 32% at 50% 6%, rgba(255,255,255,0.44) 0%, rgba(255,255,255,0.08) 54%, rgba(255,255,255,0) 100%)',
                boxShadow: 'inset 0 0 0 1.25px rgba(255,255,255,0.52)',
              }}
            />
          </div>
        </div>
      );
    }

    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '22.5%',
          boxShadow:
            '0 18px 34px -6px rgba(0, 0, 0, 0.62), 0 8px 16px -4px rgba(0, 0, 0, 0.44), 0 2px 4px rgba(0, 0, 0, 0.35)',
        }}
        className="relative shrink-0 overflow-hidden pointer-events-none select-none"
      >
        <img
          src={asset.src}
          alt={asset.alt}
          width={size}
          height={size}
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="block w-full h-full object-cover pointer-events-none select-none"
        />
        {/* Crisp 3D physical raised-edge specular bevel so the icon lifts cleanly above the clear glass orb */}
        <span
          aria-hidden="true"
          style={{
            borderRadius: '22.5%',
            background:
              'linear-gradient(168deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.06) 24%, rgba(255,255,255,0) 48%, rgba(0,0,0,0.08) 100%)',
            boxShadow:
              'inset 0 1.5px 1.5px rgba(255,255,255,0.72), inset 0 -1.5px 2px rgba(0,0,0,0.34), inset 0 0 0 1px rgba(255,255,255,0.34)',
          }}
          className="pointer-events-none absolute inset-0"
        />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={`block shrink-0 pointer-events-none select-none ${round ? 'rounded-full' : ''}`}
    />
  );
};
