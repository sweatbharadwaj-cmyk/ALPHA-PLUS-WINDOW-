import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface GithubTvChannel {
  id: string;
  number: number;
  name: string;
  language: string;
  category: string;
  logo?: string;
  streamUrl: string;
  nowPlaying?: string;
  source?: string;
}

const LIVE_GITHUB_SOURCES: Array<{
  url: string;
  defaultLang: string;
  defaultCategory: string;
  sourceTag: string;
}> = [
  {
    url: 'https://iptv-org.github.io/iptv/countries/in.m3u',
    defaultLang: 'Hindi',
    defaultCategory: 'India',
    sourceTag: 'iptv-org/in',
  },
  {
    url: 'https://iptv-org.github.io/iptv/countries/pk.m3u',
    defaultLang: 'Urdu / Hindi',
    defaultCategory: 'Pakistan Hindi',
    sourceTag: 'iptv-org/pk',
  },
  {
    url: 'https://iptv-org.github.io/iptv/languages/hin.m3u',
    defaultLang: 'Hindi',
    defaultCategory: 'Hindi',
    sourceTag: 'iptv-org/hin',
  },
  {
    url: 'https://iptv-org.github.io/iptv/categories/sports.m3u',
    defaultLang: 'English',
    defaultCategory: 'Sports',
    sourceTag: 'iptv-org/sports',
  },
  {
    url: 'https://iptv-org.github.io/iptv/categories/music.m3u',
    defaultLang: 'Music',
    defaultCategory: 'Music',
    sourceTag: 'iptv-org/music',
  },
];

let bundledChannelsCache: GithubTvChannel[] | null = null;
let liveMergedCache: { at: number; channels: GithubTvChannel[]; liveSyncedCount: number } | null = null;

const KNOWN_DEAD_URL_PATTERNS = [
  /mumt03\.tangotv\.in/i,
  /amgplt0747\.playout\.now3\.amagi\.tv\/b4um001/i,
  /dmi\.mangomolo\.com\/dubaisports/i,
  /abudhabisports/i,
];

const PRIORITY_WORKING_NAMES = [
  'aaj tak',
  'abp news',
  'india tv',
  'news 18 india',
  'news18 india',
  'dangal',
  'dangal 2',
  'tv9 bharatvarsh',
  'republic bharat',
  'b4u movies',
  'goldmines movies',
  'zee action',
  'shemaroo tv',
  'dd national',
  'dd news',
  'dd bharati',
  'dd sports',
  'manoranjan tv',
  'ndtv india',
  'zee news',
  'red bull tv hd',
];

function priorityRank(name: string): number {
  const lower = name.trim().toLowerCase();
  const exactIdx = PRIORITY_WORKING_NAMES.findIndex((p) => lower === p || lower.startsWith(`${p} `));
  return exactIdx >= 0 ? exactIdx : 9999;
}

function isKnownDeadStreamUrl(url: string): boolean {
  return KNOWN_DEAD_URL_PATTERNS.some((rx) => rx.test(url));
}

function loadBundledGithubChannels(): GithubTvChannel[] {
  if (bundledChannelsCache) return bundledChannelsCache;
  try {
    const jsonPath = path.resolve(__dirname, 'data', 'githubTvChannels.json');
    const raw = fs.readFileSync(jsonPath, 'utf8');
    const parsed = JSON.parse(raw) as GithubTvChannel[];
    if (Array.isArray(parsed)) {
      const aliveFirst = parsed.filter((ch) => ch.streamUrl && !isKnownDeadStreamUrl(ch.streamUrl));
      const sorted = [...aliveFirst].sort((a, b) => {
        const ra = priorityRank(a.name || '');
        const rb = priorityRank(b.name || '');
        if (ra !== rb) return ra - rb;
        return 0;
      });
      bundledChannelsCache = sorted.map((ch, idx) => ({
        ...ch,
        number: idx + 1,
        source: ch.source || 'GitHub Verified',
      }));
      return bundledChannelsCache;
    }
  } catch {
    // Fallback empty
  }
  bundledChannelsCache = [];
  return bundledChannelsCache;
}

function normalizeCategory(rawGroup: string, fallback: string, sourceTag: string): string {
  if (sourceTag === 'iptv-org/pk') return 'Pakistan Hindi';
  const g = rawGroup.toLowerCase();
  if (g.includes('news')) return 'News';
  if (g.includes('music')) return 'Music';
  if (g.includes('movie') || g.includes('cinema')) return 'Movies';
  if (g.includes('sport')) return 'Sports';
  if (g.includes('kid') || g.includes('anim')) return 'Kids';
  if (g.includes('relig') || g.includes('devot')) return 'Devotional';
  if (g.includes('docu') || g.includes('info') || g.includes('educ')) return 'Infotainment';
  if (g.includes('entertain') || g.includes('general') || g.includes('comedy')) return 'Entertainment';
  return fallback || 'Entertainment';
}

function parseM3uText(
  text: string,
  defaultLang: string,
  defaultCategory: string,
  sourceTag: string
): GithubTvChannel[] {
  const lines = text.split(/\r?\n/);
  const out: GithubTvChannel[] = [];
  let pendingMeta: { name: string; logo?: string; group: string } | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('#EXTINF:')) {
      const logoMatch = /tvg-logo="([^"]*)"/i.exec(line);
      const groupMatch = /group-title="([^"]*)"/i.exec(line);
      const commaIdx = line.lastIndexOf(',');
      const name = (commaIdx >= 0 ? line.slice(commaIdx + 1) : 'Live Channel')
        .replace(/\s*\(\d+p\)/gi, '')
        .replace(/\s*\[(?:Geo-blocked|Not 24\/7)\]/gi, '')
        .trim();
      pendingMeta = {
        name: name || 'Live Channel',
        logo: logoMatch?.[1]?.trim() || undefined,
        group: groupMatch?.[1]?.trim() || defaultCategory,
      };
      continue;
    }
    if (line.startsWith('#')) continue;
    if (/^https?:\/\//i.test(line) && pendingMeta) {
      const category = normalizeCategory(pendingMeta.group, defaultCategory, sourceTag);
      out.push({
        id: `ghlive_${sourceTag}_${out.length + 1}`,
        number: 0,
        name: pendingMeta.name,
        language: defaultLang,
        category,
        logo: pendingMeta.logo,
        streamUrl: line,
        nowPlaying: `${pendingMeta.name} • Live GitHub (${category})`,
        source: sourceTag,
      });
      pendingMeta = null;
    }
  }
  return out;
}

async function fetchSingleGithubM3u(src: (typeof LIVE_GITHUB_SOURCES)[number]): Promise<GithubTvChannel[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const r = await fetch(src.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ShwettPlus-Windows/1.0',
        Accept: 'text/plain, application/vnd.apple.mpegurl, */*',
      },
    });
    if (!r.ok) return [];
    const text = await r.text();
    return parseM3uText(text, src.defaultLang, src.defaultCategory, src.sourceTag).slice(0, 350);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function syncAllGithubChannels(forceRefresh: boolean): Promise<{
  channels: GithubTvChannel[];
  liveSyncedCount: number;
  syncedAt: number;
}> {
  const bundled = loadBundledGithubChannels();
  if (!forceRefresh && liveMergedCache && Date.now() - liveMergedCache.at < 30 * 60 * 1000) {
    return {
      channels: liveMergedCache.channels,
      liveSyncedCount: liveMergedCache.liveSyncedCount,
      syncedAt: liveMergedCache.at,
    };
  }

  const fetchedLists = await Promise.all(LIVE_GITHUB_SOURCES.map((src) => fetchSingleGithubM3u(src)));
  const liveAdditions = fetchedLists.flat();

  const seenUrls = new Set<string>();
  const merged: GithubTvChannel[] = [];

  // Put verified curated India/Hindi/World channels first, then live GitHub India + Pakistan Hindi + Sports/Music additions
  for (const ch of bundled) {
    const key = ch.streamUrl.trim().toLowerCase();
    if (!key || seenUrls.has(key)) continue;
    seenUrls.add(key);
    merged.push({ ...ch, number: merged.length + 1 });
  }

  let liveSyncedCount = 0;
  for (const ch of liveAdditions) {
    const key = ch.streamUrl.trim().toLowerCase();
    if (!key || seenUrls.has(key)) continue;
    seenUrls.add(key);
    liveSyncedCount++;
    merged.push({ ...ch, number: merged.length + 1 });
  }

  const now = Date.now();
  liveMergedCache = { at: now, channels: merged, liveSyncedCount };
  return { channels: merged, liveSyncedCount, syncedAt: now };
}

export function createGithubTvRouter(): express.Router {
  const router = express.Router();

  router.get('/channels', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    const quick = req.query.quick === '1';

    if (quick && !liveMergedCache) {
      const bundled = loadBundledGithubChannels();
      res.json({
        ok: true,
        source: 'github-bundled',
        total: bundled.length,
        liveSyncedCount: 0,
        channels: bundled,
      });
      // Warm live GitHub sync in background
      void syncAllGithubChannels(false);
      return;
    }

    try {
      const result = await syncAllGithubChannels(forceRefresh);
      res.json({
        ok: true,
        source: 'github-live',
        total: result.channels.length,
        liveSyncedCount: result.liveSyncedCount,
        syncedAt: result.syncedAt,
        channels: result.channels,
      });
    } catch {
      const bundled = loadBundledGithubChannels();
      res.json({
        ok: true,
        source: 'github-bundled',
        total: bundled.length,
        liveSyncedCount: 0,
        channels: bundled,
      });
    }
  });

  return router;
}
