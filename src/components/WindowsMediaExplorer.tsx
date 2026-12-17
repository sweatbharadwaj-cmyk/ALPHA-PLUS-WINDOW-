import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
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
  Home,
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
import { CosmicStarfield } from './CosmicStarfield';
import { CrystalStarGlints } from './CrystalStarGlints';
import { LuxuryMenuCommandIcon } from './BrandMarks';
import { getNativeWindowsBridge } from '../utils/windowsNativeBridge';

interface WindowsMediaExplorerProps {
  kind: 'video' | 'audio';
  accent: string;
  activeTheme?: CrystalTheme500;
  topWidgetsNode?: React.ReactNode;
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
  activeTheme = DEFAULT_CRYSTAL_THEME_500,
  topWidgetsNode,
  onBackHome,
  onOpenSettings,
  onToast,
}) => {
  const isVideo = kind === 'video';
  const [files, setFiles] = useState<WindowsMediaFile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [remuxIds, setRemuxIds] = useState<Set<string>>(() => new Set());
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

  // Unified Corner Menu Drawer (Library, Sort, Search, EQ / Video Controls, Back & Home)
  const [rightMenuOpen, setRightMenuOpen] = useState(false);

  // Playback controls
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const userTriggeredAudioRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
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

  // Gesture HUD for Video Player
  const [gestureHud, setGestureHud] = useState<{ label: string; value: string } | null>(null);
  const gestureHudTimerRef = useRef<number | null>(null);
  const swipeStateRef = useRef<{
    active: boolean;
    side: 'left' | 'right';
    startY: number;
    startValue: number;
    moved: boolean;
  } | null>(null);

  // Music Player Pro Controls (moved cleanly inside Bottom-Right Settings Drawer!)
  const [repeatOne, setRepeatOne] = useState(false);
  const [shuffleOn, setShuffleOn] = useState(false);
  const [eqPreset, setEqPreset] = useState<EqPresetId>('Bass Boost');
  const [eqGains, setEqGains] = useState<[number, number, number, number, number]>(
    EQ_PRESETS['Bass Boost']
  );

  // Web Audio Graph refs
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
      onToast(`Added ${mapped.length} ${kind} file${mapped.length > 1 ? 's' : ''}`);
    },
    [kind, isVideo, mergeFiles, onToast]
  );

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

  useEffect(() => {
    let cancelled = false;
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

    if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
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

  const toggleFavoriteFile = (id: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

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

  useEffect(() => {
    const el = isVideo ? videoRef.current : audioRef.current;
    if (!el) return;
    el.playbackRate = playbackSpeed;
    el.volume = muted ? 0 : Math.min(1, volume);
  }, [playbackSpeed, volume, muted, isVideo, activeFile?.id]);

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

  const handleVideoPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!videoRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientY > rect.bottom - 52) return;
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

  const hasSortOrFilterActive =
    sortBy !== 'recent' || folderFilter !== 'All Folders' || Boolean(searchQuery);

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
      style={{ background: activeTheme.background }}
    >
      {/* Living Cosmic Starfield */}
      <CosmicStarfield
        accent={activeTheme.accent}
        accent2={activeTheme.accentSecondary}
        density="home"
      />

      {/* Luminous Crystal Prism Ambient Bloom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 18% 10%, rgba(255,255,255,0.10) 0%, transparent 45%), radial-gradient(circle at 84% 86%, ${activeTheme.accentGlow} 0%, transparent 55%)`,
        }}
      />

      {topWidgetsNode && <div className="relative z-30 shrink-0">{topWidgetsNode}</div>}

      {/* Hidden native pickers */}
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
        <div className="absolute inset-0 z-50 crystal-glass backdrop-blur-xl border-2 border-dashed border-amber-200/80 m-4 rounded-[32px] flex flex-col items-center justify-center gap-3 pointer-events-none">
          <Upload className="w-12 h-12 text-amber-200 animate-bounce" />
          <div className="text-xl font-black drop-shadow">
            Drop {isVideo ? 'Video' : 'Audio'} Files Here to Play Instantly
          </div>
        </div>
      )}

      {/* ==================== MAIN CRYSTAL STAGE (PURE TRANSLUCENT CRYSTAL — ZERO UGLY BLACK BOXES!) ==================== */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden pt-3 sm:pt-4 px-3 sm:px-6 pb-2">
        {!isVideo ? (
          /* ==================== CRYSTAL AUDIO PLAYER+ (CENTER: OPEN FILE / CRYSTAL VINYL & SONG LIST ONLY!) ==================== */
          <div
            data-testid="windows-music-split-stage"
            className="flex-1 min-h-0 flex flex-col items-center justify-center overflow-hidden gap-4"
          >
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
                onLoadedMetadata={(e) =>
                  setDuration(e.currentTarget.duration || activeFile.durationSec || 12)
                }
                onEnded={() => {
                  if (!repeatOne) {
                    userTriggeredAudioRef.current = true;
                    stepFile(1);
                  }
                }}
              />
            )}

            {visibleFiles.length === 0 ? (
              /* Ultra-Clean Centered Open File Crystal Stage */
              <div
                data-testid="windows-media-empty-state"
                className="crystal-glass rounded-[32px] px-7 py-9 sm:px-12 sm:py-11 max-w-lg w-full flex flex-col items-center text-center gap-5 border border-white/35 shadow-[0_24px_56px_rgba(0,0,0,0.28)]"
              >
                <div
                  className="w-20 h-20 rounded-full p-1 shadow-[0_14px_34px_rgba(0,0,0,0.35)]"
                  style={{
                    background:
                      'conic-gradient(from 215deg, #fffbeb, #fde047, #f59e0b, #fef08a, #fffbeb)',
                  }}
                >
                  <div
                    className="w-full h-full rounded-full flex items-center justify-center"
                    style={{ background: activeTheme.orbActive }}
                  >
                    <Music className="w-9 h-9 text-white drop-shadow" />
                  </div>
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg sm:text-xl font-black text-white drop-shadow">
                    {scanning
                      ? 'Scanning Audio Folder…'
                      : files.length === 0
                      ? 'Crystal Audio Player'
                      : `No songs matched "${searchQuery}"`}
                  </h2>
                  <p className="text-xs sm:text-sm font-semibold text-white/80">
                    Open local MP3, FLAC, WAV, M4A, or AAC audio files directly
                  </p>
                </div>
                <div className="flex items-center gap-4 pt-1">
                  <button
                    type="button"
                    data-testid="audio-center-open-file-btn"
                    onClick={() => fileInputRef.current?.click()}
                    className="menu-coral-pill menu-coral-pill-active h-11 px-6 rounded-full text-xs sm:text-sm font-black text-white flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Open File</span>
                  </button>
                  <button
                    type="button"
                    data-testid="audio-center-open-folder-btn"
                    onClick={() => void handleBrowseWindowsFolder()}
                    className="menu-coral-pill h-11 px-5 rounded-full text-xs sm:text-sm font-black text-white flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <FolderOpen className="w-4 h-4 text-amber-200" />
                    <span>Open Folder</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Clean Crystal Deck + Song List (EQ Presets & 60Hz–14kHz Sliders tucked cleanly in Bottom-Right Menu!) */
              <div className="w-full max-w-5xl flex-1 min-h-0 flex flex-col lg:flex-row gap-4 overflow-hidden">
                {/* Crystal Vinyl Player Card */}
                <div className="crystal-glass rounded-[30px] p-5 sm:p-6 border border-white/30 flex flex-col items-center justify-center text-center gap-4 lg:w-[40%] shrink-0">
                  <div
                    className={`relative w-36 h-36 sm:w-44 sm:h-44 rounded-full p-1.5 shadow-[0_18px_42px_rgba(0,0,0,0.38)] ${
                      isPlaying ? 'animate-spin' : ''
                    }`}
                    style={{
                      animationDuration: '10s',
                      background:
                        'conic-gradient(from 0deg, #fffbeb, #fde047, #f59e0b, #fef08a, #fffbeb)',
                    }}
                  >
                    <div
                      className="w-full h-full rounded-full flex items-center justify-center relative overflow-hidden border border-white/60"
                      style={{
                        background: `radial-gradient(circle at 32% 24%, rgba(255,255,255,0.45) 0%, ${activeTheme.accent}66 55%, rgba(255,255,255,0.12) 100%)`,
                      }}
                    >
                      <Disc3 className="w-16 h-16 sm:w-20 sm:h-20 text-white drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)]" />
                    </div>
                  </div>

                  <div className="min-w-0 w-full">
                    <h2 className="text-base sm:text-lg font-black text-white truncate drop-shadow">
                      {activeFile ? activeFile.name : visibleFiles[0]?.name}
                    </h2>
                    <div className="text-[11px] font-bold text-amber-100/90 truncate mt-0.5">
                      {activeFile
                        ? `${activeFile.folder} · ${activeFile.ext} · ${formatBytes(activeFile.size)}`
                        : `${visibleFiles.length} tracks ready · EQ: ${eqPreset}`}
                    </div>
                  </div>

                  {/* Seek Bar */}
                  <div className="w-full flex items-center gap-2.5 text-[11px] font-mono font-bold text-white/90">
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

                  {/* Clean Crystal Play Controls */}
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        userTriggeredAudioRef.current = true;
                        stepFile(-1);
                      }}
                      aria-label="Previous track"
                      className="crystal-orb w-10 h-10 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90"
                    >
                      <SkipBack className="w-4 h-4 fill-white" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        userTriggeredAudioRef.current = true;
                        if (!activeFile) {
                          if (visibleFiles.length > 0) setActiveId(visibleFiles[0].id);
                          else fileInputRef.current?.click();
                          return;
                        }
                        const a = audioRef.current;
                        if (!a) return;
                        if (a.paused) void a.play();
                        else a.pause();
                      }}
                      aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
                      className="crystal-orb w-13 h-13 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-95 border border-amber-200/75"
                    >
                      {isPlaying ? (
                        <Pause className="w-5 h-5 fill-white" />
                      ) : (
                        <Play className="w-5 h-5 ml-0.5 fill-white" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        userTriggeredAudioRef.current = true;
                        stepFile(1);
                      }}
                      aria-label="Next track"
                      className="crystal-orb w-10 h-10 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90"
                    >
                      <SkipForward className="w-4 h-4 fill-white" />
                    </button>
                  </div>
                </div>

                {/* Clean Crystal Song Queue */}
                <div className="crystal-glass rounded-[30px] p-3.5 sm:p-4 border border-white/30 flex-1 min-h-0 overflow-y-auto crystal-scroll space-y-2">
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
                        className={`w-full px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left cursor-pointer transition ${
                          active
                            ? 'bg-white/22 border-amber-200/90 shadow-lg'
                            : 'bg-white/[0.08] hover:bg-white/[0.16] border-white/20'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <span className="text-[11px] font-mono font-bold text-white/75 w-5 text-right shrink-0">
                            {idx + 1}
                          </span>
                          <span className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center shrink-0">
                            {active && isPlaying ? (
                              <Pause className="w-3.5 h-3.5 text-amber-200" />
                            ) : (
                              <FileAudio className="w-3.5 h-3.5 text-white" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs sm:text-sm font-black text-white truncate">
                              {f.name}
                            </div>
                            <div className="text-[10px] font-semibold text-white/75 truncate">
                              {f.folder}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-[10.5px] font-mono text-white/85">
                          <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/30 font-black">
                            {f.ext}
                          </span>
                          <span className="w-14 text-right">{formatBytes(f.size)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ==================== PURE CRYSTAL VIDEO PLAYER+ (ZERO BLACK BOXES · ALL BUTTONS AT BOTTOM!) ==================== */
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden gap-3">
            {activeFile ? (
              <div className="flex-1 min-h-0 flex flex-col gap-2.5">
                {/* Crystal-Framed Gesture Cinema Stage */}
                <div
                  onPointerDown={handleVideoPointerDown}
                  onPointerMove={handleVideoPointerMove}
                  onPointerUp={handleVideoPointerUp}
                  onPointerCancel={handleVideoPointerUp}
                  onDoubleClick={handleVideoDoubleClick}
                  className="crystal-glass relative flex-1 min-h-[220px] rounded-[28px] overflow-hidden border-2 border-white/45 shadow-[0_24px_56px_rgba(0,0,0,0.34)]"
                >
                  <video
                    ref={videoRef}
                    key={`${activeFile.id}_${remuxIds.has(activeFile.id) ? 'remux' : 'raw'}`}
                    src={
                      remuxIds.has(activeFile.id) && activeFile.path
                        ? `/api/local-media/remux?p=${encodeURIComponent(activeFile.path)}`
                        : activeFile.streamUrl
                    }
                    controls
                    autoPlay
                    onPlay={() => {
                      setIsPlaying(true);
                      ensureWebAudioChain(videoRef.current);
                    }}
                    onPause={() => setIsPlaying(false)}
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      if (
                        v.videoWidth === 0 &&
                        activeFile.path &&
                        !remuxIds.has(activeFile.id)
                      ) {
                        setRemuxIds((prev) => new Set(prev).add(activeFile.id));
                        onToast(`Transcoding ${activeFile.ext || 'video'} stream via FFmpeg…`);
                      }
                    }}
                    onError={() => {
                      if (activeFile.path && !remuxIds.has(activeFile.id)) {
                        setRemuxIds((prev) => new Set(prev).add(activeFile.id));
                        onToast(`Converting ${activeFile.ext || 'video'} codec via FFmpeg…`);
                      } else {
                        onToast('Video codec unsupported by browser — open from local folder to FFmpeg-remux');
                      }
                    }}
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

                  {/* Close Player to Return to Library */}
                  <button
                    type="button"
                    onClick={() => setActiveId(null)}
                    aria-label="Close video playback"
                    className="crystal-orb absolute top-3 right-3 z-20 w-9 h-9 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  {gestureHud && (
                    <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-5 py-2.5 rounded-full crystal-glass text-white font-black text-sm tracking-wide flex items-center gap-2 shadow-2xl border border-white/80">
                      <span className="text-amber-200">{gestureHud.label}</span>
                      <span className="tabular-nums">{gestureHud.value}</span>
                    </div>
                  )}
                </div>

                {/* Compact Translucent Crystal Now-Playing Info Strip */}
                <div className="crystal-glass rounded-full px-3 sm:px-4 py-2 border border-white/30 flex items-center justify-between gap-2 shrink-0 overflow-x-auto no-scrollbar">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-black text-white truncate">
                      {activeFile.name}
                    </div>
                    <div className="text-[10.5px] font-semibold text-white/80 truncate">
                      {activeFile.folder} · {activeFile.ext} · {formatBytes(activeFile.size)}
                      {remuxIds.has(activeFile.id) ? ' · FFmpeg HD' : ''}
                      {subtitleName ? ` · CC: ${subtitleName}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) {
                          videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
                          showGestureHud('Seek', '-10s');
                        }
                      }}
                      aria-label="Rewind 10 seconds"
                      className="menu-blue-pill h-7 px-2.5 rounded-full text-[10px] font-black text-cyan-100 cursor-pointer"
                    >
                      -10s
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) {
                          videoRef.current.currentTime = Math.min(
                            videoRef.current.duration || videoRef.current.currentTime + 10,
                            videoRef.current.currentTime + 10
                          );
                          showGestureHud('Seek', '+10s');
                        }
                      }}
                      aria-label="Forward 10 seconds"
                      className="menu-blue-pill h-7 px-2.5 rounded-full text-[10px] font-black text-cyan-100 cursor-pointer"
                    >
                      +10s
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const idx = SPEED_OPTIONS.indexOf(playbackSpeed);
                        const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
                        setPlaybackSpeed(next);
                        showGestureHud('Speed', `${next}x`);
                      }}
                      aria-label="Cycle playback speed"
                      className="menu-teal-pill h-7 px-2.5 rounded-full text-[10px] font-black text-emerald-100 cursor-pointer"
                    >
                      {playbackSpeed}x
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setAspectMode((m) => (m === 'fill' ? 'contain' : m === 'contain' ? 'cover' : 'fill'))
                      }
                      aria-label="Cycle aspect mode"
                      className="menu-coral-pill h-7 px-2.5 rounded-full text-[10px] font-black text-amber-100 cursor-pointer"
                    >
                      {aspectMode === 'fill' ? 'Stretch' : aspectMode === 'cover' ? 'Crop' : 'Fit'}
                    </button>
                    <button
                      type="button"
                      onClick={() => stepFile(-1)}
                      aria-label="Previous video"
                      className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepFile(1)}
                      aria-label="Next video"
                      className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavoriteFile(activeFile.id)}
                      aria-label="Toggle favorite video"
                      className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer"
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${
                          favoriteIds.has(activeFile.id) ? 'fill-rose-400 text-rose-400' : ''
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => void videoRef.current?.requestFullscreen().catch(() => {})}
                      aria-label="Fullscreen"
                      className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center text-amber-200 cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ) : libraryTab === 'folders' ? (
              <div className="flex-1 min-h-0 overflow-y-auto crystal-scroll py-2">
                {folderSummaries.length === 0 ? (
                  <div className="h-full flex items-center justify-center">
                    <div className="crystal-glass rounded-[30px] p-8 max-w-md text-center space-y-4 border border-white/30">
                      <FolderOpen className="w-11 h-11 text-amber-200 mx-auto" />
                      <div className="text-base font-black text-white">No Video Folders Opened Yet</div>
                      <p className="text-xs font-semibold text-white/80">
                        Use the bottom Open Folder or Open File crystal buttons to load local videos.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                    {folderSummaries.map(({ folder, count, meta }) => {
                      const swatch =
                        FOLDER_COLOR_SWATCHES.find((s) => s.id === meta.colorId) ||
                        FOLDER_COLOR_SWATCHES[0];
                      const displayName = meta.rename || folder;
                      return (
                        <div
                          key={folder}
                          className="crystal-glass relative rounded-[26px] border border-white/35 p-4 flex flex-col gap-3 hover:border-amber-200/80 transition"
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
                              className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer"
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
                            <div className="text-xs sm:text-sm font-black text-white truncate">
                              {displayName}
                            </div>
                            <div className="mt-1 inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10px] font-bold text-amber-100">
                              {count} {count === 1 ? 'Video' : 'Videos'}
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : visibleFiles.length === 0 ? (
              /* Pure Crystal Video Launcher (ZERO black boxes!) */
              <div className="flex-1 min-h-0 flex items-center justify-center">
                <div
                  data-testid="windows-media-launcher-banner"
                  className="crystal-glass rounded-[32px] px-7 py-9 sm:px-12 sm:py-11 max-w-lg w-full flex flex-col items-center text-center gap-5 border border-white/35 shadow-[0_24px_56px_rgba(0,0,0,0.28)]"
                >
                  <div
                    className="w-20 h-20 rounded-full p-1 shadow-[0_14px_34px_rgba(0,0,0,0.35)]"
                    style={{
                      background:
                        'conic-gradient(from 215deg, #fffbeb, #fde047, #f59e0b, #fef08a, #fffbeb)',
                    }}
                  >
                    <div
                      className="w-full h-full rounded-full flex items-center justify-center"
                      style={{ background: activeTheme.orbActive }}
                    >
                      <FileVideo className="w-9 h-9 text-white drop-shadow" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-lg sm:text-xl font-black text-white drop-shadow">
                      {scanning
                        ? 'Scanning Windows Videos…'
                        : files.length === 0
                        ? 'Crystal Video Player'
                        : libraryTab === 'favorites'
                        ? 'No Favorite Videos Yet'
                        : `No videos matched "${searchQuery}"`}
                    </h2>
                    <p className="text-xs sm:text-sm font-semibold text-white/80">
                      Open MP4, MKV, WebM, MOV, AVI files or folders directly
                    </p>
                  </div>
                  <div className="flex items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="menu-coral-pill menu-coral-pill-active h-11 px-6 rounded-full text-xs sm:text-sm font-black text-white flex items-center gap-2 cursor-pointer active:scale-95"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Open File</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleBrowseWindowsFolder()}
                      className="menu-coral-pill h-11 px-5 rounded-full text-xs sm:text-sm font-black text-white flex items-center gap-2 cursor-pointer active:scale-95"
                    >
                      <FolderOpen className="w-4 h-4 text-amber-200" />
                      <span>Open Folder</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="flex-1 min-h-0 overflow-y-auto crystal-scroll py-2">
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                  {visibleFiles.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setActiveId(f.id)}
                      className="crystal-glass p-3 rounded-[26px] border border-white/35 hover:border-amber-200/90 text-left flex flex-col gap-2.5 cursor-pointer transition-all hover:-translate-y-1"
                    >
                      <div
                        className="w-full aspect-video rounded-2xl border border-white/30 flex items-center justify-center relative overflow-hidden"
                        style={{
                          background: `linear-gradient(145deg, rgba(255,255,255,0.18) 0%, ${activeTheme.accent}44 100%)`,
                        }}
                      >
                        {f.posterUrl ? (
                          <img src={f.posterUrl} alt={f.name} className="w-full h-full object-cover" />
                        ) : (
                          <FileVideo className="w-9 h-9 text-white/95 drop-shadow" />
                        )}
                        <span className="absolute inset-0 flex items-center justify-center">
                          <span className="crystal-orb w-10 h-10 rounded-full flex items-center justify-center">
                            <Play className="w-4 h-4 text-white fill-white ml-0.5" />
                          </span>
                        </span>
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-[9.5px] font-black text-white border border-white/40">
                          {f.ext}
                        </span>
                      </div>
                      <div className="min-w-0 px-0.5">
                        <div className="text-xs font-black text-white truncate">{f.name}</div>
                        <div className="text-[10px] font-semibold text-white/75 truncate">
                          {f.folder} · {formatBytes(f.size)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto crystal-scroll py-2 space-y-2">
                {visibleFiles.map((f, idx) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setActiveId(f.id)}
                    className="crystal-glass w-full px-4 py-3 rounded-2xl border border-white/30 hover:border-amber-200/85 flex items-center justify-between gap-3 text-left cursor-pointer transition"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="text-[11px] font-mono font-bold text-white/75 w-6 text-right shrink-0">
                        {idx + 1}
                      </span>
                      <span className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center shrink-0">
                        <FileVideo className="w-4 h-4 text-white" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-black text-white truncate">{f.name}</div>
                        <div className="text-[10.5px] font-semibold text-white/75 truncate">
                          {f.folder}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 text-[11px] font-mono text-white/85">
                      <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/30 font-black">
                        {f.ext}
                      </span>
                      <span className="w-16 text-right">{formatBytes(f.size)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ==================== RESTORED BOTTOM EXPLORER DOCK + MENU ORB ==================== */}
      <footer
        data-testid="windows-media-footer"
        style={{
          paddingLeft: 'calc(env(safe-area-inset-left, 0px) + 12px)',
          paddingRight: 'calc(env(safe-area-inset-right, 0px) + 14px)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)',
        }}
        className="relative z-30 shrink-0 pt-1.5 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={onBackHome}
            aria-label="Back to Home"
            title="Back to Home"
            className="crystal-orb h-10 px-3 rounded-full flex items-center gap-1.5 text-xs font-black text-white cursor-pointer active:scale-95 shrink-0"
          >
            <Home className="w-3.5 h-3.5 text-amber-200" />
            <span className="hidden sm:inline">Home</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label={isVideo ? 'Open Video File' : 'Open Audio File'}
            className="menu-coral-pill h-10 px-3.5 rounded-full flex items-center gap-1.5 text-xs font-black text-white cursor-pointer active:scale-95 shrink-0"
          >
            <Upload className="w-3.5 h-3.5 relative z-10" />
            <span className="relative z-10">Open File</span>
          </button>
          <button
            type="button"
            onClick={() => void handleBrowseWindowsFolder()}
            aria-label="Open Windows Folder"
            className="menu-blue-pill h-10 px-3.5 rounded-full flex items-center gap-1.5 text-xs font-black text-white cursor-pointer active:scale-95 shrink-0"
          >
            <FolderOpen className="w-3.5 h-3.5 relative z-10 text-amber-200" />
            <span className="relative z-10 hidden sm:inline">Open Folder</span>
          </button>
          {files.length > 0 && (
            <button
              type="button"
              onClick={() => setLibraryTab((t) => (t === 'folders' ? 'all' : 'folders'))}
              className={`menu-teal-pill h-10 px-3.5 rounded-full flex items-center gap-1.5 text-xs font-black text-white cursor-pointer active:scale-95 shrink-0 ${
                libraryTab === 'folders' ? 'ring-1 ring-amber-200' : ''
              }`}
            >
              <Folder className="w-3.5 h-3.5 relative z-10 text-emerald-200" />
              <span className="relative z-10">
                {libraryTab === 'folders' ? 'All Files' : 'Folders'}
              </span>
            </button>
          )}
        </div>

        <button
          type="button"
          data-testid="media-right-menu-orb"
          onClick={() => setRightMenuOpen(true)}
          aria-label="Open Player Menu"
          title="Library, EQ, Sort & Controls"
          className="crystal-orb relative w-12 h-12 sm:w-14 sm:h-14 rounded-full flex flex-col items-center justify-center gap-0.5 text-white cursor-pointer active:scale-95 transition-transform hover:scale-105 shrink-0"
        >
          <CrystalStarGlints variant="mini" accent="#ffffff" accent2="#fde68a" />
          <LuxuryMenuCommandIcon size={19} />
          <span className="text-[9px] font-extrabold tracking-wide leading-none text-white">
            Menu
          </span>
          {hasSortOrFilterActive && (
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-amber-300 border border-white shadow-[0_0_8px_rgba(255,255,255,0.95)]"
            />
          )}
        </button>
      </footer>

      {/* ==================== UNIFIED PLAYER MENU DRAWER (RIGHT-ALIGNED) ==================== */}
      {rightMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Player Menu and Settings"
          data-testid="media-right-menu-drawer"
          className="fixed inset-0 z-[80] flex justify-end bg-black/50 backdrop-blur-sm"
          onClick={() => setRightMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="menu-glass-shell crystal-scroll h-full w-full max-w-[360px] p-4 flex flex-col gap-4 overflow-y-auto overscroll-contain text-white"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-2.5 border-b border-white/15 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center">
                  <LuxuryMenuCommandIcon size={18} />
                </span>
                <div>
                  <div className="text-sm font-black">
                    {isVideo ? 'Video Player Menu' : 'Audio Player Menu'}
                  </div>
                  <div className="text-[10.5px] font-semibold text-white/75">
                    {files.length} local {kind} file{files.length === 1 ? '' : 's'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRightMenuOpen(false)}
                aria-label="Close player menu"
                className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search & Library Controls */}
            <div className="crystal-glass rounded-2xl p-3 space-y-2.5">
              <div className="crystal-3d-input rounded-full flex items-center gap-2 h-9 px-3.5">
                <Search className="w-3.5 h-3.5 text-amber-200 relative z-10 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${isVideo ? 'videos' : 'songs'}…`}
                  className="relative z-10 flex-1 min-w-0 bg-transparent text-xs font-bold text-white placeholder:text-white/70 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="relative z-10 text-white/80 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {isVideo && (
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    data-testid="video-dock-folders"
                    onClick={() => {
                      setActiveId(null);
                      setLibraryTab('folders');
                      setRightMenuOpen(false);
                    }}
                    className={`h-9 rounded-full text-xs font-black flex items-center justify-center gap-1 cursor-pointer ${
                      libraryTab === 'folders' && !activeFile
                        ? 'menu-coral-pill menu-coral-pill-active text-white'
                        : 'menu-blue-pill text-white/95'
                    }`}
                  >
                    <Folder className="w-3.5 h-3.5 text-sky-200" />
                    <span>Folders</span>
                  </button>
                  <button
                    type="button"
                    data-testid="video-dock-all"
                    onClick={() => {
                      setActiveId(null);
                      setLibraryTab('all');
                      setRightMenuOpen(false);
                    }}
                    className={`h-9 rounded-full text-xs font-black flex items-center justify-center gap-1 cursor-pointer ${
                      libraryTab === 'all' && !activeFile
                        ? 'menu-coral-pill menu-coral-pill-active text-white'
                        : 'menu-blue-pill text-white/95'
                    }`}
                  >
                    <FileVideo className="w-3.5 h-3.5 text-amber-200" />
                    <span>Videos</span>
                  </button>
                  <button
                    type="button"
                    data-testid="video-dock-fav"
                    onClick={() => {
                      setActiveId(null);
                      setLibraryTab('favorites');
                      setRightMenuOpen(false);
                    }}
                    className={`h-9 rounded-full text-xs font-black flex items-center justify-center gap-1 cursor-pointer ${
                      libraryTab === 'favorites' && !activeFile
                        ? 'menu-coral-pill menu-coral-pill-active text-white'
                        : 'menu-blue-pill text-white/95'
                    }`}
                  >
                    <Heart className="w-3.5 h-3.5 text-rose-300" />
                    <span>Fav</span>
                  </button>
                </div>
              )}

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[10.5px] font-extrabold text-amber-200 uppercase tracking-wider">
                  <ArrowUpDown className="w-3 h-3" />
                  <span>Sort Order</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['recent', 'name', 'size'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSortBy(s)}
                      className={`h-8 rounded-full text-xs font-black cursor-pointer ${
                        sortBy === s
                          ? 'menu-coral-pill menu-coral-pill-active text-white'
                          : 'menu-teal-pill text-white/90'
                      }`}
                    >
                      {s === 'recent' ? 'Recent' : s === 'name' ? 'Name' : 'Size'}
                    </button>
                  ))}
                </div>
              </div>

              {isVideo && (
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`h-8 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      viewMode === 'grid'
                        ? 'menu-coral-pill menu-coral-pill-active text-white'
                        : 'menu-blue-pill text-white/90'
                    }`}
                  >
                    <Grid2x2 className="w-3.5 h-3.5 text-cyan-200" />
                    <span>Grid</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`h-8 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      viewMode === 'list'
                        ? 'menu-coral-pill menu-coral-pill-active text-white'
                        : 'menu-blue-pill text-white/90'
                    }`}
                  >
                    <List className="w-3.5 h-3.5 text-amber-200" />
                    <span>List</span>
                  </button>
                </div>
              )}

              {folders.length > 1 && (
                <div className="space-y-1 pt-0.5">
                  <div className="text-[10.5px] font-extrabold text-cyan-200 uppercase tracking-wider">
                    Folders
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto crystal-scroll">
                    {folders.map((folder) => (
                      <button
                        key={folder}
                        type="button"
                        onClick={() => {
                          setFolderFilter(folder);
                          setRightMenuOpen(false);
                        }}
                        className={`h-7 px-3 rounded-full text-[11px] font-black cursor-pointer ${
                          folderFilter === folder
                            ? 'menu-coral-pill menu-coral-pill-active text-white'
                            : 'menu-blue-pill text-white/90'
                        }`}
                      >
                        {folderMeta[folder]?.rename || folder}
                      </button>
                    ))}
                  </div>
                </div>
              )}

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
                  className="menu-teal-pill w-full h-8 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-emerald-200" />
                  <span>Unhide Folders ({hiddenFolderCount})</span>
                </button>
              )}
            </div>

            {!isVideo ? (
              /* AUDIO SETTINGS: Flat, Bass Boost, Cinema 3D, Vocal, Party + 60Hz, 230Hz, 910Hz, 3.6kHz, 14kHz + Shuffle/Repeat/Volume */
              <>
                <div className="crystal-glass rounded-2xl p-3.5 space-y-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-200 uppercase tracking-wider">
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Equalizer Presets · {eqPreset}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(EQ_PRESETS) as EqPresetId[]).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => applyEqPreset(preset)}
                        className={`menu-coral-pill h-8 px-3 rounded-full text-[11px] font-black cursor-pointer ${
                          eqPreset === preset ? 'menu-coral-pill-active text-white' : 'text-white/90'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  {/* 5-Band Frequency Sliders (60Hz · 230Hz · 910Hz · 3.6kHz · 14kHz) */}
                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    {EQ_LABELS.map((bandLabel, idx) => (
                      <div
                        key={bandLabel}
                        className="rounded-2xl p-2 bg-white/10 border border-white/20 flex flex-col items-center gap-1.5"
                      >
                        <span className="text-[9.5px] font-black text-amber-200 tabular-nums">
                          {eqGains[idx] > 0 ? `+${eqGains[idx]}` : eqGains[idx]}dB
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
                        <span className="text-[9px] font-extrabold text-white/85">{bandLabel}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Audio Modes & Volume */}
                <div className="crystal-glass rounded-2xl p-3.5 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setShuffleOn((s) => !s)}
                      className={`menu-coral-pill h-9 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                        shuffleOn ? 'menu-coral-pill-active text-white' : 'text-white/90'
                      }`}
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>Shuffle</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRepeatOne((r) => !r)}
                      className={`menu-coral-pill h-9 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                        repeatOne ? 'menu-coral-pill-active text-white' : 'text-white/90'
                      }`}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                      <span>Repeat</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMuted((m) => !m)}
                      className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0"
                    >
                      {muted || volume === 0 ? (
                        <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 text-amber-200" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round((muted ? 0 : volume) * 100)}
                      onChange={(e) => {
                        setMuted(false);
                        setVolume(Number(e.target.value) / 100);
                      }}
                      aria-label="Audio volume"
                      className="flex-1 accent-amber-300 cursor-pointer"
                    />
                    <span className="text-[11px] font-mono font-bold w-9 text-right">
                      {Math.round((muted ? 0 : volume) * 100)}%
                    </span>
                  </div>
                </div>
              </>
            ) : (
              /* VIDEO PRO PLAYBACK CONTROLS INSIDE MENU */
              <div className="crystal-glass rounded-2xl p-3.5 space-y-2.5">
                <div className="text-[11px] font-extrabold text-amber-200 uppercase tracking-wider">
                  Video Playback Controls
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const idx = SPEED_OPTIONS.indexOf(playbackSpeed);
                      setPlaybackSpeed(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
                    }}
                    className={`menu-coral-pill h-9 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      playbackSpeed !== 1 ? 'menu-coral-pill-active' : ''
                    }`}
                  >
                    <Gauge className="w-3.5 h-3.5" />
                    <span>Speed {playbackSpeed}x</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = brightness >= 130 ? 70 : brightness + 15;
                      setBrightness(next);
                      showGestureHud('Brightness', `${next}%`);
                    }}
                    className={`menu-coral-pill h-9 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      brightness !== 100 ? 'menu-coral-pill-active' : ''
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>Bright {brightness}%</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAspectMode((m) => {
                        const next = m === 'fill' ? 'contain' : m === 'contain' ? 'cover' : 'fill';
                        onToast(`Ratio · ${next === 'fill' ? 'Stretch' : next === 'cover' ? 'Crop' : 'Fit'}`);
                        return next;
                      })
                    }
                    className="menu-coral-pill h-9 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Maximize className="w-3.5 h-3.5" />
                    <span>
                      {aspectMode === 'fill' ? 'Stretch' : aspectMode === 'cover' ? 'Crop' : 'Fit'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      ensureWebAudioChain(videoRef.current);
                      const idx = BOOST_OPTIONS.indexOf(volumeBoost);
                      const next = BOOST_OPTIONS[(idx + 1) % BOOST_OPTIONS.length];
                      setVolumeBoost(next);
                      onToast(`Audio Boost · ${Math.round(next * 100)}%`);
                    }}
                    className={`menu-coral-pill h-9 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      volumeBoost > 1 ? 'menu-coral-pill-active' : ''
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Boost {Math.round(volumeBoost * 100)}%</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCycleAbLoop}
                    className={`menu-coral-pill h-9 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      abLoop.a !== null ? 'menu-coral-pill-active' : ''
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    <span>A-B Loop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => subInputRef.current?.click()}
                    className={`menu-coral-pill h-9 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      subtitleUrl ? 'menu-coral-pill-active' : ''
                    }`}
                  >
                    <Subtitles className="w-3.5 h-3.5" />
                    <span>Subtitles</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCaptureSnapshot}
                    className="menu-coral-pill h-9 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Snapshot</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (videoRef.current && 'requestPictureInPicture' in videoRef.current) {
                        void videoRef.current.requestPictureInPicture().catch(() => {});
                      }
                    }}
                    className="menu-coral-pill h-9 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PictureInPicture2 className="w-3.5 h-3.5" />
                    <span>PiP Mode</span>
                  </button>
                </div>
              </div>
            )}

            {/* Open Local Media */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="windows-browse-folder-btn"
                onClick={() => {
                  setRightMenuOpen(false);
                  void handleBrowseWindowsFolder();
                }}
                className="menu-blue-pill h-10 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-amber-200" />
                <span>Open Folder</span>
              </button>
              <button
                type="button"
                data-testid="windows-open-files-btn"
                onClick={() => {
                  setRightMenuOpen(false);
                  fileInputRef.current?.click();
                }}
                className="menu-coral-pill menu-coral-pill-active h-10 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-200" />
                <span>Open File</span>
              </button>
            </div>

            {/* Footer Back, Home & App Settings */}
            <div className="mt-auto grid grid-cols-3 gap-2 pt-2 border-t border-white/15">
              <button
                type="button"
                onClick={() => {
                  setRightMenuOpen(false);
                  onBackHome();
                }}
                className="menu-blue-pill rounded-full px-2.5 py-2.5 flex items-center justify-center gap-1 text-xs font-black cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5 text-cyan-200" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRightMenuOpen(false);
                  onBackHome();
                }}
                className="menu-coral-pill menu-coral-pill-active rounded-full px-2.5 py-2.5 flex items-center justify-center gap-1 text-xs font-black cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 text-amber-200" />
                <span>Home</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRightMenuOpen(false);
                  onOpenSettings();
                }}
                className="menu-teal-pill rounded-full px-2.5 py-2.5 flex items-center justify-center gap-1 text-xs font-black cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-emerald-200" />
                <span>Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CRYSTAL FOLDER ACTION MENU & COLOR PICKER MODAL ==================== */}
      {folderMenuTarget && (
        <div
          onClick={() => setFolderMenuTarget(null)}
          className="fixed inset-0 z-[210] bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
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
                className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] font-black uppercase text-white/80">
                Folder Crystal Color
              </div>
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

            <div className="flex items-center gap-2">
              <div className="crystal-3d-input rounded-full flex-1 h-9 px-3.5 flex items-center">
                <input
                  type="text"
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  placeholder="Custom folder name…"
                  className="relative z-10 w-full bg-transparent text-xs font-bold text-white placeholder:text-white/70 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (renameDraft.trim()) {
                    updateFolderMeta(folderMenuTarget, { rename: renameDraft.trim() });
                    onToast(`Renamed folder to ${renameDraft.trim()}`);
                  }
                }}
                className="menu-coral-pill menu-coral-pill-active h-9 px-3.5 rounded-full text-xs font-black text-white flex items-center gap-1 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const first = files.find((f) => f.folder === folderMenuTarget);
                  if (first) setActiveId(first.id);
                  setFolderFilter(folderMenuTarget);
                  setLibraryTab('all');
                  setFolderMenuTarget(null);
                  onToast(
                    `Playing folder · ${folderMeta[folderMenuTarget]?.rename || folderMenuTarget}`
                  );
                }}
                className="menu-coral-pill menu-coral-pill-active h-9 rounded-full text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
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
                  onToast('Folder hidden');
                }}
                className="menu-coral-pill h-9 rounded-full text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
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
                className="menu-coral-pill h-9 rounded-full text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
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
