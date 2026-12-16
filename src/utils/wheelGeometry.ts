export type HomeWheelStyle = 'golden3d' | 'h9' | 'classic';

export interface HomeWheelStyleMeta {
  id: HomeWheelStyle;
  label: string;
  shortLabel: string;
  description: string;
  wingScales: readonly [number, number, number, number, number];
  wingTiltDegs: readonly [number, number, number, number, number];
  exposureWeights: readonly [number, number, number, number, number];
  perspectiveRatio: number;
}

export const HOME_WHEEL_STYLES: readonly HomeWheelStyleMeta[] = [
  {
    id: 'golden3d',
    label: 'Golden 3D CoverFlow',
    shortLabel: 'Golden 3D',
    description: 'Signature 9-orb 3D optical crystal spheres with inward architectural slant.',
    wingScales: [1.0, 0.84, 0.74, 0.65, 0.57],
    wingTiltDegs: [0, 38, 45, 51, 56],
    exposureWeights: [0, 1.50, 0.96, 0.92, 0.98],
    perspectiveRatio: 2.05,
  },
  {
    id: 'h9',
    label: 'Horizontal 9 (H9)',
    shortLabel: 'Horizontal 9',
    description: 'Full-height brushed champagne-gold medallion bar with classic 1.00 -> 0.46 ratios.',
    wingScales: [1.0, 0.77, 0.65, 0.55, 0.46],
    wingTiltDegs: [0, 38, 45, 51, 56],
    exposureWeights: [0, 1.38, 0.95, 0.90, 0.94],
    perspectiveRatio: 1.95,
  },
  {
    id: 'classic',
    label: 'Classic CoverFlow',
    shortLabel: 'Classic Cards',
    description: 'Classic vertical 3:4 rounded-square translucent crystal glass cards in a 3D CoverFlow fan.',
    wingScales: [1.0, 0.86, 0.75, 0.65, 0.56],
    wingTiltDegs: [0, 22, 32, 40, 46],
    exposureWeights: [0, 1.35, 1.02, 0.96, 0.94],
    perspectiveRatio: 2.25,
  },
] as const;

export function getHomeWheelStyleMeta(style: HomeWheelStyle = 'golden3d'): HomeWheelStyleMeta {
  return HOME_WHEEL_STYLES.find((s) => s.id === style) || HOME_WHEEL_STYLES[0];
}

export interface WheelStageMetrics {
  orbSize: number;
  labelZoneH: number;
  itemW: number;
  itemH: number;
  iconSize: number;
  perCardPx: number;
  localPerspectivePx: number;
  wheelOffsetY: number;
  style?: HomeWheelStyle;
}

export interface WheelSlotTransform {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  rotX: number;
  rotZ: number;
  opacity: number;
  zIndex: number;
  isCenter: boolean;
  absOffset: number;
}

export interface ProjectedOrbBounds {
  /** Projected half-width from orb center toward the screen center (receded inner edge for inward tilt) */
  innerHalf: number;
  /** Projected half-width from orb center toward the outer screen edge (closer outer edge for inward tilt) */
  outerHalf: number;
  /** Total visible horizontal width on screen after 3D Y-rotation + perspective */
  totalWidth: number;
  /** Projected vertical height of the taller outer edge after 3D perspective */
  nearEdgeHeight: number;
  /** Projected vertical height of the shorter receded inner edge after 3D perspective */
  farEdgeHeight: number;
}

export function clampWheel(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function modWheel(i: number, n: number): number {
  return ((i % n) + n) % n;
}

/**
 * Exact 3D perspective projection of an orb tilted INWARD by `turnDeg` around Y
 * (`rotY = -sign * turnDeg`):
 * - The INNER edge (facing center's shoulder) recedes into -Z (`farFactor`), appearing narrower & shorter.
 * - The OUTER edge (toward the viewport border) leans forward into +Z (`nearFactor`), appearing taller.
 */
export function projectOrbHorizontalBounds(
  orbSize: number,
  scale: number,
  turnDeg: number,
  perspectivePx: number
): ProjectedOrbBounds {
  const radius = 0.5 * orbSize * scale;
  const rad = (turnDeg * Math.PI) / 180;
  const dx = radius * Math.cos(rad);
  const dz = radius * Math.sin(rad);
  const nearFactor = perspectivePx / Math.max(1, perspectivePx - dz);
  const farFactor = perspectivePx / Math.max(1, perspectivePx + dz);
  const innerHalf = dx * farFactor;
  const outerHalf = dx * nearFactor;
  return {
    innerHalf,
    outerHalf,
    totalWidth: innerHalf + outerHalf,
    nearEdgeHeight: orbSize * scale * nearFactor,
    farEdgeHeight: orbSize * scale * farFactor,
  };
}

function computeWingQueueSteps(
  widthRefPx: number,
  localPerspectivePx: number,
  stageW: number,
  portrait: boolean,
  styleMeta: HomeWheelStyleMeta
): { steps: number[]; exposedFrac: number } {
  const bounds = styleMeta.wingScales.map((s, idx) =>
    projectOrbHorizontalBounds(widthRefPx, s, styleMeta.wingTiltDegs[idx], localPerspectivePx)
  );

  const fitSlots = portrait ? (stageW >= 580 ? 2 : 1) : 4;
  const edgePad = Math.max(4, Math.round(stageW * 0.004));
  const halfStage = Math.max(120, stageW * 0.5 - edgePad);
  const availableWingW = Math.max(widthRefPx * 0.24, halfStage - widthRefPx * 0.5);

  let weightedWidthSum = 0;
  for (let k = 1; k <= fitSlots; k++) {
    weightedWidthSum += bounds[k].totalWidth * styleMeta.exposureWeights[k];
  }

  const idealBase = weightedWidthSum > 0 ? availableWingW / weightedWidthSum : 0.56;
  const baseExposed = clampWheel(idealBase, 0.34, 0.78);

  const xPos: number[] = [0];
  const steps: number[] = [0];
  let prevOuterEdge = widthRefPx * 0.5;

  for (let k = 1; k < styleMeta.wingScales.length; k++) {
    const minSlotExp = k === 1 ? 0.53 : 0.34;
    const maxSlotExp = k === 1 ? 0.80 : 0.86;
    const slotExposed = clampWheel(baseExposed * styleMeta.exposureWeights[k], minSlotExp, maxSlotExp);
    const currOuterEdge = prevOuterEdge + slotExposed * bounds[k].totalWidth;
    const xk = currOuterEdge - bounds[k].outerHalf;
    steps.push(Math.max(widthRefPx * 0.09, xk - xPos[k - 1]));
    xPos.push(xPos[k - 1] + steps[k]);
    prevOuterEdge = xPos[k] + bounds[k].outerHalf;
  }

  return { steps, exposedFrac: baseExposed };
}

/**
 * Computes responsive hero orb/card dimensions & stage metrics shared across
 * Home, S.OTT+, S.Music+, and Radio 360° wheels.
 */
export function computeWheelMetrics(
  stageW: number,
  stageH: number,
  portrait: boolean,
  reserveBottomPx = 44,
  style: HomeWheelStyle = 'golden3d'
): WheelStageMetrics {
  const styleMeta = getHomeWheelStyleMeta(style);
  const bottomSafePx = Math.max(40, reserveBottomPx);
  const topSafePx = portrait ? 8 : 6;
  const maxOrbH = Math.max(180, Math.floor(stageH - bottomSafePx - topSafePx));

  const widthCap = portrait
    ? stageW >= 580
      ? Math.round(stageW * 0.46)
      : Math.round(stageW * 0.57)
    : Math.round(stageW * (style === 'h9' ? 0.39 : 0.375));

  const heightScale = style === 'h9' ? 0.99 : 0.97;
  const rawOrbSize = Math.min(Math.round(maxOrbH * heightScale), widthCap);
  const labelZoneH = style === 'classic' ? 44 : 0;
  const orbSize = Math.max(184, Math.min(rawOrbSize, maxOrbH));
  const itemH = orbSize;
  const itemW = style === 'classic' ? Math.round(itemH * 0.75) : orbSize;
  const iconSize =
    style === 'classic'
      ? Math.round(Math.min(itemW * 0.74, Math.max(96, itemH - labelZoneH) * 0.70))
      : style === 'h9'
      ? Math.round(orbSize * 0.78)
      : Math.round(orbSize * 0.82);
  const perCardPx = Math.max(88, itemW * 0.38);
  const localPerspectivePx = Math.round(itemH * styleMeta.perspectiveRatio);
  const wheelOffsetY = -Math.round((bottomSafePx - topSafePx) / 2);

  return {
    orbSize,
    labelZoneH,
    itemW,
    itemH,
    iconSize,
    perCardPx,
    localPerspectivePx,
    wheelOffsetY,
    style,
  };
}

/**
 * Exact 3D CoverFlow Shoulder-Queue slot transform supporting Golden 3D, H9, and Classic 3:4 Cards.
 */
export function computeWheelSlot(
  index: number,
  renderPos: number,
  renderVel: number,
  totalItems: number,
  metrics: WheelStageMetrics,
  stageW: number,
  portrait: boolean,
  styleOverride?: HomeWheelStyle
): WheelSlotTransform {
  const style = styleOverride || metrics.style || 'golden3d';
  const styleMeta = getHomeWheelStyleMeta(style);
  const { itemW, localPerspectivePx } = metrics;
  let u = index - renderPos;
  if (totalItems > 1) {
    u -= totalItems * Math.round(u / totalItems);
  }
  const a = Math.abs(u);
  const sign = u < 0 ? -1 : 1;

  const [s0, s1, s2, s3, s4] = styleMeta.wingScales;
  const minTailScale = style === 'h9' ? 0.42 : 0.48;
  const baseScale =
    a <= 1
      ? s0 + (s1 - s0) * a
      : a <= 2
      ? s1 + (s2 - s1) * (a - 1)
      : a <= 3
      ? s2 + (s3 - s2) * (a - 2)
      : Math.max(minTailScale, s3 + (s4 - s3) * clampWheel(a - 3, 0, 1.4));

  const velSquash = 1 - Math.min(Math.abs(renderVel) * 0.006, 0.03);
  const scale = baseScale * velSquash;

  const { steps } = computeWingQueueSteps(itemW, localPerspectivePx, stageW, portrait, styleMeta);
  const d1 = steps[1];
  const d2 = steps[2];
  const d3 = steps[3];
  const d4 = steps[4];

  const xL =
    a <= 1
      ? d1 * a
      : a <= 2
      ? d1 + d2 * (a - 1)
      : a <= 3
      ? d1 + d2 + d3 * (a - 2)
      : d1 + d2 + d3 + d4 * clampWheel(a - 3, 0, 1.4);

  const lean = clampWheel(-renderVel * 2.0, -6, 6);
  const [t0, t1, t2, t3, t4] = styleMeta.wingTiltDegs;
  const turnDeg =
    a <= 1
      ? t0 + (t1 - t0) * Math.pow(a, 0.85)
      : a <= 2
      ? t1 + (t2 - t1) * (a - 1)
      : a <= 3
      ? t2 + (t3 - t2) * (a - 2)
      : Math.min(60, t3 + (t4 - t3) * (a - 3));

  const rotY = a < 0.001 ? 0 : -sign * turnDeg + lean * Math.min(1, a);
  const rotX = a < 0.001 ? 0 : 1.0 + Math.min(1.8, a * 0.45);
  const rotZ = 0;
  const arcLiftY = 0;
  const depthZ =
    a < 0.001
      ? 0
      : a <= 1
      ? -Math.round(14 * a)
      : -Math.round(14 + Math.min(98, (a - 1) * 28));

  const baseAlpha = a < 1 ? 1 - 0.01 * a : Math.max(0.92, 0.99 - 0.022 * (a - 1));
  const isPhonePortrait = portrait && stageW < 580;
  const isTabletPortrait = portrait && stageW >= 580;
  const edgeFade = isPhonePortrait
    ? a > 1.95
      ? clampWheel((2.65 - a) / 0.7, 0, 1)
      : 1
    : isTabletPortrait
    ? a > 2.85
      ? clampWheel((3.55 - a) / 0.7, 0, 1)
      : 1
    : a > 4.15
    ? clampWheel((4.75 - a) / 0.6, 0, 1)
    : 1;
  const wrapFade = totalItems > 1 ? clampWheel((totalItems / 2 - a + 0.45) / 0.55, 0, 1) : 1;
  const opacity = clampWheel(baseAlpha * wrapFade * edgeFade, 0, 1);

  const zIndex = Math.round(200 - a * 30);
  const activeRoundedIdx = totalItems > 0 ? modWheel(Math.round(renderPos), totalItems) : 0;
  const isCenter = index === activeRoundedIdx && a < 0.35;

  return {
    x: sign * xL,
    y: arcLiftY,
    z: depthZ,
    scale,
    rotY,
    rotX,
    rotZ,
    opacity,
    zIndex,
    isCenter,
    absOffset: a,
  };
}
