/**
 * Lock-Screen & Background Playback Engine
 * - Registers native OS lock-screen controls via Web Media Session API
 * - Manages Screen Wake Lock API during theater playback
 * - Maintains a silent WebAudio keep-alive anchor when Background Play is enabled
 */

interface MediaSessionPayload {
  title: string;
  artist: string;
  album?: string;
  artworkUrl?: string;
  playing: boolean;
  onPlay?: () => void;
  onPause?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onSeekBackward?: () => void;
  onSeekForward?: () => void;
}

let keepAliveCtx: AudioContext | null = null;
let keepAliveOsc: OscillatorNode | null = null;
let wakeLockSentinel: { release: () => Promise<void> } | null = null;

export function syncLockScreenMediaSession(payload: MediaSessionPayload) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  const ms = navigator.mediaSession;

  try {
    if (typeof MediaMetadata !== 'undefined') {
      ms.metadata = new MediaMetadata({
        title: payload.title,
        artist: payload.artist,
        album: payload.album || 'S.TV+ 8D Crystal',
        artwork: payload.artworkUrl
          ? [
              { src: payload.artworkUrl, sizes: '480x360', type: 'image/jpeg' },
              { src: payload.artworkUrl, sizes: '512x512', type: 'image/jpeg' },
            ]
          : [],
      });
    }
    ms.playbackState = payload.playing ? 'playing' : 'paused';

    ms.setActionHandler('play', payload.onPlay || null);
    ms.setActionHandler('pause', payload.onPause || null);
    ms.setActionHandler('previoustrack', payload.onPrev || null);
    ms.setActionHandler('nexttrack', payload.onNext || null);
    ms.setActionHandler('seekbackward', payload.onSeekBackward || null);
    ms.setActionHandler('seekforward', payload.onSeekForward || null);
  } catch {
    // Some browsers disallow specific action handlers; ignore safely
  }
}

export function setBackgroundKeepAlive(_active: boolean) {
  // Never spawn a second WebAudio oscillator alongside live <audio>/<video> playback:
  // concurrent AudioContext oscillators trigger Android/iOS AudioFocus ducking & AGC
  // volume pumping (auto volume up/down). Native media playback + MediaSession keeps
  // background audio active cleanly at rock-steady volume.
  if (keepAliveOsc) {
    try {
      keepAliveOsc.stop();
    } catch {
      // ignore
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
    if (active && !wakeLockSentinel) {
      wakeLockSentinel = await nav.wakeLock.request('screen');
    } else if (!active && wakeLockSentinel) {
      await wakeLockSentinel.release();
      wakeLockSentinel = null;
    }
  } catch {
    // WakeLock may be restricted inside sandboxed iframe
  }
}
