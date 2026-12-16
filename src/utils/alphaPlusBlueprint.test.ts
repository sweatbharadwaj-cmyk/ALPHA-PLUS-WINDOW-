import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALPHA_FONT_SCALE_MAP,
  CRYSTAL_THEMES_561,
  CRYSTAL_THEME_FAMILIES,
  DEFAULT_CRYSTAL_THEME_561,
  clampGlassOpacity,
  filterCrystalThemes561,
  getCrystalTheme561ById,
  resolveFontScaleFactor,
} from './themeCatalog';
import {
  HOME_WHEEL_STYLES,
  computeWheelMetrics,
  computeWheelSlot,
  getHomeWheelStyleMeta,
} from './wheelGeometry';
import {
  IMPLAYER_QUALITIES,
  IMPLAYER_QUALITY_SHORT,
  IMPLAYER_RATIOS,
  matchQualityToHlsLevel,
} from './iptvLogic';

test('Alpha + Theme Catalog provides 561 uniquely named themes across 11 families', () => {
  assert.equal(CRYSTAL_THEMES_561.length, 561);
  assert.equal(CRYSTAL_THEME_FAMILIES.length, 11);

  const ids = new Set(CRYSTAL_THEMES_561.map((t) => t.id));
  assert.equal(ids.size, 561, 'All 561 theme IDs must be unique');

  assert.equal(CRYSTAL_THEMES_561[0].code, '#001');
  assert.equal(CRYSTAL_THEMES_561[560].code, '#561');
  assert.equal(getCrystalTheme561ById('theme-561').code, '#561');
  assert.equal(getCrystalTheme561ById('non_existent').id, DEFAULT_CRYSTAL_THEME_561.id);

  const pearlFamily = filterCrystalThemes561('Crystal Pearl & Obsidian', '');
  assert.equal(pearlFamily.length, 61);
});

test('Glass Opacity (0%-100%) and Global Font Scale (S/M/B) helpers clamp & resolve accurately', () => {
  assert.equal(clampGlassOpacity(-25), 0);
  assert.equal(clampGlassOpacity(0), 0);
  assert.equal(clampGlassOpacity(35), 35);
  assert.equal(clampGlassOpacity(100), 100);
  assert.equal(clampGlassOpacity(180), 100);

  assert.equal(resolveFontScaleFactor('S'), ALPHA_FONT_SCALE_MAP.S);
  assert.equal(resolveFontScaleFactor('M'), 1);
  assert.equal(resolveFontScaleFactor('B'), ALPHA_FONT_SCALE_MAP.B);
  assert.ok(resolveFontScaleFactor('S') < resolveFontScaleFactor('M'));
  assert.ok(resolveFontScaleFactor('B') > resolveFontScaleFactor('M'));
});

test('All 8 Home Wheel styles (Golden, Round A/B/C, Square Classic/Round/Luxe/Glass) compute valid geometry', () => {
  assert.equal(HOME_WHEEL_STYLES.length, 8);
  assert.deepEqual(
    HOME_WHEEL_STYLES.map((s) => s.id),
    ['golden3d', 'round_a', 'round_b', 'round_c', 'classic', 'square_round', 'square_luxe', 'square_glass']
  );

  // Legacy 'h9' resolves cleanly to Round B
  assert.equal(getHomeWheelStyleMeta('h9').id, 'round_b');

  // Square styles use vertical 3:4 rounded-square crystal cards (itemW === Math.round(0.75 * itemH))
  for (const sqStyle of ['classic', 'square_round', 'square_luxe', 'square_glass'] as const) {
    const m = computeWheelMetrics(1440, 620, false, 44, sqStyle);
    assert.equal(m.itemH, m.orbSize);
    assert.equal(m.itemW, Math.round(0.75 * m.itemH));
    assert.ok(m.itemW < m.itemH);
    assert.ok(m.labelZoneH > 0);
  }

  // Round orb styles use circular medallions (itemW === itemH)
  for (const rdStyle of ['golden3d', 'round_a', 'round_b', 'round_c'] as const) {
    const m = computeWheelMetrics(1440, 620, false, 44, rdStyle);
    assert.equal(m.itemW, m.itemH);
  }

  // Center slot faces straight ahead and wings decrease strictly across all 8 styles
  for (const sMeta of HOME_WHEEL_STYLES) {
    const m = computeWheelMetrics(1440, 620, false, 44, sMeta.id);
    const center = computeWheelSlot(0, 0, 0, 10, m, 1440, false, sMeta.id);
    const wing1 = computeWheelSlot(1, 0, 0, 10, m, 1440, false, sMeta.id);
    const wing2 = computeWheelSlot(2, 0, 0, 10, m, 1440, false, sMeta.id);
    assert.equal(center.rotY, 0);
    assert.equal(center.scale, 1);
    assert.ok(wing1.scale < center.scale && wing2.scale < wing1.scale);
  }
});

test('IPTV+ Stretch default ratio & 4K (2160p) / 2K (1440p) quality matcher work properly', () => {
  assert.equal(IMPLAYER_RATIOS[0], 'Stretch');
  assert.ok(IMPLAYER_QUALITIES.includes('4K (2160p)'));
  assert.ok(IMPLAYER_QUALITIES.includes('2K (1440p)'));
  assert.equal(IMPLAYER_QUALITY_SHORT['4K (2160p)'], '4K');
  assert.equal(IMPLAYER_QUALITY_SHORT['2K (1440p)'], '2K');

  const levels = [
    { idx: 0, height: 480 },
    { idx: 1, height: 720 },
    { idx: 2, height: 1080 },
    { idx: 3, height: 1440 },
    { idx: 4, height: 2160 },
  ];

  assert.equal(matchQualityToHlsLevel('Auto (Best)', levels), -1);
  assert.equal(matchQualityToHlsLevel('4K (2160p)', levels), 4);
  assert.equal(matchQualityToHlsLevel('2K (1440p)', levels), 3);
  assert.equal(matchQualityToHlsLevel('1080p (FHD)', levels), 2);
  assert.equal(matchQualityToHlsLevel('720p (HD)', levels), 1);
  assert.equal(matchQualityToHlsLevel('480p (SD)', levels), 0);
});
