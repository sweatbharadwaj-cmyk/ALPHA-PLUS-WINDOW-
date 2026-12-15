import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  Disc3,
  Eye,
  EyeOff,
  FileAudio,
  FileVideo,
  Folder,
  FolderOpen,
  Gauge,
  Grid2x2,
  Heart,
  List,
  Maximize,
  Maximize2,
  MoreVertical,
  Music,
  Palette,
  Pause,
  Pencil,
  PictureInPicture2,
  Play,
  Repeat,
  Search,
  Settings,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Subtitles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  WindowsMediaFile,
  convertSrtToVtt,
  extractUniqueFolders,
  filterWindowsMedia,
  formatBytes,
  getFileExtension,
  isSupportedMediaFile,
  stripFileExtension,
} from '../utils/windowsMediaLogic';
import {
  CrystalTheme500,
  DEFAULT_CRYSTAL_THEME_500,
} from '../utils/themeCatalog';
import { WindowsMouseScrollRow } from './WindowsMouseScrollRow';
import { CrystalHexGem, CrystalOrbButton } from './CrystalOrbButton';
import { CosmicStarfield } from './CosmicStarfield';
import { DemoCinemaCanvas } from './DemoCinemaCanvas';
import { createDemoAudioTracks, createDemoVideoClips } from '../utils/demoMediaEngine';
import { getNativeWindowsBridge } from '../utils/windowsNativeBridge';

interface WindowsMediaExplorerProps {
  kind: 'video' | 'audio';
  accent: string;
  activeTheme?: CrystalTheme500;
  onBackHome: () => void;
  onOpenSettings: () => void;
  onToast: (msg: string) => void;
}

type EqPresetId = 'Flat' | 'Bass Boost' | 'Cinema 3D' | 'Vocal' | 'Party';

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const BOOST_OPTIONS = [1, 1.5, 2];

const EQ_PRESETS: Record<EqPresetId, [number, number, number, number, number]> = {
  Flat: [0, 0, 0, 0, 0],
  'Bass Boost': [8, 5, 1, 2, 3],
  'Cinema 3D': [6, 3, -1, 4, 6],
  Vocal: [-2, 1, 6, 4, 1],
  Party: [7, 4, 0, 5, 7],
};
const EQ_FREQS = [60, 230, 910, 3600, 14000];
const EQ_LABELS = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'];

const FOLDER_META_STORAGE_KEY = 'alpha_plus_folder_meta_v1';
const FOLDER_COLOR_SWATCHES = [
  { id: 'sky', label: 'Crystal Sky', bg: 'linear-gradient(135deg, #38bdf8, #0284c7)', border: '#7dd3fc' },
  { id: 'violet', label: 'Amethyst', bg: 'linear-gradient(135deg, #c084fc, #7e22ce)', border: '#d8b4fe' },
  { id: 'rose', label: 'Rose Ruby', bg: 'linear-gradient(135deg, #fb7185, #be123c)', border: '#fda4af' },
  { id: 'amber', label: 'Champagne Gold', bg: 'linear-gradient(135deg, #fde047, #d97706)', border: '#fef08a' },
  { id: 'emerald', label: 'Jade Emerald', bg: 'linear-gradient(135deg, #34d399, #047857)', border: '#6ee7b7' },
  { id: 'cyan', label: 'Aqua Ice', bg: 'linear-gradient(135deg, #22d3ee, #0e7490)', border: '#67e8f9' },
  { id: 'fuchsia', label: 'Neon Orchid', bg: 'linear-gradient(135deg, #e879f9, #a21caf)', border: '#f0abfc' },
  { id: 'slate', label: 'Obsidian', bg: 'linear-gradient(135deg, #64748b, #1e293b)', border: '#cbd5e1' },
] as const;

interface FolderCustomMeta {
  rename?: string;
  colorId?: string;
  hidden?: boolean;
}

export const WindowsMediaExplorer: React.FC<WindowsMediaExplorerProps> = ({
  kind,
  accent,
  activeTheme = DEFAULT_CRYSTAL_THEME_500,
  onBackHome,
  onOpenSettings,
  onToast,
}) => {
  const isVideo = kind === 'video';
  const [files, setFiles] = useState<WindowsMediaFile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [folderFilter, setFolderFilter] = useState('All Folders');
  const [libraryTab, setLibraryTab] = useState<'folders' | 'all' | 'favorites'>('all');
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set());
  const [folderMeta, setFolderMeta] = useState<Record<string, FolderCustomMeta>>(() => {
    try {
      const raw = localStorage.getItem(FOLDER_META_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [folderMenuTarget, setFolderMenuTarget] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'size'>('recent');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(isVideo ? 'grid' : 'list');
  const [isDragOver, setIsDragOver] = useState(false);

  // Playback controls
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const demoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const userTriggeredAudioRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  // Default to Stretch ('fill') edge-to-edge without cropping per Alpha + blueprint
  const [aspectMode, setAspectMode] = useState<'contain' | 'cover' | 'fill'>('fill');
  const [brightness, setBrightness] = useState(100);
  const [volumeBoost, setVolumeBoost] = useState<number>(1);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.92);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [subtitleUrl, setSubtitleUrl] = useState<string | null>(null);
  const [subtitleName, setSubtitleName] = useState<string>('');
  const [abLoop, setAbLoop] = useState<{ a: number | null; b: number | null }>({ a: null, b: null });

  // Gesture HUD for Video Player (Brightness swipe left · Volume swipe right · Double-tap seek)
  const [gestureHud, setGestureHud] = useState<{ label: string; value: string } | null>(null);
  const gestureHudTimerRef = useRef<number | null>(null);
  const swipeStateRef = useRef<{
    active: boolean;
    side: 'left' | 'right';
    startY: number;
    startValue: number;
    moved: boolean;
  } | null>(null);

  // Music Player Pro Controls (Repeat, Shuffle, Real Web Audio 5-Band EQ + Bass Boost)
  const [repeatOne, setRepeatOne] = useState(false);
  const [shuffleOn, setShuffleOn] = useState(false);
  const [eqOpen, setEqOpen] = useState(true);
  const [eqPreset, setEqPreset] = useState<EqPresetId>('Bass Boost');
  const [eqGains, setEqGains] = useState<[number, number, number, number, number]>(
    EQ_PRESETS['Bass Boost']
  );

  // Web Audio Graph refs for Volume Boost (Video) & 5-Band EQ (Music)
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const eqFiltersRef = useRef<BiquadFilterNode[]>([]);
  const wiredMediaElRef = useRef<HTMLMediaElement | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const subInputRef = useRef<HTMLInputElement | null>(null);
  const blobUrlsRef = useRef<string[]>([]);

  const showGestureHud = useCallback((label: string, value: string) => {
    setGestureHud({ label, value });
    if (gestureHudTimerRef.current) window.clearTimeout(gestureHudTimerRef.current);
    gestureHudTimerRef.current = window.setTimeout(() => setGestureHud(null), 1100);
  }, []);

  useEffect(() => {
    return () => {
      for (const u of blobUrlsRef.current) {
        URL.revokeObjectURL(u);
      }
      blobUrlsRef.current = [];
      if (gestureHudTimerRef.current) window.clearTimeout(gestureHudTimerRef.current);
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const ensureWebAudioChain = useCallback(
    (mediaEl: HTMLMediaElement | null) => {
      if (!mediaEl || wiredMediaElRef.current === mediaEl) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = audioCtxRef.current || new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaElementSource(mediaEl);
        const filters = EQ_FREQS.map((freq, idx) => {
          const f = ctx.createBiquadFilter();
          f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking';
          f.frequency.value = freq;
          f.Q.value = 1.1;
          f.gain.value = isVideo ? 0 : eqGains[idx];
          return f;
        });
        const gain = ctx.createGain();
        gain.gain.value = isVideo ? volumeBoost : 1;

        let prev: AudioNode = source;
        for (const f of filters) {
          prev.connect(f);
          prev = f;
        }
        prev.connect(gain);
        gain.connect(ctx.destination);

        eqFiltersRef.current = filters;
        gainNodeRef.current = gain;
        wiredMediaElRef.current = mediaEl;
      } catch {
        // Ignore if media element already wired
      }
    },
    [isVideo, eqGains, volumeBoost]
  );

  // Sync EQ gains & volume boost live
  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = isVideo ? volumeBoost : 1;
    }
    if (!isVideo && eqFiltersRef.current.length === EQ_FREQS.length) {
      eqFiltersRef.current.forEach((f, idx) => {
        f.gain.value = eqGains[idx];
      });
    }
  }, [volumeBoost, eqGains, isVideo]);

  const mergeFiles = useCallback((incoming: WindowsMediaFile[], autoSelectFirst = false) => {
    if (incoming.length === 0) return;
    setFiles((prev) => {
      const seen = new Set(prev.map((f) => f.id));
      const fresh = incoming.filter((f) => !seen.has(f.id));
      const next = [...fresh, ...prev];
      if (autoSelectFirst && fresh.length > 0) {
        setActiveId(fresh[0].id);
      }
      return next;
    });
  }, []);

  const ingestFileList = useCallback(
    (fileList: FileList | File[], fallbackFolder = 'Picked Files') => {
      const arr = Array.from(fileList).filter((f) => isSupportedMediaFile(f.name, kind));
      if (arr.length === 0) {
        onToast(
          isVideo
            ? 'No supported video files selected (.mp4, .mkv, .webm, .mov, .avi)'
            : 'No supported audio files selected (.mp3, .flac, .wav, .m4a, .aac)'
        );
        return;
      }

      const mapped: WindowsMediaFile[] = arr.map((f, idx) => {
        const blobUrl = URL.createObjectURL(f);
        blobUrlsRef.current.push(blobUrl);
        const relPath = (f as File & { webkitRelativePath?: string }).webkitRelativePath || '';
        const parts = relPath.split('/').filter(Boolean);
        const folderName = parts.length > 1 ? parts[parts.length - 2] : fallbackFolder;
        return {
          id: `picked_${f.name}_${f.size}_${f.lastModified}_${idx}`,
          name: stripFileExtension(f.name),
          folder: folderName,
          ext: getFileExtension(f.name).toUpperCase() || (isVideo ? 'VIDEO' : 'AUDIO'),
          size: f.size,
          modifiedAt: f.lastModified || Date.now(),
          kind,
          streamUrl: blobUrl,
          source: 'local-picker',
        };
      });

      mergeFiles(mapped, true);
      onToast(`Added ${mapped.length} ${kind} file${mapped.length > 1 ? 's' : ''} from Windows`);
    },
    [kind, isVideo, mergeFiles, onToast]
  );

  // Direct Native Windows Folder Picker (Electron IPC -> File System Access API -> webkitdirectory fallback)
  const handleBrowseWindowsFolder = useCallback(async () => {
    const nativeWin = getNativeWindowsBridge();
    if (nativeWin) {
      setScanning(true);
      try {
        const res = await nativeWin.pickMediaFolder(kind);
        setScanning(false);
        if (res.canceled) return;
        if (!res.items?.length) {
          onToast(`No ${kind} files found in selected Windows folder`);
          return;
        }
        mergeFiles(res.items, true);
        onToast(`Loaded ${res.items.length} ${kind} files natively from Windows`);
        return;
      } catch {
        setScanning(false);
      }
    }

    const win = window as unknown as {
      showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
    };
    if (typeof win.showDirectoryPicker === 'function') {
      try {
        const dirHandle = await win.showDirectoryPicker();
        setScanning(true);
        const collected: { file: File; folder: string }[] = [];

        async function walkHandle(
          handle: FileSystemDirectoryHandle,
          folderName: string,
          depth: number
        ) {
          if (depth > 4 || collected.length >= 400) return;
          const iter = (
            handle as unknown as {
              values: () => AsyncIterable<FileSystemHandle>;
            }
          ).values();
          for await (const entry of iter) {
            if (collected.length >= 400) break;
            if (entry.kind === 'file') {
              const fileHandle = entry as FileSystemFileHandle;
              if (isSupportedMediaFile(fileHandle.name, kind)) {
                try {
                  const file = await fileHandle.getFile();
                  collected.push({ file, folder: folderName });
                } catch {
                  // skip unreadable
                }
              }
            } else if (entry.kind === 'directory') {
              await walkHandle(entry as FileSystemDirectoryHandle, entry.name, depth + 1);
            }
          }
        }

        await walkHandle(dirHandle, dirHandle.name, 0);
        setScanning(false);

        if (collected.length === 0) {
          onToast(`No ${kind} files found in ${dirHandle.name}`);
          return;
        }

        const mapped: WindowsMediaFile[] = collected.map(({ file, folder }, idx) => {
          const blobUrl = URL.createObjectURL(file);
          blobUrlsRef.current.push(blobUrl);
          return {
            id: `fsa_${folder}_${file.name}_${file.size}_${idx}`,
            name: stripFileExtension(file.name),
            folder,
            ext: getFileExtension(file.name).toUpperCase(),
            size: file.size,
            modifiedAt: file.lastModified || Date.now(),
            kind,
            streamUrl: blobUrl,
            source: 'local-picker',
          };
        });

        mergeFiles(mapped, true);
        onToast(`Loaded ${mapped.length} files from ${dirHandle.name}`);
        return;
      } catch (err) {
        setScanning(false);
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    folderInputRef.current?.click();
  }, [kind, mergeFiles, onToast]);

  // Pre-load built-in Studio Crystal Audio Tracks / 4K Cinema Demos so neither player ever opens empty,
  // AND silently auto-discover real OS Videos / Music folders in background (ZERO cluttered sidebar!)
  useEffect(() => {
    let cancelled = false;

    if (kind === 'audio') {
      const { tracks, blobUrls } = createDemoAudioTracks();
      blobUrlsRef.current.push(...blobUrls);
      setFiles((prev) => {
        const seen = new Set(prev.map((f) => f.id));
        const fresh = tracks.filter((t) => !seen.has(t.id));
        return fresh.length > 0 ? [...prev, ...fresh] : prev;
      });
      setActiveId((cur) => cur ?? tracks[0]?.id ?? null);
      setDuration(tracks[0]?.durationSec ?? 12);
    } else {
      const { clips, blobUrls } = createDemoVideoClips();
      blobUrlsRef.current.push(...blobUrls);
      setFiles((prev) => {
        const seen = new Set(prev.map((f) => f.id));
        const fresh = clips.filter((c) => !seen.has(c.id));
        return fresh.length > 0 ? [...prev, ...fresh] : prev;
      });
    }

    const nativeWin = getNativeWindowsBridge();
    if (nativeWin) {
      nativeWin
        .scanDefaultMedia(kind)
        .then((res) => {
          if (!cancelled && res.ok && res.items?.length) {
            mergeFiles(res.items, false);
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }

    fetch('/api/local-media/defaults')
      .then((r) => r.json())
      .then(async (data: { folders?: Array<{ path: string; exists: boolean; kind: string }> }) => {
        if (cancelled) return;
        const targets = (data.folders || []).filter(
          (f) => f.exists && (f.kind === 'both' || f.kind === kind)
        );
        for (const t of targets) {
          if (cancelled) break;
          try {
            const res = await fetch('/api/local-media/scan', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ folder: t.path, type: kind }),
            });
            const payload = (await res.json()) as {
              ok?: boolean;
              items?: Array<Omit<WindowsMediaFile, 'source'>>;
            };
            if (!cancelled && res.ok && payload.ok && payload.items?.length) {
              mergeFiles(
                payload.items.map((item) => ({ ...item, source: 'windows-disk' })),
                false
              );
            }
          } catch {
            // Silent background scan
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [kind, mergeFiles]);

  const handleSubtitlePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const vttText = file.name.toLowerCase().endsWith('.srt') ? convertSrtToVtt(raw) : raw;
      const blob = new Blob([vttText], { type: 'text/vtt' });
      const url = URL.createObjectURL(blob);
      blobUrlsRef.current.push(url);
      setSubtitleUrl(url);
      setSubtitleName(file.name);
      onToast(`Subtitle loaded: ${file.name}`);
    } catch {
      onToast('Could not read subtitle file');
    }
  };

  const handleCaptureSnapshot = () => {
    if (activeFile?.demoScene && demoCanvasRef.current) {
      try {
        const dataUrl = demoCanvasRef.current.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `${activeFile.name || 'shwett-frame'}.png`;
        link.click();
        onToast('Video frame snapshot saved!');
        return;
      } catch {
        onToast('Unable to capture frame for this video');
        return;
      }
    }
    const v = videoRef.current;
    if (!v || !v.videoWidth || !v.videoHeight) {
      onToast('Play a video frame first to capture snapshot');
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = v.videoWidth;
      canvas.height = v.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${activeFile?.name || 'shwett-frame'}.png`;
      link.click();
      onToast('Video frame snapshot saved!');
    } catch {
      onToast('Unable to capture frame for this video');
    }
  };

  const formatClock = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    return h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleCycleAbLoop = () => {
    const v = videoRef.current;
    if (!v) return;
    if (abLoop.a === null) {
      setAbLoop({ a: v.currentTime, b: null });
      onToast(`A-B Loop Start set at ${formatClock(v.currentTime)}`);
    } else if (abLoop.b === null) {
      const end = Math.max(abLoop.a + 1, v.currentTime);
      setAbLoop({ a: abLoop.a, b: end });
      onToast(`Looping ${formatClock(abLoop.a)} → ${formatClock(end)}`);
    } else {
      setAbLoop({ a: null, b: null });
      onToast('A-B Loop cleared');
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(FOLDER_META_STORAGE_KEY, JSON.stringify(folderMeta));
    } catch {
      // ignore
    }
  }, [folderMeta]);

  const updateFolderMeta = useCallback((folderKey: string, patch: Partial<FolderCustomMeta>) => {
    setFolderMeta((prev) => ({
      ...prev,
      [folderKey]: { ...(prev[folderKey] || {}), ...patch },
    }));
  }, []);

  const folders = useMemo(() => extractUniqueFolders(files), [files]);
  const folderSummaries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of files) {
      counts.set(f.folder, (counts.get(f.folder) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([folder, count]) => ({
        folder,
        count,
        meta: folderMeta[folder] || {},
      }))
      .filter((entry) => !entry.meta.hidden);
  }, [files, folderMeta]);

  const hiddenFolderCount = useMemo(
    () => Object.values(folderMeta).filter((m) => m.hidden).length,
    [folderMeta]
  );

  const visibleFiles = useMemo(() => {
    const base = filterWindowsMedia(files, folderFilter, searchQuery, sortBy).filter(
      (f) => !folderMeta[f.folder]?.hidden
    );
    if (libraryTab === 'favorites') {
      return base.filter((f) => favoriteIds.has(f.id));
    }
    return base;
  }, [files, folderFilter, searchQuery, sortBy, folderMeta, libraryTab, favoriteIds]);

  const activeFile = useMemo(
    () =>
      visibleFiles.find((f) => f.id === activeId) ||
      files.find((f) => f.id === activeId) ||
      null,
    [visibleFiles, files, activeId]
  );

  const activeIdxInVisible = activeFile
    ? visibleFiles.findIndex((f) => f.id === activeFile.id)
    : -1;

  const stepFile = useCallback(
    (dir: -1 | 1) => {
      if (visibleFiles.length === 0) return;
      if (!isVideo && shuffleOn && visibleFiles.length > 1) {
        const randIdx = Math.floor(Math.random() * visibleFiles.length);
        setActiveId(visibleFiles[randIdx].id);
        return;
      }
      const base = activeIdxInVisible >= 0 ? activeIdxInVisible : 0;
      const nextIdx = (base + dir + visibleFiles.length) % visibleFiles.length;
      setActiveId(visibleFiles[nextIdx].id);
    },
    [visibleFiles, activeIdxInVisible, isVideo, shuffleOn]
  );

  // Apply playback rate & volume
  useEffect(() => {
    const el = isVideo ? videoRef.current : audioRef.current;
    if (!el) return;
    el.playbackRate = playbackSpeed;
    el.volume = muted ? 0 : Math.min(1, volume);
  }, [playbackSpeed, volume, muted, isVideo, activeFile?.id]);

  // Windows Desktop Keyboard Shortcuts (Space, ArrowLeft, ArrowRight, M, F)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const media = isVideo ? videoRef.current : audioRef.current;
      if (!media || !activeFile) return;

      if (e.key === ' ') {
        e.preventDefault();
        if (media.paused) void media.play();
        else media.pause();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        media.currentTime = Math.min(media.duration || 0, media.currentTime + 10);
        showGestureHud('Seek', '+10s');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        media.currentTime = Math.max(0, media.currentTime - 10);
        showGestureHud('Seek', '-10s');
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'f' && isVideo && videoRef.current) {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void videoRef.current.requestFullscreen().catch(() => {});
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isVideo, activeFile, showGestureHud]);

  // Smooth Gesture Controls on Video Stage (Left vertical swipe = Brightness · Right vertical swipe = Volume)
  const handleVideoPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!videoRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientY > rect.bottom - 52) return; // Don't hijack native video scrubber
    const side: 'left' | 'right' = e.clientX - rect.left < rect.width / 2 ? 'left' : 'right';
    swipeStateRef.current = {
      active: true,
      side,
      startY: e.clientY,
      startValue: side === 'left' ? brightness : Math.round(volume * volumeBoost * 100),
      moved: false,
    };
  };

  const handleVideoPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = swipeStateRef.current;
    if (!st || !st.active) return;
    const deltaY = st.startY - e.clientY;
    if (Math.abs(deltaY) < 10 && !st.moved) return;
    st.moved = true;

    if (st.side === 'left') {
      const nextBright = Math.max(40, Math.min(140, Math.round(st.startValue + deltaY * 0.45)));
      setBrightness(nextBright);
      showGestureHud('Brightness', `${nextBright}%`);
    } else {
      ensureWebAudioChain(videoRef.current);
      const nextTotal = Math.max(0, Math.min(200, Math.round(st.startValue + deltaY * 0.6)));
      setMuted(nextTotal === 0);
      if (nextTotal <= 100) {
        setVolume(nextTotal / 100);
        setVolumeBoost(1);
      } else {
        setVolume(1);
        setVolumeBoost(Number((nextTotal / 100).toFixed(2)));
      }
      showGestureHud('Volume', `${nextTotal}%`);
    }
  };

  const handleVideoPointerUp = () => {
    swipeStateRef.current = null;
  };

  const handleVideoDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const v = videoRef.current;
    if (!v) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.35) {
      v.currentTime = Math.max(0, v.currentTime - 10);
      showGestureHud('Rewind', '-10s');
    } else if (relX > 0.65) {
      v.currentTime = Math.min(v.duration || 0, v.currentTime + 10);
      showGestureHud('Forward', '+10s');
    }
  };

  const applyEqPreset = (preset: EqPresetId) => {
    setEqPreset(preset);
    setEqGains([...EQ_PRESETS[preset]]);
    onToast(`Equalizer · ${preset}`);
  };

  return (
    <div
      data-testid={isVideo ? 'windows-video-explorer' : 'windows-music-explorer'}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files?.length) {
          ingestFileList(e.dataTransfer.files, 'Dropped Files');
        }
      }}
      className="relative w-full h-full flex flex-col overflow-hidden text-white select-none transition-[background] duration-500"
      style={{
        background: activeTheme.background,
      }}
    >
      {/* Living Cosmic Starfield & Rainbow Asteroid Trails */}
      <CosmicStarfield
        accent={activeTheme.accent}
        accent2={activeTheme.accentSecondary}
        density="home"
      />

      {/* Luminous 8D Crystal Prism Ambient Bloom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 18% 10%, rgba(255,255,255,0.08) 0%, transparent 45%), radial-gradient(circle at 84% 86%, ${activeTheme.accentGlow} 0%, transparent 55%)`,
        }}
      />

      {/* Hidden native inputs for direct Windows file, folder, and subtitle picking */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={
          isVideo
            ? 'video/*,.mkv,.avi,.mov,.ts,.mp4,.webm'
            : 'audio/*,.mp3,.flac,.wav,.m4a,.aac,.ogg'
        }
        onChange={(e) => {
          if (e.target.files?.length) ingestFileList(e.target.files, 'Selected Files');
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        onChange={(e) => {
          if (e.target.files?.length) ingestFileList(e.target.files, 'Windows Folder');
          e.target.value = '';
        }}
        className="hidden"
      />
      {isVideo && (
        <input
          ref={subInputRef}
          type="file"
          accept=".vtt,.srt"
          onChange={handleSubtitlePick}
          className="hidden"
        />
      )}

      {/* Drag & Drop Crystal Overlay */}
      {isDragOver && (
        <div
          className="absolute inset-0 z-50 backdrop-blur-xl border-2 border-dashed border-white/80 m-4 rounded-[32px] flex flex-col items-center justify-center gap-3 pointer-events-none"
          style={{ background: activeTheme.panelBg }}
        >
          <Upload className="w-12 h-12 text-white animate-bounce" />
          <div className="text-xl font-black drop-shadow">
            Drop Windows {isVideo ? 'Video' : 'Music'} Files Here to Play Instantly
          </div>
        </div>
      )}

      {/* ==================== 360° CRYSTAL ORB TOP HEADER (ZERO STORAGE SIDEBAR!) ==================== */}
      <header
        className="relative z-20 shrink-0 px-4 sm:px-6 py-2.5 border-b border-white/25 flex items-center justify-between gap-3"
        style={{
          background: activeTheme.panelBg,
          backdropFilter: 'blur(24px) saturate(195%)',
          WebkitBackdropFilter: 'blur(24px) saturate(195%)',
        }}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <CrystalOrbButton
            icon={<ChevronLeft className="w-4 h-4" />}
            label="Home"
            size="sm"
            theme={activeTheme}
            accent={accent}
            onClick={onBackHome}
            ariaLabel="Back to Home"
            testId="media-home-orb"
          />

          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-10 h-10 rounded-full flex items-center justify-center border border-white/55 shrink-0 shadow-lg"
              style={{ background: activeTheme.orbActive }}
            >
              {isVideo ? (
                <FileVideo className="w-5 h-5 text-white" />
              ) : (
                <Music className="w-5 h-5 text-white" />
              )}
            </span>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black tracking-tight truncate drop-shadow">
                {isVideo ? 'Video Player+' : 'Music Player+'}
              </h1>
              <div className="text-[11px] font-semibold text-white/80 truncate">
                {scanning
                  ? 'Scanning Windows folder…'
                  : files.length > 0
                  ? `${files.length} local ${kind} file${files.length > 1 ? 's' : ''} ready`
                  : '3D Crystal Native Player · Tap Folder to open directly'}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Direct 360° Round Crystal Orbs (Folder -> Native Windows Picker, Files, Settings) */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <CrystalOrbButton
            icon={<FolderOpen className="w-4 h-4" />}
            label="Folder"
            size="sm"
            active
            theme={activeTheme}
            accent={accent}
            testId="windows-browse-folder-btn"
            ariaLabel="Open Windows Folder"
            onClick={() => void handleBrowseWindowsFolder()}
          />
          <CrystalOrbButton
            icon={<Upload className="w-4 h-4" />}
            label="Files"
            size="sm"
            theme={activeTheme}
            accent={accent}
            testId="windows-open-files-btn"
            ariaLabel="Open Local Files"
            onClick={() => fileInputRef.current?.click()}
          />
          <CrystalOrbButton
            icon={<Settings className="w-4 h-4" />}
            label="Menu"
            size="sm"
            theme={activeTheme}
            accent={accent}
            ariaLabel="Open Crystal Menu & Settings"
            onClick={onOpenSettings}
          />
        </div>
      </header>

      {/* ==================== AUDIO SPLIT-PANE MODE vs VIDEO FULL-STAGE MODE ==================== */}
      {!isVideo ? (
        /* ==================== SPLIT-PANE 3D CRYSTAL MUSIC PLAYER+ (LEFT PLAYER · RIGHT SONG QUEUE) ==================== */
        <div
          data-testid="windows-music-split-stage"
          className="relative z-10 flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden"
        >
          {/* Hidden audio engine always mounted when track active */}
          {activeFile && (
            <audio
              ref={audioRef}
              key={activeFile.id}
              src={activeFile.streamUrl}
              autoPlay={userTriggeredAudioRef.current}
              loop={repeatOne}
              onPlay={() => {
                setIsPlaying(true);
                ensureWebAudioChain(audioRef.current);
              }}
              onPause={() => setIsPlaying(false)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || activeFile.durationSec || 12)}
              onEnded={() => {
                if (!repeatOne) {
                  userTriggeredAudioRef.current = true;
                  stepFile(1);
                }
              }}
            />
          )}

          {/* LEFT PANE: Dedicated Live 3D Crystal Music Player + Spinning Vinyl + 5-Band EQ */}
          <section
            data-testid="windows-music-player-pane"
            className="w-full lg:w-[44%] xl:w-[42%] shrink-0 border-b lg:border-b-0 lg:border-r border-white/20 p-4 sm:p-6 overflow-y-auto crystal-scroll flex flex-col justify-between gap-4"
            style={{
              background:
                'linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(8, 12, 28, 0.08) 100%)',
              backdropFilter: 'blur(20px) saturate(190%)',
              WebkitBackdropFilter: 'blur(20px) saturate(190%)',
            }}
          >
            <div
              className="rounded-[30px] p-5 sm:p-6 border border-white/30 space-y-5 shadow-[0_24px_54px_rgba(0,0,0,0.34),inset_0_1.5px_2px_rgba(255,255,255,0.45)]"
              style={{
                background: 'linear-gradient(155deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 55%, rgba(8,14,34,0.14) 100%)',
                backdropFilter: 'blur(24px) saturate(195%)',
              }}
            >
              {/* Spinning 3D Crystal Vinyl Disc */}
              <div className="flex flex-col items-center text-center gap-4">
                <div
                  className={`relative w-36 h-36 sm:w-44 sm:h-44 rounded-full p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.42)] ${
                    isPlaying ? 'animate-spin' : ''
                  }`}
                  style={{
                    animationDuration: '10s',
                    background: `conic-gradient(from 0deg, #ffffff, ${activeTheme.accent}, #fde68a, ${activeTheme.accentSecondary}, #ffffff)`,
                  }}
                >
                  <div
                    className="w-full h-full rounded-full flex items-center justify-center relative overflow-hidden border border-white/50"
                    style={{
                      background: `radial-gradient(circle at 32% 24%, rgba(255,255,255,0.42) 0%, ${activeTheme.accent}44 48%, rgba(15,23,42,0.72) 100%)`,
                    }}
                  >
                    <Disc3 className="w-16 h-16 sm:w-20 sm:h-20 text-white drop-shadow-[0_4px_14px_rgba(255,255,255,0.5)]" />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[6%] left-[18%] right-[18%] h-[34%] rounded-full"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 100%)',
                      }}
                    />
                  </div>
                </div>

                <div className="min-w-0 w-full">
                  <h2 className="text-lg sm:text-xl font-black tracking-tight text-white truncate drop-shadow">
                    {activeFile ? activeFile.name : 'Crystal Music Deck Ready'}
                  </h2>
                  <div className="text-xs font-semibold text-white/80 truncate mt-1">
                    {activeFile
                      ? `${activeFile.folder} · ${activeFile.ext} · ${formatBytes(activeFile.size)} · EQ: ${eqPreset}`
                      : 'Open a Windows folder or click any song on the right'}
                  </div>
                </div>
              </div>

              {/* Crystal Seek Bar */}
              <div className="flex items-center gap-3 text-xs font-mono font-bold text-white/90">
                <span className="tabular-nums">{formatClock(currentTime)}</span>
                <input
                  type="range"
                  min={0}
                  max={duration || 1}
                  step={0.5}
                  value={currentTime}
                  disabled={!activeFile}
                  onChange={(e) => {
                    const t = Number(e.target.value);
                    if (audioRef.current) audioRef.current.currentTime = t;
                    setCurrentTime(t);
                  }}
                  aria-label="Track progress"
                  className="flex-1 accent-amber-300 cursor-pointer disabled:opacity-40"
                />
                <span className="tabular-nums">{formatClock(duration)}</span>
              </div>

              {/* 360° Round Crystal Transport Orbs */}
              <div className="flex flex-wrap items-center justify-center gap-3">
                <CrystalOrbButton
                  icon={<Shuffle className="w-4 h-4" />}
                  label="Shuffle"
                  size="sm"
                  active={shuffleOn}
                  theme={activeTheme}
                  onClick={() => setShuffleOn((s) => !s)}
                  ariaLabel="Toggle shuffle"
                />
                <CrystalOrbButton
                  icon={<SkipBack className="w-4 h-4" />}
                  label="Prev"
                  size="sm"
                  theme={activeTheme}
                  onClick={() => {
                    userTriggeredAudioRef.current = true;
                    stepFile(-1);
                  }}
                  ariaLabel="Previous track"
                />
                <CrystalOrbButton
                  icon={
                    isPlaying ? (
                      <Pause className="w-5 h-5 fill-current" />
                    ) : (
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    )
                  }
                  label={isPlaying ? 'Pause' : 'Play'}
                  size="lg"
                  active
                  theme={activeTheme}
                  onClick={() => {
                    userTriggeredAudioRef.current = true;
                    if (!activeFile) {
                      if (visibleFiles.length > 0) setActiveId(visibleFiles[0].id);
                      else void handleBrowseWindowsFolder();
                      return;
                    }
                    const a = audioRef.current;
                    if (!a) return;
                    if (a.paused) void a.play();
                    else a.pause();
                  }}
                  ariaLabel={isPlaying ? 'Pause music' : 'Play music'}
                />
                <CrystalOrbButton
                  icon={<SkipForward className="w-4 h-4" />}
                  label="Next"
                  size="sm"
                  theme={activeTheme}
                  onClick={() => {
                    userTriggeredAudioRef.current = true;
                    stepFile(1);
                  }}
                  ariaLabel="Next track"
                />
                <CrystalOrbButton
                  icon={<Repeat className="w-4 h-4" />}
                  label="Repeat"
                  size="sm"
                  active={repeatOne}
                  theme={activeTheme}
                  onClick={() => setRepeatOne((r) => !r)}
                  ariaLabel="Toggle repeat"
                />
                <CrystalOrbButton
                  icon={
                    muted || volume === 0 ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )
                  }
                  label={`${Math.round((muted ? 0 : volume) * 100)}%`}
                  size="sm"
                  theme={activeTheme}
                  onClick={() => setMuted((m) => !m)}
                  ariaLabel="Toggle mute"
                />
              </div>

              {/* 5-Band Web Audio Equalizer Panel */}
              <div className="pt-3 border-t border-white/20 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-widest text-white/85 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-amber-200" />
                    <span>5-Band Crystal EQ · {eqPreset}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setEqOpen((o) => !o)}
                    className="text-[11px] font-extrabold text-amber-200 hover:text-white cursor-pointer"
                  >
                    {eqOpen ? 'Hide' : 'Show'}
                  </button>
                </div>

                {eqOpen && (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(Object.keys(EQ_PRESETS) as EqPresetId[]).map((preset) => (
                        <CrystalHexGem
                          key={preset}
                          label={preset}
                          active={eqPreset === preset}
                          theme={activeTheme}
                          onClick={() => applyEqPreset(preset)}
                        />
                      ))}
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {EQ_LABELS.map((bandLabel, idx) => (
                        <div
                          key={bandLabel}
                          className="rounded-2xl p-2 bg-white/12 border border-white/25 flex flex-col items-center gap-1"
                        >
                          <span className="text-[10px] font-black text-amber-200 tabular-nums">
                            {eqGains[idx] > 0 ? `+${eqGains[idx]}dB` : `${eqGains[idx]}dB`}
                          </span>
                          <input
                            type="range"
                            min={-10}
                            max={12}
                            step={1}
                            value={eqGains[idx]}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setEqGains((prev) => {
                                const next = [...prev] as [number, number, number, number, number];
                                next[idx] = val;
                                return next;
                              });
                            }}
                            aria-label={`${bandLabel} equalizer band`}
                            className="w-full accent-amber-300 cursor-pointer"
                          />
                          <span className="text-[9.5px] font-bold text-white/80">{bandLabel}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* RIGHT PANE: Scrollable Songs Queue & Folder Library */}
          <section
            data-testid="windows-music-queue-pane"
            className="flex-1 min-w-0 flex flex-col overflow-hidden"
          >
            {/* Search + Folder Filter + Sort Bar */}
            <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-white/20 flex flex-wrap items-center justify-between gap-3 bg-white/8 backdrop-blur-lg">
              <div className="relative flex-1 min-w-[180px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-white/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${visibleFiles.length} songs…`}
                  className="w-full h-9 pl-9 pr-8 rounded-full bg-white/14 border border-white/30 text-xs font-bold text-white placeholder:text-white/65 focus:outline-none focus:border-white"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/75 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <WindowsMouseScrollRow innerClassName="flex items-center gap-1.5 py-0.5">
                  {(['recent', 'name', 'size'] as const).map((s) => (
                    <CrystalHexGem
                      key={s}
                      label={s === 'recent' ? 'Recent' : s === 'name' ? 'Name' : 'Size'}
                      active={sortBy === s}
                      theme={activeTheme}
                      onClick={() => setSortBy(s)}
                    />
                  ))}
                </WindowsMouseScrollRow>
              </div>
            </div>

            {/* Loaded Folders Filter Row (only when multiple folders loaded) */}
            {folders.length > 1 && (
              <div className="shrink-0 px-4 sm:px-5 py-2 border-b border-white/15 bg-white/5">
                <WindowsMouseScrollRow innerClassName="flex items-center gap-2">
                  {folders.map((folder) => (
                    <CrystalHexGem
                      key={folder}
                      label={folder}
                      active={folderFilter === folder}
                      theme={activeTheme}
                      onClick={() => setFolderFilter(folder)}
                    />
                  ))}
                </WindowsMouseScrollRow>
              </div>
            )}

            {/* Scrollable Track List */}
            <div className="flex-1 min-h-0 overflow-y-auto crystal-scroll p-4 sm:p-5">
              {visibleFiles.length === 0 ? (
                <div
                  data-testid="windows-media-empty-state"
                  className="h-full flex flex-col items-center justify-center text-center gap-5 py-10"
                >
                  <div
                    className="w-16 h-16 rounded-full p-1 shadow-xl"
                    style={{
                      background: `conic-gradient(from 215deg, #FFFFFF, ${activeTheme.accent}, #FDE68A, ${activeTheme.accentSecondary}, #FFFFFF)`,
                    }}
                  >
                    <div
                      className="w-full h-full rounded-full flex items-center justify-center"
                      style={{ background: activeTheme.orbActive }}
                    >
                      <FileAudio className="w-8 h-8 text-white" />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-white drop-shadow">
                      {files.length === 0
                        ? 'Your Windows Music Queue is Ready'
                        : `No songs matched "${searchQuery}"`}
                    </h3>
                    <p className="text-xs sm:text-sm font-medium text-white/80 mt-1 max-w-md">
                      Tap Folder to open any Windows Music folder directly, or drop MP3, FLAC, WAV, M4A, AAC files right here.
                    </p>
                  </div>
                  <div className="flex items-center gap-5">
                    <CrystalOrbButton
                      icon={<FolderOpen className="w-5 h-5" />}
                      label="Pick Folder"
                      size="lg"
                      active
                      theme={activeTheme}
                      accent={accent}
                      onClick={() => void handleBrowseWindowsFolder()}
                      ariaLabel="Pick Windows Music Folder"
                    />
                    <CrystalOrbButton
                      icon={<Upload className="w-5 h-5" />}
                      label="Open Files"
                      size="lg"
                      theme={activeTheme}
                      accent={accent}
                      onClick={() => fileInputRef.current?.click()}
                      ariaLabel="Open Windows Audio Files"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleFiles.map((f, idx) => {
                    const active = activeFile?.id === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          userTriggeredAudioRef.current = true;
                          setActiveId(f.id);
                          if (activeFile?.id === f.id && audioRef.current) {
                            if (audioRef.current.paused) void audioRef.current.play();
                            else audioRef.current.pause();
                          }
                        }}
                        style={{
                          background: active
                            ? 'linear-gradient(135deg, rgba(255,255,255,0.20) 0%, rgba(56,189,248,0.16) 100%)'
                            : 'rgba(255,255,255,0.06)',
                          backdropFilter: 'blur(18px)',
                        }}
                        className={`w-full px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-left cursor-pointer transition ${
                          active
                            ? 'border-white/85 shadow-lg'
                            : 'border-white/20 hover:border-white/55 hover:bg-white/12'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <span className="text-[11px] font-mono font-bold text-white/70 w-6 text-right shrink-0">
                            {idx + 1}
                          </span>
                          <span className="w-9 h-9 rounded-full bg-white/18 border border-white/35 flex items-center justify-center shrink-0">
                            {active && isPlaying ? (
                              <Pause className="w-4 h-4 text-white" />
                            ) : (
                              <FileAudio className="w-4 h-4 text-white" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs sm:text-sm font-black text-white truncate">
                              {f.name}
                            </div>
                            <div className="text-[10.5px] font-semibold text-white/75 truncate">
                              {f.folder}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0 text-[11px] font-mono text-white/85">
                          <span className="px-2 py-0.5 rounded-lg bg-white/18 border border-white/30 font-black">
                            {f.ext}
                          </span>
                          <span className="w-16 text-right">{formatBytes(f.size)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      ) : (
        /* ==================== FULL-WIDTH 3D CRYSTAL VIDEO PLAYER+ (ZERO STORAGE SIDEBAR!) ==================== */
        <div className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="shrink-0 p-3.5 sm:p-5 border-b border-white/20">
            {activeFile ? (
              <div className="space-y-3">
                {/* Gesture-Enabled Cinema Stage: Left swipe = Brightness · Right swipe = Volume · Double-click = ±10s */}
                <div
                  onPointerDown={handleVideoPointerDown}
                  onPointerMove={handleVideoPointerMove}
                  onPointerUp={handleVideoPointerUp}
                  onPointerCancel={handleVideoPointerUp}
                  onDoubleClick={handleVideoDoubleClick}
                  className="relative w-full h-[38vh] sm:h-[48vh] lg:h-[52vh] rounded-[28px] overflow-hidden bg-slate-950/85 border-2 border-white/45 shadow-[0_24px_56px_rgba(15,23,42,0.5)]"
                >
                  {activeFile.demoScene ? (
                    <DemoCinemaCanvas
                      key={activeFile.id}
                      scene={activeFile.demoScene}
                      title={activeFile.name}
                      audioUrl={activeFile.audioTrackUrl}
                      durationSec={activeFile.durationSec || 14}
                      brightness={brightness}
                      aspectMode={aspectMode}
                      playbackSpeed={playbackSpeed}
                      volume={volume}
                      muted={muted}
                      canvasRef={demoCanvasRef}
                      onPlayingChange={setIsPlaying}
                      onTimeUpdate={setCurrentTime}
                      onEnded={() => stepFile(1)}
                    />
                  ) : (
                    <video
                      ref={videoRef}
                      key={activeFile.id}
                      src={activeFile.streamUrl}
                      controls
                      autoPlay
                      onPlay={() => {
                        setIsPlaying(true);
                        ensureWebAudioChain(videoRef.current);
                      }}
                      onPause={() => setIsPlaying(false)}
                      onTimeUpdate={(e) => {
                        const t = e.currentTarget.currentTime;
                        setCurrentTime(t);
                        if (abLoop.a !== null && abLoop.b !== null && t >= abLoop.b) {
                          e.currentTarget.currentTime = abLoop.a;
                        }
                      }}
                      onEnded={() => stepFile(1)}
                      className="w-full h-full"
                      style={{
                        objectFit: aspectMode,
                        filter: `brightness(${brightness}%)`,
                      }}
                    >
                      {subtitleUrl && (
                        <track
                          kind="subtitles"
                          label={subtitleName || 'Subtitles'}
                          src={subtitleUrl}
                          default
                        />
                      )}
                    </video>
                  )}

                  {gestureHud && (
                    <div
                      className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-5 py-2.5 rounded-full crystal-glass text-white font-black text-sm tracking-wide flex items-center gap-2 shadow-2xl"
                      style={{ borderColor: 'rgba(255,255,255,0.85)' }}
                    >
                      <span className="text-amber-200">{gestureHud.label}</span>
                      <span className="tabular-nums">{gestureHud.value}</span>
                    </div>
                  )}
                </div>

                {/* 360° Round Crystal Orb Video Controls Strip */}
                <div
                  className="rounded-[26px] px-4 py-3 border border-white/35 flex flex-wrap items-center justify-between gap-3"
                  style={{
                    background: activeTheme.panelBg,
                    backdropFilter: 'blur(24px) saturate(195%)',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-black truncate">{activeFile.name}</div>
                    <div className="text-[11px] font-semibold text-white/80 truncate">
                      {activeFile.folder} · {activeFile.ext} · {formatBytes(activeFile.size)}
                      {subtitleName ? ` · CC: ${subtitleName}` : ''}
                      {abLoop.a !== null
                        ? ` · Loop: ${formatClock(abLoop.a)}→${
                            abLoop.b !== null ? formatClock(abLoop.b) : '…'
                          }`
                        : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                    <CrystalOrbButton
                      icon={<SkipBack className="w-4 h-4" />}
                      label="Prev"
                      size="sm"
                      theme={activeTheme}
                      onClick={() => stepFile(-1)}
                      ariaLabel="Previous video"
                    />
                    <CrystalOrbButton
                      icon={<SkipForward className="w-4 h-4" />}
                      label="Next"
                      size="sm"
                      theme={activeTheme}
                      onClick={() => stepFile(1)}
                      ariaLabel="Next video"
                    />
                    <CrystalOrbButton
                      icon={<Gauge className="w-4 h-4" />}
                      label={`${playbackSpeed}x`}
                      size="sm"
                      active={playbackSpeed !== 1}
                      theme={activeTheme}
                      onClick={() => {
                        const idx = SPEED_OPTIONS.indexOf(playbackSpeed);
                        setPlaybackSpeed(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
                      }}
                      ariaLabel="Cycle playback speed"
                    />
                    <CrystalOrbButton
                      icon={<Sun className="w-4 h-4" />}
                      label={`${brightness}%`}
                      size="sm"
                      active={brightness !== 100}
                      theme={activeTheme}
                      onClick={() => {
                        const next = brightness >= 130 ? 70 : brightness + 15;
                        setBrightness(next);
                        showGestureHud('Brightness', `${next}%`);
                      }}
                      ariaLabel="Cycle brightness"
                    />
                    <CrystalOrbButton
                      icon={<Maximize className="w-4 h-4" />}
                      label={
                        aspectMode === 'fill'
                          ? 'Stretch'
                          : aspectMode === 'cover'
                          ? 'Crop'
                          : 'Fit'
                      }
                      size="sm"
                      active={aspectMode === 'fill'}
                      theme={activeTheme}
                      onClick={() =>
                        setAspectMode((m) => {
                          const next = m === 'fill' ? 'contain' : m === 'contain' ? 'cover' : 'fill';
                          onToast(`Video Ratio · ${next === 'fill' ? 'Stretch' : next === 'cover' ? 'Crop' : 'Fit'}`);
                          return next;
                        })
                      }
                      ariaLabel="Cycle aspect ratio"
                    />
                    <CrystalOrbButton
                      icon={<Volume2 className="w-4 h-4" />}
                      label={`${Math.round(volumeBoost * 100)}%`}
                      size="sm"
                      active={volumeBoost > 1}
                      theme={activeTheme}
                      onClick={() => {
                        ensureWebAudioChain(videoRef.current);
                        const idx = BOOST_OPTIONS.indexOf(volumeBoost);
                        const next = BOOST_OPTIONS[(idx + 1) % BOOST_OPTIONS.length];
                        setVolumeBoost(next);
                        onToast(`Audio Boost · ${Math.round(next * 100)}%`);
                      }}
                      ariaLabel="Cycle audio boost"
                    />
                    <CrystalOrbButton
                      icon={<Repeat className="w-4 h-4" />}
                      label="A-B"
                      size="sm"
                      active={abLoop.a !== null}
                      theme={activeTheme}
                      onClick={handleCycleAbLoop}
                      ariaLabel="Set A-B loop"
                    />
                    <CrystalOrbButton
                      icon={<Camera className="w-4 h-4" />}
                      label="Snap"
                      size="sm"
                      theme={activeTheme}
                      onClick={handleCaptureSnapshot}
                      ariaLabel="Capture video snapshot"
                    />
                    <CrystalOrbButton
                      icon={<Subtitles className="w-4 h-4" />}
                      label="Sub"
                      size="sm"
                      active={Boolean(subtitleUrl)}
                      theme={activeTheme}
                      onClick={() => subInputRef.current?.click()}
                      ariaLabel="Load SRT or VTT subtitle"
                    />
                    <CrystalOrbButton
                      icon={<PictureInPicture2 className="w-4 h-4" />}
                      label="PiP"
                      size="sm"
                      theme={activeTheme}
                      onClick={() => {
                        if (videoRef.current && 'requestPictureInPicture' in videoRef.current) {
                          void videoRef.current.requestPictureInPicture().catch(() => {});
                        }
                      }}
                      ariaLabel="Picture in Picture"
                    />
                    <CrystalOrbButton
                      icon={<Maximize2 className="w-4 h-4" />}
                      label="Full"
                      size="sm"
                      active
                      theme={activeTheme}
                      onClick={() => {
                        void videoRef.current?.requestFullscreen().catch(() => {});
                      }}
                      ariaLabel="Fullscreen"
                    />
                  </div>
                </div>
              </div>
            ) : (
              /* Luminous Pure Clear Glass Cinema Launcher Banner */
              <div
                data-testid="windows-media-launcher-banner"
                className="rounded-[28px] p-5 sm:p-6 border border-white/30 flex flex-col sm:flex-row items-center justify-between gap-5 shadow-[0_22px_52px_rgba(0,0,0,0.34),inset_0_1.5px_2px_rgba(255,255,255,0.45)]"
                style={{
                  background: 'linear-gradient(155deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 55%, rgba(8,14,34,0.14) 100%)',
                  backdropFilter: 'blur(24px) saturate(195%)',
                  WebkitBackdropFilter: 'blur(24px) saturate(195%)',
                }}
              >
                <div className="flex items-center gap-4 text-center sm:text-left">
                  <div
                    className="w-16 h-16 rounded-full p-1 shrink-0 shadow-xl"
                    style={{
                      background: `conic-gradient(from 215deg, #FFFFFF, ${activeTheme.accent}, #FDE68A, ${activeTheme.accentSecondary}, #FFFFFF)`,
                    }}
                  >
                    <div
                      className="w-full h-full rounded-full flex items-center justify-center"
                      style={{ background: activeTheme.orbActive }}
                    >
                      <FileVideo className="w-8 h-8 text-white" />
                    </div>
                  </div>
                  <div>
                    <h2 className="text-base sm:text-xl font-black text-white drop-shadow">
                      3D Crystal Windows Video Player+
                    </h2>
                    <p className="text-xs sm:text-sm font-medium text-white/85 mt-1 max-w-xl leading-relaxed">
                      Tap Folder to open any Windows folder directly, or drop MP4, MKV, WebM, MOV, AVI files here. Swipe left/right for brightness & volume, double-click for ±10s, plus 200% audio boost & SRT subtitles.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-5 shrink-0">
                  <CrystalOrbButton
                    icon={<FolderOpen className="w-6 h-6" />}
                    label="Pick Folder"
                    size="lg"
                    active
                    theme={activeTheme}
                    accent={accent}
                    onClick={() => void handleBrowseWindowsFolder()}
                    ariaLabel="Pick Windows Video Folder"
                  />
                  <CrystalOrbButton
                    icon={<Upload className="w-6 h-6" />}
                    label="Open Files"
                    size="lg"
                    theme={activeTheme}
                    accent={accent}
                    onClick={() => fileInputRef.current?.click()}
                    ariaLabel="Open Windows Video Files"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Single-Row Square-Rounded Crystal Tab Bar (Folders · All Videos · Favorites) */}
          <div className="shrink-0 px-4 sm:px-5 pt-2.5 flex flex-wrap items-center justify-between gap-2 bg-white/6">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'folders', label: `Folders (${folderSummaries.length})` },
                  { id: 'all', label: `All Videos (${files.length})` },
                  { id: 'favorites', label: `Favorites (${favoriteIds.size})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLibraryTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                    libraryTab === t.id
                      ? 'bg-white/28 border-white text-white shadow'
                      : 'bg-white/10 border-white/25 text-white/80 hover:bg-white/18'
                  }`}
                >
                  {t.label}
                </button>
              ))}
              {hiddenFolderCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFolderMeta((prev) => {
                      const next: Record<string, FolderCustomMeta> = {};
                      for (const [k, v] of Object.entries(prev)) {
                        next[k] = { ...v, hidden: false };
                      }
                      return next;
                    });
                    onToast(`Restored ${hiddenFolderCount} hidden folder(s)`);
                  }}
                  className="px-2.5 py-1.5 rounded-xl text-[10.5px] font-bold border border-amber-200/50 bg-amber-500/20 text-amber-100 flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3 h-3" />
                  <span>Unhide ({hiddenFolderCount})</span>
                </button>
              )}
            </div>
          </div>

          {/* Search + Sort + Folder Filter Bar */}
          <div className="shrink-0 px-4 sm:px-5 py-2.5 border-b border-white/20 flex flex-wrap items-center justify-between gap-3 bg-white/8 backdrop-blur-lg">
            <div className="relative flex-1 min-w-[180px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-white/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Filter ${visibleFiles.length} videos…`}
                className="w-full h-9 pl-9 pr-8 rounded-full bg-white/14 border border-white/30 text-xs font-bold text-white placeholder:text-white/65 focus:outline-none focus:border-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/75 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              {folders.length > 1 && (
                <WindowsMouseScrollRow innerClassName="flex items-center gap-1.5 py-0.5 max-w-[260px]">
                  {folders.map((folder) => (
                    <CrystalHexGem
                      key={folder}
                      label={folderMeta[folder]?.rename || folder}
                      active={folderFilter === folder}
                      theme={activeTheme}
                      onClick={() => setFolderFilter(folder)}
                    />
                  ))}
                </WindowsMouseScrollRow>
              )}

              <WindowsMouseScrollRow innerClassName="flex items-center gap-2 py-0.5">
                {(['recent', 'name', 'size'] as const).map((s) => (
                  <CrystalHexGem
                    key={s}
                    label={s === 'recent' ? 'Recent' : s === 'name' ? 'Name' : 'Size'}
                    active={sortBy === s}
                    theme={activeTheme}
                    onClick={() => setSortBy(s)}
                  />
                ))}
              </WindowsMouseScrollRow>

              <CrystalOrbButton
                icon={
                  viewMode === 'list' ? (
                    <Grid2x2 className="w-4 h-4" />
                  ) : (
                    <List className="w-4 h-4" />
                  )
                }
                size="sm"
                theme={activeTheme}
                onClick={() => setViewMode((v) => (v === 'list' ? 'grid' : 'list'))}
                ariaLabel={viewMode === 'list' ? 'Switch to Grid View' : 'Switch to List View'}
              />
            </div>
          </div>

          {/* Video Library Grid / List OR macOS-Style Crystal Folder Cards */}
          <div className="flex-1 min-h-0 overflow-y-auto crystal-scroll p-4 sm:p-5">
            {libraryTab === 'folders' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                {folderSummaries.map(({ folder, count, meta }) => {
                  const swatch =
                    FOLDER_COLOR_SWATCHES.find((s) => s.id === meta.colorId) || FOLDER_COLOR_SWATCHES[0];
                  const displayName = meta.rename || folder;
                  return (
                    <div
                      key={folder}
                      className="relative rounded-[24px] border border-white/35 bg-white/10 backdrop-blur-xl p-3.5 flex flex-col gap-3 hover:border-white/75 transition"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setFolderFilter(folder);
                            setLibraryTab('all');
                          }}
                          className="w-14 h-12 rounded-2xl flex items-center justify-center border shadow-lg cursor-pointer"
                          style={{ background: swatch.bg, borderColor: swatch.border }}
                        >
                          <Folder className="w-6 h-6 text-white drop-shadow" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFolderMenuTarget(folder);
                            setRenameDraft(displayName);
                          }}
                          aria-label={`Folder options for ${displayName}`}
                          className="w-8 h-8 rounded-xl bg-white/12 hover:bg-white/25 border border-white/30 flex items-center justify-center text-white cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setFolderFilter(folder);
                          setLibraryTab('all');
                        }}
                        className="text-left min-w-0 cursor-pointer"
                      >
                        <div className="text-xs sm:text-sm font-black text-white truncate">{displayName}</div>
                        <div className="mt-1 inline-flex items-center px-2 py-0.5 rounded-lg bg-white/15 border border-white/25 text-[10px] font-bold text-amber-100">
                          {count} {count === 1 ? 'Video' : 'Videos'}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : visibleFiles.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-white/85 gap-3 py-8">
                <Sparkles className="w-10 h-10 text-amber-200 opacity-85" />
                <div className="text-sm font-black text-white">
                  {files.length === 0
                    ? 'Ready for Your Windows Videos'
                    : libraryTab === 'favorites'
                    ? 'No Favorite Videos Yet'
                    : `No video files matched "${searchQuery}"`}
                </div>
                <div className="text-xs font-medium text-white/80 max-w-md">
                  Click the glowing <strong>Folder</strong> crystal orb above to browse any directory on your Windows PC directly.
                </div>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                {visibleFiles.map((f) => {
                  const active = activeFile?.id === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setActiveId(f.id)}
                      style={{
                        background: active
                          ? 'linear-gradient(135deg, rgba(255,255,255,0.20) 0%, rgba(56,189,248,0.16) 100%)'
                          : 'rgba(255,255,255,0.06)',
                        backdropFilter: 'blur(18px) saturate(185%)',
                      }}
                      className={`p-3 rounded-[24px] border text-left flex flex-col gap-2.5 cursor-pointer transition-all hover:-translate-y-1 ${
                        active
                          ? 'border-white/90 shadow-[0_14px_30px_rgba(0,0,0,0.45)]'
                          : 'border-white/25 hover:border-white/65'
                      }`}
                    >
                      <div className="w-full aspect-video rounded-2xl bg-slate-950/60 border border-white/25 flex items-center justify-center relative overflow-hidden">
                        {f.posterUrl ? (
                          <img
                            src={f.posterUrl}
                            alt={f.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <FileVideo className="w-9 h-9 text-white/90" />
                        )}
                        <span className="absolute inset-0 flex items-center justify-center bg-black/15">
                          <span className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md border border-white/60 flex items-center justify-center shadow-lg">
                            <Play className="w-4 h-4 text-white fill-white ml-0.5" />
                          </span>
                        </span>
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-slate-950/55 backdrop-blur-md text-[9.5px] font-black text-white border border-white/30">
                          {f.ext}
                        </span>
                      </div>
                      <div className="min-w-0 px-0.5">
                        <div className="text-xs font-black text-white truncate">{f.name}</div>
                        <div className="text-[10.5px] font-semibold text-white/75 truncate">
                          {f.folder} · {formatBytes(f.size)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {visibleFiles.map((f, idx) => {
                  const active = activeFile?.id === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setActiveId(f.id)}
                      style={{
                        background: active ? activeTheme.orbActive : 'rgba(255,255,255,0.11)',
                        backdropFilter: 'blur(16px)',
                      }}
                      className={`w-full px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-left cursor-pointer transition ${
                        active
                          ? 'border-white shadow-lg'
                          : 'border-white/20 hover:border-white/60 hover:bg-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="text-[11px] font-mono font-bold text-white/70 w-6 text-right shrink-0">
                          {idx + 1}
                        </span>
                        <span className="w-9 h-9 rounded-full bg-white/18 border border-white/35 flex items-center justify-center shrink-0">
                          {active && isPlaying ? (
                            <Pause className="w-4 h-4 text-white" />
                          ) : (
                            <FileVideo className="w-4 h-4 text-white" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs sm:text-sm font-black text-white truncate">
                            {f.name}
                          </div>
                          <div className="text-[10.5px] font-semibold text-white/75 truncate">
                            {f.folder}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0 text-[11px] font-mono text-white/85">
                        <span className="px-2 py-0.5 rounded-lg bg-white/18 border border-white/30 font-black">
                          {f.ext}
                        </span>
                        <span className="w-16 text-right">{formatBytes(f.size)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== CRYSTAL FOLDER ACTION MENU & COLOR PICKER MODAL ==================== */}
      {folderMenuTarget && (
        <div
          onClick={() => setFolderMenuTarget(null)}
          className="fixed inset-0 z-[210] bg-slate-950/55 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="menu-glass-shell w-full max-w-[400px] rounded-[26px] p-4 text-white space-y-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/20">
              <div className="flex items-center gap-2 min-w-0">
                <Palette className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="text-sm font-black truncate">
                  {folderMeta[folderMenuTarget]?.rename || folderMenuTarget}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFolderMenuTarget(null)}
                className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Folder Color Picker Swatches */}
            <div className="space-y-1.5">
              <div className="text-[10.5px] font-black uppercase text-white/80">Folder Crystal Color</div>
              <div className="grid grid-cols-4 gap-2">
                {FOLDER_COLOR_SWATCHES.map((sw) => {
                  const active = (folderMeta[folderMenuTarget]?.colorId || 'sky') === sw.id;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => {
                        updateFolderMeta(folderMenuTarget, { colorId: sw.id });
                        onToast(`Folder Color · ${sw.label}`);
                      }}
                      className={`h-9 rounded-xl border-2 cursor-pointer transition ${
                        active ? 'border-white scale-105 shadow-lg' : 'border-white/35 opacity-85'
                      }`}
                      style={{ background: sw.bg }}
                      title={sw.label}
                    />
                  );
                })}
              </div>
            </div>

            {/* Rename Folder */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                placeholder="Custom folder name…"
                className="flex-1 h-9 px-3 rounded-xl bg-white/15 border border-white/40 text-xs font-bold text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (renameDraft.trim()) {
                    updateFolderMeta(folderMenuTarget, { rename: renameDraft.trim() });
                    onToast(`Renamed folder to ${renameDraft.trim()}`);
                  }
                }}
                className="h-9 px-3 rounded-xl bg-white/20 hover:bg-white/30 border border-white/50 text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>

            {/* Folder Actions: Play · Hide · Delete */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const first = files.find((f) => f.folder === folderMenuTarget);
                  if (first) setActiveId(first.id);
                  setFolderFilter(folderMenuTarget);
                  setLibraryTab('all');
                  setFolderMenuTarget(null);
                  onToast(`Playing folder · ${folderMeta[folderMenuTarget]?.rename || folderMenuTarget}`);
                }}
                className="h-9 rounded-xl bg-emerald-500/35 border border-emerald-200/60 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Play</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  updateFolderMeta(folderMenuTarget, { hidden: true });
                  if (folderFilter === folderMenuTarget) setFolderFilter('All Folders');
                  setFolderMenuTarget(null);
                  onToast('Folder hidden (tap Unhide to restore)');
                }}
                className="h-9 rounded-xl bg-amber-500/30 border border-amber-200/60 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Hide</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFiles((prev) => prev.filter((f) => f.folder !== folderMenuTarget));
                  if (folderFilter === folderMenuTarget) setFolderFilter('All Folders');
                  setFolderMenuTarget(null);
                  onToast('Removed folder from library list');
                }}
                className="h-9 rounded-xl bg-rose-500/35 border border-rose-200/60 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
