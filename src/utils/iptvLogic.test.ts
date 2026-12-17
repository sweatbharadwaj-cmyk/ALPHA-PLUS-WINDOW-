import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IMPLAYER_RATIOS,
  IPTV_LUXURY_THEMES,
  classifyIptvChannelCategory,
  classifyStreamUrlKind,
  computeHorizontalWheelSlot,
  computeVerticalWheelSlot,
  cyclePreset,
  extractChannelCategories,
  extractOrderedCategories,
  filterIptvChannels,
  getXtreamHlsFallbackUrl,
  getXtreamTsSiblingUrl,
  hasAnyIptvCatalog,
  inferIptvMediaKind,
  mergeIptvBrowseChannels,
  parseIptvM3uText,
  pushRecentChannel,
  resolveMenuTabForMode,
  resolveMxSwipeGesture,
  rewriteHlsManifestLines,
  shortestWheelDelta,
  sortChannelsByCanonicalOrder,
  stepWheelIndex,
  validateXtreamCredentials,
  wrapIndex,
} from './iptvLogic';
import type { TvChannel } from '../data/stvCatalog';

const SAMPLE_CHANNELS: TvChannel[] = [
  {
    id: 'ch_1',
    number: 1,
    name: 'STAR PLUS . 4K',
    language: 'Hindi',
    category: 'Entertainment',
    source: 'IPTV',
    hd: true,
    nowPlaying: 'Anupamaa',
    nextUp: 'YRKKH',
    progress: 50,
    accent: '#e11d48',
    streamUrl: 'https://example.com/1.m3u8',
    fallbackUrl: 'https://example.com/fallback1.m3u8',
  },
  {
    id: 'ch_2',
    number: 2,
    name: '9XM Music HD',
    language: 'Hindi',
    category: 'Music',
    source: 'IPTV',
    hd: true,
    nowPlaying: 'Bollywood Hits',
    nextUp: 'Top 10',
    progress: 70,
    accent: '#f59e0b',
    streamUrl: 'https://example.com/2.m3u8',
    fallbackUrl: 'https://example.com/fallback2.m3u8',
  },
  {
    id: 'ch_3',
    number: 3,
    name: 'Sony MAX Movies',
    language: 'Hindi',
    category: 'Movies',
    source: 'IPTV',
    hd: true,
    nowPlaying: 'KGF Chapter 2',
    nextUp: 'RRR',
    progress: 35,
    accent: '#3b82f6',
    streamUrl: 'https://example.com/3.m3u8',
    fallbackUrl: 'https://example.com/fallback3.m3u8',
  },
];

test('wrapIndex and shortestWheelDelta wrap cleanly across boundaries', () => {
  assert.equal(wrapIndex(-1, 9), 8);
  assert.equal(wrapIndex(10, 9), 1);
  assert.equal(shortestWheelDelta(0, 8, 9), -1);
  assert.equal(shortestWheelDelta(8, 0, 9), 1);
  assert.equal(stepWheelIndex(0, -1, 5), 4);
  assert.equal(stepWheelIndex(4, 1, 5), 0);
});

test('computeHorizontalWheelSlot centers active orb and fans wings symmetrically', () => {
  const center = computeHorizontalWheelSlot(2, 2, {
    orbSize: 120,
    stageWidth: 1000,
    portrait: false,
    itemCount: 8,
  });
  const left = computeHorizontalWheelSlot(1, 2, {
    orbSize: 120,
    stageWidth: 1000,
    portrait: false,
    itemCount: 8,
  });
  const right = computeHorizontalWheelSlot(3, 2, {
    orbSize: 120,
    stageWidth: 1000,
    portrait: false,
    itemCount: 8,
  });

  assert.equal(center.isCenter, true);
  assert.equal(center.scale, 1);
  assert.equal(center.x, 0);
  assert.equal(center.rotateY, 0);

  assert.equal(left.isCenter, false);
  assert.equal(right.isCenter, false);
  assert.ok(left.x < 0 && right.x > 0);
  assert.equal(Math.round(left.x), -Math.round(right.x));
  assert.equal(Math.round(left.rotateY), -Math.round(right.rotateY));
  assert.ok(center.zIndex > left.zIndex);
});

test('computeVerticalWheelSlot keeps 2 center rows flat and tilts upper/lower rows symmetrically in 3D', () => {
  const mid = computeVerticalWheelSlot(0);
  const centerTop = computeVerticalWheelSlot(-0.5);
  const centerBottom = computeVerticalWheelSlot(0.5);
  const above = computeVerticalWheelSlot(-1.5);
  const below = computeVerticalWheelSlot(1.5);

  assert.equal(mid.scale, 1);
  assert.equal(mid.rotateX, 0);
  assert.equal(mid.isCenterBand, true);
  assert.equal(centerTop.rotateX, 0);
  assert.equal(centerTop.scale, 1);
  assert.equal(centerTop.isCenterBand, true);
  assert.equal(centerBottom.rotateX, 0);
  assert.equal(centerBottom.scale, 1);
  assert.equal(centerBottom.isCenterBand, true);

  assert.equal(above.isCenterBand, false);
  assert.equal(below.isCenterBand, false);
  assert.ok(above.scale < 1);
  assert.ok(below.scale < 1);
  assert.ok(above.rotateX > 14);
  assert.ok(below.rotateX < -14);
  assert.equal(Math.round(above.rotateX), -Math.round(below.rotateX));
});

test('resolveMxSwipeGesture distinguishes left brightness, right volume, and horizontal zap/seek', () => {
  const brightUp = resolveMxSwipeGesture({
    dx: 4,
    dy: -80,
    startX: 120,
    containerWidth: 800,
    containerHeight: 450,
    isLive: true,
    startBrightness: 100,
    startVolume: 50,
  });
  assert.equal(brightUp.kind, 'brightness');
  assert.ok((brightUp.nextValue ?? 0) > 100);

  const volDown = resolveMxSwipeGesture({
    dx: -3,
    dy: 90,
    startX: 650,
    containerWidth: 800,
    containerHeight: 450,
    isLive: true,
    startBrightness: 100,
    startVolume: 80,
  });
  assert.equal(volDown.kind, 'volume');
  assert.ok((volDown.nextValue ?? 100) < 80);

  const zapRight = resolveMxSwipeGesture({
    dx: 70,
    dy: 5,
    startX: 300,
    containerWidth: 800,
    containerHeight: 450,
    isLive: true,
    startBrightness: 100,
    startVolume: 80,
  });
  assert.equal(zapRight.kind, 'zap');
  assert.equal(zapRight.direction, 1);

  const seekLeft = resolveMxSwipeGesture({
    dx: -60,
    dy: 4,
    startX: 300,
    containerWidth: 800,
    containerHeight: 450,
    isLive: false,
    startBrightness: 100,
    startVolume: 80,
  });
  assert.equal(seekLeft.kind, 'seek');
  assert.equal(seekLeft.direction, -1);
});

test('validateXtreamCredentials rejects missing or invalid URLs and normalizes host/player_api inputs', () => {
  assert.equal(validateXtreamCredentials('', 'user', 'pass').ok, false);
  assert.equal(validateXtreamCredentials('not-a-url', 'user', 'pass').ok, false);
  assert.equal(validateXtreamCredentials('http://tv.example.com:8080', '', 'pass').ok, false);
  assert.equal(validateXtreamCredentials('http://tv.example.com:8080', 'user', '').ok, false);

  const valid = validateXtreamCredentials('http://tv.example.com:8080/', 'demo01', 'secret99', 'm3u8');
  assert.equal(valid.ok, true);
  assert.equal(valid.normalizedServer, 'http://tv.example.com:8080');
  assert.match(valid.m3uPlaylistUrl ?? '', /username=demo01&password=secret99&type=m3u_plus&output=m3u8$/);

  const bareHost = validateXtreamCredentials('tv.provider.net:8080/player_api.php', 'u1', 'p1', 'ts');
  assert.equal(bareHost.ok, true);
  assert.equal(bareHost.normalizedServer, 'http://tv.provider.net:8080');
  assert.equal(
    getXtreamHlsFallbackUrl('http://tv.provider.net:8080/live/u1/p1/4501.ts'),
    'http://tv.provider.net:8080/live/u1/p1/4501.m3u8'
  );
});

test('parseIptvM3uText parses EXTINF metadata, classifies mediaKind, and ignores non-http logos', () => {
  const m3u = `#EXTM3U
#EXTINF:-1 tvg-logo="https://img.example/star.png" group-title="India 4K",Star Gold 4K
https://stream.example.com/stargold/index.m3u8
#EXTINF:-1 group-title="Bollywood Movies",Jawan 4K
http://vod.example.com/movie/u/p/123.mp4
#EXTINF:-1 tvg-logo="javascript:alert(1)" group-title="Web Series",Mirzapur S1
http://vod.example.com/series/u/p/456.mp4`;

  const parsed = parseIptvM3uText(m3u, 'https://fallback.example/live.m3u8');
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].name, 'Star Gold 4K');
  assert.equal(parsed[0].category, 'India 4K');
  assert.equal(parsed[0].logoUrl, 'https://img.example/star.png');
  assert.equal(parsed[0].mediaKind, 'live');
  assert.equal(parsed[1].mediaKind, 'movie');
  assert.equal(parsed[2].mediaKind, 'series');
  assert.equal(parsed[2].logoUrl, undefined);
  assert.equal(inferIptvMediaKind('IN | HINDI HD', 'http://x.tv/live/u/p/1.m3u8'), 'live');
});

test('filterIptvChannels strictly separates Xtream Live, Movies, Series and filters by category', () => {
  assert.equal(cyclePreset(IMPLAYER_RATIOS, 'Stretch'), 'Fill');
  assert.equal(cyclePreset(IMPLAYER_RATIOS, '4:3'), 'Stretch');

  const recents = pushRecentChannel(['ch_2', 'ch_1'], 'ch_1', 3);
  assert.deepEqual(recents, ['ch_1', 'ch_2']);

  const favFiltered = filterIptvChannels({
    allChannels: SAMPLE_CHANNELS,
    section: 'FAV',
    query: '',
    favorites: ['ch_3'],
    recents,
  });
  assert.deepEqual(favFiltered.map((c) => c.id), ['ch_3']);

  const searchFiltered = filterIptvChannels({
    allChannels: SAMPLE_CHANNELS,
    section: 'LIVE',
    query: '9xm',
    favorites: [],
    recents,
  });
  assert.deepEqual(searchFiltered.map((c) => c.id), ['ch_2']);

  const xtreamMix: TvChannel[] = [
    { ...SAMPLE_CHANNELS[0], id: 'xl1', category: 'IN | HINDI HD', mediaKind: 'live' },
    { ...SAMPLE_CHANNELS[2], id: 'xm1', category: 'BOLLYWOOD 2025', mediaKind: 'movie' },
    { ...SAMPLE_CHANNELS[0], id: 'xs1', category: 'HINDI WEB SERIES', mediaKind: 'series', seriesId: '99' },
  ];

  assert.deepEqual(
    filterIptvChannels({ allChannels: xtreamMix, section: 'LIVE', query: '', favorites: [], recents: [] }).map((c) => c.id),
    ['xl1']
  );
  assert.deepEqual(
    filterIptvChannels({ allChannels: xtreamMix, section: 'MOVIES', query: '', favorites: [], recents: [] }).map((c) => c.id),
    ['xm1']
  );
  assert.deepEqual(
    filterIptvChannels({ allChannels: xtreamMix, section: 'SERIES', query: '', favorites: [], recents: [] }).map((c) => c.id),
    ['xs1']
  );
  assert.deepEqual(extractChannelCategories(xtreamMix), ['IN | HINDI HD', 'BOLLYWOOD 2025', 'HINDI WEB SERIES']);
});

test('canonical IPTV category ordering puts India Ent (+ Pak Hindi Ent only) -> Movies -> Sports -> News -> Kids -> Doc -> Music -> English -> Bhojpuri -> Haryanvi -> Punjabi -> Marathi -> Bhakti', () => {
  const mk = (id: string, name: string, category: string, language = 'IPTV'): TvChannel => ({
    ...SAMPLE_CHANNELS[0],
    id,
    name,
    category,
    language,
    hd: /4k|hd/i.test(name),
  });

  const scrambled: TvChannel[] = [
    mk('bhakti1', 'Aastha HD', 'Devotional'),
    mk('mar1', 'Zee Marathi HD', 'IN | MARATHI'),
    mk('pun1', 'PTC Punjabi HD', 'IN | PUNJABI'),
    mk('har1', 'Stage Haryanvi TV', 'Haryanvi'),
    mk('bho1', 'B4U Bhojpuri HD', 'Bhojpuri'),
    mk('en_news', 'BBC World News', 'UK | NEWS', 'English'),
    mk('en_mov', 'HBO HD', 'ENGLISH MOVIES', 'English'),
    mk('en_ent', 'Star World HD', 'ENGLISH ENT', 'English'),
    mk('in_doc', 'Discovery Channel HD', 'IN | DOCUMENTARY', 'Hindi'),
    mk('in_kids', 'Pogo Cartoon HD', 'IN | KIDS', 'Hindi'),
    mk('in_news', 'Aaj Tak HD', 'IN | HINDI NEWS', 'Hindi'),
    mk('in_spt', 'Star Sports 1 4K', 'IN | SPORTS', 'Hindi'),
    mk('in_mov', 'Star Gold 4K', 'IN | HINDI MOVIES', 'Hindi'),
    mk('pak_news', 'Geo News Live', 'PK | NEWS', 'Urdu'),
    mk('pak_ent', 'Hum TV HD', 'PK | ENTERTAINMENT', 'Urdu'),
    mk('in_ent_sd', 'Colors TV', 'IN | ENTERTAINMENT', 'Hindi'),
    mk('in_ent_4k', 'Star Plus 4K', 'IN | ENTERTAINMENT', 'Hindi'),
    mk('hi_mus', '9XM HD', 'IN | MUSIC', 'Hindi'),
  ];

  // Pakistan Entertainment joins India Entertainment, while Pakistan News stays International
  assert.equal(classifyIptvChannelCategory(scrambled.find((c) => c.id === 'pak_ent')!), 'india-entertainment');
  assert.equal(classifyIptvChannelCategory(scrambled.find((c) => c.id === 'pak_news')!), 'international');

  const sorted = sortChannelsByCanonicalOrder(scrambled);
  assert.deepEqual(
    sorted.map((c) => c.id),
    [
      'in_ent_4k', // 4K ranks first inside India Entertainment
      'pak_ent', // HD Pakistan Hindi/Urdu Entertainment inside India Entertainment
      'in_ent_sd', // SD India Entertainment
      'in_mov', // India Movies
      'in_spt', // India Sports
      'in_news', // India News
      'in_kids', // India Kids
      'in_doc', // India Documentary
      'hi_mus', // Hindi Music
      'en_ent', // English Entertainment
      'en_mov', // English Movies
      'en_news', // English News
      'bho1', // Regional #1: Bhojpuri
      'har1', // Regional #2: Haryanvi
      'pun1', // Regional #3: Punjabi
      'mar1', // Other Regional: Marathi
      'bhakti1', // Bhakti & Devotional
      'pak_news', // International
    ]
  );

  const orderedCats = extractOrderedCategories(scrambled);
  assert.deepEqual(
    orderedCats.map((c) => c.id),
    [
      'india-entertainment',
      'india-movies',
      'india-sports',
      'india-news',
      'india-kids',
      'india-documentary',
      'hindi-music',
      'english-entertainment',
      'english-movies',
      'english-news',
      'bhojpuri',
      'haryanvi',
      'punjabi',
      'marathi',
      'bhakti',
      'international',
    ]
  );

  // Filtering by canonical category ID returns exact bucket
  const regionalBhojpuri = filterIptvChannels({
    allChannels: scrambled,
    section: 'LIVE',
    query: '',
    favorites: [],
    recents: [],
    categoryFilter: 'bhojpuri',
  });
  assert.deepEqual(regionalBhojpuri.map((c) => c.id), ['bho1']);
});

test('classifyStreamUrlKind and Xtream sibling URL helpers resolve HLS, MPEG-TS, VOD, and extensionless Xtream URLs', () => {
  assert.equal(classifyStreamUrlKind('https://cdn.tv/live/index.m3u8?token=1'), 'hls');
  assert.equal(classifyStreamUrlKind('http://tv.host:8080/live/u/p/123.ts'), 'mpegts');
  assert.equal(classifyStreamUrlKind('http://tv.host:8080/movie/u/p/999.mp4'), 'vod');
  assert.equal(classifyStreamUrlKind('http://tv.host:8080/live/u/p/4501'), 'unknown');

  assert.equal(
    getXtreamHlsFallbackUrl('http://tv.host:8080/live/u/p/4501.ts'),
    'http://tv.host:8080/live/u/p/4501.m3u8'
  );
  assert.equal(
    getXtreamHlsFallbackUrl('http://tv.host:8080/live/u/p/4501'),
    'http://tv.host:8080/live/u/p/4501.m3u8'
  );
  assert.equal(
    getXtreamHlsFallbackUrl('http://tv.host:8080/u/p/4501'),
    'http://tv.host:8080/live/u/p/4501.m3u8'
  );
  assert.equal(
    getXtreamTsSiblingUrl('http://tv.host:8080/live/u/p/4501.m3u8'),
    'http://tv.host:8080/live/u/p/4501.ts'
  );
  assert.equal(
    getXtreamTsSiblingUrl('http://tv.host:8080/live/u/p/4501'),
    'http://tv.host:8080/live/u/p/4501.ts'
  );
});

test('rewriteHlsManifestLines routes extensionless variant playlists to /api/radio/hls, segments to /api/radio/stream, and propagates ua', () => {
  const master = [
    '#EXTM3U',
    '#EXT-X-VERSION:3',
    '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="Hindi",URI="audio/track1"',
    '#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1920x1080',
    'tracks-v1a1/mono?token=abc',
    '#EXT-X-KEY:METHOD=AES-128,URI="https://keys.example.com/k.key"',
    '#EXTINF:6.0,',
    'seg_001.ts',
    'javascript:alert(1)',
  ].join('\n');

  const rewritten = rewriteHlsManifestLines(
    master,
    'https://origin.example.com/live/ch1/index.m3u8',
    'TiviMate/5.1.0'
  );
  const lines = rewritten.split('\n');

  assert.match(
    lines[2],
    /URI="\/api\/radio\/hls\?url=https%3A%2F%2Forigin\.example\.com%2Flive%2Fch1%2Faudio%2Ftrack1&ua=TiviMate%2F5\.1\.0"/
  );
  // Extensionless variant right after #EXT-X-STREAM-INF MUST go through /api/radio/hls!
  assert.equal(
    lines[4],
    '/api/radio/hls?url=https%3A%2F%2Forigin.example.com%2Flive%2Fch1%2Ftracks-v1a1%2Fmono%3Ftoken%3Dabc&ua=TiviMate%2F5.1.0'
  );
  // Encryption key goes through /api/radio/stream
  assert.match(
    lines[5],
    /URI="\/api\/radio\/stream\?url=https%3A%2F%2Fkeys\.example\.com%2Fk\.key&ua=TiviMate%2F5\.1\.0"/
  );
  // Media segment goes through /api/radio/stream
  assert.equal(
    lines[7],
    '/api/radio/stream?url=https%3A%2F%2Forigin.example.com%2Flive%2Fch1%2Fseg_001.ts&ua=TiviMate%2F5.1.0'
  );
  // Unsafe javascript: scheme is stripped
  assert.equal(lines[8], '');
});

test('IPTV_LUXURY_THEMES defines 6 unique non-brown flagship themes defaulting to Midnight Royal', () => {
  assert.equal(IPTV_LUXURY_THEMES.length, 6);
  assert.equal(IPTV_LUXURY_THEMES[0].id, 'midnight-royal');
  const uniqueIds = new Set(IPTV_LUXURY_THEMES.map((t) => t.id));
  assert.equal(uniqueIds.size, 6);
});

test('parseIptvM3uText handles HLS media manifests, relative paths, and bare stream URLs cleanly', () => {
  const hlsManifest = `\uFEFF#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:100
#EXTINF:6.0,
segment100.ts`;
  const hlsParsed = parseIptvM3uText(
    hlsManifest,
    'https://cdn.example.com/live/aajtak/index.m3u8',
    'https://cdn.example.com/live/aajtak/index.m3u8'
  );
  assert.equal(hlsParsed.length, 1);
  assert.equal(hlsParsed[0].streamUrl, 'https://cdn.example.com/live/aajtak/index.m3u8');
  assert.match(hlsParsed[0].name, /aajtak/i);

  const relativeM3u = `#EXTM3U
#EXTINF:-1 group-title="News",Custom News
channels/news.m3u8`;
  const relParsed = parseIptvM3uText(
    relativeM3u,
    'https://host.example.com/playlists/in.m3u',
    'https://host.example.com/playlists/in.m3u'
  );
  assert.equal(relParsed.length, 1);
  assert.equal(relParsed[0].streamUrl, 'https://host.example.com/playlists/channels/news.m3u8');

  const bareParsed = parseIptvM3uText(
    'https://live.example.com/stream/ddsports.m3u8',
    'https://live.example.com/stream/ddsports.m3u8',
    'https://live.example.com/stream/ddsports.m3u8'
  );
  assert.equal(bareParsed.length, 1);
  assert.equal(bareParsed[0].streamUrl, 'https://live.example.com/stream/ddsports.m3u8');
});

test('hasAnyIptvCatalog, mergeIptvBrowseChannels, and resolveMenuTabForMode keep Xtream and M3U channels persistent and menus section-aware', () => {
  assert.equal(hasAnyIptvCatalog({ customChannelsCount: 0, xtreamAccountsCount: 0, hasXtreamMeta: false }), false);
  assert.equal(hasAnyIptvCatalog({ customChannelsCount: 0, xtreamAccountsCount: 1, hasXtreamMeta: false }), true);
  assert.equal(hasAnyIptvCatalog({ customChannelsCount: 0, xtreamAccountsCount: 0, hasXtreamMeta: true }), true);

  const xtCh: TvChannel = { ...SAMPLE_CHANNELS[0], id: 'xt_1', xtreamAccountId: 'acc_1' };
  const m3uCh: TvChannel = { ...SAMPLE_CHANNELS[1], id: 'm3u_custom_1' };
  const merged = mergeIptvBrowseChannels({
    isXtreamServerBrowse: true,
    xtreamQueryItems: [xtCh],
    localFilteredChannels: [m3uCh, xtCh],
  });
  assert.deepEqual(merged.map((c) => c.id), ['m3u_custom_1', 'xt_1']);

  assert.equal(resolveMenuTabForMode('JIOTV'), 'JIOTV');
  assert.equal(resolveMenuTabForMode('RADIO'), 'RADIO');
  assert.equal(resolveMenuTabForMode('IPTV'), 'IPTV');
  assert.equal(resolveMenuTabForMode('YTTV'), 'YTTV');
  assert.equal(resolveMenuTabForMode('SOTT'), 'SOTT_MUSIC');
  assert.equal(resolveMenuTabForMode('SMUSIC'), 'SOTT_MUSIC');
  assert.equal(resolveMenuTabForMode('OFFVIDEO'), 'OFFLINE');
  assert.equal(resolveMenuTabForMode('HOME'), 'CONTROLS');
});

