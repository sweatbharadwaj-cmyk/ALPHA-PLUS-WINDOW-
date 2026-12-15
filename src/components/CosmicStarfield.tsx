import React, { useEffect, useRef } from 'react';

interface WarpStar {
  /** Normalized 3D position relative to screen center */
  x: number;
  y: number;
  z: number;
  pz: number;
  size: number;
  tint: string;
  alpha: number;
}

interface AmbientStar {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  tint: string;
  isDiamond: boolean;
  vx: number;
  vy: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
  tint: string;
  width: number;
}

interface CosmicStarfieldProps {
  /** Subtle crystal opacity multiplier (default 0.95) */
  intensity?: number;
  className?: string;
  /** Optional accent tint for subtle cosmic nebula & comet sparkle */
  accent?: string;
  accent2?: string;
  density?: string;
}

/**
 * Living Cosmic Universe Backdrop:
 * - 3D depth-warp starfield streaming continuously forward out of deep space behind all pills & wheels
 * - Twinkling 4-point crystal diamond stars drifting across the sky
 * - Luminous shooting stars / asteroid streaks gliding smoothly across the universe
 * - 60fps canvas animation; pauses when tab is hidden; respects prefers-reduced-motion
 */
export const CosmicStarfield: React.FC<CosmicStarfieldProps> = ({
  intensity = 0.95,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let warpStars: WarpStar[] = [];
    let ambientStars: AmbientStar[] = [];
    let shootingStars: ShootingStar[] = [];
    let nextCometIn = 0.9;

    const STAR_TINTS = ['#FFFFFF', '#FFFDF5', '#FEF3C7', '#E0F2FE', '#FCE7F3'];
    const COMET_TINTS = ['#FFFFFF', '#FEF08A', '#BAE6FD', '#FBCFE8'];

    const spawnWarpStar = (initial = false): WarpStar => {
      const z = initial ? 0.14 + Math.random() * 0.86 : 0.88 + Math.random() * 0.12;
      // Spread in normalized coordinates around center, keeping center clear enough for depth pop
      let x = (Math.random() - 0.5) * 1.9;
      let y = (Math.random() - 0.5) * 1.9;
      if (Math.hypot(x, y) < 0.06) {
        const ang = Math.random() * Math.PI * 2;
        x = Math.cos(ang) * 0.12;
        y = Math.sin(ang) * 0.12;
      }
      return {
        x,
        y,
        z,
        pz: z,
        size: 0.9 + Math.random() * 1.4,
        tint: STAR_TINTS[Math.floor(Math.random() * STAR_TINTS.length)],
        alpha: 0.45 + Math.random() * 0.5,
      };
    };

    const spawnShootingStar = (): ShootingStar => {
      const fromRight = Math.random() > 0.35;
      const startX = fromRight ? width * (0.45 + Math.random() * 0.55) : width * (0.05 + Math.random() * 0.45);
      const startY = height * (0.04 + Math.random() * 0.38);
      const speed = 340 + Math.random() * 280;
      const angle = fromRight
        ? Math.PI * (0.72 + Math.random() * 0.14)
        : Math.PI * (0.14 + Math.random() * 0.14);
      return {
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: 75 + Math.random() * 95,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.55,
        tint: COMET_TINTS[Math.floor(Math.random() * COMET_TINTS.length)],
        width: 1.4 + Math.random() * 1.1,
      };
    };

    const initField = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width || window.innerWidth));
      height = Math.max(1, Math.round(rect.height || window.innerHeight));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const area = width * height;
      const warpCount = Math.max(64, Math.min(135, Math.round(area / 11000)));
      warpStars = Array.from({ length: warpCount }, () => spawnWarpStar(true));

      const ambCount = Math.max(36, Math.min(82, Math.round(area / 18000)));
      ambientStars = Array.from({ length: ambCount }, (_, i) => {
        const isDiamond = i % 4 === 0;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          r: isDiamond ? 1.5 + Math.random() * 1.5 : 0.65 + Math.random() * 1.25,
          baseAlpha: isDiamond ? 0.52 + Math.random() * 0.42 : 0.28 + Math.random() * 0.48,
          twinkleSpeed: 0.9 + Math.random() * 2.1,
          twinklePhase: Math.random() * Math.PI * 2,
          tint: STAR_TINTS[i % STAR_TINTS.length],
          isDiamond,
          vx: (Math.random() - 0.5) * 6,
          vy: -2.5 - Math.random() * 5,
        };
      });

      shootingStars = [];
      nextCometIn = 0.7;
    };

    const drawDiamondStar = (x: number, y: number, r: number, color: string, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      const arm = r * 3.4;
      const mid = r * 0.42;
      ctx.beginPath();
      ctx.moveTo(x, y - arm);
      ctx.quadraticCurveTo(x + mid, y - mid, x + arm, y);
      ctx.quadraticCurveTo(x + mid, y + mid, x, y + arm);
      ctx.quadraticCurveTo(x - mid, y + mid, x - arm, y);
      ctx.quadraticCurveTo(x - mid, y - mid, x, y - arm);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (document.hidden) {
        rafId = requestAnimationFrame(frame);
        return;
      }

      ctx.clearRect(0, 0, width, height);
      const tSec = now * 0.001;
      const cx = width * 0.5;
      const cy = height * 0.5;
      const fov = Math.max(width, height) * 0.56;

      // 1. 3D Universe Warp Stars emerging forward from deep space behind pills & wheels
      const warpSpeed = prefersReduced ? 0 : 0.22;
      for (let i = 0; i < warpStars.length; i++) {
        const s = warpStars[i];
        s.pz = s.z;
        s.z -= warpSpeed * dt;

        if (s.z <= 0.05) {
          warpStars[i] = spawnWarpStar(false);
          continue;
        }

        const sx = cx + (s.x / s.z) * fov;
        const sy = cy + (s.y / s.z) * fov;
        const psx = cx + (s.x / s.pz) * fov;
        const psy = cy + (s.y / s.pz) * fov;

        if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) {
          warpStars[i] = spawnWarpStar(false);
          continue;
        }

        const proximity = 1 - s.z;
        const radius = Math.max(0.55, s.size * (0.45 + proximity * 1.45));
        const alpha = Math.min(0.95, s.alpha * (0.18 + proximity * 0.92) * intensity);

        // Motion streak tail for stars flying forward
        if (!prefersReduced && proximity > 0.32) {
          const dx = sx - psx;
          const dy = sy - psy;
          const tailScale = 4.2;
          ctx.save();
          ctx.globalAlpha = alpha * 0.58;
          ctx.strokeStyle = s.tint;
          ctx.lineWidth = Math.max(0.7, radius * 0.72);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx - dx * tailScale, sy - dy * tailScale);
          ctx.lineTo(sx, sy);
          ctx.stroke();
          ctx.restore();
        }

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Drifting Twinkling Diamond Crystal Stars
      for (let i = 0; i < ambientStars.length; i++) {
        const s = ambientStars[i];
        if (!prefersReduced) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.y < -12) {
            s.y = height + 12;
            s.x = Math.random() * width;
          }
          if (s.x < -12) s.x = width + 12;
          if (s.x > width + 12) s.x = -12;
        }
        const wave = prefersReduced ? 0.85 : 0.5 + 0.5 * Math.sin(tSec * s.twinkleSpeed + s.twinklePhase);
        const alpha = Math.min(0.96, s.baseAlpha * (0.4 + 0.6 * wave) * intensity);

        if (s.isDiamond) {
          drawDiamondStar(s.x, s.y, s.r, s.tint, alpha);
        } else {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.tint;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Luminous Shooting Stars / Asteroid Streaks
      if (!prefersReduced) {
        nextCometIn -= dt;
        if (nextCometIn <= 0 && shootingStars.length < 2) {
          shootingStars.push(spawnShootingStar());
          nextCometIn = 1.6 + Math.random() * 2.2;
        }

        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const c = shootingStars[i];
          c.life += dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;

          if (c.life >= c.maxLife) {
            shootingStars.splice(i, 1);
            continue;
          }

          const progress = c.life / c.maxLife;
          const fade = Math.sin(progress * Math.PI);
          const speed = Math.hypot(c.vx, c.vy) || 1;
          const tailX = c.x - (c.vx / speed) * c.length;
          const tailY = c.y - (c.vy / speed) * c.length;

          ctx.save();
          const grad = ctx.createLinearGradient(c.x, c.y, tailX, tailY);
          grad.addColorStop(0, `rgba(255, 255, 255, ${0.95 * fade * intensity})`);
          grad.addColorStop(0.35, `rgba(254, 243, 199, ${0.52 * fade * intensity})`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = c.width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          // Glowing diamond comet head
          drawDiamondStar(c.x, c.y, c.width * 1.15, c.tint, 0.95 * fade * intensity);
          ctx.restore();
        }
      }

      ctx.globalAlpha = 1;

      if (!prefersReduced) {
        rafId = requestAnimationFrame(frame);
      }
    };

    initField();
    const ro = new ResizeObserver(() => initField());
    ro.observe(canvas);
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full ${className}`}
      style={{ zIndex: 0 }}
    />
  );
};
