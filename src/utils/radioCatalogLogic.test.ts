import test from 'node:test';
import assert from 'node:assert/strict';
import { RADIO_STATIONS } from '../data/stvCatalog';
import { YOUTUBE_LIVE_RADIO_STATIONS } from '../data/youtubeLiveRadioChannels';
import { RADIO_CATEGORIES } from '../ytpro/data/musicHubs';
import {
  filterRadioStations,
  isYouTubeRadioStream,
  matchesRadioCategory,
  parseYouTubeRadioStream,
  toUnifiedRadioHubStation,
} from './radioCatalogLogic';

const FULL_POOL = [...RADIO_STATIONS, ...YOUTUBE_LIVE_RADIO_STATIONS];

test('parseYouTubeRadioStream parses yt-radio:// live query and fallback videoId', () => {
  assert.equal(isYouTubeRadioStream('yt-radio://live?q=Sanskar+TV+Live&v=abc12345678'), true);
  assert.equal(isYouTubeRadioStream('https://example.com/stream.m3u8'), false);

  const parsed = parseYouTubeRadioStream('yt-radio://live?q=Khatu+Shyam+Live+Aarti&v=xyz98765432');
  assert.deepEqual(parsed, {
    query: 'Khatu Shyam Live Aarti',
    fallbackVideoId: 'xyz98765432',
  });
});

test('Bhakti category contains at least 25 YouTube Live Bhakti radio channels', () => {
  const bhaktiAll = filterRadioStations(FULL_POOL, { category: 'Bhakti' });
  const ytLiveBhakti = bhaktiAll.filter((s) => isYouTubeRadioStream(s.stream));
  assert.ok(
    ytLiveBhakti.length >= 25,
    `Expected >= 25 YouTube Live Bhakti channels, got ${ytLiveBhakti.length}`
  );
  assert.ok(bhaktiAll.length >= 30, `Expected >= 30 total Bhakti stations, got ${bhaktiAll.length}`);
});

test('Every single one of the 16 top radio categories has live channels', () => {
  assert.equal(RADIO_CATEGORIES.length, 16);
  for (const cat of RADIO_CATEGORIES) {
    const matched = FULL_POOL.filter((s) => matchesRadioCategory(s, cat.id));
    assert.ok(
      matched.length > 0,
      `Expected at least 1 station in radio category "${cat.id}" (${cat.label}), got 0`
    );
  }
});

test('toUnifiedRadioHubStation preserves yt-radio stream URL and domain favicon fallback', () => {
  const sampleYt = YOUTUBE_LIVE_RADIO_STATIONS[0];
  const unified = toUnifiedRadioHubStation(sampleYt);
  assert.equal(unified.streamUrl, sampleYt.stream);
  assert.ok(unified.favicon && unified.favicon.startsWith('https://'));
});
