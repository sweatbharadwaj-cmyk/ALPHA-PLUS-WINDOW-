export type HomeWheelStyle =
  | 'golden3d'
  | 'round_a'
  | 'round_b'
  | 'round_c'
  | 'classic'
  | 'square_round'
  | 'square_luxe'
  | 'square_glass';

export interface HomeWheelStyleMeta {
  id: HomeWheelStyle;
  label: string;
  shortLabel: string;
  subLabel: string;
  kind: 'round' | 'square';
  description: string;
  wingScales: readonly [number, number, number, number, number];
  wingTiltDegs: readonly [number, number, number, number, number];
  exposureWeights: readonly [number, number, number, number, number];
  perspectiveRatio: number;
}

export const HOME_WHEEL_STYLES: readonly HomeWheelStyleMeta[] = [
  {
    id: 'golden3d',
    label: 'Golden',
    shortLabel: 'Golden',
    subLabel: '24K Gold 3D',
    kind: 'round',
    description: '24K burnished gold optical crystal spheres with inward architectural slant.',
    wingScales: [1.0, 0.84, 0.74, 0.65, 0.57],
    wingTiltDegs: [0, 38, 45, 51, 56],
    exposureWeights: [0, 1.50, 0.96, 0.92, 0.98],
    perspectiveRatio: 2.05,
  },
  {
    id: 'round_a',
    label: 'Round A',
    shortLabel: 'Round A',
    subLabel: 'Arctic +8%',
    kind: 'round',
    description: 'Arctic sapphire-cyan crystal orbs with silver brushed halo and +8% wing opening.',
    wingScales: [1.0, 0.83, 0.72, 0.63, 0.54],
    wingTiltDegs: [0, 34, 42, 48, 54],
    exposureWeights: [0, 1.58, 1.04, 0.98, 1.02],
    perspectiveRatio: 2.1,
  },
  {
    id: 'round_b',
    label: 'Round B',
    shortLabel: 'Round B',
    subLabel: 'Emerald +14%',
    kind: 'round',
    description: 'Royal emerald-champagne orbital crown rings with crisp +14% cascade spacing.',
    wingScales: [1.0, 0.79, 0.68, 0.58, 0.49],
    wingTiltDegs: [0, 36, 44, 50, 56],
    exposureWeights: [0, 1.64, 1.08, 1.02, 1.04],
    perspectiveRatio: 2.0,
  },
  {
    id: 'round_c',
    label: 'Round C',
    shortLabel: 'Round C',
    subLabel: 'Prism +22%',
    kind: 'round',
    description: 'Neon amethyst-rose faceted jewel discs with wide +22% open-wing showcase.',
    wingScales: [1.0, 0.81, 0.70, 0.61, 0.52],
    wingTiltDegs: [0, 30, 38, 45, 51],
    exposureWeights: [0, 1.72, 1.14, 1.08, 1.08],
    perspectiveRatio: 2.15,
  },
  {
    id: 'classic',
    label: 'Square',
    shortLabel: 'Square',
    subLabel: 'Classic Bevel',
    kind: 'square',
    description: 'Classic vertical 3:4 sapphire bevel crystal cards with glossy lower title strip.',
    wingScales: [1.0, 0.86, 0.75, 0.65, 0.56],
    wingTiltDegs: [0, 22, 32, 40, 46],
    exposureWeights: [0, 1.35, 1.02, 0.96, 0.94],
    perspectiveRatio: 2.25,
  },
  {
    id: 'square_round',
    label: 'Square Round',
    shortLabel: 'Square Round',
    subLabel: 'Pearl + Coin',
    kind: 'square',
    description: 'Frosted pearl-ice squircle cards housing floating 3D circular coin medallions.',
    wingScales: [1.0, 0.86, 0.76, 0.66, 0.57],
    wingTiltDegs: [0, 24, 34, 42, 48],
    exposureWeights: [0, 1.36, 1.00, 0.95, 0.94],
    perspectiveRatio: 2.22,
  },
  {
    id: 'square_luxe',
    label: 'Square Luxe',
    shortLabel: 'Square Luxe',
    subLabel: 'Obsidian Gold',
    kind: 'square',
    description: 'Deep obsidian-gold smoked crystal 3:4 cards with royal double-gold bezels.',
    wingScales: [1.0, 0.86, 0.76, 0.66, 0.57],
    wingTiltDegs: [0, 24, 33, 41, 47],
    exposureWeights: [0, 1.35, 1.00, 0.95, 0.94],
    perspectiveRatio: 2.24,
  },
  {
    id: 'square_glass',
    label: 'Square Glass',
    shortLabel: 'Square Glass',
    subLabel: 'Pure Prism',
    kind: 'square',
    description: 'Transparent rainbow-bordered pure crystal prism cards with floating labels.',
    wingScales: [1.0, 0.87, 0.77, 0.68, 0.59],
    wingTiltDegs: [0, 25, 34, 42, 48],
    exposureWeights: [0, 1.38, 1.00, 0.94, 0.92],
    perspectiveRatio: 2.2,
  },
] as const;

export function isSquareWheelStyle(style: HomeWheelStyle): boolean {
  return (
    style === 'classic' ||
    style === 'square_round' ||
    style === 'square_luxe' ||
    style === 'square_glass'
  );
}

export function normalizeHomeWheelStyle(style?: string): HomeWheelStyle {
  if (style === 'h9') return 'round_b';
  const found = HOME_WHEEL_STYLES.find((s) => s.id === style);
  return found ? found.id : 'golden3d';
}

export function getHomeWheelStyleMeta(style: HomeWheelStyle | string = 'golden3d'): HomeWheelStyleMeta {
  const normalized = normalizeHomeWheelStyle(style);
  return HOME_WHEEL_STYLES.find((s) => s.id === normalized) || HOME_WHEEL_STYLES[0];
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
  styleInput: HomeWheelStyle | string = 'golden3d'
): WheelStageMetrics {
  const style = normalizeHomeWheelStyle(styleInput);
  const styleMeta = getHomeWheelStyleMeta(style);
  const isSquare = isSquareWheelStyle(style);
  const bottomSafePx = Math.max(40, reserveBottomPx);
  const topSafePx = portrait ? 8 : 6;
  const maxOrbH = Math.max(180, Math.floor(stageH - bottomSafePx - topSafePx));

  const widthCap = portrait
    ? stageW >= 580
      ? Math.round(stageW * 0.46)
      : Math.round(stageW * 0.57)
    : Math.round(stageW * (style === 'round_c' ? 0.355 : style === 'round_b' ? 0.365 : 0.375));

  const heightScale = style === 'round_c' ? 0.94 : style === 'round_b' ? 0.96 : 0.97;
  const rawOrbSize = Math.min(Math.round(maxOrbH * heightScale), widthCap);
  const labelZoneH = isSquare ? 44 : 0;
  const orbSize = Math.max(184, Math.min(rawOrbSize, maxOrbH));
  const itemH = orbSize;
  const itemW = isSquare ? Math.round(itemH * 0.75) : orbSize;
  const iconSize = isSquare
    ? Math.round(Math.min(itemW * 0.76, Math.max(96, itemH - labelZoneH) * 0.72))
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
 * Exact 3D CoverFlow Shoulder-Queue slot transform supporting all 8 Wheel & Card styles.
 */
export function computeWheelSlot(
  index: number,
  renderPos: number,
  renderVel: number,
  totalItems: number,
  metrics: WheelStageMetrics,
  stageW: number,
  portrait: boolean,
  styleOverride?: HomeWheelStyle | string
): WheelSlotTransform {
  const style = normalizeHomeWheelStyle(styleOverride || metrics.style || 'golden3d');
  const styleMeta = getHomeWheelStyleMeta(style);
  const { itemW, localPerspectivePx } = metrics;
  let u = index - renderPos;
  if (totalItems > 1) {
    u -= totalItems * Math.round(u / totalItems);
  }
  const a = Math.abs(u);
  const sign = u < 0 ? -1 : 1;

  const [s0, s1, s2, s3, s4] = styleMeta.wingScales;
  const minTailScale = style === 'round_b' ? 0.44 : 0.48;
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
