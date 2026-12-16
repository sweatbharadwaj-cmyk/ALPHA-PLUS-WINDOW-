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

test('All 3 Home Wheel styles (Golden 3D, Horizontal 9, Classic Round) compute valid geometry', () => {
  assert.equal(HOME_WHEEL_STYLES.length, 3);
  assert.deepEqual(
    HOME_WHEEL_STYLES.map((s) => s.id),
    ['golden3d', 'h9', 'classic']
  );

  // H9 exact MD wing ratios: 1.00, 0.77, 0.65, 0.55, 0.46
  const h9Meta = getHomeWheelStyleMeta('h9');
  assert.deepEqual([...h9Meta.wingScales], [1.0, 0.77, 0.65, 0.55, 0.46]);

  // Classic CoverFlow uses vertical 3:4 rounded-square crystal cards (itemW === Math.round(0.75 * itemH))
  const classicMetrics = computeWheelMetrics(1440, 620, false, 44, 'classic');
  assert.equal(classicMetrics.itemH, classicMetrics.orbSize);
  assert.equal(classicMetrics.itemW, Math.round(0.75 * classicMetrics.itemH));
  assert.ok(classicMetrics.itemW < classicMetrics.itemH);
  assert.ok(classicMetrics.labelZoneH > 0);

  // Golden 3D and H9 use circular medallions (itemW === itemH)
  const goldenMetrics = computeWheelMetrics(1440, 620, false, 44, 'golden3d');
  const h9Metrics = computeWheelMetrics(1440, 620, false, 44, 'h9');
  assert.equal(goldenMetrics.itemW, goldenMetrics.itemH);
  assert.equal(h9Metrics.itemW, h9Metrics.itemH);

  // Center slot faces straight ahead and wings decrease strictly across all 3 styles
  for (const style of ['golden3d', 'h9', 'classic'] as const) {
    const m = computeWheelMetrics(1440, 620, false, 44, style);
    const center = computeWheelSlot(0, 0, 0, 10, m, 1440, false, style);
    const wing1 = computeWheelSlot(1, 0, 0, 10, m, 1440, false, style);
    const wing2 = computeWheelSlot(2, 0, 0, 10, m, 1440, false, style);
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
