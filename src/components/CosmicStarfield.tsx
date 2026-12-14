import React, { useEffect, useRef } from 'react';

interface CosmicStarfieldProps {
  accent?: string;
  accent2?: string;
  density?: 'home' | 'subtle';
}

interface StarParticle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  twinkleSpeed: number;
  kind: 'micro' | 'medium' | 'diamond';
  tint: string;
}

interface RainbowMeteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
  size: number;
}

const STAR_TINTS = [
  '#ffffff',
  '#fef9c3',
  '#e0f2fe',
  '#f5d0fe',
  '#cffafe',
  '#fde68a',
];

/**
 * Living Cosmic Starfield & Rainbow Asteroid Trails:
 * - Renders tiny drifting cosmic dust stars, medium stars, and glowing 4-point diamond stars
 * - Spawns occasional streaking asteroids / shooting stars with delicate iridescent rainbow tails
 * - Lightweight 2D Canvas with DPR cap & prefers-reduced-motion support
 */
export const CosmicStarfield: React.FC<CosmicStarfieldProps> = ({
  accent = '#38bdf8',
  accent2 = '#f472b6',
  density = 'home',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const accentRef = useRef({ accent, accent2 });

  useEffect(() => {
    accentRef.current = { accent, accent2 };
  }, [accent, accent2]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId: number | null = null;

    const starCount = density === 'home' ? 165 : 96;
    const stars: StarParticle[] = [];
    const meteors: RainbowMeteor[] = [];

    const seedStars = () => {
      stars.length = 0;
      for (let i = 0; i < starCount; i++) {
        const roll = Math.random();
        const kind: StarParticle['kind'] =
          roll < 0.64 ? 'micro' : roll < 0.86 ? 'medium' : 'diamond';
        const r =
          kind === 'micro'
            ? 0.75 + Math.random() * 1.15
            : kind === 'medium'
            ? 1.7 + Math.random() * 1.35
            : 2.6 + Math.random() * 2.0;
        const speedBase = kind === 'micro' ? 5 : kind === 'medium' ? 8 : 11;
        stars.push({
          x: Math.random() * Math.max(width, 1),
          y: Math.random() * Math.max(height, 1),
          r,
          vx: (Math.random() - 0.32) * speedBase * 0.45,
          vy: -(0.35 + Math.random() * 0.85) * speedBase * 0.4,
          phase: Math.random() * Math.PI * 2,
          twinkleSpeed: 1.2 + Math.random() * 2.4,
          kind,
          tint: STAR_TINTS[i % STAR_TINTS.length],
        });
      }
    };

    const spawnMeteor = (inFlight = false) => {
      if (width < 200 || height < 200) return;
      const fromTop = Math.random() > 0.35;
      const startX = inFlight
        ? width * (0.16 + Math.random() * 0.68)
        : fromTop
        ? Math.random() * width * 0.82
        : -30;
      const startY = inFlight
        ? height * (0.14 + Math.random() * 0.56)
        : fromTop
        ? -20
        : Math.random() * height * 0.55;
      const angle = (22 + Math.random() * 24) * (Math.PI / 180);
      const speed = 260 + Math.random() * 210;
      const maxLife = 1.65 + Math.random() * 1.15;
      meteors.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: 130 + Math.random() * 135,
        life: inFlight ? maxLife * 0.42 : 0,
        maxLife,
        size: 2.4 + Math.random() * 1.8,
      });
    };

    const resize = () => {
      const parent = canvas.parentElement;
      const rect = parent
        ? parent.getBoundingClientRect()
        : { width: window.innerWidth, height: window.innerHeight };
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      if (stars.length === 0) {
        seedStars();
        // Seed crisp in-flight rainbow-trail asteroids so the living universe is immediately visible
        spawnMeteor(true);
        spawnMeteor(true);
        if (density === 'home') spawnMeteor(true);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const drawFourPointStar = (
      x: number,
      y: number,
      outerR: number,
      alpha: number,
      tint: string
    ) => {
      const innerR = outerR * 0.22;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;

      // Soft outer halo
      const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, outerR * 2.5);
      halo.addColorStop(0, 'rgba(255,255,255,0.85)');
      halo.addColorStop(0.35, `${accentRef.current.accent}66`);
      halo.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Razor 4-point diamond star
      ctx.fillStyle = tint;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? outerR : innerR;
        const a = (i * Math.PI) / 4;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawRainbowMeteor = (m: RainbowMeteor) => {
      const progress = m.life / m.maxLife;
      const fade =
        progress < 0.18
          ? progress / 0.18
          : progress > 0.7
          ? Math.max(0, (1 - progress) / 0.3)
          : 1;
      if (fade <= 0.01) return;

      const mag = Math.hypot(m.vx, m.vy) || 1;
      const nx = m.vx / mag;
      const ny = m.vy / mag;
      const tailX = m.x - nx * m.length;
      const tailY = m.y - ny * m.length;

      ctx.save();
      ctx.globalAlpha = fade * 0.92;

      // Iridescent rainbow asteroid tail
      const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      grad.addColorStop(0.16, 'rgba(254, 240, 138, 0.92)');
      grad.addColorStop(0.36, 'rgba(56, 189, 248, 0.80)');
      grad.addColorStop(0.58, 'rgba(192, 132, 252, 0.62)');
      grad.addColorStop(0.78, 'rgba(244, 114, 182, 0.40)');
      grad.addColorStop(1, 'rgba(52, 211, 153, 0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = m.size * 1.45;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      // Secondary soft prismatic aura ribbon behind the meteor
      ctx.lineWidth = m.size * 3.8;
      ctx.globalAlpha = fade * 0.28;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      // Glowing crystal asteroid head
      drawFourPointStar(m.x, m.y, m.size * 2.5, fade, '#ffffff');
      ctx.restore();
    };

    let lastTs = performance.now();
    let lastDrawTs = 0;
    let meteorCooldown = density === 'home' ? 1.1 : 2.6;

    const renderFrame = (now: number) => {
      if (!prefersReduced && lastDrawTs !== 0 && now - lastDrawTs < 32) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      lastDrawTs = now;
      const dt = Math.min(0.06, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Update & draw twinkling universe stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        if (!prefersReduced) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.x < -8) s.x = width + 8;
          if (s.x > width + 8) s.x = -8;
          if (s.y < -8) s.y = height + 8;
          if (s.y > height + 8) s.y = -8;
        }

        const twinkle =
          0.42 + 0.58 * (0.5 + 0.5 * Math.sin(now * 0.001 * s.twinkleSpeed + s.phase));

        if (s.kind === 'diamond') {
          drawFourPointStar(s.x, s.y, s.r * 2.35, twinkle * 0.94, s.tint);
        } else if (s.kind === 'medium') {
          ctx.globalAlpha = twinkle * 0.38;
          ctx.fillStyle = s.tint;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = twinkle * 0.9;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = twinkle * 0.72;
          ctx.fillStyle = s.tint;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Spawn & animate rainbow-trail asteroids
      if (!prefersReduced) {
        meteorCooldown -= dt;
        if (meteorCooldown <= 0 && meteors.length < (density === 'home' ? 4 : 2)) {
          spawnMeteor();
          meteorCooldown = density === 'home' ? 1.4 + Math.random() * 2.1 : 3.2 + Math.random() * 3;
        }

        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.life += dt;
          drawRainbowMeteor(m);
          if (m.life >= m.maxLife || m.x > width + 220 || m.y > height + 220) {
            meteors.splice(i, 1);
          }
        }
      } else {
        for (const m of meteors) drawRainbowMeteor(m);
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [density]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="cosmic-starfield-canvas"
      className="pointer-events-none absolute inset-0 z-[1] w-full h-full"
    />
  );
};
