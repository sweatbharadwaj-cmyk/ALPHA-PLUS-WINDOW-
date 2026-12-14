interface MediaSessionTrack {
  title: string;
  artist: string;
  artwork?: string;
}

interface MediaSessionHandlers {
  onPlay?: () => void;
  onPause?: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  onSeekBackward?: (offsetSec: number) => void;
  onSeekForward?: (offsetSec: number) => void;
  onSeekTo?: (seekTimeSec: number) => void;
}

let keepAliveCtx: AudioContext | null = null;
let keepAliveOsc: OscillatorNode | null = null;
let wakeLockSentinel: { release: () => Promise<void> } | null = null;

/**
 * Keeps the browser audio pipeline active during background tab switches
 * and screen lock so music & background audio remain resilient on mobile PWAs.
 */
export function setBackgroundAudioKeepAlive(_active: boolean) {
  // Avoid spawning a concurrent WebAudio oscillator alongside real media streams,
  // which triggers OS AudioFocus ducking / auto volume up-down pumping on mobile & desktop.
  if (keepAliveOsc) {
    try {
      keepAliveOsc.stop();
      keepAliveOsc.disconnect();
    } catch {
      // Ignore
    }
    keepAliveOsc = null;
  }
  if (keepAliveCtx) {
    keepAliveCtx.close().catch(() => {});
    keepAliveCtx = null;
  }
}

export async function setScreenWakeLock(active: boolean) {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & {
    wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
  };
  if (!nav.wakeLock) return;

  try {
    if (active) {
      if (!wakeLockSentinel && document.visibilityState === 'visible') {
        wakeLockSentinel = await nav.wakeLock.request('screen');
      }
    } else if (wakeLockSentinel) {
      await wakeLockSentinel.release();
      wakeLockSentinel = null;
    }
  } catch {
    // Ignore unsupported or denied wake lock
  }
}

export function syncOsMediaSessionPosition(
  positionSec: number,
  durationSec: number,
  playbackRate = 1
) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    const ms = navigator.mediaSession;
    if (
      typeof ms.setPositionState === 'function' &&
      Number.isFinite(durationSec) &&
      durationSec > 1 &&
      Number.isFinite(positionSec) &&
      positionSec >= 0
    ) {
      ms.setPositionState({
        duration: durationSec,
        playbackRate: Math.max(0.25, Math.min(4, playbackRate || 1)),
        position: Math.min(durationSec, positionSec),
      });
    }
  } catch {
    // Ignore browser MediaSession position state quirks
  }
}

export function syncOsMediaSession(
  track: MediaSessionTrack | null,
  isPlaying: boolean,
  handlers: MediaSessionHandlers
) {
  setBackgroundAudioKeepAlive(Boolean(track && isPlaying));

  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

  try {
    const ms = navigator.mediaSession;
    if (!track) {
      ms.metadata = null;
      ms.playbackState = 'none';
      return;
    }

    if (typeof MediaMetadata !== 'undefined') {
      ms.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: 'Premium+ Media Engine',
        artwork: track.artwork
          ? [
              { src: track.artwork, sizes: '512x512', type: 'image/jpeg' },
              { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            ]
          : [{ src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' }],
      });
    }

    ms.playbackState = isPlaying ? 'playing' : 'paused';
    ms.setActionHandler('play', handlers.onPlay ?? null);
    ms.setActionHandler('pause', handlers.onPause ?? null);
    ms.setActionHandler('nexttrack', handlers.onNext ?? null);
    ms.setActionHandler('previoustrack', handlers.onPrev ?? null);
    ms.setActionHandler(
      'seekbackward',
      handlers.onSeekBackward
        ? (details) => handlers.onSeekBackward?.(details.seekOffset || 10)
        : null
    );
    ms.setActionHandler(
      'seekforward',
      handlers.onSeekForward
        ? (details) => handlers.onSeekForward?.(details.seekOffset || 10)
        : null
    );
    ms.setActionHandler(
      'seekto',
      handlers.onSeekTo
        ? (details) => {
            if (typeof details.seekTime === 'number') {
              handlers.onSeekTo?.(details.seekTime);
            }
          }
        : null
    );
  } catch {
    // Ignore browser MediaSession restrictions
  }
}
