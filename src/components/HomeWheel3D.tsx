import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { HomeTile } from '../data/stvCatalog';
import { BrandMark } from './BrandMarks';
import { computeWheelMetrics, computeWheelSlot } from '../utils/wheelGeometry';
import { CrystalStarGlints } from './CrystalStarGlints';

interface HomeWheel3DProps {
  tiles: HomeTile[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  onLaunch: (tile: HomeTile) => void;
  compact: boolean;
  portrait: boolean;
  disabled?: boolean;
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
  const wheelLockUntilRef = useRef(0);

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
  const metrics = computeWheelMetrics(stage.w, stage.h, portrait, portrait ? 42 : 44);
  const { orbSize, itemW, itemH, iconSize, wheelOffsetY, perCardPx, localPerspectivePx } = metrics;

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
    if (now < wheelLockUntilRef.current) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    wheelAccumRef.current += delta;
    if (Math.abs(wheelAccumRef.current) >= 34) {
      const dir = wheelAccumRef.current > 0 ? 1 : -1;
      wheelAccumRef.current = 0;
      wheelLockUntilRef.current = now + 130;
      stepWheel(dir);
    }
  };

  const activeRoundedIdx = mod(Math.round(renderPos), n);
  const activeTile = tiles[activeRoundedIdx] || tiles[0];

  return (
    <div
      ref={stageRef}
      data-testid="home-wheel-stage"
      className="relative isolate z-0 flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden touch-pan-y select-none cursor-grab active:cursor-grabbing"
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
          background: `radial-gradient(circle, ${activeTile.c1}44 0%, ${activeTile.c2}22 42%, transparent 72%)`,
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
          const slot = computeWheelSlot(i, renderPos, renderVel, n, metrics, stage.w, portrait);
          const a = slot.absOffset;
          const isCenter = slot.isCenter;
          const [r0, r1, r2, r3] = tile.rimColors;

          return (
            <button
              key={tile.id}
              type="button"
              data-wheel-slot={isCenter ? 'center' : 'flank'}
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
              {/* 100% ULTRA-TRANSPARENT 360° CRYSTAL SPHERE WITH BESPOKE SUBTLE NEON RIM & DIAMOND SHINE PINS */}
              <div
                style={{
                  width: orbSize,
                  height: orbSize,
                  boxShadow: isCenter
                    ? `0 24px 50px -14px rgba(0,0,0,0.48), 0 0 18px 0px ${tile.c1}e8, 0 0 38px -2px ${tile.c2}aa, inset 0 0 14px -2px ${tile.c1}88, inset 0 2.5px 4px rgba(255,255,255,0.96)`
                    : `0 14px 28px -12px rgba(0,0,0,0.36), 0 0 14px -1px ${tile.c1}cc, 0 0 24px -5px ${tile.c2}88, inset 0 0 10px -2px ${tile.c1}66, inset 0 1.5px 2px rgba(255,255,255,0.82)`,
                }}
                className={`relative rounded-full flex items-center justify-center shrink-0 ${
                  isCenter ? 'crystal-sphere-orb-active' : 'crystal-sphere-orb'
                }`}
              >
                {/* Signature Outer Orbital Subtle Neon Halo Ring (Per-Tile Custom Color!) */}
                {isCenter && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2.5 rounded-full neon-ring-breathe"
                    style={{
                      border: `1.35px dashed ${r3}d8`,
                      boxShadow: `0 0 24px -3px ${tile.c1}dd, 0 0 14px -3px ${tile.c2}aa`,
                    }}
                  />
                )}

                {/* Unique Per-Orb Neon Crystal Rim Band */}
                <span
                  aria-hidden="true"
                  className={
                    isCenter
                      ? 'neon-crystal-ring neon-ring-breathe'
                      : 'neon-crystal-ring-side'
                  }
                  style={{
                    background: isCenter
                      ? `conic-gradient(from 205deg, ${r0} 0deg, ${r1} 62deg, ${r0} 126deg, ${r2} 205deg, ${r3} 288deg, ${r0} 360deg)`
                      : `conic-gradient(from 165deg, ${r0}f5 0deg, ${r1}ee 85deg, ${r3}cc 175deg, ${r2}ee 270deg, ${r0}f5 360deg)`,
                    filter: isCenter
                      ? `drop-shadow(0 0 8px ${tile.c1}f5) drop-shadow(0 0 16px ${tile.c2}aa)`
                      : `drop-shadow(0 0 6px ${tile.c1}dd) drop-shadow(0 0 10px ${tile.c2}77)`,
                  }}
                />

                {/* High-Shine Top & Bottom 4-Point Diamond Star Glints on EVERY Wheel Orb */}
                <CrystalStarGlints
                  variant="orb"
                  accent={tile.c1}
                  accent2={tile.c2}
                  orbSize={orbSize}
                  isCenter={isCenter}
                />

                {/* 3D Sculpted Optical Crystal Glass Reflections (Curved Top Dome + Bottom Refractive Caustic) */}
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

                {/* Dead-Center Round Original Turn-1 Emblem Floating Inside Pure 3D Optical Glass */}
                <div
                  className={`relative z-10 flex items-center justify-center ${
                    isCenter ? 'transition-transform duration-300 ease-out hover:scale-[1.03]' : ''
                  }`}
                >
                  <BrandMark brand={tile.brand} size={iconSize} round />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Desktop Windows Mouse Left / Right Navigation Arrows */}
      {!portrait && !disabled && (
        <>
          <div
            style={{ top: `calc(50% + ${wheelOffsetY}px)` }}
            className="absolute left-3 sm:left-5 -translate-y-1/2 z-[160]"
          >
            <button
              type="button"
              data-testid="home-wheel-prev"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                stepWheel(-1);
              }}
              aria-label="Previous mode"
              title="Previous (Left Arrow)"
              className="w-11 h-11 rounded-full crystal-orb text-white/95 hover:text-white flex items-center justify-center cursor-pointer active:scale-95"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </div>
          <div
            style={{ top: `calc(50% + ${wheelOffsetY}px)` }}
            className="absolute right-3 sm:right-5 -translate-y-1/2 z-[160]"
          >
            <button
              type="button"
              data-testid="home-wheel-next"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                stepWheel(1);
              }}
              aria-label="Next mode"
              title="Next (Right Arrow)"
              className="w-11 h-11 rounded-full crystal-orb text-white/95 hover:text-white flex items-center justify-center cursor-pointer active:scale-95"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </>
      )}

      {/* Fixed-Width Sculpted 3D Clear Optical Glass Hexagonal Mode Pill (Enlarged & Never Resizes) */}
      <div
        data-testid="home-wheel-fixed-pill"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-30 inline-flex items-center justify-center"
        style={{
          bottom: portrait || stage.w < 540 ? '10px' : '14px',
          filter: `drop-shadow(0 14px 28px rgba(0,0,0,0.56)) drop-shadow(0 0 18px ${activeTile.c1}66)`,
        }}
      >
        <div className="relative inline-flex items-center justify-center">
          {/* Sparkling 4-Point Diamond Star Glints on the Outer 3D Chamfer Rim */}
          <CrystalStarGlints variant="pill" accent={activeTile.c1} accent2="#fde047" />

          <div
            data-testid="home-wheel-pill-surface"
            className="relative w-[228px] sm:w-[282px] h-[44px] sm:h-[52px] px-6 flex items-center justify-center gap-3 overflow-hidden transition-all duration-300"
            style={{
              clipPath:
                'polygon(16px 0%, calc(100% - 16px) 0%, 100% 50%, calc(100% - 16px) 100%, 16px 100%, 0% 50%)',
              background: `linear-gradient(155deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 44%, rgba(6,10,28,0.32) 100%)`,
              backdropFilter: 'blur(20px) saturate(165%)',
              WebkitBackdropFilter: 'blur(20px) saturate(165%)',
              boxShadow: `inset 0 1.5px 2px rgba(255,255,255,0.86), inset 0 -2px 6px rgba(0,0,0,0.28)`,
            }}
          >
            {/* Subtle Pure Optical Glass Edge Specular Highlight (No Milky Fog) */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-5 top-[1px] h-[2px]"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.92) 50%, rgba(255,255,255,0) 100%)',
              }}
            />
            {/* Bottom Crystal Rim Caustic Bounce */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-5 bottom-[1.5px] h-[1.5px]"
              style={{
                background:
                  `linear-gradient(90deg, rgba(255,255,255,0) 0%, ${activeTile.c1}dd 50%, rgba(255,255,255,0) 100%)`,
              }}
            />
            {/* Hollow 3D Faceted Diamond-Crystal Rim Outline */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                clipPath:
                  'polygon(evenodd, 16px 0%, calc(100% - 16px) 0%, 100% 50%, calc(100% - 16px) 100%, 16px 100%, 0% 50%, 16px 0%, 16.8px 1.8px, calc(100% - 16.8px) 1.8px, calc(100% - 2.4px) 50%, calc(100% - 16.8px) calc(100% - 1.8px), 16.8px calc(100% - 1.8px), 2.4px 50%, 16.8px 1.8px)',
                background: `linear-gradient(135deg, rgba(255,255,255,0.96) 0%, ${activeTile.c1}cc 30%, rgba(255,255,255,0.88) 54%, ${activeTile.c2}cc 78%, rgba(255,255,255,0.96) 100%)`,
              }}
            />
            <span
              aria-hidden="true"
              className="relative z-10 w-[7px] h-[7px] rotate-45 shrink-0"
              style={{
                background: `linear-gradient(135deg, #ffffff, ${activeTile.c1})`,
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
                textShadow: `0 2px 10px rgba(0,0,0,0.85), 0 0 14px ${activeTile.c1}aa`,
              }}
            >
              {activeTile.name}
            </span>
            <span
              aria-hidden="true"
              className="relative z-10 w-[7px] h-[7px] rotate-45 shrink-0"
              style={{
                background: `linear-gradient(135deg, #ffffff, ${activeTile.c2})`,
                boxShadow: `0 0 10px ${activeTile.c2}`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
