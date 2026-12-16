import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Tv } from 'lucide-react';
import type { TvChannel } from '../data/stvCatalog';
import {
  clamp,
  shortestWheelDelta,
  wrapIndex,
} from '../utils/iptvLogic';
import {
  computeWheelMetrics,
  computeWheelSlot,
  type WheelStageMetrics,
} from '../utils/wheelGeometry';
import { CrystalStarGlints } from './CrystalStarGlints';
import { RealChannelLogo } from './RealChannelLogo';

interface IptvChannelWheel3DProps {
  channels: TvChannel[];
  activeChannelId: string | null;
  orientation: 'vertical' | 'horizontal';
  portrait: boolean;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onSelectAndPlay: (ch: TvChannel) => void;
  compactOverlay?: boolean;
  /** When true (full-screen browse wheel), spinning focuses channels without auto-launching until center click / Enter */
  browseOnly?: boolean;
  /** Called automatically as user nears the bottom of the vertical grid to fetch next Xtream page */
  onReachEnd?: () => void;
  /** Optional total matching catalog count (e.g. 14891 from Xtream server) for the top-right counter */
  totalCount?: number;
  /** Warm champagne-gold crystal styling for S.TV+ mode */
  isGoldenStv?: boolean;
}

/** Home-Style Sculpted 3D Brushed Champagne-Gold & Optical Crystal Medallion Bezel */
const CrystalGlassBezel: React.FC<{
  size: number;
  accent: string;
  isHero?: boolean;
  children: React.ReactNode;
}> = ({ size, accent, isHero = false, children }) => {
  const outerRingPad = Math.max(4, Math.round(size * (isHero ? 0.068 : 0.06)));
  const innerRingPad = Math.max(2, Math.round(size * 0.028));
  const midSize = Math.max(28, size - outerRingPad * 2);
  const innerSize = Math.max(22, midSize - innerRingPad * 2);

  return (
    <div
      style={{
        width: size,
        height: size,
        padding: outerRingPad,
        background: isHero
          ? 'conic-gradient(from 215deg, #fffbeb 0deg, #f5d07a 52deg, #9a6b24 115deg, #fde68a 180deg, #b8842c 245deg, #fff8dc 310deg, #fffbeb 360deg)'
          : `conic-gradient(from 195deg, rgba(255,251,235,0.95) 0deg, #e8c474 70deg, ${accent}cc 155deg, #f7dd94 235deg, #8b6020 305deg, rgba(255,251,235,0.95) 360deg)`,
        boxShadow: isHero
          ? `0 14px 30px -8px rgba(0,0,0,0.72), 0 0 18px ${accent}55, inset 0 2px 3px rgba(255,255,255,0.96), inset 0 -3px 6px rgba(68,38,6,0.72)`
          : '0 10px 22px -8px rgba(0,0,0,0.62), inset 0 1.5px 2.5px rgba(255,255,255,0.88), inset 0 -2px 5px rgba(55,30,6,0.65)',
        border: '1px solid rgba(255,251,235,0.78)',
      }}
      className="relative rounded-full flex items-center justify-center shrink-0"
    >
      {/* Recessed dark engraved inner track (matches Home IPTV / JioTV+ medallion groove) */}
      <div
        style={{
          width: midSize,
          height: midSize,
          padding: innerRingPad,
          background:
            'linear-gradient(145deg, rgba(15,23,42,0.94) 0%, rgba(30,22,12,0.86) 52%, rgba(253,224,71,0.52) 100%)',
          boxShadow:
            'inset 0 2px 5px rgba(0,0,0,0.82), inset 0 -1px 2px rgba(255,244,214,0.45)',
          border: '1px solid rgba(254,240,138,0.52)',
        }}
        className="relative rounded-full flex items-center justify-center shrink-0"
      >
        {/* Inner optical lens chamber */}
        <div
          style={{
            width: innerSize,
            height: innerSize,
            background:
              'radial-gradient(circle at 32% 24%, rgba(30,41,59,0.78) 0%, rgba(5,8,20,0.96) 100%)',
            boxShadow: 'inset 0 2px 7px rgba(255,255,255,0.24), inset 0 -3px 8px rgba(0,0,0,0.72)',
          }}
          className="relative rounded-full overflow-hidden flex items-center justify-center"
        >
          {children}
          {/* Razor-clean curved glass dome lens reflection */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[2px] inset-x-[14%] h-[28%] rounded-full z-20"
            style={{
              background:
                'radial-gradient(ellipse 68% 85% at 50% 8%, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.08) 58%, rgba(255,255,255,0) 100%)',
            }}
          />
        </div>
      </div>

      {/* Subtle 8-point jewel diamond studs on the hero gold bezel (Home IPTV medallion signature) */}
      {isHero &&
        [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <span
            key={deg}
            aria-hidden="true"
            className="pointer-events-none absolute w-[4px] h-[4px] rounded-full"
            style={{
              left: '50%',
              top: '50%',
              transform: `translate(-50%, -50%) rotate(${deg}deg) translateY(-${Math.round(size * 0.468)}px)`,
              background: 'radial-gradient(circle, #ffffff 0%, #fef08a 60%, rgba(255,255,255,0) 100%)',
              boxShadow: '0 0 5px #ffffff',
            }}
          />
        ))}
    </div>
  );
};

/** High-gloss 3D Circular Channel Emblem inside Home-style sculpted gold & crystal bezel (ZERO blank circles!) */
export const ChannelOrbArt: React.FC<{ ch: TvChannel; size: number; isHero?: boolean }> = ({
  ch,
  size,
  isHero = false,
}) => {
  const n = ch.name.toUpperCase();

  const renderFallbackEmblem = () => {
    if (n.includes('STAR PLUS')) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center p-2 bg-gradient-to-br from-rose-600 via-fuchsia-800 to-purple-950">
          <svg viewBox="0 0 80 62" className="w-[58%] h-auto drop-shadow-[0_4px_10px_rgba(255,255,255,0.45)]">
            <path d="M10 52 Q36 36 64 16" stroke="#FDE047" strokeWidth="5.5" strokeLinecap="round" opacity="0.85" />
            <polygon
              points="42,4 50,23 71,24 54,37 60,57 42,45 24,57 30,37 13,24 34,23"
              fill="#FF4D6D"
              stroke="#FFF1F2"
              strokeWidth="1.6"
            />
          </svg>
          <span className="mt-0.5 text-[10px] sm:text-[11px] font-black tracking-tight text-white drop-shadow">
            StarPlus
          </span>
        </div>
      );
    }

    if (n.includes('SONY SAB') || n.includes('SAB')) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 via-orange-600 to-amber-500">
          <span className="text-[9px] sm:text-[10px] font-black tracking-[0.2em] text-white/95">SONY</span>
          <span className="text-sm sm:text-base font-black tracking-wide text-white drop-shadow leading-none">
            SAB
          </span>
        </div>
      );
    }

    if (n.includes('COLORS')) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-amber-500 via-pink-600 to-violet-800">
          <span className="text-[12px] sm:text-[13px] font-black text-white drop-shadow leading-none">
            colors
          </span>
          {n.includes('RISHTEY') && (
            <span className="mt-0.5 text-[8px] font-extrabold uppercase tracking-wider text-amber-100">
              RISHTEY
            </span>
          )}
        </div>
      );
    }

    if (n.includes('ZEE')) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-amber-400 via-orange-600 to-rose-700">
          <span className="text-lg sm:text-xl font-black italic text-white drop-shadow leading-none">Z</span>
          <span className="text-[8.5px] font-extrabold tracking-widest text-amber-100">
            {n.includes('NEWS') ? 'NEWS' : n.includes('CINEMA') ? 'CINEMA' : 'TV HD'}
          </span>
        </div>
      );
    }

    if (n.includes('STAR BHARAT') || n.includes('STAR GOLD') || n.includes('STAR SPORTS')) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-sky-500 via-blue-700 to-indigo-950 px-1 text-center">
          <span className="text-[9px] font-black tracking-widest text-amber-300 leading-none">★ STAR</span>
          <span className="mt-0.5 text-[10px] sm:text-[11px] font-black text-white leading-tight truncate max-w-full">
            {n.includes('SPORTS') ? 'SPORTS' : n.includes('GOLD') ? 'GOLD' : 'BHARAT'}
          </span>
        </div>
      );
    }

    if (n.includes('AAJ TAK') || n.includes('ABP') || n.includes('NDTV') || n.includes('NEWS')) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-red-600 via-rose-700 to-slate-950 px-1.5 text-center">
          <span className="text-[11px] sm:text-[12px] font-black text-white tracking-tight leading-tight">
            {ch.name.split(' ').slice(0, 2).join(' ')}
          </span>
          <span className="mt-0.5 text-[7.5px] font-extrabold uppercase tracking-[0.16em] text-amber-300">
            LIVE NEWS
          </span>
        </div>
      );
    }

    const monogram = ch.name
      .replace(/[^A-Za-z0-9 ]/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.slice(0, 3))
      .join(' ')
      .toUpperCase();

    return (
      <div
        style={{
          background: `radial-gradient(circle at 30% 22%, ${ch.accent}dd 0%, #1e293b 78%, #090d1f 100%)`,
        }}
        className="w-full h-full flex flex-col items-center justify-center p-1.5 text-center"
      >
        <span className="text-[11px] sm:text-[13px] font-black text-white tracking-wide drop-shadow leading-tight">
          {monogram || 'TV'}
        </span>
        <span className="mt-0.5 text-[7.5px] font-bold uppercase tracking-wider text-white/85 truncate max-w-[85%]">
          {ch.category.slice(0, 10)}
        </span>
      </div>
    );
  };

  return (
    <CrystalGlassBezel size={size} accent={ch.accent} isHero={isHero}>
      <RealChannelLogo
        name={ch.name}
        logoUrl={ch.logoUrl}
        imgClassName="w-[78%] h-[78%] object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
        fallback={renderFallbackEmblem()}
      />
    </CrystalGlassBezel>
  );
};


/** High-gloss Broadcast Channel Logo rendered directly inside translucent 3D Crystal Squircle Tiles (Attachment 1 style) */
const ChannelSquircleArt: React.FC<{ ch: TvChannel }> = ({ ch }) => {
  const n = ch.name.toUpperCase();

  const renderFallbackLogo = () => {
    if (n.includes('STAR PLUS') || n.includes('STARPLUS')) {
      return (
        <div className="flex flex-col items-center justify-center w-full h-full px-3 pt-2 pb-6 select-none">
          <svg viewBox="0 0 110 78" className="w-[62%] max-w-[106px] h-auto drop-shadow-[0_6px_14px_rgba(120,10,20,0.45)]">
            <defs>
              <linearGradient id={`spGold_${ch.id}`} x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#fde047" stopOpacity="0.1" />
                <stop offset="50%" stopColor="#fef08a" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.98" />
              </linearGradient>
              <linearGradient id={`spRed_${ch.id}`} x1="0.2" y1="0" x2="0.8" y2="1">
                <stop offset="0%" stopColor="#ff758f" />
                <stop offset="42%" stopColor="#e11d48" />
                <stop offset="100%" stopColor="#881337" />
              </linearGradient>
            </defs>
            <path d="M12 66 Q44 46 86 20" stroke={`url(#spGold_${ch.id})`} strokeWidth="10" strokeLinecap="round" fill="none" />
            <polygon
              points="58,4 69,30 98,31 74,47 83,74 58,57 33,74 42,47 18,31 47,30"
              fill={`url(#spRed_${ch.id})`}
              stroke="rgba(255,241,242,0.85)"
              strokeWidth="1.5"
            />
            <polygon points="58,9 65,30 58,42 51,30" fill="rgba(255,255,255,0.42)" />
          </svg>
          <span
            className="mt-1 text-[17px] sm:text-[21px] font-black tracking-tight leading-none"
            style={{
              color: '#dc2626',
              textShadow: '0 1px 0 rgba(255,255,255,0.55), 0 4px 10px rgba(0,0,0,0.32)',
            }}
          >
            StarPlus
          </span>
        </div>
      );
    }

    if (n.includes('SONY SAB') || n.includes('SAB')) {
      return (
        <div className="flex items-center justify-center w-full h-full px-4 pt-2 pb-6 select-none">
          <div
            className="w-[66%] max-w-[118px] aspect-square rounded-[18px] flex flex-col items-center justify-between py-2.5 px-2 shadow-[0_8px_18px_rgba(0,0,0,0.45)] overflow-hidden relative"
            style={{
              background:
                'linear-gradient(168deg, #050507 0%, #09090d 42%, #f97316 58%, #ea580c 82%, #b91c1c 100%)',
            }}
          >
            <span className="text-[11px] sm:text-[13px] font-black tracking-[0.22em] text-white leading-none pt-0.5">
              SONY
            </span>
            <span className="text-[22px] sm:text-[26px] font-black tracking-wider text-white leading-none pb-0.5 drop-shadow">
              SAB
            </span>
          </div>
        </div>
      );
    }

    if (n.includes('COLORS')) {
      return (
        <div className="flex flex-col items-center justify-center w-full h-full px-3 pt-1 pb-6 select-none">
          <div className="relative flex flex-col items-center">
            <svg viewBox="0 0 40 34" className="w-7 h-6 self-end -mb-1.5 mr-0.5 drop-shadow">
              <defs>
                <linearGradient id={`colLeaf_${ch.id}`} x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#ec4899" />
                  <stop offset="55%" stopColor="#f97316" />
                  <stop offset="100%" stopColor="#fde047" />
                </linearGradient>
              </defs>
              <path d="M6 30 C4 14, 16 4, 36 2 C34 20, 22 32, 6 30 Z" fill={`url(#colLeaf_${ch.id})`} />
            </svg>
            <span
              className="text-[25px] sm:text-[31px] font-black tracking-tight leading-none lowercase"
              style={{
                color: '#86198f',
                textShadow: '0 1px 0 rgba(255,255,255,0.42), 0 4px 12px rgba(0,0,0,0.28)',
              }}
            >
              colors
            </span>
            {n.includes('RISHTEY') && (
              <span className="mt-0.5 text-[9px] font-extrabold uppercase tracking-[0.22em] text-white drop-shadow">
                RISHTEY
              </span>
            )}
          </div>
        </div>
      );
    }

    if (n.includes('ZEE')) {
      return (
        <div className="flex flex-col items-center justify-center w-full h-full px-3 pt-2 pb-6 select-none">
          <div className="w-[58%] max-w-[100px] aspect-square rounded-full flex flex-col items-center justify-center bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 shadow-[0_8px_20px_rgba(0,0,0,0.45)] border-2 border-white/80">
            <span className="text-[32px] sm:text-[38px] font-black italic text-white leading-none drop-shadow">
              Z
            </span>
          </div>
          <span className="mt-1.5 text-[10px] font-black tracking-[0.22em] text-white uppercase drop-shadow">
            {n.includes('NEWS') ? 'ZEE NEWS' : n.includes('CINEMA') ? 'ZEE CINEMA' : 'ZEE TV'}
          </span>
        </div>
      );
    }

    if (n.includes('STAR SPORTS') || n.includes('STAR GOLD') || n.includes('STAR BHARAT')) {
      return (
        <div className="flex flex-col items-center justify-center w-full h-full px-3 pt-2 pb-6 select-none">
          <div className="w-[68%] max-w-[118px] aspect-[1.15/1] rounded-[18px] flex flex-col items-center justify-center bg-gradient-to-br from-sky-500 via-blue-700 to-indigo-950 shadow-[0_8px_18px_rgba(0,0,0,0.45)] border border-white/60 px-2 text-center">
            <span className="text-[11px] font-black tracking-[0.22em] text-amber-300 leading-none">★ STAR</span>
            <span className="mt-1 text-[15px] sm:text-[18px] font-black text-white leading-none tracking-tight">
              {n.includes('SPORTS') ? 'SPORTS' : n.includes('GOLD') ? 'GOLD' : 'BHARAT'}
            </span>
          </div>
        </div>
      );
    }

    if (n.includes('AAJ TAK') || n.includes('ABP') || n.includes('NDTV') || n.includes('NEWS')) {
      return (
        <div className="flex flex-col items-center justify-center w-full h-full px-3 pt-2 pb-6 select-none">
          <div className="w-[70%] max-w-[122px] aspect-[1.2/1] rounded-[18px] flex flex-col items-center justify-center bg-gradient-to-br from-red-600 via-rose-700 to-slate-950 shadow-[0_8px_18px_rgba(0,0,0,0.45)] border border-white/65 px-2 text-center">
            <span className="text-[14px] sm:text-[16px] font-black text-white tracking-tight leading-tight line-clamp-2">
              {ch.name.split(' ').slice(0, 2).join(' ')}
            </span>
            <span className="mt-1 text-[8.5px] font-extrabold uppercase tracking-[0.2em] text-amber-300">
              LIVE NEWS
            </span>
          </div>
        </div>
      );
    }

    const monogram = ch.name
      .replace(/[^A-Za-z0-9 ]/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.slice(0, 4))
      .join(' ')
      .toUpperCase();

    return (
      <div className="flex flex-col items-center justify-center w-full h-full px-3 pt-2 pb-6 select-none">
        <div
          className="w-[66%] max-w-[114px] aspect-square rounded-[20px] flex flex-col items-center justify-center p-2 text-center shadow-[0_8px_18px_rgba(0,0,0,0.40)] border border-white/55"
          style={{
            background: `linear-gradient(155deg, ${ch.accent}e8 0%, rgba(15,23,42,0.88) 100%)`,
          }}
        >
          <span className="text-[15px] sm:text-[18px] font-black text-white tracking-wide drop-shadow leading-tight line-clamp-2">
            {monogram || 'TV'}
          </span>
          <span className="mt-1 text-[8.5px] font-extrabold uppercase tracking-widest text-white/85 truncate max-w-[90%]">
            {ch.category.slice(0, 12)}
          </span>
        </div>
      </div>
    );
  };

  return (
    <RealChannelLogo
      name={ch.name}
      logoUrl={ch.logoUrl}
      imgClassName="max-w-[78%] max-h-[68%] -mt-3 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.48)]"
      fallback={renderFallbackLogo()}
    />
  );
};

/**
 * Dual-Mode Alpha+ Real 3D Crystal Channel Scroller:
 * - Horizontal Mode (EXACT Home Golden 3D Pill Wheel): 9-Coin Curved 3D Wheel (1 straight center coin + 4 left tilted + 4 right tilted,
 *   tilts {0°,38°,45°,51°,56°}, scales {1.0,0.84,0.74,0.65,0.57}, twinkling corner stars, & Home Faceted Hexagonal Crystal Pill)
 *   with O(9) windowed rendering & 180ms rapid-spin zap debounce so 1,500+ channels glide at 60fps.
 * - Vertical Mode: Reference 5-Column Glossy 3D Liquid-Crystal Squircle Grid with live counter pill & rainbow vertical scroll thumb.
 */
export const IptvChannelWheel3D: React.FC<IptvChannelWheel3DProps> = ({
  channels,
  activeChannelId,
  orientation,
  portrait,
  onSelectAndPlay,
  compactOverlay = false,
  browseOnly = false,
  onReachEnd,
  totalCount,
  isGoldenStv = false,
}) => {
  const n = channels.length;
  const activeIdx = Math.max(
    0,
    channels.findIndex((c) => c.id === activeChannelId)
  );

  // ==================== VERTICAL 3D VIRTUALIZED 2-ROW CONSTANT DRUM STATE ====================
  const verticalRef = useRef<HTMLDivElement | null>(null);
  const pipeTrackRef = useRef<HTMLDivElement | null>(null);
  const pipeDraggingRef = useRef(false);
  const vDraggingRef = useRef(false);
  const vDragPointerIdRef = useRef<number | null>(null);
  const vDragStartYRef = useRef(0);
  const vDragStartScrollRef = useRef(0);
  const vDragMovedRef = useRef(false);
  const vSuppressClickUntilRef = useRef(0);
  const [vertBox, setVertBox] = useState({ w: 1024, h: 640 });
  const [scrollTop, setScrollTop] = useState(0);
  const scrollRafRef = useRef<number | null>(null);
  const lastChannelsCountRef = useRef<number>(n);

  // Only reset scroll to top when the catalog resets/changes filter (NOT when infinite-scroll appends more Xtream pages!)
  useEffect(() => {
    const prevCount = lastChannelsCountRef.current;
    lastChannelsCountRef.current = n;
    const looksLikeAppend = n > prevCount && prevCount > 0;
    if (!looksLikeAppend && verticalRef.current) {
      verticalRef.current.scrollTop = 0;
      setScrollTop(0);
    }
  }, [channels, n]);

  useEffect(() => {
    if (orientation !== 'vertical') return;
    const el = verticalRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setVertBox({ w: rect.width, h: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [orientation]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current);
    };
  }, []);

  const handleVerticalScroll = () => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = verticalRef.current;
      if (!el) return;
      setScrollTop(el.scrollTop);
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 600) {
        onReachEnd?.();
      }
    });
  };

  const cols = useMemo(() => {
    if (vertBox.w >= 960) return 5;
    if (vertBox.w >= 700) return 4;
    if (vertBox.w >= 480) return 3;
    return 2;
  }, [vertBox.w]);

  const totalVerticalRows = Math.ceil(n / cols);

  // ==================== HORIZONTAL 3D HOME-IDENTICAL 9-COIN SPRING WHEEL ENGINE ====================
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stage, setStage] = useState({ w: 1080, h: compactOverlay ? 168 : 440 });

  const posRef = useRef<number>(activeIdx);
  const targetRef = useRef<number>(activeIdx);
  const velRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const zapDebounceRef = useRef<number | null>(null);

  const [renderPos, setRenderPos] = useState<number>(activeIdx);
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

  useEffect(() => {
    if (orientation !== 'horizontal') return;
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStage({ w: rect.width, h: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [orientation, compactOverlay]);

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
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (zapDebounceRef.current !== null) {
        window.clearTimeout(zapDebounceRef.current);
        zapDebounceRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (n === 0) return;
    const cur = wrapIndex(Math.round(targetRef.current), n);
    if (activeIdx !== cur) {
      const d = shortestWheelDelta(cur, activeIdx, n);
      targetRef.current = Math.round(targetRef.current) + d;
      kickSpring();
    }
  }, [activeIdx, n]);

  const scheduleZapPlay = (rawTarget: number, immediate = false) => {
    if (n === 0 || browseOnly) return;
    const idx = wrapIndex(Math.round(rawTarget), n);
    const ch = channels[idx];
    if (!ch) return;
    if (zapDebounceRef.current !== null) {
      window.clearTimeout(zapDebounceRef.current);
      zapDebounceRef.current = null;
    }
    if (immediate) {
      onSelectAndPlay(ch);
      return;
    }
    // 180ms rapid-spin debounce: lets user spin past 20 channels at 60fps without firing 20 stalled requests!
    zapDebounceRef.current = window.setTimeout(() => {
      zapDebounceRef.current = null;
      onSelectAndPlay(ch);
    }, 180);
  };

  const stepWheel = (dir: number) => {
    if (n === 0) return;
    targetRef.current = Math.round(targetRef.current) + dir;
    if (targetRef.current - posRef.current > 2.6) posRef.current = targetRef.current - 2.6;
    if (posRef.current - targetRef.current > 2.6) posRef.current = targetRef.current + 2.6;
    scheduleZapPlay(targetRef.current, false);
    kickSpring();
  };

  const moveToIndex = (tileIdx: number) => {
    if (n === 0) return;
    const cur = wrapIndex(Math.round(targetRef.current), n);
    const d = shortestWheelDelta(cur, tileIdx, n);
    targetRef.current = Math.round(targetRef.current) + d;
    scheduleZapPlay(targetRef.current, true);
    kickSpring();
  };

  useEffect(() => {
    if (orientation !== 'horizontal' || n === 0) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepWheel(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepWheel(-1);
      } else if (e.key === 'Enter' && browseOnly) {
        e.preventDefault();
        const curIdx = wrapIndex(Math.round(targetRef.current), n);
        const ch = channels[curIdx];
        if (ch) onSelectAndPlay(ch);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [orientation, n, channels, browseOnly]);

  if (n === 0) {
    return (
      <div className="w-full py-12 flex flex-col items-center justify-center gap-2.5 text-center">
        <div className="crystal-sphere-orb w-16 h-16 flex items-center justify-center text-amber-200">
          <Tv className="w-7 h-7" />
        </div>
        <div className="text-sm font-black text-white">No channels in this section yet</div>
        <div className="text-xs font-semibold text-white/75 max-w-xs">
          Switch top tabs or tap IPTV ID to connect your Xtream Codes / M3U playlist
        </div>
      </div>
    );
  }

  // ==================== 1. REFERENCE 5-COLUMN VERTICAL 3D LIQUID-CRYSTAL SQUIRCLE GRID ====================
  // Matches user's exact reference screenshot: 5 crisp upright rounded-square glossy liquid glass tiles per row,
  // pure translucent crystal domes letting the vibrant wallpaper shine through, dark-frosted bottom caption strips,
  // O(1) virtualized rows for 14,891+ channels, and a live top-right counter pill + rainbow vertical scroll thumb.
  if (orientation === 'vertical') {
    const padX = portrait ? 12 : 20;
    const gapPx = portrait ? 10 : 14;
    const usableW = Math.max(240, vertBox.w - padX * 2 - 14);
    const colW = (usableW - gapPx * (cols - 1)) / cols;
    const rowBoxPx = Math.round(clamp(colW * 0.94, portrait ? 132 : 148, portrait ? 196 : 238));
    const rowStepPx = rowBoxPx + gapPx;
    const topPadPx = 8;
    const bottomPadPx = 32;
    const totalScrollHeight = topPadPx + totalVerticalRows * rowStepPx + bottomPadPx;

    const startRow = Math.max(0, Math.floor((scrollTop - topPadPx) / rowStepPx) - 2);
    const endRow = Math.min(
      totalVerticalRows - 1,
      Math.ceil((scrollTop + vertBox.h - topPadPx) / rowStepPx) + 2
    );

    const visibleRowIndices: number[] = [];
    for (let r = startRow; r <= endRow; r++) {
      visibleRowIndices.push(r);
    }

    const displayTotal = Math.max(n, totalCount ?? n);
    const firstVisibleRow = Math.max(0, Math.floor((scrollTop - topPadPx + 12) / rowStepPx));
    const currentDisplayIdx = Math.min(
      displayTotal,
      Math.max(1, (firstVisibleRow + 2) * cols)
    );
    const maxScroll = Math.max(1, totalScrollHeight - vertBox.h);
    const scrollProgress = clamp(scrollTop / maxScroll, 0, 1);

    return (
      <div className="relative w-full h-full overflow-hidden">
        {/* Scrollable virtualized 5-column glossy crystal squircle grid (supports wheel, touch & mouse drag!) */}
        <div
          ref={verticalRef}
          onScroll={handleVerticalScroll}
          onPointerDown={(e) => {
            if (e.pointerType === 'touch') return;
            if (e.button !== 0) return;
            const scroller = verticalRef.current;
            if (!scroller) return;
            vDraggingRef.current = true;
            vDragPointerIdRef.current = e.pointerId;
            vDragStartYRef.current = e.clientY;
            vDragStartScrollRef.current = scroller.scrollTop;
            vDragMovedRef.current = false;
          }}
          onPointerMove={(e) => {
            if (!vDraggingRef.current || vDragPointerIdRef.current !== e.pointerId) return;
            const scroller = verticalRef.current;
            if (!scroller) return;
            const dy = e.clientY - vDragStartYRef.current;
            if (!vDragMovedRef.current && Math.abs(dy) > 6) {
              vDragMovedRef.current = true;
              try {
                scroller.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }
            if (vDragMovedRef.current) {
              e.preventDefault();
              const nextTop = clamp(vDragStartScrollRef.current - dy, 0, maxScroll);
              scroller.scrollTop = nextTop;
              setScrollTop(nextTop);
              if (nextTop + scroller.clientHeight >= scroller.scrollHeight - 600) {
                onReachEnd?.();
              }
            }
          }}
          onPointerUp={(e) => {
            if (!vDraggingRef.current || vDragPointerIdRef.current !== e.pointerId) return;
            const scroller = verticalRef.current;
            vDraggingRef.current = false;
            vDragPointerIdRef.current = null;
            if (vDragMovedRef.current) {
              vSuppressClickUntilRef.current = performance.now() + 180;
              try {
                scroller?.releasePointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }
          }}
          onPointerCancel={() => {
            vDraggingRef.current = false;
            vDragPointerIdRef.current = null;
          }}
          data-testid="iptv-vertical-wheel"
          className="w-full h-full overflow-y-auto no-scrollbar pl-3 pr-5 sm:pl-5 sm:pr-7 cursor-grab active:cursor-grabbing select-none"
        >
          <div
            className="relative w-full"
            style={{ height: `${totalScrollHeight}px` }}
          >
            {visibleRowIndices.map((rowIdx) => {
              const rowStart = rowIdx * cols;
              const row = channels.slice(rowStart, rowStart + cols);
              const rowTopY = topPadPx + rowIdx * rowStepPx;

              return (
                <div
                  key={`vrow_${rowIdx}`}
                  className="absolute inset-x-0 grid"
                  style={{
                    top: `${rowTopY}px`,
                    height: `${rowBoxPx}px`,
                    gap: `${gapPx}px`,
                    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                  }}
                >
                  {row.map((ch) => {
                    const isActive = ch.id === activeChannelId;

                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          if (performance.now() < vSuppressClickUntilRef.current) return;
                          onSelectAndPlay(ch);
                        }}
                        aria-label={`Play ${ch.name}`}
                        style={{
                          background: isActive
                            ? 'linear-gradient(168deg, rgba(226,232,240,0.42) 0%, rgba(100,116,139,0.52) 48%, rgba(15,23,42,0.74) 100%)'
                            : 'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.06) 58%, rgba(0,0,0,0.24) 100%)',
                          backdropFilter: 'blur(8px) saturate(155%)',
                          WebkitBackdropFilter: 'blur(8px) saturate(155%)',
                          border: isGoldenStv
                            ? isActive
                              ? '2px solid rgba(254,240,138,0.98)'
                              : '1.5px solid rgba(253,224,71,0.78)'
                            : isActive
                            ? '2px solid rgba(255,255,255,0.98)'
                            : '1.5px solid rgba(255,255,255,0.82)',
                          boxShadow: isGoldenStv
                            ? isActive
                              ? '0 18px 36px -8px rgba(0,0,0,0.56), 0 0 26px -2px rgba(253,224,71,0.62), inset 0 2px 3px rgba(255,251,235,0.96), inset 0 -3px 8px rgba(180,83,9,0.42)'
                              : '0 12px 26px -10px rgba(0,0,0,0.46), 0 0 14px -4px rgba(245,158,11,0.38), inset 0 1.8px 2.5px rgba(255,251,235,0.84), inset 0 -3px 8px rgba(120,53,15,0.34)'
                            : isActive
                            ? '0 16px 34px -8px rgba(0,0,0,0.52), 0 0 22px -2px rgba(255,255,255,0.46), inset 0 2px 3px rgba(255,255,255,0.92), inset 0 -3px 8px rgba(0,0,0,0.34)'
                            : '0 12px 26px -10px rgba(0,0,0,0.44), inset 0 1.8px 2.5px rgba(255,255,255,0.78), inset 0 -3px 8px rgba(0,0,0,0.30)',
                        }}
                        className={`group relative w-full h-full rounded-[24px] sm:rounded-[28px] overflow-hidden cursor-pointer focus-visible:outline-none transition-all duration-150 hover:scale-[1.03] active:scale-[0.97] ${
                          isActive ? 'scale-[1.02] z-10' : ''
                        }`}
                      >
                        {/* Bold curved upper milky-white liquid glass gloss dome (exact Attachment 1 shine!) */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-[2px] left-[4px] right-[4px] h-[40%] z-20"
                          style={{
                            borderRadius: '22px 22px 48% 48%',
                            background:
                              'linear-gradient(180deg, rgba(255,255,255,0.64) 0%, rgba(255,255,255,0.18) 54%, rgba(255,255,255,0) 100%)',
                          }}
                        />

                        {/* Corner liquid specular diamond sheen (top-left & bottom-right glass reflections) */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-[6px] left-[10px] w-7 h-3 rounded-full -rotate-[18deg] z-20"
                          style={{
                            background: 'radial-gradient(ellipse at center, rgba(255,255,255,0.85) 0%, transparent 72%)',
                          }}
                        />

                        {/* Large Vibrant Centered Channel Logo */}
                        <div className="relative z-10 w-full h-full">
                          <ChannelSquircleArt ch={ch} />
                        </div>

                        {/* Dark-frosted bottom caption bar with crisp centered channel title */}
                        <div
                          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-2.5 pt-5 pb-2 sm:pb-2.5 flex items-center justify-center"
                          style={{
                            background:
                              'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.44) 44%, rgba(0,0,0,0.82) 100%)',
                          }}
                        >
                          <span
                            className="text-[11px] sm:text-[12.5px] font-extrabold text-white tracking-wide leading-tight truncate max-w-full"
                            style={{
                              fontFamily: 'var(--font-display)',
                              textShadow: '0 1.5px 6px rgba(0,0,0,0.92)',
                            }}
                          >
                            {ch.name}
                          </span>
                        </div>

                        {/* Bottom white caustic reflection streak + lower corner glints */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-[1px] inset-x-[18%] h-[1.8px] rounded-full z-30"
                          style={{
                            background:
                              'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.86) 50%, rgba(255,255,255,0) 100%)',
                          }}
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-[5px] right-[7px] w-3.5 h-3.5 rounded-full z-30 opacity-80"
                          style={{
                            background:
                              'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0) 70%)',
                          }}
                        />

                        {/* Subtle hover play badge */}
                        <span className="pointer-events-none absolute top-2.5 right-2.5 z-30 w-7 h-7 rounded-full crystal-orb flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Play className="w-3.5 h-3.5 fill-white text-white ml-0.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Floating Top-Right Live Counter Pill (e.g. "(10 / 14891)") matching Screenshot */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 right-4 sm:right-6 z-30 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide text-white/95 border border-white/60 shadow-[0_4px_12px_rgba(0,0,0,0.42)]"
          style={{
            background: 'rgba(15,23,42,0.56)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
          }}
        >
          ({currentDisplayIdx} / {displayTotal})
        </div>

        {/* Interactive Clickable & Draggable Right-Edge Vertical Rainbow Scrollbar Pipeline */}
        {totalScrollHeight > vertBox.h + 24 && (() => {
          const jumpToClientY = (clientY: number) => {
            const track = pipeTrackRef.current;
            const scroller = verticalRef.current;
            if (!track || !scroller) return;
            const rect = track.getBoundingClientRect();
            const ratio = clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1);
            const nextTop = Math.round(ratio * maxScroll);
            scroller.scrollTop = nextTop;
            setScrollTop(nextTop);
            if (ratio >= 0.88) {
              onReachEnd?.();
            }
          };

          const thumbHeight = 52;
          const trackTravel = Math.max(0, vertBox.h - 24 - thumbHeight);

          return (
            <div
              ref={pipeTrackRef}
              role="scrollbar"
              aria-label="Scroll channels"
              aria-orientation="vertical"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(scrollProgress * 100)}
              data-testid="iptv-vertical-scrollbar-pipe"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                pipeDraggingRef.current = true;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                jumpToClientY(e.clientY);
              }}
              onPointerMove={(e) => {
                if (!pipeDraggingRef.current) return;
                e.preventDefault();
                jumpToClientY(e.clientY);
              }}
              onPointerUp={(e) => {
                if (!pipeDraggingRef.current) return;
                pipeDraggingRef.current = false;
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
              }}
              onPointerCancel={() => {
                pipeDraggingRef.current = false;
              }}
              title="Click or drag scrollbar to jump channels"
              className="group/pipe absolute top-3 bottom-3 right-0 z-40 w-6 flex justify-center cursor-pointer touch-none select-none"
            >
              <div className="relative h-full w-[7px] group-hover/pipe:w-[10px] rounded-full bg-white/20 group-hover/pipe:bg-white/30 border border-white/25 transition-all duration-150 overflow-hidden shadow-[inset_0_1px_4px_rgba(0,0,0,0.45)]">
                <div
                  className="w-full rounded-full shadow-[0_0_12px_rgba(255,255,255,0.75)] transition-transform duration-75"
                  style={{
                    height: `${thumbHeight}px`,
                    background:
                      'linear-gradient(180deg, #f43f5e 0%, #f59e0b 26%, #10b981 54%, #38bdf8 78%, #a855f7 100%)',
                    transform: `translateY(${Math.round(scrollProgress * trackTravel)}px)`,
                  }}
                />
              </div>
            </div>
          );
        })()}
      </div>
    );
  }

  // ==================== 2. FULL EDGE-TO-EDGE LEFT-TO-RIGHT HOME GOLDEN-3D OVERLAPPING MEDALLION WHEEL ====================
  // Spans 100% from far-left corner to far-right corner with zero blank side margins and NO bottom text pill!
  const compactOrb = Math.round(
    clamp(
      Math.min(
        stage.h * 0.88,
        stage.w * (portrait ? 0.46 : 0.235)
      ),
      142,
      236
    )
  );
  const fullMetrics = computeWheelMetrics(stage.w, stage.h, portrait, 12, 'golden3d');
  const wheelMetrics: WheelStageMetrics = compactOverlay
    ? {
        orbSize: compactOrb,
        labelZoneH: 0,
        itemW: compactOrb,
        itemH: compactOrb,
        iconSize: Math.round(compactOrb * 0.80),
        perCardPx: Math.max(76, compactOrb * 0.42),
        localPerspectivePx: Math.round(compactOrb * 2.1),
        wheelOffsetY: 0,
        style: 'golden3d',
      }
    : {
        ...fullMetrics,
        wheelOffsetY: 0,
      };

  const { orbSize, itemW, itemH, iconSize, perCardPx, localPerspectivePx, wheelOffsetY } = wheelMetrics;

  // Dynamically choose how many overlapping medallions sit on EACH side so the cascade ALWAYS
  // touches both the far-left corner and the far-right corner on every screen width (phone -> ultrawide)!
  const halfStageW = Math.max(160, stage.w * 0.5);
  const wingSpacePerSide = Math.max(orbSize * 0.55, halfStageW - orbSize * 0.42);
  const maxHalfSpan = portrait
    ? stage.w >= 580
      ? 3
      : 2
    : Math.max(4, Math.min(8, Math.ceil(wingSpacePerSide / (orbSize * 0.44))));

  // Exact edge-to-edge shoulder-to-shoulder Home-3D slot transform spanning [-halfStageW .. +halfStageW]
  const computeFullWidthSlot = (idx: number) => {
    let u = idx - renderPos;
    if (n > 1) {
      u -= n * Math.round(u / n);
    }
    const a = Math.abs(u);
    const sign = u < 0 ? -1 : 1;

    // Smooth Home-3D taper: center = 1.0 -> ±1 = 0.85 -> edge = 0.54
    const tNorm = clamp(a / Math.max(1, maxHalfSpan), 0, 1.25);
    const baseScale =
      a <= 1
        ? 1.0 - 0.15 * a
        : Math.max(0.5, 0.85 - 0.31 * clamp((a - 1) / Math.max(1, maxHalfSpan - 1), 0, 1.2));
    const velSquash = 1 - Math.min(Math.abs(renderVel) * 0.006, 0.03);
    const scale = baseScale * velSquash;

    // Exact corner-to-corner X span: outermost medallion's outer edge reaches the far-left & far-right viewport corner!
    const outerRadiusAtEdge = orbSize * 0.54 * 0.36;
    const targetOuterX = Math.max(orbSize * 0.72, halfStageW - outerRadiusAtEdge + 6);
    // Slightly larger step from 0 -> 1 so immediate ±1 medallions show clearly, then tight overlapping cascade to corner
    const firstStepRatio = 1 / Math.max(1.5, maxHalfSpan * 0.76);
    const normX =
      a <= 1
        ? firstStepRatio * a
        : firstStepRatio +
          (1 - firstStepRatio) *
            Math.pow(clamp((a - 1) / Math.max(1, maxHalfSpan - 1), 0, 1.35), 0.94);
    const x = sign * targetOuterX * normX;

    const lean = clamp(-renderVel * 1.8, -6, 6);
    const turnDeg =
      a <= 1 ? 36 * Math.pow(a, 0.85) : Math.min(58, 36 + 20 * clamp((a - 1) / Math.max(1, maxHalfSpan - 1), 0, 1.2));
    const rotY = a < 0.001 ? 0 : -sign * turnDeg + lean * Math.min(1, a);
    const rotX = a < 0.001 ? 0 : 1.0 + Math.min(1.6, a * 0.35);
    const depthZ = a < 0.001 ? 0 : -Math.round(14 + Math.min(115, a * 20));

    const edgeFade = a > maxHalfSpan + 0.15 ? clamp((maxHalfSpan + 0.75 - a) / 0.6, 0, 1) : 1;
    const wrapFade = n > 1 ? clamp((n / 2 - a + 0.45) / 0.55, 0, 1) : 1;
    const baseAlpha = a < 1 ? 1 - 0.01 * a : Math.max(0.88, 0.99 - 0.018 * (a - 1));
    const opacity = clamp(baseAlpha * wrapFade * edgeFade, 0, 1);
    const zIndex = Math.round(240 - a * 24);
    const isCenter = idx === wrapIndex(Math.round(renderPos), n) && a < 0.35;

    return {
      x,
      z: depthZ,
      scale,
      rotY,
      rotX,
      opacity,
      zIndex,
      isCenter,
      absOffset: a,
      tNorm,
    };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    draggingRef.current = true;
    pointerIdRef.current = e.pointerId;
    dragMovedRef.current = false;
    downXRef.current = e.clientX;
    dragStartPosRef.current = posRef.current;
    velocitySamplesRef.current = [{ x: e.clientX, t: performance.now() }];
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current || pointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - downXRef.current;
    if (!dragMovedRef.current && Math.abs(dx) < 6) return;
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
      const fly = Math.abs(fv) > 1.2 ? fv * 0.25 : 0;
      targetRef.current = Math.round(posRef.current + fly);
      velRef.current = fv;
      scheduleZapPlay(targetRef.current, false);
      kickSpring();
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (n <= 1) return;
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

  const activeRoundedIdx = wrapIndex(Math.round(renderPos), n);
  const centerChannel = channels[activeRoundedIdx] || channels[0];

  // Windowed edge-to-edge medallion indices (-maxHalfSpan .. +maxHalfSpan)
  const visibleIndices: number[] = [];
  const totalWindow = maxHalfSpan * 2 + 1;
  if (n <= totalWindow) {
    for (let i = 0; i < n; i++) visibleIndices.push(i);
  } else {
    const seen = new Set<number>();
    const base = Math.round(renderPos);
    for (let offset = -maxHalfSpan; offset <= maxHalfSpan; offset++) {
      const idx = wrapIndex(base + offset, n);
      if (!seen.has(idx)) {
        seen.add(idx);
        visibleIndices.push(idx);
      }
    }
  }

  return (
    <div
      ref={stageRef}
      data-testid="iptv-horizontal-wheel"
      data-wheel-coins={visibleIndices.length}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onWheel={handleWheel}
      className="relative w-full h-full flex items-center justify-center overflow-visible touch-pan-y select-none cursor-grab active:cursor-grabbing"
    >
      {/* Dynamic Jewel Spotlight Halo Behind Active Center Crystal Orb */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-400"
        style={{
          top: `calc(50% + ${wheelOffsetY}px)`,
          width: Math.round(orbSize * 1.48),
          height: Math.round(orbSize * 1.44),
          background: `radial-gradient(circle, ${centerChannel.accent}52 0%, rgba(253,224,71,0.22) 45%, transparent 72%)`,
          filter: 'blur(20px)',
        }}
      />

      <div className="relative w-full h-full overflow-hidden">
        {visibleIndices.map((i) => {
          const ch = channels[i];
          const slot = compactOverlay
            ? computeFullWidthSlot(i)
            : computeWheelSlot(
                i,
                renderPos,
                renderVel,
                n,
                wheelMetrics,
                stage.w,
                portrait,
                'golden3d'
              );
          if (slot.opacity <= 0.02) return null;

          const isCenter = i === activeRoundedIdx && slot.isCenter;

          return (
            <button
              key={ch.id}
              type="button"
              data-wheel-slot={isCenter ? 'center' : 'flank'}
              onClick={() => {
                if (performance.now() < suppressClickUntilRef.current) return;
                if (isCenter) {
                  onSelectAndPlay(ch);
                } else {
                  moveToIndex(i);
                }
              }}
              aria-label={isCenter ? `Play ${ch.name}` : `Focus ${ch.name}`}
              title={ch.name}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: itemW,
                height: itemH,
                marginLeft: -itemW / 2,
                marginTop: -itemH / 2 + wheelOffsetY,
                zIndex: slot.zIndex,
                opacity: slot.opacity,
                transform:
                  slot.absOffset < 0.001
                    ? `perspective(${localPerspectivePx}px) scale(1)`
                    : `translate3d(${slot.x.toFixed(2)}px, 0px, ${slot.z}px) perspective(${localPerspectivePx}px) rotateX(${slot.rotX.toFixed(2)}deg) rotateY(${slot.rotY.toFixed(2)}deg) scale(${slot.scale.toFixed(4)})`,
                transformOrigin: 'center center',
              }}
              className="group flex flex-col items-center justify-center cursor-pointer focus-visible:outline-none will-change-transform"
            >
              {/* Pure Clear Water-Drop Optical Crystal Sphere */}
              <div
                style={{
                  width: orbSize,
                  height: orbSize,
                  background: isCenter
                    ? 'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.05) 48%, rgba(255,255,255,0.02) 78%, rgba(255,255,255,0.20) 100%)'
                    : 'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.03) 48%, rgba(255,255,255,0.01) 80%, rgba(255,255,255,0.14) 100%)',
                  boxShadow: isCenter
                    ? '0 24px 48px -12px rgba(0,0,0,0.56), 0 0 24px -2px rgba(255,255,255,0.46), inset 0 2.5px 4px rgba(255,255,255,0.98)'
                    : '0 14px 28px -10px rgba(0,0,0,0.46), inset 0 2px 3px rgba(255,255,255,0.90)',
                }}
                className={`relative rounded-full flex items-center justify-center shrink-0 transition-transform duration-150 group-active:scale-95 ${
                  isCenter ? 'crystal-sphere-orb-active' : 'crystal-sphere-orb'
                }`}
              >
                {/* Signature Outer Orbital Halo Ring (Home Golden 3D Signature) */}
                {isCenter && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2 rounded-full neon-ring-breathe"
                    style={{
                      border: '1.6px solid rgba(254, 240, 138, 0.88)',
                      boxShadow: `0 0 24px -2px rgba(253,224,71,0.82), 0 0 16px -2px ${ch.accent}cc`,
                    }}
                  />
                )}
                {/* Iridescent Prismatic Crystal Rim */}
                <span
                  aria-hidden="true"
                  className={isCenter ? 'neon-crystal-ring neon-ring-breathe' : 'neon-crystal-ring-side'}
                  style={{
                    background: isCenter
                      ? `conic-gradient(from 205deg, #fffbeb 0deg, #fde047 68deg, ${ch.accent} 145deg, #ffffff 215deg, #f59e0b 290deg, #fffbeb 360deg)`
                      : `conic-gradient(from 165deg, rgba(255,255,255,0.96) 0deg, ${ch.accent}ee 95deg, #fef08acc 190deg, ${ch.accent}dd 285deg, rgba(255,255,255,0.96) 360deg)`,
                    filter: `drop-shadow(0 0 ${isCenter ? 9 : 5}px ${isCenter ? '#fde047dd' : `${ch.accent}dd`})`,
                  }}
                />
                {/* 4-Point Diamond Star Sparkles on Rim */}
                <CrystalStarGlints
                  variant="orb"
                  accent={isCenter ? '#fde047' : ch.accent}
                  accent2={ch.accent}
                  orbSize={orbSize}
                  isCenter={isCenter}
                />
                {/* 3D Sculpted Optical Glass Dome Reflections + Luxury Center Sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full overflow-hidden z-20"
                >
                  <div
                    className="absolute rounded-full"
                    style={{
                      top: '1.2%',
                      left: '16%',
                      width: '68%',
                      height: '16%',
                      background:
                        'radial-gradient(ellipse 56% 68% at 50% 10%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.22) 58%, rgba(255,255,255,0) 100%)',
                    }}
                  />
                  <div
                    className="absolute rounded-full"
                    style={{
                      bottom: '1.2%',
                      left: '20%',
                      width: '60%',
                      height: '13%',
                      background:
                        'radial-gradient(ellipse 52% 58% at 50% 92%, rgba(255,255,255,0.44) 0%, rgba(255,255,255,0.08) 58%, rgba(255,255,255,0) 100%)',
                    }}
                  />
                  {isCenter && (
                    <div
                      className="luxury-center-sheen absolute -inset-y-6 w-[28%]"
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.26) 50%, rgba(255,255,255,0) 100%)',
                      }}
                    />
                  )}
                </div>
                {/* Dead-Center Sculpted Gold-Crystal Channel Medallion */}
                <div className="relative z-10 flex items-center justify-center">
                  <ChannelOrbArt ch={ch} size={iconSize} isHero={isCenter} />
                </div>
                {browseOnly && isCenter && (
                  <span className="pointer-events-none absolute bottom-2 right-2 z-30 w-8 h-8 rounded-full bg-gradient-to-br from-amber-300 to-orange-600 border-2 border-white flex items-center justify-center shadow-xl">
                    <Play className="w-4 h-4 fill-white text-white ml-0.5" />
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
