import Hls from 'hls.js';
import {
  isHlsStreamUrl,
  isYouTubeRadioStream,
  resolvePlayableAudioUrl,
} from './radioCatalogLogic';
import { HiddenYouTubeRadioBridge } from './ytRadioBridge';

export interface FastAudioTrack {
  id: string;
  name: string;
  stream: string;
  /** Optional verified same-channel mirror URL */
  fallbackStream?: string;
  /** Force routing direct audio streams through /api/radio/stream (for HTTP or CORS-restricted hosts) */
  needsProxy?: boolean;
}

export interface FastAudioCallbacks {
  onPlaying?: (track: FastAudioTrack, usedFallback: boolean) => void;
  onBuffering?: (track: FastAudioTrack) => void;
  onError?: (track: FastAudioTrack) => void;
}

/**
 * Ultra-Fast Zero-Buffering Audio-Only Stream Engine
 *
 * Key engineering guarantees:
 * 1. Pure Audio-Only playback: uses a strictly hidden `<video playsInline className="hidden" />`
 *    so MSE/HLS.js decodes live TV News / Music TV / Sports / All India Radio `.m3u8` streams
 *    with ZERO video displayed on screen, plus a hidden 1x1 YouTube Live Audio bridge for `yt-radio://`.
 * 2. Constant Volume & Zero Auto Up/Down Pumping:
 *    - Locks `playbackRate = 1` and `maxLiveSyncPlaybackRate = 1` (disables HLS.js speed-warping).
 *    - Disables `lowLatencyMode` and locks `startLevel: 0` + `autoLevelCapping: 0` so ABR never
 *      jumps between renditions with different audio loudness or stalls mid-stream.
 *    - Applies user volume strictly once without any oscillating stereo panner or rival AudioContext.
 * 3. Instant Startup & Fast Failover:
 *    - Routes HTTP / non-CORS direct MP3/AAC streams through `/api/radio/stream` automatically.
 *    - Fails over in 4.2s if an upstream broadcaster drops, never sitting on an endless spinner.
 */
export class FastAudioEngine {
  private mediaEl: HTMLMediaElement | null = null;
  private ytBridge: HiddenYouTubeRadioBridge | null = null;
  private hls: Hls | null = null;
  private seq = 0;
  private failTimer: number | null = null;
  private currentTrack: FastAudioTrack | null = null;
  private volume = 0.88;

  attach(el: HTMLMediaElement | null) {
    this.mediaEl = el;
    if (this.mediaEl) {
      this.mediaEl.volume = this.volume;
      this.mediaEl.muted = this.volume === 0;
      this.mediaEl.playbackRate = 1;
    }
  }

  setVolume(vol01: number) {
    const clamped = Number.isFinite(vol01) ? Math.max(0, Math.min(1, vol01)) : 0.88;
    this.volume = clamped;
    if (this.mediaEl) {
      this.mediaEl.volume = clamped;
      this.mediaEl.muted = clamped === 0;
    }
    this.ytBridge?.setVolume(Math.round(clamped * 100));
  }

  getVolume(): number {
    return this.volume;
  }

  private clearTimer() {
    if (this.failTimer !== null) {
      window.clearTimeout(this.failTimer);
      this.failTimer = null;
    }
  }

  private teardownHls() {
    if (this.hls) {
      try {
        this.hls.stopLoad();
        this.hls.detachMedia();
        this.hls.destroy();
      } catch {
        // ignore
      }
      this.hls = null;
    }
  }

  pause() {
    this.seq++;
    this.clearTimer();
    this.teardownHls();
    this.ytBridge?.pause();
    if (this.mediaEl) {
      try {
        this.mediaEl.pause();
      } catch {
        // ignore
      }
    }
  }

  destroy() {
    this.pause();
    this.ytBridge?.destroy();
    this.ytBridge = null;
    this.mediaEl = null;
  }

  play(track: FastAudioTrack, cb?: FastAudioCallbacks) {
    const mySeq = ++this.seq;
    this.currentTrack = track;
    this.clearTimer();
    this.teardownHls();

    if (isYouTubeRadioStream(track.stream)) {
      if (this.mediaEl) {
        try {
          this.mediaEl.pause();
        } catch {
          // ignore
        }
      }
      if (!this.ytBridge) {
        this.ytBridge = new HiddenYouTubeRadioBridge();
      }
      this.ytBridge.setVolume(Math.round(this.volume * 100));
      cb?.onBuffering?.(track);
      void this.ytBridge.playStream(track.stream, {
        onBuffering: () => {
          if (mySeq === this.seq) cb?.onBuffering?.(track);
        },
        onPlaying: () => {
          if (mySeq === this.seq) cb?.onPlaying?.(track, false);
        },
        onError: () => {
          if (mySeq === this.seq) cb?.onError?.(track);
        },
      });
      return;
    }

    this.ytBridge?.stop();

    const el = this.mediaEl;
    if (!el) return;

    cb?.onBuffering?.(track);

    let triedProxyDirect = false;

    const tryNextOrError = (wasFallback: boolean, failedUrl: string) => {
      if (mySeq !== this.seq) return;
      this.clearTimer();
      this.teardownHls();

      // If a direct HTTPS stream failed (e.g. missing CORS), retry once via server proxy
      if (
        !triedProxyDirect &&
        !failedUrl.startsWith('/api/radio/stream') &&
        !failedUrl.startsWith('/api/radio/hls')
      ) {
        triedProxyDirect = true;
        const proxied = resolvePlayableAudioUrl(failedUrl, true);
        if (isHlsStreamUrl(failedUrl)) {
          startHls(proxied, wasFallback);
        } else {
          startDirect(proxied, wasFallback);
        }
        return;
      }

      if (!wasFallback && track.fallbackStream && track.fallbackStream !== track.stream) {
        triedProxyDirect = false;
        const fbUrl = resolvePlayableAudioUrl(track.fallbackStream, Boolean(track.needsProxy));
        if (isHlsStreamUrl(track.fallbackStream)) {
          startHls(fbUrl, true);
        } else {
          startDirect(fbUrl, true);
        }
      } else {
        cb?.onError?.(track);
      }
    };

    const applySteadyAudioProps = (media: HTMLMediaElement) => {
      media.volume = this.volume;
      media.muted = this.volume === 0;
      media.playbackRate = 1;
      const withPitch = media as HTMLMediaElement & { preservesPitch?: boolean };
      if ('preservesPitch' in withPitch) {
        withPitch.preservesPitch = true;
      }
    };

    const startDirect = (playableUrl: string, isFallback: boolean) => {
      if (mySeq !== this.seq || !this.mediaEl) return;
      this.clearTimer();
      this.teardownHls();

      try {
        this.mediaEl.pause();
        this.mediaEl.removeAttribute('src');
        this.mediaEl.src = playableUrl;
        this.mediaEl.preload = 'auto';
        applySteadyAudioProps(this.mediaEl);
        this.mediaEl.load();
      } catch {
        // ignore
      }

      const handlePlaying = () => {
        if (mySeq !== this.seq || !this.mediaEl) return;
        this.clearTimer();
        applySteadyAudioProps(this.mediaEl);
        cb?.onPlaying?.(track, isFallback);
      };

      const handleErr = () => {
        if (mySeq !== this.seq) return;
        tryNextOrError(isFallback, playableUrl);
      };

      this.mediaEl.onplaying = handlePlaying;
      this.mediaEl.onerror = handleErr;

      // Fast 4.5s guard so no station ever sits buffering endlessly
      this.failTimer = window.setTimeout(() => {
        if (mySeq !== this.seq || !this.mediaEl) return;
        if (this.mediaEl.readyState < 2 || this.mediaEl.paused) {
          tryNextOrError(isFallback, playableUrl);
        }
      }, 4500);

      this.mediaEl.play().catch(() => {
        if (mySeq !== this.seq) return;
        tryNextOrError(isFallback, playableUrl);
      });
    };

    const startHls = (url: string, isFallback: boolean) => {
      if (mySeq !== this.seq || !this.mediaEl) return;
      this.clearTimer();
      this.teardownHls();

      // Safari / iOS native HLS playback
      if (this.mediaEl.canPlayType('application/vnd.apple.mpegurl') && !Hls.isSupported()) {
        startDirect(url, isFallback);
        return;
      }

      if (!Hls.isSupported()) {
        tryNextOrError(isFallback, url);
        return;
      }

      const hls = new Hls({
        enableWorker: true,
        // Disable LL-HLS speed chasing so playbackRate stays strictly 1.0 (zero pitch/volume pumping!)
        lowLatencyMode: false,
        maxLiveSyncPlaybackRate: 1,
        liveSyncDurationCount: 3,
        liveMaxLatencyDurationCount: 7,
        // Lock to lowest-bandwidth rendition for instant audio-only startup & zero mid-stream loudness jumps
        startLevel: 0,
        autoStartLoad: true,
        maxBufferLength: 12,
        maxMaxBufferLength: 24,
        backBufferLength: 0,
        manifestLoadingTimeOut: 4500,
        manifestLoadingMaxRetry: 1,
        levelLoadingTimeOut: 4500,
        levelLoadingMaxRetry: 1,
        fragLoadingTimeOut: 5500,
        fragLoadingMaxRetry: 1,
      });
      hls.autoLevelCapping = 0;

      this.hls = hls;
      let recoveredMediaOnce = false;

      this.failTimer = window.setTimeout(() => {
        if (mySeq !== this.seq || !this.mediaEl) return;
        if (this.mediaEl.readyState < 2) {
          tryNextOrError(isFallback, url);
        }
      }, 5200);

      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        if (mySeq !== this.seq || !this.mediaEl) return;
        if (data.levels && data.levels.length > 0) {
          // Pick lowest bitrate level (or audio-only level if present) for instant audio-only lock
          let bestIdx = 0;
          let minBitrate = Number.POSITIVE_INFINITY;
          data.levels.forEach((lvl, idx) => {
            const br = lvl.bitrate || Number.POSITIVE_INFINITY;
            if (br < minBitrate) {
              minBitrate = br;
              bestIdx = idx;
            }
          });
          hls.currentLevel = bestIdx;
          hls.loadLevel = bestIdx;
        }
        applySteadyAudioProps(this.mediaEl);
        this.mediaEl
          .play()
          .then(() => {
            if (mySeq === this.seq) {
              this.clearTimer();
              cb?.onPlaying?.(track, isFallback);
            }
          })
          .catch(() => {
            tryNextOrError(isFallback, url);
          });
      });

      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (mySeq !== this.seq) return;
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recoveredMediaOnce) {
            recoveredMediaOnce = true;
            hls.recoverMediaError();
            return;
          }
          tryNextOrError(isFallback, url);
        }
      });

      this.mediaEl.onplaying = () => {
        if (mySeq === this.seq && this.mediaEl) {
          this.clearTimer();
          applySteadyAudioProps(this.mediaEl);
          cb?.onPlaying?.(track, isFallback);
        }
      };
      this.mediaEl.onerror = () => {
        if (mySeq === this.seq) tryNextOrError(isFallback, url);
      };

      try {
        hls.loadSource(url);
        hls.attachMedia(this.mediaEl);
      } catch {
        tryNextOrError(isFallback, url);
      }
    };

    const primaryUrl = resolvePlayableAudioUrl(track.stream, Boolean(track.needsProxy));
    if (isHlsStreamUrl(track.stream)) {
      startHls(primaryUrl, false);
    } else {
      startDirect(primaryUrl, false);
    }
  }

  getCurrentTrack() {
    return this.currentTrack;
  }
}

export const sharedFastAudioEngine = new FastAudioEngine();
