import React, { useEffect, useRef, useState } from 'react';
import { HomeTile } from '../data/stvCatalog';
import { BrandMark } from './BrandMarks';
import {
  computeWheelMetrics,
  computeWheelSlot,
  isSquareWheelStyle,
  normalizeHomeWheelStyle,
  type HomeWheelStyle,
} from '../utils/wheelGeometry';
import { CrystalStarGlints } from './CrystalStarGlints';

interface HomeWheel3DProps {
  tiles: HomeTile[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  onLaunch: (tile: HomeTile) => void;
  compact: boolean;
  portrait: boolean;
  disabled?: boolean;
  wheelStyle?: HomeWheelStyle;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function mod(i: number, n: number): number {
  return ((i % n) + n) % n;
}

/**
 * S.TV+ 360° Open-Wing 3D Neon-Crystal Wheel:
 * - Critically-damped spring physics (k = 720, damping = 0.95)
 * - Center orb (a = 0) dead straight; flanking wings tilt outward symmetrically (`+sign * turnDeg`)
 * - Clean progressive horizontal spacing so ALL 9 orbs up to the outermost pill are clearly visible & never pile on each other
 * - Strict vertical safe-zone sizing so wheel NEVER touches top widgets or bottom corner controls
 */
export const HomeWheel3D: React.FC<HomeWheel3DProps> = ({
  tiles,
  selectedIndex,
  onSelect,
  onLaunch,
  compact,
  portrait,
  disabled = false,
  wheelStyle = 'golden3d',
}) => {
  const n = tiles.length;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stage, setStage] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? Math.round(window.innerHeight * 0.66) : 520,
  }));

  const posRef = useRef<number>(selectedIndex);
  const targetRef = useRef<number>(selectedIndex);
  const velRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const lastReportedSelRef = useRef<number>(selectedIndex);

  const [renderPos, setRenderPos] = useState<number>(selectedIndex);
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
  }, []);

  const reportSelection = (rawTarget: number) => {
    const idx = mod(Math.round(rawTarget), n);
    if (idx !== lastReportedSelRef.current) {
      lastReportedSelRef.current = idx;
      onSelect(idx);
    }
  };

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

      const settled = Math.abs(t - p) < 0.0008 && Math.abs(v) < 0.012;
      if (settled) {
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
    };
  }, []);

  useEffect(() => {
    const cur = mod(Math.round(targetRef.current), n);
    if (selectedIndex !== cur) {
      let d = mod(selectedIndex - cur, n);
      if (d > n / 2) d -= n;
      targetRef.current += d;
      lastReportedSelRef.current = selectedIndex;
      kickSpring();
    }
  }, [selectedIndex, n]);

  const stepWheel = (dir: number) => {
    if (disabled) return;
    targetRef.current = Math.round(targetRef.current) + dir;
    if (targetRef.current - posRef.current > 2.6) posRef.current = targetRef.current - 2.6;
    if (posRef.current - targetRef.current > 2.6) posRef.current = targetRef.current + 2.6;
    reportSelection(targetRef.current);
    kickSpring();
  };

  const moveToIndex = (tileIdx: number) => {
    if (disabled) return;
    const cur = mod(Math.round(targetRef.current), n);
    let d = mod(tileIdx - cur, n);
    if (d > n / 2) d -= n;
    if (d === 0) return;
    targetRef.current = Math.round(targetRef.current) + d;
    reportSelection(targetRef.current);
    kickSpring();
  };

  // Keyboard navigation disabled cleanly when Settings/Menu modal is open!
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepWheel(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepWheel(-1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const curIdx = mod(Math.round(targetRef.current), n);
        onLaunch(tiles[curIdx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [n, tiles, onLaunch, disabled]);

  // ============================================================================
  // ENLARGED HERO + DRAMATIC 3D GEOMETRIC SLANT (SHARED ACROSS ALL 360° WHEELS)
  // ============================================================================
  const metrics = computeWheelMetrics(stage.w, stage.h, portrait, portrait ? 42 : 44, wheelStyle);
  const { orbSize, labelZoneH, itemW, itemH, iconSize, wheelOffsetY, perCardPx, localPerspectivePx } = metrics;

  const handlePointerDown = (e: React.PointerEvent) => {
    if (disabled) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    draggingRef.current = true;
    pointerIdRef.current = e.pointerId;
    dragMovedRef.current = false;
    downXRef.current = e.clientX;
    dragStartPosRef.current = posRef.current;
    velocitySamplesRef.current = [{ x: e.clientX, t: performance.now() }];
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (disabled || !draggingRef.current || pointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - downXRef.current;
    if (!dragMovedRef.current && Math.abs(dx) < 10) return;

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
    while (samples.length > 6 && now - samples[0].t > 120) {
      samples.shift();
    }

    const nextPos = dragStartPosRef.current - (e.clientX - downXRef.current) / perCardPx;
    posRef.current = nextPos;
    targetRef.current = Math.round(nextPos);
    velRef.current = 0;
    reportSelection(targetRef.current);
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
          const pxPerSec = (last.x - first.x) / dtSec;
          fv = clamp(-pxPerSec / perCardPx, -18, 18);
        }
      }
      const fly = Math.abs(fv) > 1.2 ? fv * 0.26 : 0;
      targetRef.current = Math.round(posRef.current + fly);
      velRef.current = fv;
      reportSelection(targetRef.current);
      kickSpring();
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (disabled) return;
    const now = performance.now();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (delta === 0) return;
    if (now - lastWheelAtRef.current > 180 || (wheelAccumRef.current !== 0 && Math.sign(delta) !== Math.sign(wheelAccumRef.current))) {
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

  const activeRoundedIdx = mod(Math.round(renderPos), n);
  const activeTile = tiles[activeRoundedIdx] || tiles[0];

  return (
    <div
      ref={stageRef}
      data-testid="home-wheel-stage"
      className="relative isolate z-10 flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden touch-pan-y select-none cursor-grab active:cursor-grabbing"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onWheel={handleWheel}
    >
      {/* Dynamic Jewel Spotlight Halo Behind Active Center Crystal Orb */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-500"
        style={{
          top: `calc(50% + ${wheelOffsetY}px)`,
          width: Math.round(orbSize * 1.44),
          height: Math.round(orbSize * 1.44),
          background:
            normalizeHomeWheelStyle(wheelStyle) === 'golden3d'
              ? 'radial-gradient(circle, rgba(254, 240, 185, 0.24) 0%, rgba(217, 119, 6, 0.10) 44%, transparent 72%)'
              : normalizeHomeWheelStyle(wheelStyle) === 'square_glass'
              ? 'radial-gradient(circle, rgba(255, 255, 255, 0.18) 0%, rgba(147, 197, 253, 0.08) 44%, transparent 72%)'
              : `radial-gradient(circle, ${activeTile.c1}44 0%, ${activeTile.c2}22 42%, transparent 72%)`,
          filter: 'blur(20px)',
        }}
      />

      {/* Grounded Luxury Stage Shadow Under Hero Crystal Sphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2"
        style={{
          top: `calc(50% + ${Math.round(orbSize * 0.37) + wheelOffsetY}px)`,
          width: Math.round(orbSize * 0.88),
          height: Math.round(orbSize * 0.088),
          background:
            'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.10) 55%, rgba(0,0,0,0) 80%)',
        }}
      />

      <div className="relative w-full h-full">
        {tiles.map((tile, i) => {
          const activeStyle = normalizeHomeWheelStyle(wheelStyle);
          const slot = computeWheelSlot(i, renderPos, renderVel, n, metrics, stage.w, portrait, activeStyle);
          const a = slot.absOffset;
          const isCenter = slot.isCenter;
          const [r0, r1, r2, r3] = tile.rimColors;
          const isSquare = isSquareWheelStyle(activeStyle);
          const isSquareGlass = activeStyle === 'square_glass';
          const isSquareRound = activeStyle === 'square_round';
          const isSquareLuxe = activeStyle === 'square_luxe';
          const isGolden3d = activeStyle === 'golden3d';
          const isRoundA = activeStyle === 'round_a';
          const isRoundB = activeStyle === 'round_b';
          const isRoundC = activeStyle === 'round_c';
          const hasPlusBadge = !isSquareGlass && !isSquareRound && tile.showPlus;
          const isFreeBadge = !isSquareGlass && !isSquareRound && tile.isFree;

          return (
            <button
              key={tile.id}
              type="button"
              data-wheel-slot={isCenter ? 'center' : 'flank'}
              data-wheel-style={activeStyle}
              onClick={() => {
                if (disabled || performance.now() < suppressClickUntilRef.current) return;
                if (i === activeRoundedIdx && a < 0.35) {
                  onLaunch(tile);
                } else {
                  moveToIndex(i);
                }
              }}
              aria-label={isCenter ? `Open ${tile.name}` : `Select ${tile.name}`}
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
                  a < 0.001
                    ? `perspective(${localPerspectivePx}px) scale(1)`
                    : `translate3d(${slot.x.toFixed(2)}px, ${slot.y.toFixed(1)}px, ${slot.z}px) perspective(${localPerspectivePx}px) rotateX(${slot.rotX.toFixed(2)}deg) rotateY(${slot.rotY.toFixed(2)}deg) rotateZ(${slot.rotZ.toFixed(2)}deg) scale(${slot.scale.toFixed(4)})`,
                transformOrigin: 'center center',
              }}
              className={`flex flex-col items-center justify-start text-white cursor-pointer focus-visible:outline-none will-change-transform ${
                isCenter ? 'coverflow-glass-card-active-slot' : 'coverflow-glass-card-slot'
              }`}
            >
              {isSquare ? (
                /* 3:4 COVERFLOW CARDS: SQUARE GLASS (ULTRA-CLEAR PRISM), SQUARE ROUND (FROSTED TINT + CRADLE HALO), SQUARE LUXE (OBSIDIAN GOLD), CLASSIC */
                <div
                  style={{
                    width: itemW,
                    height: itemH,
                    background: isSquareLuxe
                      ? isCenter
                        ? 'linear-gradient(160deg, rgba(28,24,20,0.94) 0%, rgba(12,14,22,0.97) 58%, rgba(36,28,14,0.94) 100%)'
                        : 'linear-gradient(160deg, rgba(18,16,14,0.90) 0%, rgba(8,10,16,0.94) 60%, rgba(28,22,12,0.90) 100%)'
                      : isSquareRound
                      ? isCenter
                        ? `linear-gradient(155deg, rgba(255,255,255,0.28) 0%, ${tile.c1}36 46%, ${tile.c2}44 100%)`
                        : `linear-gradient(155deg, rgba(255,255,255,0.18) 0%, ${tile.c1}26 48%, ${tile.c2}34 100%)`
                      : isSquareGlass
                      ? isCenter
                        ? 'linear-gradient(172deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.015) 46%, rgba(255,255,255,0.04) 100%)'
                        : 'linear-gradient(172deg, rgba(255,255,255,0.065) 0%, rgba(255,255,255,0.01) 50%, rgba(255,255,255,0.025) 100%)'
                      : isCenter
                      ? `linear-gradient(158deg, rgba(255,255,255,0.28) 0%, ${tile.c1}36 38%, rgba(15,23,42,0.28) 72%, ${tile.c2}34 100%)`
                      : `linear-gradient(158deg, rgba(255,255,255,0.20) 0%, ${tile.c1}24 42%, rgba(10,16,34,0.34) 76%, ${tile.c2}22 100%)`,
                    backdropFilter: isSquareGlass
                      ? 'blur(3.5px) saturate(120%)'
                      : isSquareRound
                      ? 'blur(12px) saturate(165%) brightness(1.04)'
                      : 'blur(16px) saturate(190%) brightness(1.06)',
                    WebkitBackdropFilter: isSquareGlass
                      ? 'blur(3.5px) saturate(120%)'
                      : isSquareRound
                      ? 'blur(12px) saturate(165%) brightness(1.04)'
                      : 'blur(16px) saturate(190%) brightness(1.06)',
                    border: isSquareLuxe
                      ? isCenter
                        ? '2px solid rgba(253,224,71,0.92)'
                        : '1.2px solid rgba(245,158,11,0.56)'
                      : isSquareRound
                      ? isCenter
                        ? '1.5px solid rgba(255,255,255,0.84)'
                        : '1px solid rgba(255,255,255,0.48)'
                      : isSquareGlass
                      ? '1px solid rgba(255,255,255,0.22)'
                      : isCenter
                      ? '1.8px solid rgba(255,255,255,0.92)'
                      : '1.2px solid rgba(255,255,255,0.52)',
                    boxShadow: isSquareGlass
                      ? isCenter
                        ? '0 22px 44px -14px rgba(0,0,0,0.42), inset 0 1.5px 2px rgba(255,255,255,0.82), inset 0 -1.5px 3px rgba(255,255,255,0.24)'
                        : '0 14px 28px -12px rgba(0,0,0,0.32), inset 0 1px 1.5px rgba(255,255,255,0.62)'
                      : isSquareLuxe
                      ? isCenter
                        ? '0 26px 54px -12px rgba(0,0,0,0.76), 0 0 28px -2px rgba(245,158,11,0.62), inset 0 0 0 5px rgba(245,158,11,0.24), inset 0 1.5px 2px rgba(254,240,138,0.88)'
                        : '0 16px 32px -12px rgba(0,0,0,0.58), inset 0 0 0 3px rgba(245,158,11,0.16), inset 0 1px 2px rgba(253,224,71,0.48)'
                      : isSquareRound
                      ? isCenter
                        ? `0 24px 50px -14px rgba(0,0,0,0.50), 0 0 26px -4px ${tile.c1}88, inset 0 2px 4px rgba(255,255,255,0.90)`
                        : `0 14px 28px -12px rgba(0,0,0,0.38), 0 0 14px -4px ${tile.c1}55, inset 0 1.5px 2px rgba(255,255,255,0.72)`
                      : isCenter
                      ? `0 26px 56px -14px rgba(0,0,0,0.62), 0 0 28px -2px ${tile.c1}c4, 0 0 46px -6px ${tile.c2}80, inset 0 1.5px 2.5px rgba(255,255,255,0.95), inset 0 -4px 10px rgba(0,0,0,0.26)`
                      : `0 16px 32px -12px rgba(0,0,0,0.46), 0 0 14px -4px ${tile.c1}7a, inset 0 1.5px 2px rgba(255,255,255,0.78), inset 0 -3px 8px rgba(0,0,0,0.22)`,
                  }}
                  className={`relative flex flex-col items-center justify-between overflow-hidden shrink-0 ${
                    isSquareRound
                      ? 'rounded-[34px] sm:rounded-[42px]'
                      : isSquareLuxe
                      ? 'rounded-[18px] sm:rounded-[22px]'
                      : 'rounded-[28px] sm:rounded-[34px]'
                  }`}
                >
                  {/* Prismatic / Metallic Masked Rim */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 ${
                      isSquareRound
                        ? 'rounded-[34px] sm:rounded-[42px]'
                        : isSquareLuxe
                        ? 'rounded-[18px] sm:rounded-[22px]'
                        : 'rounded-[28px] sm:rounded-[34px]'
                    } ${isCenter && !isSquareGlass ? 'neon-ring-breathe' : ''}`}
                    style={{
                      padding: isSquareGlass ? (isCenter ? '2.2px' : '1.4px') : isCenter ? '2.2px' : '1.4px',
                      background: isSquareGlass
                        ? 'conic-gradient(from 180deg, #93c5fd 0deg, #c084fc 60deg, #f472b6 125deg, #fde047 205deg, #6ee7b7 285deg, #93c5fd 360deg)'
                        : isSquareLuxe
                        ? 'conic-gradient(from 200deg, #fffbeb 0deg, #f59e0b 85deg, #fde047 180deg, #92400e 275deg, #fffbeb 360deg)'
                        : isSquareRound
                        ? `conic-gradient(from 190deg, rgba(255,255,255,0.95) 0deg, ${tile.c1}dd 95deg, rgba(255,255,255,0.88) 185deg, ${tile.c2}dd 275deg, rgba(255,255,255,0.95) 360deg)`
                        : `conic-gradient(from 205deg, ${r0} 0deg, ${r1} 85deg, ${r2} 185deg, ${r3} 280deg, ${r0} 360deg)`,
                      WebkitMask:
                        'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                      WebkitMaskComposite: 'xor',
                      maskComposite: 'exclude',
                      filter: isSquareGlass
                        ? isCenter
                          ? 'drop-shadow(0 0 6px rgba(255,255,255,0.45))'
                          : 'drop-shadow(0 0 3px rgba(255,255,255,0.22))'
                        : isCenter
                        ? `drop-shadow(0 0 8px ${tile.c1}bb)`
                        : `drop-shadow(0 0 4px ${tile.c1}77)`,
                    }}
                  />

                  {/* Curved Upper Liquid-Crystal Meniscus Specular Dome */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[1.5%] left-[4%] right-[4%] h-[32%]"
                    style={{
                      borderRadius: '24px 24px 52% 52%',
                      background: isSquareGlass
                        ? 'linear-gradient(180deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.03) 54%, rgba(255,255,255,0) 100%)'
                        : 'linear-gradient(180deg, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0.12) 54%, rgba(255,255,255,0) 100%)',
                    }}
                  />

                  {/* Bottom Caustic Edge Glint */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-[1px] left-[8%] right-[8%] h-[1.5px]"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.88) 50%, rgba(255,255,255,0) 100%)',
                    }}
                  />

                  {isCenter && !isSquareGlass && (
                    <div
                      aria-hidden="true"
                      className="luxury-center-sheen pointer-events-none absolute -inset-y-6 w-[28%]"
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.22) 50%, rgba(255,255,255,0) 100%)',
                      }}
                    />
                  )}

                  {/* Corner Diamond Star Glints (subtle on classic/luxe/round, clean clear glass on Square Glass) */}
                  {!isSquareGlass && (
                    <CrystalStarGlints
                      variant="orb"
                      accent={isSquareLuxe ? '#fde047' : tile.c1}
                      accent2={isSquareLuxe ? '#f59e0b' : tile.c2}
                      orbSize={itemW}
                      isCenter={isCenter}
                    />
                  )}

                  {/* Optional Top Corner Badges (+ / FREE) — Classic & Square Luxe only */}
                  {(isFreeBadge || hasPlusBadge) && (
                    <div className="relative z-10 w-full flex items-center justify-between px-3.5 pt-3 pointer-events-none">
                      {isFreeBadge ? (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-400/35 border border-emerald-200/80 text-[8.5px] font-black uppercase tracking-wider text-emerald-100 shadow">
                          FREE
                        </span>
                      ) : (
                        <span />
                      )}
                      {hasPlusBadge && (
                        <span
                          className="w-5 h-5 rounded-lg flex items-center justify-center text-[11px] font-black text-white border border-white/75 shadow"
                          style={{ background: `linear-gradient(135deg, ${tile.c1}dd, ${tile.c2}cc)` }}
                        >
                          +
                        </span>
                      )}
                    </div>
                  )}

                  {/* Centered Artwork */}
                  <div
                    className={`relative z-10 flex-1 w-full flex items-center justify-center px-3 ${
                      isSquareGlass || isSquareRound ? 'pt-4' : ''
                    } ${isCenter ? 'transition-transform duration-300 ease-out hover:scale-[1.03]' : ''}`}
                  >
                    {isSquareRound ? (
                      <div
                        className="relative flex items-center justify-center rounded-[30px] sm:rounded-[36px]"
                        style={{
                          padding: Math.max(8, Math.round(iconSize * 0.08)),
                          background:
                            'linear-gradient(155deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.04) 55%, rgba(255,255,255,0.14) 100%)',
                          border: '1.4px solid rgba(255,255,255,0.74)',
                          boxShadow:
                            'inset 0 2px 4px rgba(255,255,255,0.82), inset 0 -2px 5px rgba(0,0,0,0.20), 0 12px 24px -8px rgba(0,0,0,0.34)',
                        }}
                      >
                        <BrandMark
                          brand={tile.brand}
                          size={Math.round(iconSize * 0.88)}
                          round={false}
                        />
                      </div>
                    ) : (
                      <BrandMark brand={tile.brand} size={iconSize} round={false} />
                    )}
                  </div>

                  {/* Card Title Zone — Clean floating title in Square Glass & Square Round, Frosted footer bar in Classic & Luxe */}
                  <div
                    style={
                      isSquareGlass || isSquareRound
                        ? { height: Math.max(labelZoneH, 46) }
                        : {
                            height: labelZoneH,
                            background: isSquareLuxe
                              ? 'linear-gradient(180deg, rgba(253,224,71,0.06) 0%, rgba(10,12,18,0.68) 100%)'
                              : 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(8,12,28,0.44) 100%)',
                            borderTop: isSquareLuxe
                              ? '1px solid rgba(253,224,71,0.28)'
                              : '1px solid rgba(255,255,255,0.24)',
                          }
                    }
                    className="relative z-10 w-full px-3 flex flex-col items-center justify-center text-center shrink-0 pointer-events-none"
                  >
                    <div
                      className={`font-extrabold tracking-wide text-white truncate max-w-full leading-tight ${
                        isSquareGlass
                          ? 'text-[14px] sm:text-[16px]'
                          : isSquareRound
                          ? 'text-[12.5px] sm:text-[14px] uppercase tracking-wider'
                          : 'text-[12px] sm:text-[13.5px] uppercase tracking-wider'
                      }`}
                      style={{ fontFamily: 'var(--font-display)', textShadow: '0 2px 10px rgba(0,0,0,0.85)' }}
                    >
                      {tile.name}
                    </div>
                    {!isSquareGlass && !isSquareRound && !compact && itemH >= 280 && (
                      <div className="text-[9px] font-semibold text-white/75 truncate max-w-full leading-tight mt-0.5">
                        {tile.subtitle}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* CIRCULAR MEDALLION WHEELS: GOLDEN 3D (24K CHAMPAGNE BEVEL), ROUND A (ICE PLATINUM), ROUND B (ROYAL EMERALD), ROUND C (NEON AMETHYST) */
                <div
                  style={{
                    width: orbSize,
                    height: orbSize,
                    background: isRoundA
                      ? isCenter
                        ? 'radial-gradient(circle at 32% 22%, rgba(224,242,254,0.34) 0%, rgba(56,189,248,0.16) 46%, rgba(8,24,48,0.44) 84%, rgba(186,230,253,0.38) 100%)'
                        : 'radial-gradient(circle at 34% 24%, rgba(224,242,254,0.20) 0%, rgba(14,165,233,0.12) 50%, rgba(8,20,38,0.34) 84%, rgba(125,211,252,0.24) 100%)'
                      : isRoundB
                      ? isCenter
                        ? 'radial-gradient(circle at 32% 22%, rgba(209,250,229,0.28) 0%, rgba(16,185,129,0.18) 44%, rgba(6,36,24,0.48) 82%, rgba(254,240,138,0.34) 100%)'
                        : 'radial-gradient(circle at 34% 24%, rgba(209,250,229,0.18) 0%, rgba(5,150,105,0.12) 48%, rgba(4,28,20,0.38) 82%, rgba(110,231,183,0.24) 100%)'
                      : isRoundC
                      ? isCenter
                        ? 'radial-gradient(circle at 32% 22%, rgba(250,232,255,0.32) 0%, rgba(232,121,249,0.20) 44%, rgba(36,8,52,0.52) 82%, rgba(244,114,182,0.40) 100%)'
                        : 'radial-gradient(circle at 34% 24%, rgba(250,232,255,0.20) 0%, rgba(192,132,252,0.14) 48%, rgba(24,6,38,0.40) 82%, rgba(236,72,153,0.28) 100%)'
                      : isGolden3d
                      ? isCenter
                        ? 'radial-gradient(circle at 34% 24%, rgba(255,252,240,0.26) 0%, rgba(212,175,95,0.10) 48%, rgba(24,18,8,0.38) 84%, rgba(254,240,185,0.28) 100%)'
                        : 'radial-gradient(circle at 34% 24%, rgba(255,252,240,0.16) 0%, rgba(196,158,82,0.08) 50%, rgba(18,14,6,0.28) 84%, rgba(245,215,140,0.20) 100%)'
                      : undefined,
                    boxShadow: isRoundA
                      ? isCenter
                        ? '0 28px 58px -14px rgba(0,0,0,0.58), 0 0 28px 0px rgba(56,189,248,0.88), 0 0 46px -4px rgba(14,165,233,0.60), inset 0 0 18px -2px rgba(186,230,253,0.70), inset 0 3px 5px rgba(255,255,255,0.98)'
                        : '0 16px 32px -12px rgba(0,0,0,0.44), 0 0 16px -2px rgba(56,189,248,0.66), inset 0 0 12px -2px rgba(125,211,252,0.45), inset 0 1.5px 2px rgba(224,242,254,0.90)'
                      : isRoundB
                      ? isCenter
                        ? '0 28px 58px -14px rgba(0,0,0,0.62), 0 0 26px 0px rgba(16,185,129,0.88), 0 0 46px -4px rgba(253,224,71,0.66), inset 0 0 18px -2px rgba(110,231,183,0.68), inset 0 3px 5px rgba(255,255,255,0.98)'
                        : '0 16px 32px -12px rgba(0,0,0,0.44), 0 0 16px -2px rgba(16,185,129,0.68), inset 0 0 12px -2px rgba(253,224,71,0.42), inset 0 1.5px 2px rgba(209,250,229,0.88)'
                      : isRoundC
                      ? isCenter
                        ? '0 28px 58px -14px rgba(0,0,0,0.64), 0 0 30px 0px rgba(232,121,249,0.92), 0 0 48px -4px rgba(236,72,153,0.72), inset 0 0 18px -2px rgba(240,171,252,0.72), inset 0 3px 5px rgba(255,255,255,0.98)'
                        : '0 16px 32px -12px rgba(0,0,0,0.46), 0 0 18px -2px rgba(232,121,249,0.72), inset 0 0 12px -2px rgba(244,114,182,0.48), inset 0 1.5px 2px rgba(250,232,255,0.90)'
                      : isGolden3d
                      ? isCenter
                        ? '0 26px 54px -12px rgba(0,0,0,0.58), 0 0 22px -2px rgba(254,240,185,0.56), inset 0 0 12px -2px rgba(255,244,210,0.58), inset 0 2px 4px rgba(255,253,242,0.96)'
                        : '0 14px 28px -12px rgba(0,0,0,0.42), 0 0 12px -2px rgba(245,215,140,0.38), inset 0 0 8px -2px rgba(255,244,210,0.38), inset 0 1.5px 2px rgba(255,250,235,0.84)'
                      : isCenter
                      ? `0 24px 50px -14px rgba(0,0,0,0.48), 0 0 18px 0px ${tile.c1}e8, 0 0 38px -2px ${tile.c2}aa, inset 0 0 14px -2px ${tile.c1}88, inset 0 2.5px 4px rgba(255,255,255,0.96)`
                      : `0 14px 28px -12px rgba(0,0,0,0.36), 0 0 14px -1px ${tile.c1}cc, 0 0 24px -5px ${tile.c2}88, inset 0 0 10px -2px ${tile.c1}66, inset 0 1.5px 2px rgba(255,255,255,0.82)`,
                  }}
                  className={`relative rounded-full flex items-center justify-center shrink-0 ${
                    isCenter ? 'crystal-sphere-orb-active' : 'crystal-sphere-orb'
                  }`}
                >
                  {/* Signature Outer Orbital Ring */}
                  {isCenter && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-2 rounded-full neon-ring-breathe"
                      style={{
                        border: isRoundA
                          ? '1.6px solid rgba(186, 230, 253, 0.92)'
                          : isRoundB
                          ? '2px solid rgba(254, 240, 138, 0.92)'
                          : isRoundC
                          ? '2px dashed rgba(240, 171, 252, 0.95)'
                          : '1.2px dashed rgba(254, 240, 185, 0.80)',
                        boxShadow: isRoundA
                          ? '0 0 26px -2px rgba(56,189,248,0.85), 0 0 14px -2px rgba(186,230,253,0.75)'
                          : isRoundB
                          ? '0 0 26px -2px rgba(16,185,129,0.85), 0 0 14px -2px rgba(253,224,71,0.75)'
                          : isRoundC
                          ? '0 0 28px -2px rgba(232,121,249,0.92), 0 0 16px -2px rgba(236,72,153,0.8)'
                          : '0 0 18px -4px rgba(254,240,185,0.55)',
                      }}
                    />
                  )}

                  {/* Unique Per-Orb Rim Band */}
                  <span
                    aria-hidden="true"
                    className={
                      isCenter
                        ? 'neon-crystal-ring neon-ring-breathe'
                        : 'neon-crystal-ring-side'
                    }
                    style={{
                      background: isRoundA
                        ? 'conic-gradient(from 190deg, #f0f9ff 0deg, #38bdf8 72deg, #bae6fd 150deg, #0284c7 230deg, #e0f2fe 305deg, #f0f9ff 360deg)'
                        : isRoundB
                        ? 'conic-gradient(from 200deg, #ecfdf5 0deg, #10b981 68deg, #fde047 145deg, #047857 220deg, #fef08a 295deg, #ecfdf5 360deg)'
                        : isRoundC
                        ? 'conic-gradient(from 210deg, #fdf4ff 0deg, #e879f9 75deg, #ec4899 155deg, #7e22ce 240deg, #38bdf8 310deg, #fdf4ff 360deg)'
                        : isGolden3d
                        ? 'conic-gradient(from 32deg, #f8ecd0 0deg, #caa667 45deg, #fff8e6 95deg, #9d793e 148deg, #ecd096 205deg, #b38d4d 255deg, #fff6de 310deg, #f8ecd0 360deg)'
                        : isCenter
                        ? `conic-gradient(from 205deg, ${r0} 0deg, ${r1} 62deg, ${r0} 126deg, ${r2} 205deg, ${r3} 288deg, ${r0} 360deg)`
                        : `conic-gradient(from 165deg, ${r0}f5 0deg, ${r1}ee 85deg, ${r3}cc 175deg, ${r2}ee 270deg, ${r0}f5 360deg)`,
                      filter: isRoundA
                        ? 'drop-shadow(0 0 10px rgba(56,189,248,0.92)) drop-shadow(0 0 18px rgba(14,165,233,0.65))'
                        : isRoundB
                        ? 'drop-shadow(0 0 10px rgba(16,185,129,0.92)) drop-shadow(0 0 18px rgba(253,224,71,0.65))'
                        : isRoundC
                        ? 'drop-shadow(0 0 10px rgba(232,121,249,0.95)) drop-shadow(0 0 18px rgba(236,72,153,0.7))'
                        : isGolden3d
                        ? 'drop-shadow(0 0 6px rgba(254,240,185,0.72))'
                        : isCenter
                        ? `drop-shadow(0 0 8px ${tile.c1}f5) drop-shadow(0 0 16px ${tile.c2}aa)`
                        : `drop-shadow(0 0 6px ${tile.c1}dd) drop-shadow(0 0 10px ${tile.c2}77)`,
                    }}
                  />

                  {/* High-Shine Top & Bottom 4-Point Diamond Star Glints on EVERY Wheel Orb */}
                  <CrystalStarGlints
                    variant="orb"
                    accent={
                      isRoundA
                        ? '#38bdf8'
                        : isRoundB
                        ? '#10b981'
                        : isRoundC
                        ? '#e879f9'
                        : isGolden3d
                        ? '#fef08a'
                        : tile.c1
                    }
                    accent2={
                      isRoundA
                        ? '#bae6fd'
                        : isRoundB
                        ? '#fde047'
                        : isRoundC
                        ? '#ec4899'
                        : isGolden3d
                        ? '#e9cc92'
                        : tile.c2
                    }
                    orbSize={orbSize}
                    isCenter={isCenter}
                  />

                  {/* 3D Sculpted Optical Crystal Glass Reflections */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full overflow-hidden"
                  >
                    <div
                      className="absolute rounded-full"
                      style={{
                        top: '1.2%',
                        left: '18%',
                        width: '64%',
                        height: '14%',
                        background:
                          'radial-gradient(ellipse 52% 62% at 50% 10%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.22) 56%, rgba(255,255,255,0) 100%)',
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
                          'radial-gradient(ellipse 52% 58% at 50% 92%, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.08) 58%, rgba(255,255,255,0) 100%)',
                      }}
                    />
                    {isCenter && (
                      <div
                        className="luxury-center-sheen absolute -inset-y-6 w-[28%]"
                        style={{
                          background:
                            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.24) 50%, rgba(255,255,255,0) 100%)',
                        }}
                      />
                    )}
                  </div>

                  {/* Dead-Center Round Emblem */}
                  <div
                    className={`relative z-10 flex items-center justify-center ${
                      isCenter ? 'transition-transform duration-300 ease-out hover:scale-[1.03]' : ''
                    }`}
                  >
                    <BrandMark brand={tile.brand} size={iconSize} round />
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Fixed-Width Faceted Triangle-Pointed 3D Cut-Crystal Mode Pill (S.TV / IPTV / VIDEO PLAYER+) */}
      <div
        data-testid="home-wheel-fixed-pill"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-30 inline-flex items-center justify-center"
        style={{
          bottom: portrait || stage.w < 540 ? '10px' : '14px',
          filter: `drop-shadow(0 12px 24px rgba(0,0,0,0.52)) drop-shadow(0 0 18px ${activeTile.c1}88)`,
        }}
      >
        <div className="relative inline-flex items-center justify-center">
          <CrystalStarGlints variant="pill" accent={activeTile.c1} accent2={activeTile.c2} />
          <div
            className="relative inline-flex items-center justify-center p-[2px]"
            style={{
              clipPath:
                portrait || stage.w < 540
                  ? 'polygon(18px 0%, calc(100% - 18px) 0%, 100% 50%, calc(100% - 18px) 100%, 18px 100%, 0% 50%)'
                  : 'polygon(24px 0%, calc(100% - 24px) 0%, 100% 50%, calc(100% - 24px) 100%, 24px 100%, 0% 50%)',
              background:
                'linear-gradient(135deg, #ffffff 0%, rgba(254,243,199,0.92) 50%, #ffffff 100%)',
            }}
          >
          <div
            data-testid="home-wheel-pill-surface"
            className="relative w-[240px] sm:w-[304px] h-[44px] sm:h-[52px] px-8 flex items-center justify-center gap-3 overflow-hidden transition-all duration-300"
            style={{
              clipPath:
                portrait || stage.w < 540
                  ? 'polygon(17px 0%, calc(100% - 17px) 0%, 100% 50%, calc(100% - 17px) 100%, 17px 100%, 0% 50%)'
                  : 'polygon(23px 0%, calc(100% - 23px) 0%, 100% 50%, calc(100% - 23px) 100%, 23px 100%, 0% 50%)',
              background: `linear-gradient(165deg, rgba(16,20,44,0.38) 0%, ${activeTile.c1}62 46%, rgba(10,14,34,0.68) 100%)`,
              backdropFilter: 'blur(14px) saturate(195%)',
              WebkitBackdropFilter: 'blur(14px) saturate(195%)',
              boxShadow:
                'inset 0 2px 3px rgba(255,255,255,0.96), inset 0 -2px 5px rgba(255,255,255,0.38)',
            }}
          >
            {/* Upper curved translucent glossy white specular capsule */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-[2px] h-[44%] rounded-full"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.54) 0%, rgba(255,255,255,0.16) 54%, rgba(255,255,255,0.01) 100%)',
              }}
            />
            {/* Bottom pure crystal caustic highlight */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-8 bottom-[1px] h-[2px] rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.98) 50%, rgba(255,255,255,0) 100%)',
              }}
            />
            <span
              aria-hidden="true"
              className="relative z-10 w-[7px] h-[7px] rotate-45 shrink-0 border border-white/80"
              style={{
                background: activeTile.c1,
                boxShadow: `0 0 10px ${activeTile.c1}`,
              }}
            />
            <span
              className="relative z-10 font-extrabold uppercase whitespace-nowrap truncate leading-none text-center"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: portrait ? 14.5 : 18.5,
                letterSpacing: '0.13em',
                color: '#ffffff',
                textShadow: '0 2px 10px rgba(0,0,0,0.82)',
              }}
            >
              {activeTile.name}
            </span>
            <span
              aria-hidden="true"
              className="relative z-10 w-[7px] h-[7px] rotate-45 shrink-0 border border-white/80"
              style={{
                background: activeTile.c2,
                boxShadow: `0 0 10px ${activeTile.c2}`,
              }}
            />
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};
