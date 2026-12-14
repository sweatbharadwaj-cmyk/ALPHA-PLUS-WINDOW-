import type { RadioCategory, RadioStation } from '../data/stvCatalog';
import type { RadioCategoryId } from '../ytpro/data/musicHubs';

export interface RadioCategoryMeta {
  id: RadioCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export const RADIO_CATEGORY_TABS: RadioCategoryMeta[] = [
  {
    id: 'All',
    label: 'All Stations',
    shortLabel: 'All',
    description: 'Hindi · English · Regional · Bhakti Live · AIR · India FM · News · Sports',
  },
  {
    id: 'HindiMusic',
    label: 'Hindi Music',
    shortLabel: 'Hindi',
    description: 'Bollywood Chartbusters, Romantic, Party, Lo-Fi & Hindi FM',
  },
  {
    id: 'Retro90s',
    label: '90s Music',
    shortLabel: '90s',
    description: '90s Bollywood, Kishore Kumar, Lata, Rafi, Kumar Sanu & Evergreen Gold',
  },
  {
    id: 'HindiNews',
    label: 'Hindi News',
    shortLabel: 'Hindi News',
    description: 'Aaj Tak, ABP, India TV, Zee News & AIR Samachar Live Audio',
  },
  {
    id: 'Movies',
    label: 'Movies & OST',
    shortLabel: 'Movies',
    description: 'Blockbuster Film Songs, Movie Jukeboxes & Cinema BGM Radio',
  },
  {
    id: 'EnglishMusic',
    label: 'English Music',
    shortLabel: 'English',
    description: 'Global Pop, Lofi Girl, BBC, Classic FM, Jazz, Synthwave & Hits',
  },
  {
    id: 'EnglishNews',
    label: 'English News',
    shortLabel: 'Eng News',
    description: 'WION, BBC World, Al Jazeera, NPR & International News Audio',
  },
  {
    id: 'Punjabi',
    label: 'Punjabi Music',
    shortLabel: 'Punjabi',
    description: 'Non-Stop Punjabi Bhangra, Car Bass, 7X Punjabi & MH1 Live',
  },
  {
    id: 'Bhojpuri',
    label: 'Bhojpuri Music',
    shortLabel: 'Bhojpuri',
    description: 'Bhojpuri Superhits, B4U Bhojpuri, DJ Party & Purvanchal FM',
  },
  {
    id: 'Haryanvi',
    label: 'Haryanvi Music',
    shortLabel: 'Haryanvi',
    description: 'Desi Haryanvi DJ Superhits, Ragni & Folk Live Radio',
  },
  {
    id: 'Regional',
    label: 'Regional FM',
    shortLabel: 'Regional',
    description: 'Tamil, Telugu, Marathi, Bengali, Malayalam, Kannada & Ghazal',
  },
  {
    id: 'Bhakti',
    label: 'Bhakti & Live YT',
    shortLabel: 'Bhakti',
    description: '30+ Live YouTube Bhakti Channels, Aarti, Katha, Gurbani & Bhajans',
  },
  {
    id: 'AIR',
    label: 'All India Radio',
    shortLabel: 'AIR',
    description: 'Official Akashvani · Vividh Bharati · FM Gold · FM Rainbow',
  },
  {
    id: 'IndiaFM',
    label: 'India FM',
    shortLabel: 'India FM',
    description: 'Mirchi, Big FM, Bombay Beats & All-India Internet FM',
  },
  {
    id: 'Sports',
    label: 'Sports Audio',
    shortLabel: 'Sports',
    description: 'DD Sports, Cricket Gold, Football & Live Sports Audio',
  },
  {
    id: 'MusicTV',
    label: 'Music TV Audio',
    shortLabel: 'Music TV',
    description: '9XM, 9X Jalwa, Mastiii, Zoom, B4U & Global Music TV Audio',
  },
];

export function isYouTubeRadioStream(url: string): boolean {
  return url.trim().startsWith('yt-radio://');
}

export function parseYouTubeRadioStream(url: string): { query: string; fallbackVideoId?: string } | null {
  if (!isYouTubeRadioStream(url)) return null;
  try {
    const parsed = new URL(url.replace(/^yt-radio:\/\//, 'https://yt-radio.local/'));
    const query = (parsed.searchParams.get('q') || '').trim();
    const fallbackVideoId = (parsed.searchParams.get('v') || '').trim() || undefined;
    return query ? { query, fallbackVideoId } : null;
  } catch {
    return null;
  }
}

export function isHlsStreamUrl(url: string): boolean {
  return (
    /\.m3u8(\?|$)/i.test(url) ||
    url.includes('/hls/') ||
    url.includes('playlist.m3u8') ||
    url.includes('master.m3u8') ||
    url.includes('index.m3u8') ||
    url.includes('masterlist.m3u8') ||
    url.includes('chunklist.m3u8') ||
    url.includes('/manifest/')
  );
}

/**
 * Resolves the fastest, browser-safe audio playback URL:
 * - Direct HTTPS HLS streams play straight via HLS.js (audio-only lowest rendition).
 * - HTTP streams or streams explicitly flagged `needsProxy` route through `/api/radio/stream`
 *   to avoid browser Mixed Content blocks & CORS errors.
 */
export function resolvePlayableAudioUrl(url: string, needsProxy = false): string {
  const clean = url.trim();
  if (!clean || isYouTubeRadioStream(clean)) return clean;
  if (isHlsStreamUrl(clean)) {
    if (needsProxy || /^http:\/\//i.test(clean)) {
      return `/api/radio/hls?url=${encodeURIComponent(clean)}`;
    }
    return clean;
  }
  if (needsProxy || /^http:\/\//i.test(clean)) {
    return `/api/radio/stream?url=${encodeURIComponent(clean)}`;
  }
  return clean;
}

export function matchesRadioCategory(st: RadioStation, category: RadioCategoryId): boolean {
  if (category === 'All') return true;
  const hay = `${st.name} ${st.language} ${st.subRegion || ''} ${st.genre} ${st.freq}`.toLowerCase();

  switch (category) {
    case 'AIR':
      return st.language === 'AIR' || st.channelType === 'air';
    case 'Bhakti':
      return (
        st.language === 'Bhakti' ||
        /bhakti|bhajan|aarti|devotional|aastha|sanskar|sadhna|gurbani|shyam|mahakal|kashi|krishna|hanuman|shiv|sai|sufi|katha|gayatri|sundarkand|vaishno|tirupati|svbc|temple/.test(
          hay
        )
      );
    case 'IndiaFM':
      return st.language === 'IndiaFM';
    case 'MusicTV':
      return st.language === 'MusicTV' || st.channelType === 'music-tv';
    case 'Sports':
      return st.language === 'Sports' || st.channelType === 'sports-tv';
    case 'News':
      return st.language === 'News' || st.channelType === 'news-tv';
    case 'World':
      return st.language === 'World';
    case 'HindiMusic':
      return (
        (st.language === 'IndiaFM' || st.language === 'MusicTV' || st.language === 'AIR') &&
        st.channelType !== 'news-tv' &&
        !/punjabi|bhojpuri|haryanvi|tamil|telugu|malayalam|kannada|marathi|bangla|bengali|english|clubbing|deluxe|news/.test(
          hay
        ) &&
        /hindi|bollywood|mirchi|arijit|bombay|9xm|jalwa|mastiii|zoom|music india|etv|showbox|vividh|rainbow|big 92|ghazal|lofi|filmi/.test(
          hay
        )
      );
    case 'Retro90s':
      return /90s|retro|kishore|lata|rafi|mukesh|kumar sanu|evergreen|gold|old hindi|classic|jalwa|vividh/.test(
        hay
      );
    case 'HindiNews':
      return (
        (st.language === 'News' || st.channelType === 'news-tv' || hay.includes('news')) &&
        /hindi|aaj tak|abp|zee news|india tv|news18|ndtv india|dd news|samachar|bharat|republic bharat|news radio india|air news/.test(
          hay
        )
      );
    case 'Movies':
      return /movie|cinema|ost|soundtrack|jukebox|filmi|blockbuster|bhojpuri cinema|kadak/.test(hay);
    case 'EnglishMusic':
      return (
        (st.language === 'World' || st.subRegion === 'English Music' || st.subRegion === 'English Music TV') &&
        st.channelType !== 'news-tv' &&
        !/news|bbc world|npr|al jazeera|wion|cnn|france info/.test(hay)
      );
    case 'EnglishNews':
      return (
        (st.language === 'News' || st.language === 'World' || st.channelType === 'news-tv') &&
        /english|wion|bbc|cnn|al jazeera|npr|reuters|sky news|dd india|republic world|times now|cnbc|bloomberg|ndtv 24/.test(
          hay
        )
      );
    case 'Punjabi':
      return /punjabi|bhangra|mh1|7x punjabi|virsa|diljit|sidhu/.test(hay);
    case 'Bhojpuri':
      return /bhojpuri|purvanchal|b4u bhojpuri|pawan singh|khesari/.test(hay);
    case 'Haryanvi':
      return /haryanvi|ragni|desi haryanvi/.test(hay);
    case 'Regional':
      return /tamil|telugu|marathi|gujarati|bengali|bangla|malayalam|kannada|odia|urdu|ghazal|rahman|asmita|maitree|pune|kochi|kannur|vijayawada|kothagudem|tuticorin|puducherry|7s music/.test(
        hay
      );
    default:
      return true;
  }
}

export function getSubFiltersForCategory(
  stations: RadioStation[],
  category: RadioCategoryId
): string[] {
  if (category === 'All') return ['All'];
  const inCat = stations.filter((s) => matchesRadioCategory(s, category));
  const counts = new Map<string, number>();
  for (const st of inCat) {
    const key = (st.subRegion || '').trim();
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const ordered = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);
  return ordered.length > 1 ? ['All', ...ordered] : ['All'];
}

export function filterRadioStations(
  stations: RadioStation[],
  opts: {
    category: RadioCategoryId;
    subFilter?: string;
    search?: string;
    deadIds?: ReadonlySet<string>;
  }
): RadioStation[] {
  const q = (opts.search || '').trim().toLowerCase();
  const sub = (opts.subFilter || 'All').trim();
  const dead = opts.deadIds;

  return stations.filter((st) => {
    if (dead && dead.has(st.id)) return false;
    if (!matchesRadioCategory(st, opts.category)) return false;
    if (sub && sub !== 'All' && (st.subRegion || '') !== sub) return false;
    if (q) {
      const hay = `${st.name} ${st.language} ${st.subRegion || ''} ${st.genre} ${st.freq} ${st.sourceTag || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Picks the next healthy station when stepping forward/backward or auto-recovering
 * from a runtime stream failure, staying inside the same category first.
 */
export function pickNextHealthyStation(
  stations: RadioStation[],
  currentId: string,
  dir: 1 | -1,
  deadIds: ReadonlySet<string>,
  preferredCategory?: RadioCategoryId
): RadioStation | null {
  const pool = stations.filter(
    (s) =>
      !deadIds.has(s.id) &&
      (!preferredCategory || matchesRadioCategory(s, preferredCategory))
  );
  const fallbackPool = pool.length > 0 ? pool : stations.filter((s) => !deadIds.has(s.id));
  if (fallbackPool.length === 0) return null;

  const idx = fallbackPool.findIndex((s) => s.id === currentId);
  if (idx < 0) return fallbackPool[0];
  const nextIdx = (idx + dir + fallbackPool.length) % fallbackPool.length;
  return fallbackPool[nextIdx];
}

export function clampVolumePercent(val: number): number {
  if (!Number.isFinite(val)) return 85;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export interface UnifiedRadioHubStation {
  id: string;
  name: string;
  frequency: string;
  category: RadioCategory;
  subRegion?: string;
  channelType?: 'air' | 'fm' | 'music-tv' | 'news-tv' | 'sports-tv';
  language: string;
  tagline: string;
  streamUrl: string;
  backupStreamUrl?: string;
  needsProxy?: boolean;
  favicon?: string;
  sourceTag?: string;
  accentFrom: string;
  accentTo: string;
}

export function toUnifiedRadioHubStation(st: RadioStation): UnifiedRadioHubStation {
  return {
    id: st.id,
    name: st.name,
    frequency: st.freq,
    category: st.language,
    subRegion: st.subRegion,
    channelType: st.channelType,
    language: st.subRegion || st.language,
    tagline: st.genre,
    streamUrl: st.stream,
    backupStreamUrl: st.fallbackStream,
    needsProxy: st.needsProxy,
    favicon:
      st.logoUrl ||
      (st.domain ? `https://www.google.com/s2/favicons?domain=${st.domain}&sz=256` : undefined),
    sourceTag: st.sourceTag,
    accentFrom: st.accent,
    accentTo: st.accent2,
  };
}
