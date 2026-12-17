import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOME_WHEEL_STYLES,
  computeWheelMetrics,
  computeWheelSlot,
  isSquareWheelStyle,
  modWheel,
  projectOrbHorizontalBounds,
} from './wheelGeometry';

function computeExposedFraction(
  prevX: number,
  prevOuter: number,
  currX: number,
  currInner: number,
  currOuter: number
): number {
  const prevRightEdge = prevX + prevOuter;
  const currRightEdge = currX + currOuter;
  const currTotalW = currInner + currOuter;
  return (currRightEdge - prevRightEdge) / currTotalW;
}

test('computeWheelMetrics sizes hero orb generously while leaving ample wing room for immediate ±1 pills', () => {
  const viewports = [
    { name: 'Desktop 1440', w: 1440, h: 761, portrait: false, reserve: 44, minOrb: 520, maxOrb: 560 },
    { name: 'Laptop 1280', w: 1280, h: 590, portrait: false, reserve: 44, minOrb: 465, maxOrb: 505 },
    { name: 'Tablet Landscape 1024', w: 1024, h: 620, portrait: false, reserve: 44, minOrb: 370, maxOrb: 405 },
    { name: 'Tablet Portrait 768', w: 768, h: 820, portrait: true, reserve: 42, minOrb: 345, maxOrb: 380 },
    { name: 'Mobile Portrait 390', w: 390, h: 560, portrait: true, reserve: 42, minOrb: 215, maxOrb: 240 },
  ];

  for (const vp of viewports) {
    const m = computeWheelMetrics(vp.w, vp.h, vp.portrait, vp.reserve);
    assert.ok(
      m.orbSize >= vp.minOrb && m.orbSize <= vp.maxOrb,
      `${vp.name}: expected orbSize in [${vp.minOrb}, ${vp.maxOrb}], got ${m.orbSize}`
    );
    const topEdge = vp.h / 2 + m.wheelOffsetY - m.orbSize / 2;
    const bottomEdge = vp.h / 2 + m.wheelOffsetY + m.orbSize / 2;
    const pillTop = vp.h - (vp.portrait ? 36 : 38);
    assert.ok(topEdge >= 4, `${vp.name}: orb top (${topEdge}) must not clip above stage`);
    assert.ok(
      bottomEdge <= pillTop + 2,
      `${vp.name}: orb bottom (${bottomEdge}) must clear slim lower pill top (${pillTop})`
    );
  }
});

test('wing pills (±1..±4) expose >= 52% of immediate ±1 pills while preserving 3D tilt, center-matched ratio, and edge-to-edge flow', () => {
  const cases = [
    { name: 'Desktop 1440', w: 1440, h: 761, portrait: false, maxSlotInView: 4, minOuterExposedPx: 60 },
    { name: 'Laptop 1280', w: 1280, h: 590, portrait: false, maxSlotInView: 4, minOuterExposedPx: 54 },
    { name: 'Tablet Landscape 1024', w: 1024, h: 620, portrait: false, maxSlotInView: 4, minOuterExposedPx: 44 },
    { name: 'Tablet Portrait 768', w: 768, h: 820, portrait: true, maxSlotInView: 2, minOuterExposedPx: 65 },
    { name: 'Mobile Portrait 390', w: 390, h: 560, portrait: true, maxSlotInView: 1, minOuterExposedPx: 72 },
  ];

  for (const vp of cases) {
    const metrics = computeWheelMetrics(vp.w, vp.h, vp.portrait, vp.portrait ? 42 : 44);
    const slots = [0, 1, 2, 3, 4].map((offset) =>
      computeWheelSlot(4 + offset, 4, 0, 9, metrics, vp.w, vp.portrait)
    );
    const left1 = computeWheelSlot(3, 4, 0, 9, metrics, vp.w, vp.portrait);

    // Exact left-right symmetry
    assert.equal(Math.round(left1.x), -Math.round(slots[1].x));
    assert.equal(Math.round(left1.rotY), -Math.round(slots[1].rotY));

    // Unmistakable angled 3D CoverFlow tilt (never flat/parallel!)
    assert.ok(left1.rotY >= 34 && slots[1].rotY <= -34, `${vp.name}: slot ±1 must stay tilted inward >= 34°`);
    assert.ok(
      Math.abs(slots[4].rotY) >= 52 && Math.abs(slots[4].rotY) <= 60,
      `${vp.name}: slot ±4 tilt should stay angled at 52..60°`
    );

    // Immediate ±1 sits close to center ratio (>= 88% projected height), and ±4 stays >= 60% of center height
    const b1 = projectOrbHorizontalBounds(metrics.orbSize, slots[1].scale, Math.abs(slots[1].rotY), metrics.localPerspectivePx);
    const b4 = projectOrbHorizontalBounds(metrics.orbSize, slots[4].scale, Math.abs(slots[4].rotY), metrics.localPerspectivePx);
    assert.ok(
      b1.nearEdgeHeight / metrics.orbSize >= 0.88 && b1.nearEdgeHeight / metrics.orbSize < 0.98,
      `${vp.name}: slot ±1 height ratio (${(b1.nearEdgeHeight / metrics.orbSize).toFixed(3)}) must sit right in center's ratio`
    );
    assert.ok(
      b4.nearEdgeHeight / metrics.orbSize >= 0.60,
      `${vp.name}: outermost slot ±4 height ratio (${(b4.nearEdgeHeight / metrics.orbSize).toFixed(3)}) must stay >= 60% of center`
    );
    assert.ok(
      slots[vp.maxSlotInView].opacity >= 0.9,
      `${vp.name}: outermost visible slot ±${vp.maxSlotInView} must stay bright & legible (opacity >= 0.9)`
    );

    // Strictly descending outer-edge heights & unmistakable 3D trapezoid slant
    let prevH = metrics.orbSize;
    for (let k = 1; k <= 4; k++) {
      const b = projectOrbHorizontalBounds(
        metrics.orbSize,
        slots[k].scale,
        Math.abs(slots[k].rotY),
        metrics.localPerspectivePx
      );
      assert.ok(
        b.nearEdgeHeight < prevH * 0.97,
        `${vp.name} slot ±${k}: projected height (${b.nearEdgeHeight.toFixed(1)}) must step down cleanly below ${prevH.toFixed(1)}`
      );
      assert.ok(
        b.nearEdgeHeight / b.farEdgeHeight >= 1.22,
        `${vp.name} slot ±${k}: 3D trapezoid taper ratio must be >= 1.22 so inward tilt is unmistakably visible`
      );
      prevH = b.nearEdgeHeight;
    }

    // Continuous non-cutting shoulder-queue flow: immediate ±1 clearly visible (>= 52%), light graceful overlap (<= 82%)
    let outerExposedPx = 0;
    for (let k = 1; k <= 4; k++) {
      const prev = slots[k - 1];
      const curr = slots[k];
      const prevB = projectOrbHorizontalBounds(metrics.orbSize, prev.scale, Math.abs(prev.rotY), metrics.localPerspectivePx);
      const currB = projectOrbHorizontalBounds(metrics.orbSize, curr.scale, Math.abs(curr.rotY), metrics.localPerspectivePx);
      const exposed = computeExposedFraction(prev.x, prevB.outerHalf, curr.x, currB.innerHalf, currB.outerHalf);
      const exposedPx = (curr.x + currB.outerHalf) - (prev.x + prevB.outerHalf);
      if (k === vp.maxSlotInView) outerExposedPx = exposedPx;
      const minExp = k === 1 ? 0.52 : 0.33;
      assert.ok(
        exposed >= minExp && exposed <= 0.87,
        `${vp.name} slot ±${k}: expected continuous ${(minExp * 100).toFixed(0)}%..87% exposed face, got ${(exposed * 100).toFixed(1)}%`
      );
    }

    assert.ok(
      outerExposedPx >= vp.minOuterExposedPx,
      `${vp.name}: outermost visible slot ±${vp.maxSlotInView} exposed width (${outerExposedPx.toFixed(1)}px) must be >= ${vp.minOuterExposedPx}px`
    );

    // Outermost guaranteed in-view slot reaches right near the viewport border
    const outerSlot = slots[vp.maxSlotInView];
    const outerBounds = projectOrbHorizontalBounds(
      metrics.orbSize,
      outerSlot.scale,
      Math.abs(outerSlot.rotY),
      metrics.localPerspectivePx
    );
    const outerEdge = outerSlot.x + outerBounds.outerHalf;
    const halfViewport = vp.w * 0.5;
    assert.ok(
      outerEdge <= halfViewport + 10,
      `${vp.name}: slot ±${vp.maxSlotInView} outer edge (${outerEdge.toFixed(1)}) must fit inside viewport half-width (${halfViewport})`
    );
    assert.ok(
      halfViewport - outerEdge <= 28,
      `${vp.name}: slot ±${vp.maxSlotInView} leaves too much empty corner space (${(halfViewport - outerEdge).toFixed(1)}px)`
    );
  }
});

test('computeWheelSlot wraps cleanly across index 0 and totalItems - 1 boundary', () => {
  const metrics = computeWheelMetrics(1280, 590, false, 44);
  const wrappedLeft = computeWheelSlot(8, 0, 0, 9, metrics, 1280, false);
  const directRight = computeWheelSlot(1, 0, 0, 9, metrics, 1280, false);
  assert.equal(modWheel(-1, 9), 8);
  assert.equal(Math.round(wrappedLeft.x), -Math.round(directRight.x));
  assert.equal(Math.round(wrappedLeft.rotY), -Math.round(directRight.rotY));
});

test('classic wheel style produces 3:4 rounded-square CoverFlow card dimensions (itemW < itemH)', () => {
  const metrics = computeWheelMetrics(1280, 720, false, 44, 'classic');
  assert.equal(metrics.itemH, metrics.orbSize);
  assert.equal(metrics.itemW, Math.round(0.75 * metrics.itemH));
  assert.ok(metrics.itemW < metrics.itemH);
  assert.equal(metrics.style, 'classic');
});

test('all 8 wheel styles produce distinct presets with valid metrics and symmetrical CoverFlow wings', () => {
  assert.equal(HOME_WHEEL_STYLES.length, 8);
  const subLabels = new Set(HOME_WHEEL_STYLES.map((s) => s.subLabel));
  assert.equal(subLabels.size, 8);

  for (const styleMeta of HOME_WHEEL_STYLES) {
    const m = computeWheelMetrics(1440, 740, false, 44, styleMeta.id);
    assert.equal(m.style, styleMeta.id);
    assert.ok(m.orbSize >= 184);
    if (isSquareWheelStyle(styleMeta.id)) {
      assert.ok(m.itemW < m.itemH, `${styleMeta.id} should be 3:4 card`);
      assert.equal(m.labelZoneH, 44);
    } else {
      assert.equal(m.itemW, m.itemH, `${styleMeta.id} should be circular orb`);
      assert.equal(m.labelZoneH, 0);
    }
    const left1 = computeWheelSlot(0, 1, 0, 9, m, 1440, false, styleMeta.id);
    const right1 = computeWheelSlot(2, 1, 0, 9, m, 1440, false, styleMeta.id);
    assert.equal(Math.round(left1.x), -Math.round(right1.x));
    assert.ok(left1.rotY > 0 && right1.rotY < 0);
  }
});
