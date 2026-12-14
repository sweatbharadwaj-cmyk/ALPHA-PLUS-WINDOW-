export interface WindowsMediaFile {
  id: string;
  name: string;
  folder: string;
  ext: string;
  size: number;
  modifiedAt: number;
  kind: 'video' | 'audio';
  streamUrl: string;
  source: 'windows-disk' | 'local-picker' | 'studio-demo';
  path?: string;
  posterUrl?: string;
  demoScene?: 'aurora' | 'himalaya' | 'neon-drive';
  audioTrackUrl?: string;
  durationSec?: number;
}

const VIDEO_EXTS = new Set(['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v', 'ts', 'ogv']);
const AUDIO_EXTS = new Set(['mp3', 'flac', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'wma']);

export function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx < 0 || idx === filename.length - 1) return '';
  return filename.slice(idx + 1).toLowerCase();
}

export function isSupportedMediaFile(filename: string, kind: 'video' | 'audio'): boolean {
  const ext = getFileExtension(filename);
  return kind === 'video' ? VIDEO_EXTS.has(ext) : AUDIO_EXTS.has(ext);
}

export function stripFileExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/, '');
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let v = bytes;
  let idx = 0;
  while (v >= 1024 && idx < units.length - 1) {
    v /= 1024;
    idx++;
  }
  return `${v >= 100 || idx === 0 ? v.toFixed(0) : v.toFixed(1)} ${units[idx]}`;
}

export function extractUniqueFolders(files: WindowsMediaFile[]): string[] {
  const set = new Set<string>();
  for (const f of files) {
    if (f.folder) set.add(f.folder);
  }
  return ['All Folders', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
}

export function filterWindowsMedia(
  files: WindowsMediaFile[],
  folderFilter: string,
  searchQuery: string,
  sortBy: 'recent' | 'name' | 'size' = 'recent'
): WindowsMediaFile[] {
  const q = searchQuery.trim().toLowerCase();
  const filtered = files.filter((f) => {
    if (folderFilter && folderFilter !== 'All Folders' && f.folder !== folderFilter) {
      return false;
    }
    if (!q) return true;
    return (
      f.name.toLowerCase().includes(q) ||
      f.folder.toLowerCase().includes(q) ||
      f.ext.toLowerCase().includes(q)
    );
  });

  const sorted = [...filtered];
  if (sortBy === 'name') {
    sorted.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortBy === 'size') {
    sorted.sort((a, b) => b.size - a.size);
  } else {
    sorted.sort((a, b) => b.modifiedAt - a.modifiedAt);
  }
  return sorted;
}

export function convertSrtToVtt(srtText: string): string {
  const normalized = srtText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const converted = normalized.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
  return converted.startsWith('WEBVTT') ? converted : `WEBVTT\n\n${converted}`;
}
