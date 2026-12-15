import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Play, Tv } from 'lucide-react';
import type { TvChannel } from '../data/stvCatalog';
import {
  clamp,
  computeVerticalWheelSlot,
  shortestWheelDelta,
  wrapIndex,
} from '../utils/iptvLogic';
import {
  computeWheelMetrics,
  computeWheelSlot,
  type WheelStageMetrics,
} from '../utils/wheelGeometry';
import { CrystalStarGlints } from './CrystalStarGlints';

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
}

/** Pure Clear Optical Crystal Glass Sphere Bezel — ZERO opaque brass/coin plates */
const CrystalGlassBezel: React.FC<{ size: number; accent: string; children: React.ReactNode }> = ({
  size,
  accent,
  children,
}) => {
  const bezelPad = Math.max(3, Math.round(size * 0.045));
  const innerSize = Math.max(24, size - bezelPad * 2);
  return (
    <div
      style={{
        width: size,
        height: size,
        padding: bezelPad,
        background: `linear-gradient(155deg, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0.12) 48%, ${accent}44 100%)`,
        boxShadow:
          '0 10px 24px -8px rgba(0,0,0,0.58), inset 0 1.5px 2px rgba(255,255,255,0.82), inset 0 -2px 4px rgba(10,16,36,0.35)',
        border: '1px solid rgba(255,255,255,0.55)',
      }}
      className="relative rounded-full flex items-center justify-center shrink-0"
    >
      <div
        style={{
          width: innerSize,
          height: innerSize,
          background:
            'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.16) 0%, rgba(15,23,42,0.52) 100%)',
          boxShadow: 'inset 0 2px 6px rgba(255,255,255,0.28)',
        }}
        className="relative rounded-full overflow-hidden flex items-center justify-center"
      >
        {children}
      </div>
    </div>
  );
};

/** High-gloss 3D Circular Channel Emblem inside pure clear optical glass sphere (ZERO blank logo circles!) */
export const ChannelOrbArt: React.FC<{ ch: TvChannel; size: number }> = ({ ch, size }) => {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const n = ch.name.toUpperCase();

  useEffect(() => {
    setImgLoaded(false);
    setImgFailed(false);
  }, [ch.logoUrl]);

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
    <CrystalGlassBezel size={size} accent={ch.accent}>
      <div className="relative w-full h-full">
        {/* Crisp monogram / bespoke brand emblem ALWAYS rendered underneath so zero blank circles ever show */}
        {renderFallbackEmblem()}

        {/* Remote channel logo fades in cleanly ONLY once fully loaded with valid image dimensions */}
        {ch.logoUrl && !imgFailed && (
          <div
            className={`absolute inset-0 flex items-center justify-center p-2 transition-opacity duration-200 bg-slate-950/75 backdrop-blur-sm ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <img
              src={ch.logoUrl}
              alt={ch.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onLoad={(e) => {
                if (e.currentTarget.naturalWidth > 16 && e.currentTarget.naturalHeight > 16) {
                  setImgLoaded(true);
                } else {
                  setImgFailed(true);
                }
              }}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
            />
          </div>
        )}
      </div>
    </CrystalGlassBezel>
  );
};

const PAGE_CHUNK = 72;

/**
 * Dual-Mode Alpha+ Real 3D Crystal Channel Scroller:
 * - Horizontal Mode (EXACT Home Golden 3D Pill Wheel): 9-Coin Curved 3D Wheel (1 straight center coin + 4 left tilted + 4 right tilted,
 *   tilts {0°,38°,45°,51°,56°}, scales {1.0,0.84,0.74,0.65,0.57}, twinkling corner stars, & Home Faceted Hexagonal Crystal Pill)
 *   with O(9) windowed rendering & 180ms rapid-spin zap debounce so 1,500+ channels glide at 60fps.
 * - Vertical Mode: Curved 3D perspective cylinder grid rows with brushed crystal spheres & incremental pagination.
 */
export const IptvChannelWheel3D: React.FC<IptvChannelWheel3DProps> = ({
  channels,
  activeChannelId,
  orientation,
  portrait,
  onSelectAndPlay,
  compactOverlay = false,
  browseOnly = false,
}) => {
  const n = channels.length;
  const activeIdx = Math.max(
    0,
    channels.findIndex((c) => c.id === activeChannelId)
  );

  // ==================== VERTICAL 3D CYLINDER STATE ====================
  const verticalRef = useRef<HTMLDivElement | null>(null);
  const [vertBox, setVertBox] = useState({ w: 1024, h: 640 });
  const [scrollTop, setScrollTop] = useState(0);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_CHUNK);
  const scrollRafRef = useRef<number | null>(null);

  useEffect(() => {
    setVisibleLimit(PAGE_CHUNK);
    if (verticalRef.current) {
      verticalRef.current.scrollTop = 0;
      setScrollTop(0);
    }
  }, [channels]);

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
      if (visibleLimit < n && el.scrollTop + el.clientHeight >= el.scrollHeight - 260) {
        setVisibleLimit((prev) => Math.min(n, prev + PAGE_CHUNK));
      }
    });
  };

  const cols = useMemo(() => {
    if (vertBox.w >= 1280) return 5;
    if (vertBox.w >= 1024) return 5;
    if (vertBox.w >= 768) return 4;
    if (vertBox.w >= 520) return 3;
    return 2;
  }, [vertBox.w]);

  const verticalRows = useMemo(() => {
    const sliced = channels.slice(0, visibleLimit);
    const out: TvChannel[][] = [];
    for (let i = 0; i < sliced.length; i += cols) {
      out.push(sliced.slice(i, i + cols));
    }
    return out;
  }, [channels, visibleLimit, cols]);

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
  const wheelLockUntilRef = useRef(0);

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

  // ==================== 1. UNIFORM-RATIO 3D TILTED VERTICAL CRYSTAL CYLINDER GRID ====================
  if (orientation === 'vertical') {
    const orbPx = portrait ? 84 : 96;
    const innerPx = Math.round(orbPx * 0.84);
    const rowStepPx = orbPx + 90;
    const pairAnchorRows = Math.max(1, Math.round(vertBox.h / (2 * rowStepPx)));
    const viewportCenterY = scrollTop + pairAnchorRows * rowStepPx;

    return (
      <div
        ref={verticalRef}
        onScroll={handleVerticalScroll}
        data-testid="iptv-vertical-wheel"
        className="w-full h-full overflow-y-auto crystal-scroll px-2 sm:px-5 pb-10 pt-3"
        style={{ perspective: '1150px' }}
      >
        <div
          className="flex flex-col gap-3.5 sm:gap-4"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {verticalRows.map((row, rowIdx) => {
            const rowCenterY = rowIdx * rowStepPx + rowStepPx * 0.5;
            const rowDelta = (rowCenterY - viewportCenterY) / Math.max(150, rowStepPx);
            const slot3d = computeVerticalWheelSlot(rowDelta, 3.6);
            const depthZ = slot3d.isCenterBand ? 18 : -Math.min(52, Math.abs(rowDelta) * 18);

            return (
              <div
                key={`row_${rowIdx}`}
                data-center-band={slot3d.isCenterBand ? 'true' : 'false'}
                className="grid gap-3 sm:gap-3.5 will-change-transform transition-transform duration-150 ease-out"
                style={{
                  gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                  transform: `perspective(1150px) translateZ(${depthZ.toFixed(1)}px) rotateX(${slot3d.rotateX.toFixed(2)}deg) scale(${slot3d.scale.toFixed(4)})`,
                  opacity: slot3d.opacity,
                  transformOrigin: 'center center',
                  transformStyle: 'preserve-3d',
                }}
              >
                {row.map((ch) => {
                  const isActive = ch.id === activeChannelId;

                  return (
                    <div
                      key={ch.id}
                      className="group relative flex flex-col items-center text-center transition-transform duration-200 hover:-translate-y-1"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectAndPlay(ch)}
                        aria-label={`Play ${ch.name}`}
                        style={{
                          background: isActive
                            ? `linear-gradient(155deg, rgba(255,255,255,0.22) 0%, ${ch.accent}26 52%, rgba(8,14,34,0.22) 100%)`
                            : slot3d.isCenterBand
                            ? 'linear-gradient(155deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.03) 55%, rgba(8,14,34,0.14) 100%)'
                            : 'linear-gradient(155deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.02) 55%, rgba(8,14,34,0.12) 100%)',
                          borderColor: isActive
                            ? 'rgba(255,255,255,0.92)'
                            : slot3d.isCenterBand
                            ? 'rgba(255,255,255,0.46)'
                            : 'rgba(255,255,255,0.24)',
                          boxShadow: isActive
                            ? `0 18px 36px -10px rgba(0,0,0,0.58), 0 0 24px -4px ${ch.accent}aa, inset 0 2px 3px rgba(255,255,255,0.85)`
                            : slot3d.isCenterBand
                            ? '0 14px 30px -12px rgba(0,0,0,0.42), inset 0 1.5px 2px rgba(255,255,255,0.55)'
                            : '0 10px 22px -12px rgba(0,0,0,0.34), inset 0 1px 1.5px rgba(255,255,255,0.35)',
                          backdropFilter: 'blur(20px) saturate(195%)',
                          WebkitBackdropFilter: 'blur(20px) saturate(195%)',
                        }}
                        className="w-full h-full rounded-[24px] border px-2.5 pt-3 pb-2.5 flex flex-col items-center justify-between cursor-pointer focus-visible:outline-none transition-all duration-200"
                      >
                        <div
                          style={{
                            width: orbPx,
                            height: orbPx,
                            boxShadow: isActive
                              ? `0 18px 36px -10px rgba(0,0,0,0.6), 0 0 20px ${ch.accent}dd, inset 0 2px 3px rgba(255,255,255,0.95)`
                              : `0 12px 26px -10px rgba(0,0,0,0.48), 0 0 12px -2px ${ch.accent}99, inset 0 1.5px 2px rgba(255,255,255,0.85)`,
                          }}
                          className={`relative rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-[1.06] group-active:scale-95 ${
                            isActive ? 'crystal-sphere-orb-active' : 'crystal-sphere-orb'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={isActive ? 'neon-crystal-ring neon-ring-breathe' : 'neon-crystal-ring-side'}
                            style={{
                              background: isActive
                                ? `conic-gradient(from 205deg, #ffffff 0deg, ${ch.accent} 70deg, #fef08a 155deg, ${ch.accent} 245deg, #ffffff 360deg)`
                                : `conic-gradient(from 165deg, rgba(255,255,255,0.92) 0deg, ${ch.accent}dd 115deg, rgba(255,255,255,0.45) 215deg, ${ch.accent}cc 300deg, rgba(255,255,255,0.92) 360deg)`,
                              filter: `drop-shadow(0 0 ${isActive ? 7 : 4}px ${ch.accent}cc)`,
                            }}
                          />
                          {isActive && (
                            <CrystalStarGlints variant="orb" accent={ch.accent} accent2="#fde047" orbSize={orbPx} isCenter />
                          )}
                          <div className="relative z-10 flex items-center justify-center">
                            <ChannelOrbArt ch={ch} size={innerPx} />
                          </div>
                          <span className="pointer-events-none absolute bottom-1 right-1 z-20 w-6 h-6 rounded-full bg-gradient-to-br from-amber-300 to-orange-600 border border-white/90 flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
                            <Play className="w-3 h-3 fill-white text-white ml-0.5" />
                          </span>
                        </div>

                        <div className="mt-2 w-full px-1">
                          <div
                            className="text-[11px] sm:text-[12px] font-black text-white truncate tracking-wide uppercase"
                            style={{
                              fontFamily: 'var(--font-display)',
                              textShadow: '0 2px 8px rgba(0,0,0,0.88)',
                            }}
                          >
                            {ch.name}
                          </div>
                          <div className="mt-0.5 text-[9.5px] font-bold text-amber-100/85 truncate tabular-nums">
                            {ch.category}
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {visibleLimit < n && (
          <div className="mt-6 flex flex-col items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => Math.min(n, prev + PAGE_CHUNK))}
              aria-label={`Load more channels (${visibleLimit} of ${n})`}
              className="vision-3d-orb-active w-11 h-11 rounded-full flex items-center justify-center text-amber-100 cursor-pointer transition-transform hover:scale-105 active:scale-95"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-100/90 tabular-nums">
              More ({visibleLimit}/{n})
            </span>
          </div>
        )}
      </div>
    );
  }

  // ==================== 2. EXACT HOME GOLDEN-3D 9-COIN HORIZONTAL CHANNEL WHEEL (1 CENTER + 4 LEFT + 4 RIGHT) ====================
  const compactOrb = Math.round(clamp(Math.min(stage.h * 0.62, stage.w * 0.145), 74, 110));
  const fullMetrics = computeWheelMetrics(stage.w, stage.h, portrait, portrait ? 52 : 60, 'golden3d');
  const wheelMetrics: WheelStageMetrics = compactOverlay
    ? {
        orbSize: compactOrb,
        labelZoneH: 0,
        itemW: compactOrb,
        itemH: compactOrb,
        iconSize: Math.round(compactOrb * 0.84),
        perCardPx: Math.max(48, compactOrb * 0.52),
        localPerspectivePx: Math.round(compactOrb * 2.05),
        wheelOffsetY: -18,
        style: 'golden3d',
      }
    : fullMetrics;

  const { orbSize, itemW, itemH, iconSize, perCardPx, localPerspectivePx, wheelOffsetY } = wheelMetrics;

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
      const fly = Math.abs(fv) > 1.2 ? fv * 0.25 : 0;
      targetRef.current = Math.round(posRef.current + fly);
      velRef.current = fv;
      scheduleZapPlay(targetRef.current, false);
      kickSpring();
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    const now = performance.now();
    if (now < wheelLockUntilRef.current) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    wheelAccumRef.current += delta;
    if (Math.abs(wheelAccumRef.current) >= 28) {
      const dir = wheelAccumRef.current > 0 ? 1 : -1;
      wheelAccumRef.current = 0;
      wheelLockUntilRef.current = now + 95;
      stepWheel(dir);
    }
  };

  const activeRoundedIdx = wrapIndex(Math.round(renderPos), n);
  const centerChannel = channels[activeRoundedIdx] || channels[0];

  // EXACT 9-COIN WINDOW (-4, -3, -2, -1, 0, +1, +2, +3, +4) identical to Home Golden 3D Wheel!
  const visibleIndices: number[] = [];
  const maxHalfSpan = 4;
  if (n <= 9) {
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
      className="relative w-full h-full flex items-center justify-center overflow-hidden touch-pan-y select-none cursor-grab active:cursor-grabbing"
    >
      {/* Dynamic Jewel Spotlight Halo Behind Active Center Crystal Orb (Identical to HomeWheel3D) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-400"
        style={{
          top: `calc(50% + ${wheelOffsetY}px)`,
          width: Math.round(orbSize * 1.48),
          height: Math.round(orbSize * 1.44),
          background: `radial-gradient(circle, ${centerChannel.accent}52 0%, transparent 72%)`,
          filter: 'blur(18px)',
        }}
      />

      <div className="relative w-full h-full">
        {visibleIndices.map((i) => {
          const ch = channels[i];
          const slot = computeWheelSlot(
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
                    : `translate3d(${slot.x.toFixed(2)}px, ${slot.y.toFixed(1)}px, ${slot.z}px) perspective(${localPerspectivePx}px) rotateX(${slot.rotX.toFixed(2)}deg) rotateY(${slot.rotY.toFixed(2)}deg) rotateZ(${slot.rotZ.toFixed(2)}deg) scale(${slot.scale.toFixed(4)})`,
                transformOrigin: 'center center',
              }}
              className="flex flex-col items-center justify-center cursor-pointer focus-visible:outline-none will-change-transform"
            >
              <div
                style={{
                  width: orbSize,
                  height: orbSize,
                  boxShadow: isCenter
                    ? `0 22px 46px -12px rgba(0,0,0,0.62), 0 0 22px 0px ${ch.accent}ee, 0 0 38px -4px #fde04788, inset 0 2.5px 4px rgba(255,255,255,0.96)`
                    : `0 12px 26px -10px rgba(0,0,0,0.44), 0 0 12px -2px ${ch.accent}aa, inset 0 1.5px 2px rgba(255,255,255,0.82)`,
                }}
                className={`relative rounded-full flex items-center justify-center shrink-0 ${
                  isCenter ? 'crystal-sphere-orb-active' : 'crystal-sphere-orb'
                }`}
              >
                {isCenter && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2 rounded-full neon-ring-breathe"
                    style={{
                      border: '1.35px dashed #fef08acc',
                      boxShadow: `0 0 22px -2px ${ch.accent}dd`,
                    }}
                  />
                )}
                <span
                  aria-hidden="true"
                  className={isCenter ? 'neon-crystal-ring neon-ring-breathe' : 'neon-crystal-ring-side'}
                  style={{
                    background: isCenter
                      ? `conic-gradient(from 205deg, #ffffff 0deg, ${ch.accent} 70deg, #fef08a 165deg, ${ch.accent} 255deg, #ffffff 360deg)`
                      : `conic-gradient(from 165deg, rgba(255,255,255,0.92) 0deg, ${ch.accent}dd 120deg, rgba(255,255,255,0.48) 225deg, ${ch.accent}cc 310deg, rgba(255,255,255,0.92) 360deg)`,
                    filter: `drop-shadow(0 0 ${isCenter ? 7 : 4}px ${ch.accent}dd)`,
                  }}
                />
                <CrystalStarGlints
                  variant="orb"
                  accent={ch.accent}
                  accent2="#fde047"
                  orbSize={orbSize}
                  isCenter={isCenter}
                />
                <div className="relative z-10 flex items-center justify-center">
                  <ChannelOrbArt ch={ch} size={iconSize} />
                </div>
                {browseOnly && isCenter && (
                  <span className="pointer-events-none absolute bottom-2 right-2 z-20 w-8 h-8 rounded-full bg-gradient-to-br from-amber-300 to-orange-600 border-2 border-white flex items-center justify-center shadow-xl">
                    <Play className="w-4 h-4 fill-white text-white ml-0.5" />
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Desktop Mouse Left / Right Navigation Orbs (Matches HomeWheel3D) */}
      {!portrait && (
        <>
          <div
            style={{ top: `calc(50% + ${wheelOffsetY}px)` }}
            className={`absolute ${compactOverlay ? 'left-2' : 'left-3 sm:left-5'} -translate-y-1/2 z-[220]`}
          >
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                stepWheel(-1);
              }}
              aria-label="Previous channel"
              className={`${compactOverlay ? 'w-9 h-9' : 'w-11 h-11'} rounded-full crystal-orb text-white/95 hover:text-white flex items-center justify-center cursor-pointer active:scale-95`}
            >
              <ChevronLeft className={compactOverlay ? 'w-4 h-4' : 'w-5 h-5'} />
            </button>
          </div>
          <div
            style={{ top: `calc(50% + ${wheelOffsetY}px)` }}
            className={`absolute ${compactOverlay ? 'right-2' : 'right-3 sm:right-5'} -translate-y-1/2 z-[220]`}
          >
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                stepWheel(1);
              }}
              aria-label="Next channel"
              className={`${compactOverlay ? 'w-9 h-9' : 'w-11 h-11'} rounded-full crystal-orb text-white/95 hover:text-white flex items-center justify-center cursor-pointer active:scale-95`}
            >
              <ChevronRight className={compactOverlay ? 'w-4 h-4' : 'w-5 h-5'} />
            </button>
          </div>
        </>
      )}

      {/* EXACT HOME-STYLE FACETED 3D CUT-CRYSTAL HEXAGONAL CHANNEL PILL (< CHANNEL NAME >) */}
      <button
        type="button"
        data-testid="iptv-wheel-hex-pill"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onSelectAndPlay(centerChannel);
        }}
        className="absolute left-1/2 -translate-x-1/2 z-[230] inline-flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
        style={{
          bottom: compactOverlay ? '4px' : portrait ? '8px' : '12px',
          filter: `drop-shadow(0 12px 24px rgba(0,0,0,0.58)) drop-shadow(0 0 16px ${centerChannel.accent}66)`,
        }}
      >
        <div className="relative inline-flex items-center justify-center">
          <CrystalStarGlints variant="pill" accent={centerChannel.accent} accent2="#fde047" />
          <div
            className={`relative flex items-center justify-center gap-2.5 overflow-hidden transition-all duration-300 ${
              compactOverlay
                ? 'w-[224px] sm:w-[276px] h-[34px] sm:h-[38px] px-5'
                : 'w-[244px] sm:w-[310px] h-[44px] sm:h-[52px] px-6'
            }`}
            style={{
              clipPath:
                'polygon(16px 0%, calc(100% - 16px) 0%, 100% 50%, calc(100% - 16px) 100%, 16px 100%, 0% 50%)',
              background:
                'linear-gradient(155deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.05) 44%, rgba(6,10,28,0.42) 100%)',
              backdropFilter: 'blur(20px) saturate(165%)',
              WebkitBackdropFilter: 'blur(20px) saturate(165%)',
              boxShadow: 'inset 0 1.5px 2px rgba(255,255,255,0.88), inset 0 -2px 6px rgba(0,0,0,0.32)',
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-5 top-[1px] h-[2px]"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.94) 50%, rgba(255,255,255,0) 100%)',
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                clipPath:
                  'polygon(evenodd, 16px 0%, calc(100% - 16px) 0%, 100% 50%, calc(100% - 16px) 100%, 16px 100%, 0% 50%, 16px 0%, 16.8px 1.8px, calc(100% - 16.8px) 1.8px, calc(100% - 2.4px) 50%, calc(100% - 16.8px) calc(100% - 1.8px), 16.8px calc(100% - 1.8px), 2.4px 50%, 16.8px 1.8px)',
                background: `linear-gradient(135deg, rgba(255,255,255,0.96) 0%, ${centerChannel.accent}cc 35%, #fef08acc 55%, ${centerChannel.accent}cc 78%, rgba(255,255,255,0.96) 100%)`,
              }}
            />
            <span
              aria-hidden="true"
              className="relative z-10 w-[6px] h-[6px] rotate-45 shrink-0"
              style={{
                background: `linear-gradient(135deg, #ffffff, ${centerChannel.accent})`,
                boxShadow: `0 0 8px ${centerChannel.accent}`,
              }}
            />
            <span
              className="relative z-10 font-extrabold uppercase whitespace-nowrap truncate leading-none text-center text-white"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: compactOverlay ? (portrait ? 11.5 : 13.5) : portrait ? 14 : 17.5,
                letterSpacing: '0.11em',
                textShadow: `0 2px 10px rgba(0,0,0,0.88), 0 0 12px ${centerChannel.accent}aa`,
              }}
            >
              {centerChannel.name}
            </span>
            <span
              aria-hidden="true"
              className="relative z-10 w-[6px] h-[6px] rotate-45 shrink-0"
              style={{
                background: `linear-gradient(135deg, #ffffff, #fde047)`,
                boxShadow: `0 0 8px #fde047`,
              }}
            />
          </div>
        </div>
      </button>
    </div>
  );
};
