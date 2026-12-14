import { useCallback, useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import type { RadioStation } from '../data/musicHubs';
import {
  isHlsStreamUrl,
  isYouTubeRadioStream,
  resolvePlayableAudioUrl,
} from '../../utils/radioCatalogLogic';
import { HiddenYouTubeRadioBridge } from '../../utils/ytRadioBridge';
import {
  getAcousticPreset,
  playAcousticModeEngagePulse,
  type AcousticPresetId,
} from '../lib/audioFxEngine';

export interface LiveRadioController {
  activeStation: RadioStation | null;
  isPlaying: boolean;
  isBuffering: boolean;
  statusMessage: string | null;
  eqPresetId: AcousticPresetId;
  playStation: (station: RadioStation, stationList?: RadioStation[]) => void;
  togglePlay: () => void;
  stop: () => void;
  selectEqPreset: (id: AcousticPresetId) => void;
}

/**
 * Unified Audio-Only Radio Engine for YT Pro & S.TV+ Radio Hub:
 * - Plays YouTube Live Bhakti/Music/News/Regional channels (`yt-radio://`) strictly as pure audio-only.
 * - Plays HLS (.m3u8) streams (All India Radio, GitHub Music TV, TV News Audio, Sports)
 *   via a strictly detached/hidden <video> element + HLS.js (ZERO video ever displayed!).
 * - Plays direct/proxied MP3/AAC streams (India FM & World Famous) with instant failover.
 * - Rock-steady volume: centered pan (0), zero 8D oscillation, locked playbackRate = 1.0,
 *   locked lowest HLS rendition (autoLevelCapping: 0) so volume NEVER pumps up or down!
 */
export function useLiveRadioPlayer(volume: number): LiveRadioController {
  const [activeStation, setActiveStation] = useState<RadioStation | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [eqPresetId, setEqPresetId] = useState<AcousticPresetId>('Studio');

  // Hidden off-DOM <video> element lets Chrome/MSE decode H.264+AAC TV .m3u8 streams as PURE AUDIO ONLY
  const mediaRef = useRef<HTMLVideoElement | null>(null);
  const ytBridgeRef = useRef<HiddenYouTubeRadioBridge | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const activeStationRef = useRef<RadioStation | null>(null);
  const stationListRef = useRef<RadioStation[]>([]);
  const playTokenRef = useRef(0);
  const stallTimerRef = useRef<number | null>(null);
  const triedBackupRef = useRef(false);
  const triedProxyRetryRef = useRef(false);
  const volumeRef = useRef(volume);
  const eqPresetRef = useRef<AcousticPresetId>(eqPresetId);

  // Clean Web Audio EQ chain (zero panning oscillation, gentle gains so OS AGC never pumps)
  const audioCtxRef = useRef<AudioContext | null>(null);
  const bassFilterRef = useRef<BiquadFilterNode | null>(null);
  const midFilterRef = useRef<BiquadFilterNode | null>(null);
  const trebleFilterRef = useRef<BiquadFilterNode | null>(null);
  const pannerRef = useRef<StereoPannerNode | null>(null);
  const webAudioConnectedRef = useRef(false);

  activeStationRef.current = activeStation;
  volumeRef.current = volume;
  eqPresetRef.current = eqPresetId;

  const clearStallTimer = () => {
    if (stallTimerRef.current) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  };

  const destroyHls = () => {
    if (hlsRef.current) {
      try {
        hlsRef.current.destroy();
      } catch {
        // ignore
      }
      hlsRef.current = null;
    }
  };

  const applyEqToGraph = useCallback((presetId: AcousticPresetId) => {
    const bass = bassFilterRef.current;
    const mid = midFilterRef.current;
    const treble = trebleFilterRef.current;
    const panner = pannerRef.current;
    const ctx = audioCtxRef.current;
    if (!ctx || !bass || !mid || !treble || !panner) return;

    const now = ctx.currentTime;
    // Always keep stereo pan dead-center so speakers never experience auto volume swelling
    panner.pan.setTargetAtTime(0, now, 0.08);
    switch (presetId) {
      case 'Bass Boost':
        bass.gain.setTargetAtTime(4.0, now, 0.08);
        mid.gain.setTargetAtTime(-0.5, now, 0.08);
        treble.gain.setTargetAtTime(1.0, now, 0.08);
        break;
      case '3D Spatial':
        bass.gain.setTargetAtTime(2.0, now, 0.08);
        mid.gain.setTargetAtTime(1.0, now, 0.08);
        treble.gain.setTargetAtTime(2.0, now, 0.08);
        break;
      case 'Concert':
        bass.gain.setTargetAtTime(2.5, now, 0.08);
        mid.gain.setTargetAtTime(0, now, 0.08);
        treble.gain.setTargetAtTime(2.5, now, 0.08);
        break;
      case 'Vocal':
        bass.gain.setTargetAtTime(-1.5, now, 0.08);
        mid.gain.setTargetAtTime(3.0, now, 0.08);
        treble.gain.setTargetAtTime(1.5, now, 0.08);
        break;
      case '8D Audio':
        bass.gain.setTargetAtTime(2.0, now, 0.08);
        mid.gain.setTargetAtTime(0.5, now, 0.08);
        treble.gain.setTargetAtTime(2.0, now, 0.08);
        break;
      case 'Studio':
      default:
        bass.gain.setTargetAtTime(0, now, 0.08);
        mid.gain.setTargetAtTime(0, now, 0.08);
        treble.gain.setTargetAtTime(0, now, 0.08);
        break;
    }
  }, []);

  const ensureWebAudioGraph = useCallback(
    (el: HTMLVideoElement) => {
      if (webAudioConnectedRef.current) {
        if (audioCtxRef.current?.state === 'suspended') {
          void audioCtxRef.current.resume().catch(() => undefined);
        }
        return;
      }
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        const ctx = new AudioCtx();
        const source = ctx.createMediaElementSource(el);
        const bass = ctx.createBiquadFilter();
        bass.type = 'lowshelf';
        bass.frequency.value = 115;

        const mid = ctx.createBiquadFilter();
        mid.type = 'peaking';
        mid.frequency.value = 1400;
        mid.Q.value = 1.1;

        const treble = ctx.createBiquadFilter();
        treble.type = 'highshelf';
        treble.frequency.value = 4800;

        const panner = ctx.createStereoPanner();
        panner.pan.value = 0;

        source.connect(bass);
        bass.connect(mid);
        mid.connect(treble);
        treble.connect(panner);
        panner.connect(ctx.destination);

        audioCtxRef.current = ctx;
        bassFilterRef.current = bass;
        midFilterRef.current = mid;
        trebleFilterRef.current = treble;
        pannerRef.current = panner;
        webAudioConnectedRef.current = true;

        applyEqToGraph(eqPresetRef.current);
      } catch {
        // Fallback cleanly to native media output
      }
    },
    [applyEqToGraph]
  );

  const stop = useCallback(() => {
    playTokenRef.current += 1;
    clearStallTimer();
    destroyHls();
    ytBridgeRef.current?.stop();
    const el = mediaRef.current;
    if (el) {
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch {
        // Ignore
      }
    }
    setIsPlaying(false);
    setIsBuffering(false);
    setStatusMessage(null);
  }, []);

  const loadAndStartUrl = useCallback(
    (rawUrl: string, token: number, forceProxy: boolean) => {
      clearStallTimer();
      destroyHls();

      // YouTube Live Audio-Only Radio channel (`yt-radio://live?q=...`)
      if (isYouTubeRadioStream(rawUrl)) {
        if (mediaRef.current) {
          try {
            mediaRef.current.pause();
            mediaRef.current.removeAttribute('src');
            mediaRef.current.load();
          } catch {
            // ignore
          }
        }
        if (!ytBridgeRef.current) {
          ytBridgeRef.current = new HiddenYouTubeRadioBridge();
        }
        ytBridgeRef.current.setVolume(volumeRef.current);
        setIsBuffering(true);
        setStatusMessage('Connecting YouTube Live Audio...');
        void ytBridgeRef.current.playStream(rawUrl, {
          onBuffering: () => {
            if (playTokenRef.current !== token) return;
            setIsBuffering(true);
          },
          onPlaying: () => {
            if (playTokenRef.current !== token) return;
            clearStallTimer();
            setIsBuffering(false);
            setIsPlaying(true);
            setStatusMessage(null);
          },
          onError: () => {
            if (playTokenRef.current !== token) return;
            const st = activeStationRef.current;
            if (!triedBackupRef.current && st?.backupStreamUrl && st.backupStreamUrl !== rawUrl) {
              triedBackupRef.current = true;
              setStatusMessage('Switching to backup radio mirror...');
              loadAndStartUrl(st.backupStreamUrl, token, Boolean(st.needsProxy));
              return;
            }
            setIsBuffering(false);
            setIsPlaying(false);
            setStatusMessage('Live stream busy · Tap another channel');
          },
        });
        return;
      }

      // Stop YouTube Live audio bridge when switching to HLS / FM radio stream
      ytBridgeRef.current?.stop();

      let el = mediaRef.current;
      if (!el) {
        el = document.createElement('video');
        el.playsInline = true;
        el.preload = 'none';
        el.crossOrigin = 'anonymous';
        el.style.display = 'none';
        mediaRef.current = el;
      }

      setIsBuffering(true);

      const isHls = isHlsStreamUrl(rawUrl);
      const finalUrl = resolvePlayableAudioUrl(rawUrl, forceProxy);

      const handleFailover = () => {
        if (playTokenRef.current !== token) return;
        const st = activeStationRef.current;
        if (!st) return;

        // 1. If a direct HTTPS stream failed CORS, retry once through server proxy (/api/radio/hls or /api/radio/stream)
        if (!forceProxy && !triedProxyRetryRef.current && !finalUrl.startsWith('/api/radio/')) {
          triedProxyRetryRef.current = true;
          setStatusMessage('Switching to fast audio relay...');
          loadAndStartUrl(rawUrl, token, true);
          return;
        }

        // 2. Try backup mirror stream
        if (!triedBackupRef.current && st.backupStreamUrl && st.backupStreamUrl !== rawUrl) {
          triedBackupRef.current = true;
          triedProxyRetryRef.current = false;
          setStatusMessage('Switching to backup mirror...');
          loadAndStartUrl(st.backupStreamUrl, token, Boolean(st.needsProxy));
          return;
        }

        // 3. Auto-hop to the next working station so radio never stalls
        const list = stationListRef.current;
        if (list.length > 1) {
          const curIdx = list.findIndex((item) => item.id === st.id);
          const nextSt = list[(curIdx + 1 + list.length) % list.length];
          if (nextSt && nextSt.id !== st.id) {
            triedBackupRef.current = true;
            triedProxyRetryRef.current = false;
            setActiveStation(nextSt);
            setStatusMessage(`Auto-tuned to ${nextSt.name}`);
            loadAndStartUrl(nextSt.streamUrl, token, Boolean(nextSt.needsProxy));
            return;
          }
        }

        setIsBuffering(false);
        setIsPlaying(false);
        setStatusMessage('Stream busy · Tap another station');
      };

      const applySteadyProps = () => {
        if (!el) return;
        el.volume = Math.max(0, Math.min(1, volumeRef.current / 100));
        el.muted = false;
        el.playbackRate = 1;
        el.defaultPlaybackRate = 1;
        if ('preservesPitch' in el) {
          (el as HTMLVideoElement & { preservesPitch?: boolean }).preservesPitch = true;
        }
      };

      el.onplaying = () => {
        if (playTokenRef.current !== token) return;
        clearStallTimer();
        applySteadyProps();
        setIsBuffering(false);
        setIsPlaying(true);
        setStatusMessage(null);
      };

      el.oncanplay = () => {
        if (playTokenRef.current !== token) return;
        clearStallTimer();
        setIsBuffering(false);
      };

      el.onwaiting = () => {
        if (playTokenRef.current !== token) return;
        setIsBuffering(true);
      };

      el.onerror = () => {
        handleFailover();
      };

      stallTimerRef.current = window.setTimeout(() => {
        if (playTokenRef.current !== token) return;
        if (el && el.readyState < 2) {
          handleFailover();
        }
      }, isHls ? 5200 : 4800);

      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
        applySteadyProps();

        if (isHls && Hls.isSupported()) {
          const hls = new Hls({
            enableWorker: true,
            lowLatencyMode: false,
            maxLiveSyncPlaybackRate: 1,
            liveSyncDurationCount: 3,
            liveMaxLatencyDurationCount: 10,
            startLevel: 0,
            maxBufferLength: 14,
            maxMaxBufferLength: 28,
            backBufferLength: 4,
            manifestLoadingTimeOut: 4500,
            levelLoadingTimeOut: 4500,
            fragLoadingTimeOut: 5200,
            manifestLoadingMaxRetry: 1,
            levelLoadingMaxRetry: 1,
            fragLoadingMaxRetry: 2,
          });
          hls.autoLevelCapping = 0;
          hlsRef.current = hls;

          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            if (playTokenRef.current !== token || !el) return;
            applySteadyProps();
            const p = el.play();
            if (p && typeof p.catch === 'function') {
              p.catch(() => {
                if (playTokenRef.current === token) {
                  setIsBuffering(false);
                  setIsPlaying(false);
                }
              });
            }
          });

          hls.on(Hls.Events.ERROR, (_ev, data) => {
            if (playTokenRef.current !== token || !data.fatal) return;
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              try {
                hls.recoverMediaError();
                return;
              } catch {
                // fall through
              }
            }
            handleFailover();
          });

          hls.loadSource(finalUrl);
          hls.attachMedia(el);
        } else {
          // Direct or proxied audio stream
          const routedViaProxy = finalUrl.startsWith('/api/radio/stream');
          el.crossOrigin = routedViaProxy ? 'anonymous' : null;
          el.src = finalUrl;
          el.load();
          if (routedViaProxy) {
            ensureWebAudioGraph(el);
          }
          const playPromise = el.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              if (playTokenRef.current === token) {
                setIsBuffering(false);
                setIsPlaying(false);
              }
            });
          }
        }
      } catch {
        handleFailover();
      }
    },
    [ensureWebAudioGraph]
  );

  const playStation = useCallback(
    (station: RadioStation, stationList?: RadioStation[]) => {
      if (stationList && stationList.length > 0) {
        stationListRef.current = stationList;
      }
      playTokenRef.current += 1;
      const token = playTokenRef.current;
      triedBackupRef.current = false;
      triedProxyRetryRef.current = false;

      setActiveStation(station);
      setIsPlaying(true);
      setStatusMessage(`Tuning ${station.frequency}...`);
      loadAndStartUrl(station.streamUrl, token, Boolean(station.needsProxy));
    },
    [loadAndStartUrl]
  );

  const togglePlay = useCallback(() => {
    const el = mediaRef.current;
    const st = activeStationRef.current;
    if (!st) return;

    if (isPlaying) {
      clearStallTimer();
      if (isYouTubeRadioStream(st.streamUrl)) {
        ytBridgeRef.current?.pause();
      } else if (el) {
        try {
          el.pause();
        } catch {
          // Ignore
        }
      }
      setIsPlaying(false);
      setIsBuffering(false);
    } else {
      playStation(st, stationListRef.current);
    }
  }, [isPlaying, playStation]);

  const selectEqPreset = useCallback(
    (id: AcousticPresetId) => {
      setEqPresetId(id);
      const preset = getAcousticPreset(id);
      playAcousticModeEngagePulse(preset);
      applyEqToGraph(id);
    },
    [applyEqToGraph]
  );

  useEffect(() => {
    const el = mediaRef.current;
    if (el) {
      el.volume = Math.max(0, Math.min(1, volume / 100));
    }
    ytBridgeRef.current?.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    return () => {
      clearStallTimer();
      destroyHls();
      ytBridgeRef.current?.destroy();
      ytBridgeRef.current = null;
      if (mediaRef.current) {
        try {
          mediaRef.current.pause();
          mediaRef.current.removeAttribute('src');
        } catch {
          // Ignore
        }
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => undefined);
      }
    };
  }, []);

  return {
    activeStation,
    isPlaying,
    isBuffering,
    statusMessage,
    eqPresetId,
    playStation,
    togglePlay,
    stop,
    selectEqPreset,
  };
}
