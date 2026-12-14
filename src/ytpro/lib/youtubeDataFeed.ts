import {
  makeChannelAccent,
  makeChannelInitials,
  type VideoItem,
} from '../data/videos';

export interface YouTubeSubscriptionChannel {
  id: string;
  channelId: string;
  title: string;
  thumbnail: string;
}

export interface YouTubeCategoryApiSpec {
  videoCategoryId?: string;
  searchQuery?: string;
  liveOnly?: boolean;
  isMusic?: boolean;
}

export interface AuthenticatedFeedPage {
  items: VideoItem[];
  nextPageToken: string | null;
  source: 'youtube-api';
  personalized: boolean;
}

export const YT_PRO_CATEGORY_SPECS: Record<string, YouTubeCategoryApiSpec> = {
  'For You': {},
  Music: { videoCategoryId: '10', isMusic: true },
  Live: { searchQuery: 'live news music sports india', liveOnly: true },
  News: { videoCategoryId: '25', searchQuery: 'india latest news hindi english' },
  'Movies & Trailers': { videoCategoryId: '1', searchQuery: 'official movie trailer 4k india' },
  Bollywood: { videoCategoryId: '24', searchQuery: 'bollywood latest songs trailers 4k' },
  'Cricket & Sports': { videoCategoryId: '17', searchQuery: 'cricket sports highlights india' },
  'Bhakti & Devotional': { searchQuery: 'hindi bhakti bhajan aarti live devotional' },
  Entertainment: { videoCategoryId: '24', searchQuery: 'india trending entertainment videos' },
  Comedy: { videoCategoryId: '23', searchQuery: 'hindi comedy funny show india' },
  'Stand-Up': { videoCategoryId: '23', searchQuery: 'indian stand up comedy full set' },
  '4K Cinema': { searchQuery: '4k 60fps hdr cinematic nature travel earth' },
  Documentaries: { videoCategoryId: '27', searchQuery: 'documentary 4k full episode india world' },
  Gaming: { videoCategoryId: '20', searchQuery: 'gaming 4k gameplay india' },
  'Tech & Mobile': { videoCategoryId: '28', searchQuery: 'smartphone tech review india' },
  'AI & Tech': { videoCategoryId: '28', searchQuery: 'ai technology smartphone review 4k' },
  Podcasts: { searchQuery: 'indian podcast full episode interview' },
  'Travel & Food': { videoCategoryId: '19', searchQuery: 'india travel vlog street food 4k' },
  Coding: { searchQuery: 'programming ai coding tutorial 2025' },
  'Science & Space': { videoCategoryId: '28', searchQuery: 'space cosmos science documentary 4k' },
};

export function channelIdToUploadsPlaylistId(channelId: string): string | null {
  const trimmed = channelId.trim();
  if (!trimmed.startsWith('UC') || trimmed.length < 10) return null;
  return `UU${trimmed.slice(2)}`;
}

export function parseIso8601Duration(iso?: string): string {
  if (!iso) return 'HD';
  if (iso === 'P0D') return 'LIVE';
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 'HD';
  const hours = Number(match[1] || 0);
  const mins = Number(match[2] || 0);
  const secs = Number(match[3] || 0);
  if (hours === 0 && mins === 0 && secs === 0) return 'LIVE';
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatYouTubeViewCount(raw?: string | number): string {
  const n = Number(raw || 0);
  if (!Number.isFinite(n) || n <= 0) return 'YouTube';
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B views`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M views`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K views`;
  return `${n} views`;
}

export function formatPublishedAgo(isoDate?: string, nowMs = Date.now()): string {
  if (!isoDate) return 'Recent';
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts)) return 'Recent';
  const diffMs = Math.max(0, nowMs - ts);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

export function pickBestYouTubeThumbnail(
  thumbnails: Record<string, { url?: string } | undefined> | undefined,
  videoId: string
): string {
  return (
    thumbnails?.maxres?.url ||
    thumbnails?.standard?.url ||
    thumbnails?.high?.url ||
    thumbnails?.medium?.url ||
    thumbnails?.default?.url ||
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
  );
}

export function mapYouTubeApiResourceToVideoItem(
  raw: Record<string, unknown>,
  category: string,
  options?: { isMusic?: boolean; nowMs?: number }
): VideoItem | null {
  const snippet = (raw.snippet || {}) as Record<string, unknown>;
  const contentDetails = (raw.contentDetails || {}) as Record<string, unknown>;
  const statistics = (raw.statistics || {}) as Record<string, unknown>;
  const snippetResourceId = (snippet.resourceId || {}) as Record<string, unknown>;

  let videoId = '';
  if (typeof raw.id === 'string') {
    videoId = raw.id;
  } else if (typeof (raw.id as { videoId?: unknown } | undefined)?.videoId === 'string') {
    videoId = String((raw.id as { videoId: string }).videoId);
  }
  if (typeof contentDetails.videoId === 'string' && contentDetails.videoId) {
    videoId = contentDetails.videoId;
  } else if (typeof snippetResourceId.videoId === 'string' && snippetResourceId.videoId) {
    videoId = snippetResourceId.videoId;
  }

  if (!videoId || videoId.length < 8) return null;

  const title = String(snippet.title || '').trim();
  if (!title || title === 'Deleted video' || title === 'Private video') return null;

  const channel = String(snippet.channelTitle || snippet.videoOwnerChannelTitle || 'YouTube').trim();
  const liveBroadcast = snippet.liveBroadcastContent === 'live';
  const duration = liveBroadcast
    ? 'LIVE'
    : parseIso8601Duration(contentDetails.duration as string | undefined);
  const isLive = liveBroadcast || duration === 'LIVE';
  const thumbs = snippet.thumbnails as Record<string, { url?: string } | undefined> | undefined;
  const thumbnail = pickBestYouTubeThumbnail(thumbs, videoId);
  const publishedRaw =
    (contentDetails.videoPublishedAt as string | undefined) ||
    (snippet.publishedAt as string | undefined);

  return {
    id: videoId,
    title,
    channel,
    channelInitials: makeChannelInitials(channel),
    channelAccent: makeChannelAccent(channel),
    views: isLive
      ? 'LIVE NOW'
      : formatYouTubeViewCount(statistics.viewCount as string | number | undefined),
    publishedAt: isLive ? 'LIVE' : formatPublishedAgo(publishedRaw, options?.nowMs),
    duration,
    category,
    thumbnail,
    fallbackThumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    description: String(snippet.description || title).slice(0, 260),
    kind: options?.isMusic ? 'music' : 'video',
    isLive,
  };
}

export function interleaveFeedStreams(streams: VideoItem[][], limit = 36): VideoItem[] {
  const result: VideoItem[] = [];
  const seen = new Set<string>();
  const maxLen = streams.reduce((acc, s) => Math.max(acc, s.length), 0);

  for (let i = 0; i < maxLen && result.length < limit; i++) {
    for (const stream of streams) {
      const item = stream[i];
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      result.push(item);
      if (result.length >= limit) break;
    }
  }
  return result;
}

async function ytApiJson<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const err = new Error(`YouTube Data API error (${res.status})`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

async function hydrateVideosByIds(
  accessToken: string,
  videoIds: string[],
  category: string,
  isMusic = false
): Promise<VideoItem[]> {
  const uniqueIds = Array.from(new Set(videoIds.filter(Boolean))).slice(0, 45);
  if (uniqueIds.length === 0) return [];
  const params = new URLSearchParams({
    part: 'snippet,contentDetails,statistics',
    id: uniqueIds.join(','),
    maxResults: String(uniqueIds.length),
  });
  const data = await ytApiJson<{ items?: Record<string, unknown>[] }>(
    `https://www.googleapis.com/youtube/v3/videos?${params.toString()}`,
    accessToken
  );
  return (data.items || [])
    .map((raw) => mapYouTubeApiResourceToVideoItem(raw, category, { isMusic }))
    .filter((v): v is VideoItem => v !== null);
}

export async function fetchAuthenticatedSubscriptions(
  accessToken: string,
  maxResults = 20
): Promise<YouTubeSubscriptionChannel[]> {
  const params = new URLSearchParams({
    part: 'snippet',
    mine: 'true',
    order: 'relevance',
    maxResults: String(maxResults),
  });
  const data = await ytApiJson<{ items?: Record<string, unknown>[] }>(
    `https://www.googleapis.com/youtube/v3/subscriptions?${params.toString()}`,
    accessToken
  );
  return (data.items || [])
    .map((raw, idx) => {
      const snippet = (raw.snippet || {}) as Record<string, unknown>;
      const resourceId = (snippet.resourceId || {}) as Record<string, unknown>;
      const thumbs = (snippet.thumbnails || {}) as Record<string, { url?: string } | undefined>;
      return {
        id: String(raw.id || `sub-${idx}`),
        channelId: String(resourceId.channelId || ''),
        title: String(snippet.title || 'YouTube Channel'),
        thumbnail: thumbs.medium?.url || thumbs.default?.url || '',
      };
    })
    .filter((ch) => Boolean(ch.channelId));
}

export async function fetchAuthenticatedChannelUploads(
  accessToken: string,
  channelId: string,
  categoryLabel = 'Subscriptions',
  maxResults = 12
): Promise<VideoItem[]> {
  const playlistId = channelIdToUploadsPlaylistId(channelId);
  if (!playlistId) return [];
  const params = new URLSearchParams({
    part: 'snippet,contentDetails',
    playlistId,
    maxResults: String(maxResults),
  });
  const data = await ytApiJson<{ items?: Record<string, unknown>[] }>(
    `https://www.googleapis.com/youtube/v3/playlistItems?${params.toString()}`,
    accessToken
  );
  const ids: string[] = [];
  const fallbackMapped: VideoItem[] = [];
  for (const raw of data.items || []) {
    const mapped = mapYouTubeApiResourceToVideoItem(raw, categoryLabel);
    if (mapped) {
      ids.push(mapped.id);
      fallbackMapped.push(mapped);
    }
  }
  if (ids.length === 0) return [];
  try {
    const hydrated = await hydrateVideosByIds(accessToken, ids, categoryLabel);
    return hydrated.length > 0 ? hydrated : fallbackMapped;
  } catch {
    return fallbackMapped;
  }
}

export async function fetchAuthenticatedSubscriptionFeed(
  accessToken: string,
  subscriptions: YouTubeSubscriptionChannel[],
  maxChannels = 6
): Promise<VideoItem[]> {
  const targets = subscriptions.slice(0, maxChannels);
  if (targets.length === 0) return [];

  const playlistResults = await Promise.all(
    targets.map(async (sub) => {
      const playlistId = channelIdToUploadsPlaylistId(sub.channelId);
      if (!playlistId) return [] as string[];
      try {
        const params = new URLSearchParams({
          part: 'contentDetails',
          playlistId,
          maxResults: '4',
        });
        const data = await ytApiJson<{ items?: Record<string, unknown>[] }>(
          `https://www.googleapis.com/youtube/v3/playlistItems?${params.toString()}`,
          accessToken
        );
        return (data.items || [])
          .map((item) => {
            const cd = (item.contentDetails || {}) as Record<string, unknown>;
            return typeof cd.videoId === 'string' ? cd.videoId : '';
          })
          .filter(Boolean);
      } catch {
        return [] as string[];
      }
    })
  );

  // Interleave channel video IDs so every subscribed creator shows up near the top
  const interleavedIds: string[] = [];
  const seen = new Set<string>();
  const maxPerChannel = 4;
  for (let i = 0; i < maxPerChannel; i++) {
    for (const list of playlistResults) {
      const vid = list[i];
      if (vid && !seen.has(vid)) {
        seen.add(vid);
        interleavedIds.push(vid);
      }
    }
  }

  if (interleavedIds.length === 0) return [];
  return hydrateVideosByIds(accessToken, interleavedIds, 'For You');
}

export async function fetchAuthenticatedPopularVideos(
  accessToken: string,
  category: string,
  videoCategoryId?: string,
  pageToken?: string | null,
  maxResults = 24
): Promise<AuthenticatedFeedPage> {
  const params = new URLSearchParams({
    part: 'snippet,contentDetails,statistics',
    chart: 'mostPopular',
    regionCode: 'IN',
    maxResults: String(maxResults),
  });
  if (videoCategoryId) params.set('videoCategoryId', videoCategoryId);
  if (pageToken) params.set('pageToken', pageToken);

  const data = await ytApiJson<{ items?: Record<string, unknown>[]; nextPageToken?: string }>(
    `https://www.googleapis.com/youtube/v3/videos?${params.toString()}`,
    accessToken
  );

  const isMusic = category === 'Music' || videoCategoryId === '10';
  const items = (data.items || [])
    .map((raw) => mapYouTubeApiResourceToVideoItem(raw, category, { isMusic }))
    .filter((v): v is VideoItem => v !== null);

  return {
    items,
    nextPageToken: data.nextPageToken || null,
    source: 'youtube-api',
    personalized: false,
  };
}

export async function searchAuthenticatedYouTube(
  accessToken: string,
  query: string,
  options?: {
    category?: string;
    pageToken?: string | null;
    liveOnly?: boolean;
    isMusic?: boolean;
    maxResults?: number;
  }
): Promise<AuthenticatedFeedPage> {
  const category = options?.category || query;
  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true',
    regionCode: 'IN',
    maxResults: String(options?.maxResults ?? 20),
    q: query,
  });
  if (options?.liveOnly) {
    params.set('eventType', 'live');
    params.set('order', 'viewCount');
  }
  if (options?.isMusic) {
    params.set('videoCategoryId', '10');
  }
  if (options?.pageToken) {
    params.set('pageToken', options.pageToken);
  }

  const data = await ytApiJson<{ items?: Record<string, unknown>[]; nextPageToken?: string }>(
    `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
    accessToken
  );

  const fallbackItems = (data.items || [])
    .map((raw) => mapYouTubeApiResourceToVideoItem(raw, category, { isMusic: options?.isMusic }))
    .filter((v): v is VideoItem => v !== null);

  const ids = fallbackItems.map((v) => v.id);
  let items = fallbackItems;
  if (ids.length > 0) {
    try {
      const hydrated = await hydrateVideosByIds(accessToken, ids, category, Boolean(options?.isMusic));
      if (hydrated.length > 0) items = hydrated;
    } catch {
      // keep search snippet items if hydration fails
    }
  }

  return {
    items,
    nextPageToken: data.nextPageToken || null,
    source: 'youtube-api',
    personalized: false,
  };
}

export async function fetchAuthenticatedHomeFeed(
  accessToken: string,
  subscriptions: YouTubeSubscriptionChannel[],
  likedVideos: VideoItem[],
  pageToken?: string | null
): Promise<AuthenticatedFeedPage> {
  // Subsequent infinite-scroll pages paginate real YouTube mostPopular seamlessly
  if (pageToken) {
    return fetchAuthenticatedPopularVideos(accessToken, 'For You', undefined, pageToken, 24);
  }

  const [subUploads, popularRes] = await Promise.all([
    fetchAuthenticatedSubscriptionFeed(accessToken, subscriptions, 6).catch(() => [] as VideoItem[]),
    fetchAuthenticatedPopularVideos(accessToken, 'For You', undefined, null, 24),
  ]);

  const merged = interleaveFeedStreams(
    [subUploads, popularRes.items, likedVideos.slice(0, 8)],
    36
  );

  return {
    items: merged,
    nextPageToken: popularRes.nextPageToken,
    source: 'youtube-api',
    personalized: subUploads.length > 0 || likedVideos.length > 0,
  };
}

export async function fetchAuthenticatedCategoryFeed(
  accessToken: string,
  category: string,
  pageToken?: string | null
): Promise<AuthenticatedFeedPage> {
  const spec = YT_PRO_CATEGORY_SPECS[category] || { searchQuery: `${category} india latest` };

  if (spec.videoCategoryId && !spec.liveOnly) {
    try {
      const popular = await fetchAuthenticatedPopularVideos(
        accessToken,
        category,
        spec.videoCategoryId,
        pageToken,
        24
      );
      if (popular.items.length > 0) {
        return popular;
      }
    } catch {
      // Some regions occasionally have empty category charts (404/400) -> fall through to real YouTube search
    }
  }

  const q = spec.searchQuery || `${category} latest`;
  return searchAuthenticatedYouTube(accessToken, q, {
    category,
    pageToken,
    liveOnly: spec.liveOnly,
    isMusic: spec.isMusic,
    maxResults: 20,
  });
}
