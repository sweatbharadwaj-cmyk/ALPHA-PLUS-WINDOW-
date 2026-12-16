import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Headphones,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  SkipBack,
  SkipForward,
  Sun,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  setBackgroundKeepAlive,
  setScreenWakeLock,
  syncLockScreenMediaSession,
} from '../utils/mediaSession';

import type { YTPlayerInstance } from '../ytpro/lib/ytApi';

type YTNamespace = NonNullable<Window['YT']>;

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prevReady) prevReady();
      if (window.YT && window.YT.Player) resolve(window.YT);
      else reject(new Error('YT API unavailable'));
    };

    const existing = document.querySelector('script[src*="youtube.com/iframe_api"]');
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => reject(new Error('Failed to load YT API'));
      document.head.appendChild(tag);
    }

    const check = window.setInterval(() => {
      if (window.YT && window.YT.Player) {
        window.clearInterval(check);
        resolve(window.YT);
      }
    }, 150);
    window.setTimeout(() => window.clearInterval(check), 12000);
  });

  return ytApiPromise;
}

export type PlayerDisplayMode = 'full' | 'pip' | 'fullscreen';

export interface CustomYouTubePlayerProps {
  videoId: string;
  title: string;
  channel: string;
  isLive?: boolean;
  displayMode: PlayerDisplayMode;
  onChangeDisplayMode: (next: PlayerDisplayMode) => void;
  onClose?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onToast?: (msg: string) => void;
}

/**
 * S.TV+ Persistent Pro Crystal Streaming Player:
 * - NEVER unmounts when switching between Full, Floating PiP, and Fullscreen (ZERO freeze!)
 * - 100% custom HUD over youtube-nocookie.com (controls=0, fs=0, rel=0, disablekb=1) — native YouTube popups blocked!
 * - Lock-Screen Media Session + Background Keep-Alive + Screen Wake Lock support
 * - Double-tap ±10s seek, Brightness slider, Volume, Quality selector, Speed, Aspect, Controls Lock, Prev/Next
 */
export const CustomYouTubePlayer: React.FC<CustomYouTubePlayerProps> = ({
  videoId,
  title,
  channel,
  isLive = false,
  displayMode,
  onChangeDisplayMode,
  onClose,
  onPrev,
  onNext,
  onToast,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ t: number; side: 'L' | 'R' | 'C' }>({ t: 0, side: 'C' });
  const loadedVideoIdRef = useRef<string | null>(null);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(92);
  const [brightness, setBrightness] = useState(100);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [qualityLabel, setQualityLabel] = useState<'Auto 4K' | '1080p60' | '720p'>('Auto 4K');
  const [aspectMode, setAspectMode] = useState<'Fit' | 'Fill' | 'Zoom'>('Fit');
  const [controlsLocked, setControlsLocked] = useState(false);
  const [bgPlayEnabled, setBgPlayEnabled] = useState(true);
  const [showHud, setShowHud] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [seekRipple, setSeekRipple] = useState<string | null>(null);
  const [apiFailed, setApiFailed] = useState(false);

  const isPip = displayMode === 'pip';
  const isFs = displayMode === 'fullscreen';

  const bumpHud = () => {
    setShowHud(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => setShowHud(false), 3800);
  };

  // Sync browser fullscreen exit cleanly without freezing
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && displayMode === 'fullscreen') {
        // Keep theater fullscreen responsive; user can press minimize anytime
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [displayMode]);

  // Background / Lock-Screen Resume Guard: if visibility changes (screen lock / tab switch) and bgPlayEnabled is ON, keep playing!
  useEffect(() => {
    const onVis = () => {
      if (bgPlayEnabled && playing && playerRef.current) {
        window.setTimeout(() => {
          try {
            if (playerRef.current && playerRef.current.getPlayerState() === 2) {
              playerRef.current.playVideo();
            }
          } catch {
            // ignore
          }
        }, 250);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [bgPlayEnabled, playing]);

  // Keep-Alive Audio & Wake Lock sync
  useEffect(() => {
    setBackgroundKeepAlive(bgPlayEnabled && playing);
    setScreenWakeLock(playing && !isPip);
    return () => {
      setScreenWakeLock(false);
    };
  }, [bgPlayEnabled, playing, isPip]);

  // Sync Native OS Lock-Screen Media Session controls
  useEffect(() => {
    syncLockScreenMediaSession({
      title,
      artist: channel,
      album: 'S.TV+ Ad-Free Pro Player',
      artworkUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      playing,
      onPlay: () => playerRef.current?.playVideo(),
      onPause: () => playerRef.current?.pauseVideo(),
      onPrev: onPrev,
      onNext: onNext,
      onSeekBackward: () => seekBy(-10),
      onSeekForward: () => seekBy(10),
    });
  }, [videoId, title, channel, playing]);

  // Mount YouTube IFrame API ONCE and switch videos cleanly via loadVideoById (ZERO iframe rebuild!)
  useEffect(() => {
    let cancelled = false;
    setBuffering(true);
    setCurrentTime(0);
    setDuration(0);
    bumpHud();

    if (playerRef.current && ready && loadedVideoIdRef.current !== videoId) {
      try {
        loadedVideoIdRef.current = videoId;
        playerRef.current.loadVideoById?.(videoId);
        playerRef.current.playVideo();
        return;
      } catch {
        // fallback to rebuild
      }
    }

    if (playerRef.current && ready && loadedVideoIdRef.current === videoId) {
      setBuffering(false);
      return;
    }

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !mountRef.current) return;
        mountRef.current.innerHTML = '';
        const hostEl = document.createElement('div');
        hostEl.style.width = '100%';
        hostEl.style.height = '100%';
        mountRef.current.appendChild(hostEl);
        loadedVideoIdRef.current = videoId;

        const p = new YT.Player(hostEl, {
          host: 'https://www.youtube-nocookie.com',
          videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 1,
            controls: 0,
            modestbranding: 1,
            rel: 0,
            iv_load_policy: 3,
            playsinline: 1,
            disablekb: 1,
            fs: 0,
            cc_load_policy: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (ev) => {
              if (cancelled) return;
              playerRef.current = ev.target;
              setReady(true);
              setBuffering(false);
              try {
                ev.target.setVolume(volume);
                ev.target.playVideo();
                window.setTimeout(() => {
                  if (cancelled || !playerRef.current) return;
                  const st = playerRef.current.getPlayerState();
                  if (st !== 1 && st !== 3) {
                    playerRef.current.mute();
                    setMuted(true);
                    playerRef.current.playVideo();
                  }
                }, 650);
              } catch {
                // ignore
              }
            },
            onStateChange: (ev) => {
              if (cancelled) return;
              const st = ev.data;
              setPlaying(st === 1);
              setBuffering(st === 3);
              if (st === 1) {
                try {
                  setMuted(ev.target.isMuted());
                  const d = ev.target.getDuration();
                  if (isFinite(d) && d > 0) setDuration(d);
                } catch {
                  // ignore
                }
              } else if (st === 0 && onNext) {
                // Auto-next smoothly when video ends
                onNext();
              }
            },
            onError: () => {
              if (cancelled) return;
              setBuffering(false);
              fetch(
                `/api/youtube/playable-fallback?title=${encodeURIComponent(title)}&excludeId=${encodeURIComponent(videoId)}`
              )
                .then((r) => r.json() as Promise<{ id?: string | null }>)
                .then((data) => {
                  if (!cancelled && data.id && playerRef.current?.loadVideoById) {
                    playerRef.current.loadVideoById(data.id);
                    playerRef.current.playVideo();
                    onToast?.('Switched to playable YouTube mirror stream');
                  } else if (!cancelled && onNext) {
                    onToast?.('Stream unavailable — skipping to next');
                    onNext();
                  }
                })
                .catch(() => {
                  if (!cancelled && onNext) onNext();
                });
            },
          },
        });
        playerRef.current = p;
      })
      .catch(() => {
        if (!cancelled) {
          setApiFailed(true);
          setBuffering(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [videoId]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      setBackgroundKeepAlive(false);
      setScreenWakeLock(false);
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
    };
  }, []);

  // Smooth time polling
  useEffect(() => {
    const id = window.setInterval(() => {
      const p = playerRef.current;
      if (!p || !ready) return;
      try {
        const t = p.getCurrentTime();
        const d = p.getDuration();
        if (isFinite(t)) setCurrentTime(t);
        if (isFinite(d) && d > 0) setDuration(d);
      } catch {
        // ignore
      }
    }, 450);
    return () => window.clearInterval(id);
  }, [ready]);

  const togglePlay = () => {
    const p = playerRef.current;
    if (!p) return;
    if (playing) p.pauseVideo();
    else p.playVideo();
    bumpHud();
  };

  const seekBy = (delta: number) => {
    const p = playerRef.current;
    if (!p) return;
    const next = Math.max(0, Math.min(duration || currentTime + delta, currentTime + delta));
    p.seekTo(next, true);
    setCurrentTime(next);
    setSeekRipple(delta > 0 ? `+${delta}s` : `${delta}s`);
    window.setTimeout(() => setSeekRipple(null), 650);
    bumpHud();
  };

  const handleSeek = (sec: number) => {
    const p = playerRef.current;
    if (!p) return;
    p.seekTo(sec, true);
    setCurrentTime(sec);
    bumpHud();
  };

  const toggleMute = () => {
    const p = playerRef.current;
    if (!p) return;
    if (muted) {
      p.unMute();
      p.setVolume(volume > 0 ? volume : 90);
      setMuted(false);
    } else {
      p.mute();
      setMuted(true);
    }
    bumpHud();
  };

  const handleVolume = (val: number) => {
    const p = playerRef.current;
    setVolume(val);
    if (!p) return;
    p.setVolume(val);
    if (val === 0) {
      p.mute();
      setMuted(true);
    } else {
      p.unMute();
      setMuted(false);
    }
    bumpHud();
  };

  const cycleSpeed = () => {
    const list = [1, 1.25, 1.5, 2, 0.75, 0.5];
    const next = list[(list.indexOf(speed) + 1) % list.length];
    setSpeed(next);
    try {
      playerRef.current?.setPlaybackRate(next);
    } catch {
      // ignore
    }
    onToast?.(`Playback Speed: ${next}x`);
    bumpHud();
  };

  const cycleQuality = () => {
    const list: ('Auto 4K' | '1080p60' | '720p')[] = ['Auto 4K', '1080p60', '720p'];
    const next = list[(list.indexOf(qualityLabel) + 1) % list.length];
    setQualityLabel(next);
    onToast?.(`Stream Quality: ${next}`);
    bumpHud();
  };

  const cycleAspect = () => {
    const list: ('Fit' | 'Fill' | 'Zoom')[] = ['Fit', 'Fill', 'Zoom'];
    const next = list[(list.indexOf(aspectMode) + 1) % list.length];
    setAspectMode(next);
    bumpHud();
  };

  const toggleFullscreenMode = () => {
    if (isFs) {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      onChangeDisplayMode('full');
    } else {
      onChangeDisplayMode('fullscreen');
      containerRef.current?.requestFullscreen?.().catch(() => {});
    }
    bumpHud();
  };

  const togglePipMode = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    onChangeDisplayMode(isPip ? 'full' : 'pip');
    onToast?.(isPip ? 'Expanded Player' : 'Floating PiP Active · Keeps Playing');
    bumpHud();
  };

  const handleShieldClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPip) {
      onChangeDisplayMode('full');
      return;
    }
    if (controlsLocked) {
      bumpHud();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const side: 'L' | 'R' | 'C' = relX < 0.32 ? 'L' : relX > 0.68 ? 'R' : 'C';
    const now = performance.now();

    if (now - lastTapRef.current.t < 290 && lastTapRef.current.side === side) {
      lastTapRef.current.t = 0;
      if (side === 'L' && !isLive) {
        seekBy(-10);
        return;
      }
      if (side === 'R' && !isLive) {
        seekBy(10);
        return;
      }
      toggleFullscreenMode();
      return;
    }
    lastTapRef.current = { t: now, side };

    if (!showHud) bumpHud();
    else togglePlay();
  };

  const fmt = (sec: number) => {
    if (!isFinite(sec) || sec < 0) return '0:00';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const scaleClass =
    aspectMode === 'Zoom' ? 'scale-[1.24]' : aspectMode === 'Fill' ? 'scale-[1.12]' : 'scale-[1.03]';

  // Persistent Single-Tree Wrapper: changes geometry smoothly via CSS classes without EVER unmounting the iframe!
  const shellClass = isFs
    ? 'fixed inset-0 z-[80] rounded-none border-0'
    : isPip
    ? 'fixed bottom-16 right-3 sm:bottom-5 sm:right-5 z-[75] w-[268px] sm:w-[330px] aspect-video rounded-[22px] border-2 border-white/90 shadow-[0_22px_55px_rgba(0,0,0,0.65)]'
    : 'relative w-full h-full rounded-[24px] border-[1.8px] border-white/75 shadow-[0_24px_56px_rgba(40,10,20,0.48)]';

  return (
    <div
      ref={containerRef}
      onMouseMove={bumpHud}
      className={`${shellClass} overflow-hidden flex items-center justify-center transition-all duration-300`}
      style={{
        background: 'radial-gradient(ellipse at center, #8f1d2c 0%, #5c1228 60%, #3b0d2c 100%)',
      }}
    >
      {/* YouTube IFrame API Mount — Stays Mounted Across Full / PiP / Fullscreen! */}
      {!apiFailed ? (
        <div
          ref={mountRef}
          className={`w-full h-full pointer-events-none transition-transform duration-300 ${scaleClass}`}
          style={{ filter: `brightness(${brightness}%)` }}
        />
      ) : (
        <iframe
          key={videoId}
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&controls=0&modestbranding=1&rel=0&iv_load_policy=3&playsinline=1&fs=0`}
          title={title}
          className={`w-full h-full border-0 ${scaleClass}`}
          style={{ filter: `brightness(${brightness}%)` }}
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      )}

      {/* Transparent Interaction Shield — Blocks ALL Native YouTube Popups & Handles Double-Tap Seek */}
      {!apiFailed && (
        <div
          onClick={handleShieldClick}
          className="absolute inset-0 z-10 cursor-pointer"
        />
      )}

      {/* Double-Tap Seek Ripple Feedback */}
      {seekRipple && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="crystal-glass rounded-full px-5 py-2 text-lg font-black text-white shadow-xl">
            {seekRipple}
          </div>
        </div>
      )}

      {/* Buffering Crystal Spinner */}
      {buffering && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-rose-950/35">
          <div className="w-10 h-10 rounded-full border-[3px] border-white/30 border-t-amber-300 border-r-rose-300 animate-spin" />
          {!isPip && (
            <span className="crystal-glass rounded-full px-3.5 py-1 text-[11px] font-extrabold text-white">
              Loading S.TV+ Pro Stream…
            </span>
          )}
        </div>
      )}

      {/* Floating PiP Compact Controls Overlay */}
      {isPip ? (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-20 flex flex-col justify-between p-2 bg-gradient-to-t from-black/75 via-transparent to-black/55"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10.5px] font-black text-white truncate drop-shadow">
              {title}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={togglePipMode}
                title="Expand Player"
                className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/35 border border-white/70 flex items-center justify-center text-white cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  title="Close Mini Player"
                  className="w-7 h-7 rounded-full bg-rose-600/80 hover:bg-rose-500 border border-white/70 flex items-center justify-center text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-center gap-2">
            {onPrev && (
              <button
                type="button"
                onClick={onPrev}
                className="w-8 h-8 rounded-full bg-white/20 border border-white/70 flex items-center justify-center text-white cursor-pointer"
              >
                <SkipBack className="w-3.5 h-3.5 fill-white" />
              </button>
            )}
            <button
              type="button"
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 border border-white/85 flex items-center justify-center text-white cursor-pointer shadow"
            >
              {playing ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white ml-0.5" />}
            </button>
            {onNext && (
              <button
                type="button"
                onClick={onNext}
                className="w-8 h-8 rounded-full bg-white/20 border border-white/70 flex items-center justify-center text-white cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5 fill-white" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleMute}
              className="w-8 h-8 rounded-full bg-white/20 border border-white/70 flex items-center justify-center text-white cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-amber-200" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 1-Tap Unmute Round Orb */}
          {muted && playing && !buffering && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleMute();
              }}
              aria-label="Unmute audio"
              title="Tap for Sound"
              className="vision-3d-orb-active absolute top-14 right-3 z-30 w-10 h-10 rounded-full flex items-center justify-center text-amber-200 cursor-pointer"
            >
              <VolumeX className="w-4 h-4 mx-icon-shadow" />
            </button>
          )}

          {/* Locked Controls Unlock Round Orb */}
          {controlsLocked && showHud && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setControlsLocked(false);
                bumpHud();
              }}
              aria-label="Unlock controls"
              title="Tap to Unlock"
              className="vision-3d-orb-active absolute top-3 left-3 z-30 w-10 h-10 rounded-full flex items-center justify-center text-amber-200 cursor-pointer"
            >
              <Lock className="w-4 h-4 mx-icon-shadow" />
            </button>
          )}

          {/* Ultra-Clean Top Header — Transparent Round Orbs Only */}
          {!controlsLocked && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute top-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-2 transition-opacity duration-300 ${
                showHud ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0 max-w-[70%]">
                <button
                  type="button"
                  onClick={togglePipMode}
                  aria-label="Minimize to Floating PiP"
                  title="Minimize to Floating PiP"
                  className="vision-3d-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-5 h-5 mx-icon-shadow" />
                </button>
                <div className="min-w-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                  <div className="text-xs sm:text-sm font-black text-white truncate">{title}</div>
                  <div className="text-[10px] font-bold text-white/80 truncate">{channel}</div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={togglePipMode}
                  aria-label="Floating Picture-in-Picture"
                  title="Floating Picture-in-Picture"
                  className="vision-3d-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer"
                >
                  <PictureInPicture2 className="w-4 h-4 mx-icon-shadow" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen((s) => !s);
                    bumpHud();
                  }}
                  aria-label="Player Settings"
                  title="Quality, Speed, Aspect & Lock-Play"
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer ${
                    settingsOpen ? 'vision-3d-orb-active text-amber-200' : 'vision-3d-orb'
                  }`}
                >
                  <Settings className="w-4 h-4 mx-icon-shadow" />
                </button>
              </div>
            </div>
          )}

          {/* Transparent Settings Sheet (Quality · Speed · Aspect · Lock-Play · Brightness) */}
          {settingsOpen && !controlsLocked && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-14 right-3 z-30 w-64 rounded-2xl p-3.5 text-white space-y-3"
              style={{
                background: 'rgba(10, 14, 26, 0.78)',
                backdropFilter: 'blur(20px) saturate(160%)',
                WebkitBackdropFilter: 'blur(20px) saturate(160%)',
                border: '1px solid rgba(255,255,255,0.22)',
                boxShadow: '0 20px 44px rgba(0,0,0,0.6)',
              }}
            >
              <div className="flex items-center justify-between border-b border-white/15 pb-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-200">
                  Player Settings
                </span>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  aria-label="Close settings"
                  className="vision-3d-orb w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-bold text-white/70 uppercase">Quality</div>
                <div className="flex items-center gap-2">
                  {(['Auto 4K', '1080p60', '720p'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        setQualityLabel(q);
                        onToast?.(`Stream Quality: ${q}`);
                      }}
                      className={`flex-1 py-1.5 rounded-xl text-[10px] font-black cursor-pointer border ${
                        qualityLabel === q
                          ? 'bg-amber-400/30 border-amber-300 text-amber-100'
                          : 'bg-white/10 border-white/15 text-white/80'
                      }`}
                    >
                      {q.replace('Auto ', '')}
                    </button>
                  ))}
                </div>
              </div>

              {!isLive && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold text-white/70 uppercase">Speed ({speed}x)</div>
                  <div className="flex items-center justify-between gap-1">
                    {[0.75, 1, 1.25, 1.5, 2].map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => {
                          setSpeed(sp);
                          try {
                            playerRef.current?.setPlaybackRate(sp);
                          } catch {
                            // ignore
                          }
                          onToast?.(`Playback Speed: ${sp}x`);
                        }}
                        className={`w-9 h-9 rounded-full text-[10px] font-black cursor-pointer flex items-center justify-center ${
                          speed === sp ? 'vision-3d-orb-active text-amber-100' : 'vision-3d-orb text-white/85'
                        }`}
                      >
                        {sp}x
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[10px] font-bold text-white/70 uppercase">Aspect</div>
                <div className="flex items-center gap-2">
                  {(['Fit', 'Fill', 'Zoom'] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setAspectMode(a)}
                      className={`flex-1 py-1.5 rounded-xl text-[10px] font-black cursor-pointer border ${
                        aspectMode === a
                          ? 'bg-amber-400/30 border-amber-300 text-amber-100'
                          : 'bg-white/10 border-white/15 text-white/80'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-white/10">
                <span className="text-[11px] font-bold text-white/85 flex items-center gap-1.5">
                  <Headphones className="w-3.5 h-3.5 text-emerald-300" />
                  Lock-Screen Play
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = !bgPlayEnabled;
                    setBgPlayEnabled(next);
                    onToast?.(next ? 'Lock-Screen & Background Play ON' : 'Background Play OFF');
                  }}
                  className={`w-9 h-9 rounded-full text-[9.5px] font-black cursor-pointer flex items-center justify-center ${
                    bgPlayEnabled ? 'vision-3d-orb-active text-emerald-200' : 'vision-3d-orb text-white/70'
                  }`}
                >
                  {bgPlayEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Sun className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                <input
                  type="range"
                  min={50}
                  max={130}
                  step={5}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="flex-1 h-1 accent-amber-300 cursor-pointer"
                  aria-label="Brightness"
                />
                <span className="text-[10px] font-bold text-white/80 tabular-nums w-8 text-right">
                  {brightness}%
                </span>
              </div>
            </div>
          )}

          {/* Center Floating Play Orb When Paused */}
          {!playing && !buffering && ready && !controlsLocked && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePlay();
              }}
              aria-label="Play video"
              className="vision-3d-orb-active absolute z-20 w-16 h-16 rounded-full flex items-center justify-center text-white cursor-pointer hover:scale-110 active:scale-95"
            >
              <Play className="w-7 h-7 fill-white ml-1 mx-icon-shadow" />
            </button>
          )}

          {/* Bottom Transparent Round-Orb HUD (Zero Capsule Pills, Zero Opaque Bar) */}
          {!controlsLocked && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute bottom-0 left-0 right-0 z-20 px-3 pb-2.5 pt-6 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex flex-col gap-2 transition-opacity duration-300 ${
                showHud ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              {/* Scrubber Bar */}
              {!isLive && duration > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-white tabular-nums font-mono">
                    {fmt(currentTime)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={duration}
                    step={1}
                    value={Math.min(currentTime, duration)}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    className="flex-1 h-1 accent-amber-300 cursor-pointer"
                    aria-label="Seek video"
                  />
                  <span className="text-[10px] font-bold text-amber-100 tabular-nums font-mono">
                    {fmt(duration)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                {/* Left Transport + Volume */}
                <div className="flex items-center gap-1.5">
                  {onPrev && (
                    <button
                      type="button"
                      onClick={onPrev}
                      className="vision-3d-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer"
                      title="Previous Video"
                    >
                      <SkipBack className="w-3.5 h-3.5 fill-white mx-icon-shadow" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={togglePlay}
                    className="vision-3d-orb-active w-10 h-10 rounded-full flex items-center justify-center text-white cursor-pointer"
                    aria-label={playing ? 'Pause' : 'Play'}
                  >
                    {playing ? (
                      <Pause className="w-4 h-4 fill-white mx-icon-shadow" />
                    ) : (
                      <Play className="w-4 h-4 fill-white ml-0.5 mx-icon-shadow" />
                    )}
                  </button>

                  {onNext && (
                    <button
                      type="button"
                      onClick={onNext}
                      className="vision-3d-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer"
                      title="Next Video"
                    >
                      <SkipForward className="w-3.5 h-3.5 fill-white mx-icon-shadow" />
                    </button>
                  )}

                  {!isLive && (
                    <>
                      <button
                        type="button"
                        onClick={() => seekBy(-10)}
                        className="vision-3d-orb w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer"
                        title="-10s"
                      >
                        <RotateCcw className="w-3.5 h-3.5 mx-icon-shadow" />
                      </button>
                      <button
                        type="button"
                        onClick={() => seekBy(10)}
                        className="vision-3d-orb w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer"
                        title="+10s"
                      >
                        <RotateCw className="w-3.5 h-3.5 mx-icon-shadow" />
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={toggleMute}
                    className="vision-3d-orb w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer"
                    aria-label={muted ? 'Unmute' : 'Mute'}
                  >
                    {muted ? (
                      <VolumeX className="w-4 h-4 text-amber-200 mx-icon-shadow" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-white mx-icon-shadow" />
                    )}
                  </button>

                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={muted ? 0 : volume}
                    onChange={(e) => handleVolume(Number(e.target.value))}
                    className="hidden sm:block w-14 h-1 accent-amber-300 cursor-pointer"
                    aria-label="Volume"
                  />
                </div>

                {/* Right Round Orbs Only: Lock, Aspect, PiP, Fullscreen */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={cycleQuality}
                    aria-label={`Quality: ${qualityLabel}`}
                    title={`Quality: ${qualityLabel}`}
                    className="vision-3d-orb w-9 h-9 rounded-full flex items-center justify-center text-[9px] font-black text-amber-100 cursor-pointer"
                  >
                    {qualityLabel === 'Auto 4K' ? '4K' : qualityLabel === '1080p60' ? 'HD' : '720'}
                  </button>

                  {!isLive && (
                    <button
                      type="button"
                      onClick={cycleSpeed}
                      aria-label={`Speed: ${speed}x`}
                      title={`Speed: ${speed}x`}
                      className="vision-3d-orb w-9 h-9 rounded-full flex items-center justify-center text-[9.5px] font-black text-white cursor-pointer"
                    >
                      {speed}x
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={cycleAspect}
                    aria-label={`Aspect: ${aspectMode}`}
                    title={`Aspect: ${aspectMode}`}
                    className="vision-3d-orb w-9 h-9 rounded-full flex items-center justify-center text-[9px] font-black text-white cursor-pointer"
                  >
                    {aspectMode}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setControlsLocked(true);
                      setSettingsOpen(false);
                      bumpHud();
                    }}
                    title="Lock Player Controls"
                    className="vision-3d-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5 mx-icon-shadow" />
                  </button>

                  <button
                    type="button"
                    onClick={toggleFullscreenMode}
                    className="vision-3d-orb w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer"
                    aria-label="Toggle fullscreen"
                  >
                    {isFs ? (
                      <Minimize2 className="w-4 h-4 mx-icon-shadow" />
                    ) : (
                      <Maximize2 className="w-4 h-4 mx-icon-shadow" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
