import { loadYouTubeIframeApi, type YTPlayerInstance } from '../ytpro/lib/ytApi';
import { parseYouTubeRadioStream } from './radioCatalogLogic';

export interface YtRadioCallbacks {
  onPlaying?: (videoId: string) => void;
  onBuffering?: () => void;
  onError?: () => void;
}

interface ResolvedCacheEntry {
  videoId: string;
  ts: number;
}

const CACHE_TTL_MS = 20 * 60 * 1000;
const resolvedCache = new Map<string, ResolvedCacheEntry>();

/**
 * Resolves a `yt-radio://live?q=...` stream URI to a live playable YouTube videoId
 * via the local Innertube search proxy (`/api/youtube/search?live=1` -> regular fallback).
 */
export async function resolveYouTubeRadioVideoId(
  streamUrl: string
): Promise<string | null> {
  const parsed = parseYouTubeRadioStream(streamUrl);
  if (!parsed) return null;

  const cacheKey = `${parsed.query.toLowerCase()}|${parsed.fallbackVideoId || ''}`;
  const cached = resolvedCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.videoId;
  }

  const pickVideoId = (items: unknown): string | null => {
    if (!Array.isArray(items)) return null;
    for (const raw of items) {
      if (raw && typeof raw === 'object') {
        const obj = raw as { id?: string; videoId?: string };
        const candidate = (obj.videoId || obj.id || '').trim();
        if (/^[a-zA-Z0-9_-]{11}$/.test(candidate)) {
          return candidate;
        }
      }
    }
    return null;
  };

  try {
    // 1. Prefer an active LIVE broadcast on YouTube
    const liveRes = await fetch(
      `/api/youtube/search?q=${encodeURIComponent(parsed.query)}&live=1&page=0`
    );
    if (liveRes.ok) {
      const data = (await liveRes.json()) as { items?: unknown[] };
      const liveId = pickVideoId(data.items);
      if (liveId) {
        resolvedCache.set(cacheKey, { videoId: liveId, ts: Date.now() });
        return liveId;
      }
    }
  } catch {
    // Fall through to standard search
  }

  try {
    // 2. Fallback to top matching nonstop audio/jukebox stream on YouTube
    const stdRes = await fetch(
      `/api/youtube/search?q=${encodeURIComponent(parsed.query)}&page=0`
    );
    if (stdRes.ok) {
      const data = (await stdRes.json()) as { items?: unknown[] };
      const stdId = pickVideoId(data.items);
      if (stdId) {
        resolvedCache.set(cacheKey, { videoId: stdId, ts: Date.now() });
        return stdId;
      }
    }
  } catch {
    // Fall through to explicit fallback id
  }

  if (parsed.fallbackVideoId) {
    return parsed.fallbackVideoId;
  }
  return null;
}

/**
 * Hidden 1x1 Audio-Only YouTube IFrame Bridge for playing YouTube Live Bhakti,
 * Music, News & Regional channels strictly in Radio format (zero video visible!).
 */
export class HiddenYouTubeRadioBridge {
  private container: HTMLDivElement | null = null;
  private mountEl: HTMLDivElement | null = null;
  private player: YTPlayerInstance | null = null;
  private ready = false;
  private seq = 0;
  private volume = 85;
  private pendingVideoId: string | null = null;
  private activeCb: YtRadioCallbacks | null = null;

  private ensureMount(): HTMLDivElement {
    if (this.mountEl && document.body.contains(this.mountEl)) {
      return this.mountEl;
    }
    const wrapper = document.createElement('div');
    wrapper.setAttribute('aria-hidden', 'true');
    wrapper.style.position = 'fixed';
    wrapper.style.left = '-9999px';
    wrapper.style.top = '-9999px';
    wrapper.style.width = '1px';
    wrapper.style.height = '1px';
    wrapper.style.opacity = '0';
    wrapper.style.pointerEvents = 'none';
    wrapper.style.overflow = 'hidden';

    const inner = document.createElement('div');
    wrapper.appendChild(inner);
    document.body.appendChild(wrapper);
    this.container = wrapper;
    this.mountEl = inner;
    return inner;
  }

  setVolume(vol0to100: number) {
    const clamped = Math.max(0, Math.min(100, Math.round(vol0to100)));
    this.volume = clamped;
    if (this.player && this.ready) {
      try {
        if (clamped === 0) {
          this.player.mute();
        } else {
          this.player.unMute();
          this.player.setVolume(clamped);
        }
      } catch {
        // ignore
      }
    }
  }

  pause() {
    this.seq += 1;
    this.pendingVideoId = null;
    if (this.player && this.ready) {
      try {
        this.player.pauseVideo();
      } catch {
        // ignore
      }
    }
  }

  stop() {
    this.seq += 1;
    this.pendingVideoId = null;
    this.activeCb = null;
    if (this.player && this.ready) {
      try {
        this.player.stopVideo();
      } catch {
        // ignore
      }
    }
  }

  destroy() {
    this.stop();
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // ignore
      }
      this.player = null;
      this.ready = false;
    }
    if (this.container && this.container.parentNode) {
      this.container.parentNode.removeChild(this.container);
    }
    this.container = null;
    this.mountEl = null;
  }

  async playStream(streamUrl: string, cb?: YtRadioCallbacks): Promise<void> {
    const mySeq = ++this.seq;
    this.activeCb = cb || null;
    cb?.onBuffering?.();

    const videoId = await resolveYouTubeRadioVideoId(streamUrl);
    if (mySeq !== this.seq) return;
    if (!videoId) {
      cb?.onError?.();
      return;
    }

    await loadYouTubeIframeApi();
    if (mySeq !== this.seq) return;
    if (!window.YT || !window.YT.Player) {
      cb?.onError?.();
      return;
    }

    if (this.player && this.ready) {
      try {
        this.player.loadVideoById?.({ videoId, suggestedQuality: 'small' });
        if (this.volume === 0) this.player.mute();
        else {
          this.player.unMute();
          this.player.setVolume(this.volume);
        }
        this.player.playVideo();
        return;
      } catch {
        // Recreate cleanly below
      }
    }

    this.pendingVideoId = videoId;
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // ignore
      }
      this.player = null;
      this.ready = false;
    }

    const mount = this.ensureMount();
    mount.innerHTML = '';
    const hostEl = document.createElement('div');
    mount.appendChild(hostEl);

    this.player = new window.YT.Player(hostEl, {
      videoId,
      width: 1,
      height: 1,
      playerVars: {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
        origin: window.location.origin,
      },
      events: {
        onReady: ({ target }) => {
          this.ready = true;
          const idToPlay = this.pendingVideoId || videoId;
          try {
            if (this.volume === 0) target.mute();
            else {
              target.unMute();
              target.setVolume(this.volume);
            }
            if (idToPlay && idToPlay !== videoId) {
              target.loadVideoById?.({ videoId: idToPlay, suggestedQuality: 'small' });
            }
            target.playVideo();
          } catch {
            // ignore
          }
        },
        onStateChange: ({ data }) => {
          // 1 = PLAYING, 3 = BUFFERING
          if (data === 1) {
            this.activeCb?.onPlaying?.(this.pendingVideoId || videoId);
          } else if (data === 3) {
            this.activeCb?.onBuffering?.();
          }
        },
        onError: () => {
          this.activeCb?.onError?.();
        },
      },
    });
  }
}
