import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNewTabSignInUrl,
  classifyGoogleAuthError,
  detectInIframe,
} from './googleAuthHelpers';
import {
  YT_PRO_CATEGORY_SPECS,
  channelIdToUploadsPlaylistId,
  formatYouTubeViewCount,
  interleaveFeedStreams,
  mapYouTubeApiResourceToVideoItem,
  parseIso8601Duration,
} from './youtubeDataFeed';
import { VIDEO_CATEGORIES, type VideoItem } from '../data/videos';

test('detectInIframe returns false for top-level window and true when embedded or cross-origin', () => {
  const selfObj = {};
  assert.equal(detectInIframe({ self: selfObj, top: selfObj }), false);
  assert.equal(detectInIframe({ self: {}, top: {} }), true);
  assert.equal(
    detectInIframe({
      get top() {
        throw new Error('SecurityError');
      },
      self: {},
    }),
    true
  );
});

test('buildNewTabSignInUrl preserves origin/path and appends ?mode=yttv', () => {
  assert.equal(
    buildNewTabSignInUrl('https://example.run.app/?foo=1', 'yttv'),
    'https://example.run.app/?foo=1&mode=yttv'
  );
  assert.equal(
    buildNewTabSignInUrl('https://example.run.app/', 'yttv'),
    'https://example.run.app/?mode=yttv'
  );
});

test('classifyGoogleAuthError handles popup-blocked without broken redirect copy and suggests new tab', () => {
  const embedded = classifyGoogleAuthError({ code: 'auth/popup-blocked' }, true, 'example.run.app');
  assert.equal(embedded.kind, 'popup-blocked');
  assert.equal(embedded.suggestNewTab, true);
  assert.equal(embedded.canRetry, true);
  assert.equal(embedded.message.toLowerCase().includes('redirecting'), false);

  const standalone = classifyGoogleAuthError({ code: 'auth/popup-blocked' }, false, 'example.run.app');
  assert.equal(standalone.kind, 'popup-blocked');
  assert.equal(standalone.canRetry, true);
  assert.equal(standalone.message.toLowerCase().includes('redirecting'), false);
});

test('classifyGoogleAuthError classifies popup-closed, unauthorized-domain, and network errors accurately', () => {
  const closed = classifyGoogleAuthError({ code: 'auth/popup-closed-by-user' }, false);
  assert.equal(closed.kind, 'popup-closed');
  assert.equal(closed.canRetry, true);

  const unauth = classifyGoogleAuthError({ code: 'auth/unauthorized-domain' }, true, 'preview.test');
  assert.equal(unauth.kind, 'unauthorized-domain');
  assert.equal(unauth.suggestNewTab, true);
  assert.equal(unauth.message.includes('preview.test'), true);

  const net = classifyGoogleAuthError({ code: 'auth/network-request-failed' }, false);
  assert.equal(net.kind, 'network');
  assert.equal(net.canRetry, true);
});

test('channelIdToUploadsPlaylistId converts UC channel IDs to UU uploads playlist IDs', () => {
  assert.equal(channelIdToUploadsPlaylistId('UC_x5XG1OV2P6uZZ5FSM9Ttw'), 'UU_x5XG1OV2P6uZZ5FSM9Ttw');
  assert.equal(channelIdToUploadsPlaylistId('PL1234567890'), null);
  assert.equal(channelIdToUploadsPlaylistId('UCshort'), null);
});

test('parseIso8601Duration and formatYouTubeViewCount format YouTube API fields cleanly', () => {
  assert.equal(parseIso8601Duration('PT14M5S'), '14:05');
  assert.equal(parseIso8601Duration('PT1H2M9S'), '1:02:09');
  assert.equal(parseIso8601Duration('P0D'), 'LIVE');
  assert.equal(parseIso8601Duration('PT0S'), 'LIVE');

  assert.equal(formatYouTubeViewCount('3750000'), '3.8M views');
  assert.equal(formatYouTubeViewCount('42500'), '43K views');
  assert.equal(formatYouTubeViewCount('950'), '950 views');
});

test('every YT TV category has a valid YouTube Data API spec', () => {
  for (const cat of VIDEO_CATEGORIES) {
    assert.ok(cat in YT_PRO_CATEGORY_SPECS, `Missing YouTube API spec for category: ${cat}`);
  }
  assert.equal(YT_PRO_CATEGORY_SPECS.Music.videoCategoryId, '10');
  assert.equal(YT_PRO_CATEGORY_SPECS.News.videoCategoryId, '25');
  assert.equal(YT_PRO_CATEGORY_SPECS['Cricket & Sports'].videoCategoryId, '17');
  assert.equal(YT_PRO_CATEGORY_SPECS.Gaming.videoCategoryId, '20');
  assert.equal(YT_PRO_CATEGORY_SPECS.Live.liveOnly, true);
});

test('mapYouTubeApiResourceToVideoItem maps videos, playlistItems, and skips private/deleted items', () => {
  const mapped = mapYouTubeApiResourceToVideoItem(
    {
      id: 'dQw4w9WgXcQ',
      snippet: {
        title: 'Official 4K Music Video',
        channelTitle: 'Top Artist',
        publishedAt: '2026-12-10T10:00:00Z',
        thumbnails: {
          high: { url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg' },
        },
      },
      contentDetails: { duration: 'PT3M33S' },
      statistics: { viewCount: '1500000' },
    },
    'Music',
    { isMusic: true, nowMs: Date.parse('2026-12-12T10:00:00Z') }
  );

  assert.ok(mapped);
  assert.equal(mapped.id, 'dQw4w9WgXcQ');
  assert.equal(mapped.duration, '3:33');
  assert.equal(mapped.views, '1.5M views');
  assert.equal(mapped.publishedAt, '2d ago');
  assert.equal(mapped.kind, 'music');

  const deleted = mapYouTubeApiResourceToVideoItem(
    {
      id: 'abc12345678',
      snippet: { title: 'Deleted video', channelTitle: 'Nobody' },
    },
    'For You'
  );
  assert.equal(deleted, null);
});

test('interleaveFeedStreams blends subscription uploads, popular videos, and liked videos without duplicates', () => {
  const makeItem = (id: string): VideoItem => ({
    id,
    title: id,
    channel: 'Ch',
    channelInitials: 'CH',
    channelAccent: '#0284C7',
    views: '1K views',
    publishedAt: '1h ago',
    duration: '5:00',
    category: 'For You',
    thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    fallbackThumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    description: id,
    kind: 'video',
  });

  const merged = interleaveFeedStreams(
    [
      [makeItem('sub1'), makeItem('sub2')],
      [makeItem('pop1'), makeItem('sub1'), makeItem('pop2')],
      [makeItem('like1')],
    ],
    10
  );

  assert.deepEqual(
    merged.map((m) => m.id),
    ['sub1', 'pop1', 'like1', 'sub2', 'pop2']
  );
});
