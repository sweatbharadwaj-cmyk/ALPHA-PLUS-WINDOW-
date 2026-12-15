import type { WindowsMediaFile } from './windowsMediaLogic';

export interface NativeWindowsSystemStats {
  platform: string;
  arch: string;
  release: string;
  hostname: string;
  cpuCount: number;
  cpuModel: string;
  cpuPct?: number;
  ramTotalGb: number;
  ramUsedGb: number;
  ramPct: number;
  totalMemGb?: number;
  freeMemGb?: number;
  storagePct?: number;
  storageFreeGb?: number;
}

export interface ShwettElectronBridge {
  isNativeWindows: boolean;
  platform: string;
  pickMediaFolder: (
    kind: 'video' | 'audio'
  ) => Promise<{ canceled: boolean; folder: string; items: WindowsMediaFile[] }>;
  scanDefaultMedia: (
    kind: 'video' | 'audio'
  ) => Promise<{ ok: boolean; items: WindowsMediaFile[] }>;
  getSystemStats: () => Promise<NativeWindowsSystemStats>;
  clearCache?: () => Promise<boolean>;
  windowControl: (action: 'minimize' | 'maximize' | 'fullscreen' | 'close') => Promise<boolean>;
  openExternal?: (url: string) => Promise<boolean>;
  connectXtream?: (payload: {
    server: string;
    username: string;
    password: string;
    format: 'm3u8' | 'ts';
  }) => Promise<{
    ok: boolean;
    error?: string;
    accountInfo?: {
      status: string;
      expDate: string | null;
      maxConnections: string | number | null;
      activeCons: string | number | null;
    };
    totals?: { live: number; movies: number; series: number };
    live?: Array<{
      id: string;
      number: number;
      name: string;
      categoryId?: string;
      category: string;
      logoUrl?: string;
      streamUrl: string;
      fallbackUrl?: string;
    }>;
    movies?: Array<{
      id: string;
      number: number;
      name: string;
      categoryId?: string;
      category: string;
      logoUrl?: string;
      streamUrl: string;
      fallbackUrl?: string;
      container?: string;
    }>;
    series?: Array<{
      id: string;
      seriesId?: string;
      number: number;
      name: string;
      categoryId?: string;
      category: string;
      logoUrl?: string;
      streamUrl: string;
    }>;
  }>;
}

/**
 * Returns the active Native Windows Electron IPC bridge when running as a Windows .exe,
 * or null when running inside a standard browser preview.
 */
export function getNativeWindowsBridge(
  winObj: unknown = typeof window !== 'undefined' ? window : undefined
): ShwettElectronBridge | null {
  if (!winObj || typeof winObj !== 'object') return null;
  const candidate = (winObj as { shwettElectron?: Partial<ShwettElectronBridge> }).shwettElectron;
  if (
    candidate &&
    candidate.isNativeWindows === true &&
    typeof candidate.pickMediaFolder === 'function' &&
    typeof candidate.scanDefaultMedia === 'function'
  ) {
    return candidate as ShwettElectronBridge;
  }
  return null;
}

/**
 * Determines whether the app is currently running inside the Native Windows Desktop shell
 * (zero localhost server required).
 */
export function isNativeWindowsDesktop(
  winObj: unknown = typeof window !== 'undefined' ? window : undefined,
  userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''
): boolean {
  if (getNativeWindowsBridge(winObj) !== null) return true;
  return userAgent.toLowerCase().includes('electron');
}

/**
 * Official JioTV Web Portal configuration used inside the native Windows embedded WebView
 * (zero localhost bridge, zero third-party proxy, zero unofficial API spoofing).
 */
export const OFFICIAL_JIOTV_WEB_APP = {
  id: 'jiotv-official',
  name: 'JioTV Official',
  subtitle: 'Official JioTV Portal · Native Windows WebView',
  domain: 'jiotv.com',
  url: 'https://jiotv.com',
  color: '#ff2e55',
  accent2: '#f59e0b',
  logo: 'JioTV',
  category: 'Live TV',
} as const;
