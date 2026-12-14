import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';

interface DemoCinemaCanvasProps {
  scene: 'aurora' | 'himalaya' | 'neon-drive';
  title: string;
  audioUrl?: string;
  durationSec: number;
  brightness: number;
  aspectMode: 'contain' | 'cover' | 'fill';
  playbackSpeed: number;
  volume: number;
  muted: boolean;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onPlayingChange?: (playing: boolean) => void;
  onTimeUpdate?: (timeSec: number) => void;
  onEnded?: () => void;
}

export const DemoCinemaCanvas: React.FC<DemoCinemaCanvasProps> = ({
  scene,
  title,
  audioUrl,
  durationSec,
  brightness,
  aspectMode,
  playbackSpeed,
  volume,
  muted,
  canvasRef,
  onPlayingChange,
  onTimeUpdate,
  onEnded,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [localMuted, setLocalMuted] = useState(muted);
  const timeRef = useRef(0);

  useEffect(() => {
    setLocalMuted(muted);
  }, [muted]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.playbackRate = playbackSpeed;
    a.volume = localMuted ? 0 : Math.min(1, volume);
  }, [playbackSpeed, volume, localMuted]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) {
      void a.play().catch(() => {});
    } else {
      a.pause();
    }
    onPlayingChange?.(playing);
  }, [playing, onPlayingChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 960;
    const h = 540;
    canvas.width = w;
    canvas.height = h;

    let rafId = 0;
    let lastTs = performance.now();
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const renderScene = (t: number) => {
      if (scene === 'aurora') {
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#04091e');
        bg.addColorStop(0.55, '#0c2352');
        bg.addColorStop(1, '#261052');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Animated Aurora Ribbons
        for (let ribbon = 0; ribbon < 3; ribbon++) {
          ctx.save();
          ctx.beginPath();
          const baseY = 170 + ribbon * 44;
          ctx.moveTo(0, baseY);
          for (let x = 0; x <= w; x += 24) {
            const wave =
              Math.sin(x * 0.008 + t * (0.9 + ribbon * 0.25) + ribbon) * 42 +
              Math.cos(x * 0.015 - t * 0.6) * 20;
            ctx.lineTo(x, baseY + wave);
          }
          ctx.lineTo(w, baseY + 135);
          ctx.lineTo(0, baseY + 135);
          ctx.closePath();
          const rg = ctx.createLinearGradient(0, baseY - 40, w, baseY + 120);
          rg.addColorStop(0, 'rgba(56,189,248,0.06)');
          rg.addColorStop(0.35, ribbon === 0 ? 'rgba(52,211,153,0.45)' : 'rgba(168,85,247,0.40)');
          rg.addColorStop(0.7, ribbon === 2 ? 'rgba(236,72,153,0.38)' : 'rgba(56,189,248,0.42)');
          rg.addColorStop(1, 'rgba(129,140,248,0.06)');
          ctx.fillStyle = rg;
          ctx.fill();
          ctx.restore();
        }

        // Crisp Twinkling Stars
        for (let i = 0; i < 64; i++) {
          const sx = ((i * 173.3) % w);
          const sy = ((i * 97.1) % (h * 0.56));
          const tw = 0.45 + 0.55 * Math.sin(t * 2.5 + i);
          ctx.fillStyle = `rgba(255,255,255,${tw.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, (i % 3 === 0 ? 2.1 : 1.2), 0, Math.PI * 2);
          ctx.fill();
        }

        // Mountain Silhouettes
        ctx.fillStyle = '#060c22';
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(190, 355);
        ctx.lineTo(395, h);
        ctx.lineTo(540, 315);
        ctx.lineTo(790, h);
        ctx.lineTo(w, 380);
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      } else if (scene === 'himalaya') {
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#0a183b');
        sky.addColorStop(0.55, '#1d4ed8');
        sky.addColorStop(1, '#f59e0b');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        const sunX = 640 + Math.sin(t * 0.25) * 40;
        const sunY = 210 + Math.cos(t * 0.25) * 16;
        const sg = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 175);
        sg.addColorStop(0, '#fef9c3');
        sg.addColorStop(0.45, 'rgba(251,146,60,0.62)');
        sg.addColorStop(1, 'rgba(251,146,60,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 175, 0, Math.PI * 2);
        ctx.fill();

        // Drifting high-altitude clouds
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        for (let c = 0; c < 5; c++) {
          const cx = ((c * 240 + t * (22 + c * 5)) % (w + 260)) - 130;
          const cy = 95 + c * 36;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 110, 22, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Snow-capped Himalayan peaks
        const pan = Math.sin(t * 0.35) * 24;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(-40, h);
        ctx.lineTo(240 + pan, 235);
        ctx.lineTo(480 + pan, h);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#0b1224';
        ctx.beginPath();
        ctx.moveTo(280 + pan * 0.7, h);
        ctx.lineTo(570 + pan * 0.7, 195);
        ctx.lineTo(860 + pan * 0.7, h);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(248,250,252,0.88)';
        ctx.beginPath();
        ctx.moveTo(570 + pan * 0.7, 195);
        ctx.lineTo(638 + pan * 0.7, 278);
        ctx.lineTo(568 + pan * 0.7, 266);
        ctx.lineTo(506 + pan * 0.7, 286);
        ctx.closePath();
        ctx.fill();
      } else {
        // Neon Night Drive 60FPS
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
        sky.addColorStop(0, '#070417');
        sky.addColorStop(1, '#31105f');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h * 0.56);

        // Retro Synth Sun
        const sunGrad = ctx.createLinearGradient(w / 2, 130, w / 2, 290);
        sunGrad.addColorStop(0, '#fde047');
        sunGrad.addColorStop(0.55, '#fb7185');
        sunGrad.addColorStop(1, '#a855f7');
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(w / 2, 240, 88, 0, Math.PI * 2);
        ctx.fill();

        // Ground & 3D Synthwave Grid
        ctx.fillStyle = '#070516';
        ctx.fillRect(0, 275, w, h - 275);

        ctx.strokeStyle = 'rgba(236,72,153,0.55)';
        ctx.lineWidth = 1.6;
        for (let i = -8; i <= 8; i++) {
          ctx.beginPath();
          ctx.moveTo(w / 2 + i * 26, 275);
          ctx.lineTo(w / 2 + i * 135, h);
          ctx.stroke();
        }
        const scrollPhase = (t * 2.2) % 1;
        for (let row = 0; row < 12; row++) {
          const p = (row + scrollPhase) / 12;
          const y = 275 + p * p * (h - 275);
          ctx.strokeStyle = `rgba(56,189,248,${(0.2 + p * 0.65).toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      }
    };

    renderScene(timeRef.current);
    if (reducedMotion) return;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000) * playbackSpeed;
      lastTs = now;
      if (playing) {
        timeRef.current += dt;
        if (timeRef.current >= durationSec) {
          timeRef.current = 0;
          if (audioRef.current) audioRef.current.currentTime = 0;
          onEnded?.();
        }
        setCurrentTime(timeRef.current);
        onTimeUpdate?.(timeRef.current);
      }
      renderScene(timeRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [scene, playing, playbackSpeed, durationSec, canvasRef, onEnded, onTimeUpdate]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-slate-950 overflow-hidden">
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          autoPlay
          loop
          muted={localMuted}
        />
      )}

      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{
          objectFit: aspectMode,
          filter: `brightness(${brightness}%)`,
        }}
      />

      {/* Crystal Cinema HUD Overlay */}
      <div className="pointer-events-none absolute top-3 left-3.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-xl border border-white/30 text-[10px] font-black uppercase tracking-widest text-white">
        {title} · 60FPS HDR
      </div>

      {/* Bottom Interactive Scrubber Bar */}
      <div className="absolute inset-x-3 bottom-3 z-20 rounded-full px-3.5 py-2 bg-slate-950/45 backdrop-blur-2xl border border-white/25 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause demo video' : 'Play demo video'}
          className="w-8 h-8 rounded-full bg-white/15 border border-white/40 flex items-center justify-center text-white hover:bg-white/25 cursor-pointer shrink-0"
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        <span className="text-[11px] font-mono font-bold text-white/90 tabular-nums shrink-0">
          {formatTime(currentTime)}
        </span>

        <input
          type="range"
          min={0}
          max={durationSec}
          step={0.1}
          value={Math.min(durationSec, currentTime)}
          onChange={(e) => {
            const t = Number(e.target.value);
            timeRef.current = t;
            setCurrentTime(t);
            if (audioRef.current) audioRef.current.currentTime = t % durationSec;
          }}
          aria-label="Demo video seek bar"
          className="flex-1 accent-sky-300 cursor-pointer"
        />

        <span className="text-[11px] font-mono font-bold text-white/80 tabular-nums shrink-0">
          {formatTime(durationSec)}
        </span>

        <button
          type="button"
          onClick={() => setLocalMuted((m) => !m)}
          aria-label={localMuted ? 'Unmute demo video' : 'Mute demo video'}
          className="w-8 h-8 rounded-full bg-white/15 border border-white/40 flex items-center justify-center text-white hover:bg-white/25 cursor-pointer shrink-0"
        >
          {localMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};
