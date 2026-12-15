import type { TvChannel } from '../data/stvCatalog';

const DB_NAME = 'alpha_iptv_pro_store_v2';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const CHANNELS_KEY = 'custom_channels_v2';
const PORTAL_META_KEY = 'xtream_portal_meta_v2';
const XTREAM_SNAPSHOT_KEY = 'xtream_query_snapshot_v2';

// Legacy v1 DB fallback (read-only migration on first upgrade so existing user catalogs are preserved)
const LEGACY_DB_NAME = 'alpha_iptv_pro_store_v1';
const LEGACY_CHANNELS_KEY = 'custom_channels_v1';
const LEGACY_META_KEY = 'xtream_portal_meta_v1';

export interface XtreamCategoryEntry {
  id: string;
  name: string;
  count: number;
}

export interface XtreamPortalMeta {
  accountId: string;
  accountName: string;
  catalogKey: string;
  totals: {
    live: number;
    movies: number;
    series: number;
  };
  accountInfo?: {
    status?: string;
    expDate?: string | null;
    maxConnections?: string | number | null;
    activeCons?: string | number | null;
  };
  categories: {
    live: XtreamCategoryEntry[];
    movies: XtreamCategoryEntry[];
    series: XtreamCategoryEntry[];
  };
}

let cachedDbPromise: Promise<IDBDatabase | null> | null = null;
let pendingChannelSaveTimer: ReturnType<typeof setTimeout> | null = null;

function openNamedDb(dbName: string): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(dbName, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          if (dbName === DB_NAME) cachedDbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function getIptvDb(): Promise<IDBDatabase | null> {
  if (!cachedDbPromise) {
    cachedDbPromise = openNamedDb(DB_NAME);
  }
  return cachedDbPromise;
}

async function idbGet<T>(key: string, dbOverride?: IDBDatabase | null): Promise<T | null> {
  const db = dbOverride !== undefined ? dbOverride : await getIptvDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await getIptvDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Chunked fast storage for 14,000+ channels:
 * - Stores in 2,500-channel chunks inside a single IndexedDB readwrite transaction
 *   (dramatically faster structured-clone & zero main-thread jank vs 1 giant blob!)
 */
const CHUNK_SIZE = 2500;

export async function loadIptvChannelsFromIdb(): Promise<TvChannel[]> {
  const db = await getIptvDb();
  if (db) {
    const meta = await idbGet<{ chunks: number; total: number }>(`${CHANNELS_KEY}_meta`, db);
    if (meta && meta.chunks > 0) {
      const chunks = await Promise.all(
        Array.from({ length: meta.chunks }, (_, idx) =>
          idbGet<TvChannel[]>(`${CHANNELS_KEY}_chunk_${idx}`, db)
        )
      );
      const merged: TvChannel[] = [];
      for (const c of chunks) {
        if (Array.isArray(c)) {
          for (let i = 0; i < c.length; i++) merged.push(c[i]);
        }
      }
      if (merged.length > 0) return merged;
    }
    const direct = await idbGet<TvChannel[]>(CHANNELS_KEY, db);
    if (Array.isArray(direct) && direct.length > 0) return direct;
  }

  // Fallback read from legacy v1 DB so existing saved playlists carry over seamlessly
  const legacyDb = await openNamedDb(LEGACY_DB_NAME);
  if (legacyDb) {
    const legacy = await idbGet<TvChannel[]>(LEGACY_CHANNELS_KEY, legacyDb);
    try {
      legacyDb.close();
    } catch {
      // ignore
    }
    if (Array.isArray(legacy) && legacy.length > 0) return legacy;
  }
  return [];
}

export async function saveIptvChannelsToIdb(channels: TvChannel[]): Promise<void> {
  if (pendingChannelSaveTimer !== null) {
    clearTimeout(pendingChannelSaveTimer);
    pendingChannelSaveTimer = null;
  }
  return new Promise((resolve) => {
    const writeNow = async () => {
      const db = await getIptvDb();
      if (!db) {
        resolve();
        return;
      }
      try {
        const totalChunks = Math.ceil(channels.length / CHUNK_SIZE);
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put({ chunks: totalChunks, total: channels.length }, `${CHANNELS_KEY}_meta`);
        for (let i = 0; i < totalChunks; i++) {
          store.put(channels.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE), `${CHANNELS_KEY}_chunk_${i}`);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    };

    // Debounce slightly & yield to browser paint frame so rapid updates NEVER stutter UI
    pendingChannelSaveTimer = setTimeout(() => {
      pendingChannelSaveTimer = null;
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback(
          () => void writeNow(),
          { timeout: 600 }
        );
      } else {
        void writeNow();
      }
    }, 120);
  });
}

export async function loadXtreamMetaFromIdb(): Promise<XtreamPortalMeta | null> {
  const v2 = await idbGet<XtreamPortalMeta>(PORTAL_META_KEY);
  if (v2) return v2;
  const legacyDb = await openNamedDb(LEGACY_DB_NAME);
  if (legacyDb) {
    const legacy = await idbGet<XtreamPortalMeta>(LEGACY_META_KEY, legacyDb);
    try {
      legacyDb.close();
    } catch {
      // ignore
    }
    if (legacy) return legacy;
  }
  return null;
}

export async function saveXtreamMetaToIdb(meta: XtreamPortalMeta | null): Promise<void> {
  await idbSet(PORTAL_META_KEY, meta);
}

export async function loadXtreamSnapshotFromIdb(): Promise<{
  catalogKey: string;
  section: string;
  total: number;
  items: TvChannel[];
} | null> {
  return idbGet(XTREAM_SNAPSHOT_KEY);
}

export async function saveXtreamSnapshotToIdb(snapshot: {
  catalogKey: string;
  section: string;
  total: number;
  items: TvChannel[];
}): Promise<void> {
  // Store up to 3,000 hottest items for instant 0ms startup paint while full 14K streams in background
  await idbSet(XTREAM_SNAPSHOT_KEY, {
    ...snapshot,
    items: snapshot.items.slice(0, 3000),
  });
}
