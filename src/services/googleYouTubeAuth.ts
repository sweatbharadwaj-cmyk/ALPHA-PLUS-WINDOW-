import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { YouTubeCategory, YouTubeVideoItem } from '../data/stvCatalog';

export const SCOPES = [
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/youtube.readonly',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((s) => provider.addScope(s));
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
// Strict in-memory token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export interface GoogleAccountProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
}

export function initGoogleAuth(
  onAuthSuccess?: (profile: GoogleAccountProfile, token: string) => void,
  onAuthSignedOut?: (profile: GoogleAccountProfile | null) => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      const profile: GoogleAccountProfile = {
        uid: user.uid,
        displayName: user.displayName || 'Google User',
        email: user.email || '',
        photoURL: user.photoURL || null,
      };
      if (cachedAccessToken) {
        onAuthSuccess?.(profile, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthSignedOut?.(profile);
      }
    } else {
      cachedAccessToken = null;
      onAuthSignedOut?.(null);
    }
  });
}

export function signInWithGoogleYouTube(): Promise<{
  profile: GoogleAccountProfile;
  accessToken: string;
}> {
  isSigningIn = true;
  const popupPromise = signInWithPopup(auth, provider);
  return popupPromise
    .then((result) => {
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('Could not obtain Google access token');
      }
      cachedAccessToken = credential.accessToken;
      const profile: GoogleAccountProfile = {
        uid: result.user.uid,
        displayName: result.user.displayName || 'Google User',
        email: result.user.email || '',
        photoURL: result.user.photoURL || null,
      };
      return { profile, accessToken: cachedAccessToken };
    })
    .finally(() => {
      isSigningIn = false;
    });
}

export function getCachedAccessToken(): string | null {
  return cachedAccessToken;
}

export function setCachedAccessToken(token: string | null): void {
  cachedAccessToken = token;
}

export async function signOutGoogleYouTube(): Promise<void> {
  await auth.signOut();
  cachedAccessToken = null;
}

// ============================================================================
// REAL YOUTUBE DATA API v3 INTEGRATION (Bearer Token)
// ============================================================================

export interface YouTubeSubscriptionItem {
  id: string;
  channelId: string;
  title: string;
  thumbnail: string;
}

export interface YouTubePageResult {
  items: YouTubeVideoItem[];
  nextPageToken: string | null;
}

function parseIsoDuration(iso?: string): string {
  if (!iso) return 'HD';
  if (iso === 'P0D') return 'LIVE';
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 'HD';
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const sec = Number(m[3] || 0);
  if (h === 0 && min === 0 && sec === 0) return 'LIVE';
  if (h > 0) return `${h}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

function formatViewCount(raw?: string): string {
  const n = Number(raw || 0);
  if (!isFinite(n) || n <= 0) return 'YouTube HD';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M views`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K views`;
  return `${n} views`;
}

function formatTimeAgo(isoDate?: string): string {
  if (!isoDate) return 'New';
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const hrs = Math.max(1, Math.floor(diffMs / 3_600_000));
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

const ACCENTS = ['#ef4444', '#f59e0b', '#10b981', '#0ea5e9', '#8b5cf6', '#ec4899', '#06b6d4'];

function mapVideoResource(
  raw: Record<string, unknown>,
  fallbackCategory: Exclude<YouTubeCategory, 'All'>,
  idx: number,
  isMusic = false
): YouTubeVideoItem | null {
  const rawId = raw.id;
  const videoId =
    typeof rawId === 'string'
      ? rawId
      : typeof (rawId as { videoId?: string })?.videoId === 'string'
      ? (rawId as { videoId: string }).videoId
      : null;
  if (!videoId) return null;

  const snippet = (raw.snippet || {}) as Record<string, unknown>;
  const contentDetails = (raw.contentDetails || {}) as Record<string, unknown>;
  const statistics = (raw.statistics || {}) as Record<string, unknown>;

  const liveBroadcast = snippet.liveBroadcastContent === 'live';
  const duration = liveBroadcast
    ? 'LIVE'
    : parseIsoDuration(contentDetails.duration as string | undefined);

  return {
    id: `ytapi-${videoId}`,
    videoId,
    title: String(snippet.title || 'YouTube Video'),
    channel: String(snippet.channelTitle || 'YouTube Channel'),
    category: fallbackCategory,
    duration,
    views: liveBroadcast ? 'LIVE NOW' : formatViewCount(statistics.viewCount as string | undefined),
    uploaded: liveBroadcast ? 'LIVE' : formatTimeAgo(snippet.publishedAt as string | undefined),
    quality: liveBroadcast ? 'LIVE HD' : isMusic ? 'Hi-Res' : 'HD 60fps',
    accent: ACCENTS[idx % ACCENTS.length],
    isMusic,
  };
}

const YT_CATEGORY_IDS: Partial<Record<YouTubeCategory, string>> = {
  Music: '10',
  Sports: '17',
  Gaming: '20',
  'Live News': '25',
  Movies: '1',
};

export async function fetchYouTubePopularFeed(
  accessToken: string,
  category: YouTubeCategory,
  pageToken?: string | null
): Promise<YouTubePageResult> {
  const params = new URLSearchParams({
    part: 'snippet,contentDetails,statistics',
    chart: 'mostPopular',
    regionCode: 'IN',
    maxResults: '16',
  });
  const catId = YT_CATEGORY_IDS[category];
  if (catId) params.set('videoCategoryId', catId);
  if (pageToken) params.set('pageToken', pageToken);

  const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`YouTube API ${res.status}`);
  const data = (await res.json()) as {
    items?: Record<string, unknown>[];
    nextPageToken?: string;
  };
  const mappedCat: Exclude<YouTubeCategory, 'All'> =
    category === 'All' ? 'Trending' : category;
  const items = (data.items || [])
    .map((raw, idx) => mapVideoResource(raw, mappedCat, idx, category === 'Music'))
    .filter((x): x is YouTubeVideoItem => x !== null);
  return { items, nextPageToken: data.nextPageToken || null };
}

export async function searchYouTubeApi(
  accessToken: string,
  query: string,
  pageToken?: string | null,
  musicOnly = false
): Promise<YouTubePageResult> {
  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true',
    maxResults: '16',
    q: query,
  });
  if (musicOnly) params.set('videoCategoryId', '10');
  if (pageToken) params.set('pageToken', pageToken);

  const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`YouTube Search API ${res.status}`);
  const data = (await res.json()) as {
    items?: Record<string, unknown>[];
    nextPageToken?: string;
  };
  const items = (data.items || [])
    .map((raw, idx) => mapVideoResource(raw, musicOnly ? 'Music' : 'Trending', idx, musicOnly))
    .filter((x): x is YouTubeVideoItem => x !== null);
  return { items, nextPageToken: data.nextPageToken || null };
}

export async function fetchYouTubeLikedVideos(
  accessToken: string,
  pageToken?: string | null
): Promise<YouTubePageResult> {
  const params = new URLSearchParams({
    part: 'snippet,contentDetails,statistics',
    myRating: 'like',
    maxResults: '16',
  });
  if (pageToken) params.set('pageToken', pageToken);

  const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`YouTube Liked API ${res.status}`);
  const data = (await res.json()) as {
    items?: Record<string, unknown>[];
    nextPageToken?: string;
  };
  const items = (data.items || [])
    .map((raw, idx) => mapVideoResource(raw, 'Trending', idx, false))
    .filter((x): x is YouTubeVideoItem => x !== null);
  return { items, nextPageToken: data.nextPageToken || null };
}

export async function fetchYouTubeSubscriptions(
  accessToken: string
): Promise<YouTubeSubscriptionItem[]> {
  const params = new URLSearchParams({
    part: 'snippet',
    mine: 'true',
    maxResults: '20',
  });
  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/subscriptions?${params.toString()}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) throw new Error(`YouTube Subscriptions API ${res.status}`);
  const data = (await res.json()) as { items?: Record<string, unknown>[] };
  return (data.items || []).map((raw, idx) => {
    const snippet = (raw.snippet || {}) as Record<string, unknown>;
    const resourceId = (snippet.resourceId || {}) as Record<string, unknown>;
    const thumbs = (snippet.thumbnails || {}) as Record<string, { url?: string }>;
    return {
      id: String(raw.id || `sub-${idx}`),
      channelId: String(resourceId.channelId || ''),
      title: String(snippet.title || 'Channel'),
      thumbnail: thumbs.medium?.url || thumbs.default?.url || '',
    };
  });
}
