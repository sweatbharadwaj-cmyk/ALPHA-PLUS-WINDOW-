export type CrystalThemeFamily =
  | 'Violet & Rose'
  | 'Berry & Magenta'
  | 'Orchid & Lavender'
  | 'Ruby & Coral'
  | 'Peacock & Aqua'
  | 'Emerald & Mint'
  | 'Sapphire & Sky'
  | 'Sunset & Amber'
  | 'Rose Gold & Blush'
  | 'Aurora & Opal'
  | 'Crystal Pearl & Obsidian';

export type AlphaFontScale = 'S' | 'M' | 'B';

export const ALPHA_FONT_SCALE_MAP: Record<AlphaFontScale, number> = {
  S: 0.9,
  M: 1,
  B: 1.12,
};

export const ALPHA_FONT_SCALE_LABELS: Record<AlphaFontScale, string> = {
  S: 'Small',
  M: 'Medium',
  B: 'Big',
};

export function clampGlassOpacity(value: number): number {
  if (!Number.isFinite(value)) return 35;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function resolveFontScaleFactor(scale?: string | null): number {
  if (scale === 'S' || scale === 'M' || scale === 'B') {
    return ALPHA_FONT_SCALE_MAP[scale];
  }
  return 1;
}

export interface CrystalTheme500 {
  id: string;
  index: number; // 1..561
  code: string; // "#001".."#561"
  name: string;
  family: CrystalThemeFamily;
  swatch: string;
  accent: string;
  accentSoft: string;
  accentSecondary: string;
  accentGlow: string;
  background: string;
  orbIdle: string;
  orbActive: string;
  panelBg: string;
  panelBorder: string;
  dockBg: string;
  isLight: boolean;
  homeWash: [string, string, string];
}

export type CrystalTheme561 = CrystalTheme500;

export const CRYSTAL_THEME_FAMILIES: readonly CrystalThemeFamily[] = [
  'Violet & Rose',
  'Berry & Magenta',
  'Orchid & Lavender',
  'Ruby & Coral',
  'Peacock & Aqua',
  'Emerald & Mint',
  'Sapphire & Sky',
  'Sunset & Amber',
  'Rose Gold & Blush',
  'Aurora & Opal',
  'Crystal Pearl & Obsidian',
] as const;

interface FamilySpec {
  family: CrystalThemeFamily;
  /** Hue center & sweep for top/mid/deep crystal layers (never flat grey!) */
  h1Start: number;
  h1Span: number;
  h2Offset: number;
  accentOffset: number;
  satBase: number;
  lTop: number;
  lMid: number;
  lDeep: number;
  count: number;
  adjectives: readonly string[];
  nouns: readonly string[];
}

const FAMILY_SPECS: readonly FamilySpec[] = [
  {
    family: 'Violet & Rose',
    h1Start: 274,
    h1Span: 56,
    h2Offset: 42,
    accentOffset: 54,
    satBase: 72,
    lTop: 48,
    lMid: 34,
    lDeep: 23,
    count: 49, // + #001 flagship = 50
    adjectives: ['Crystal', 'Royal', 'Velvet', 'Luminous', 'Prism', 'Imperial', 'Silk', 'Radiant', 'Mystic', 'Diamond'],
    nouns: ['Violet Rose', 'Amethyst Pink', 'Plum Blossom', 'Orchid Mist', 'Berry Silk'],
  },
  {
    family: 'Berry & Magenta',
    h1Start: 312,
    h1Span: 44,
    h2Offset: -36,
    accentOffset: 24,
    satBase: 76,
    lTop: 49,
    lMid: 35,
    lDeep: 24,
    count: 50,
    adjectives: ['Berry', 'Fuchsia', 'Neon', 'Crystal', 'Plush', 'Jewel', 'Satin', 'Sparkling', 'Vibrant', 'Luxe'],
    nouns: ['Magenta Glow', 'Raspberry Glass', 'Hibiscus Crush', 'Pink Sapphire', 'Ruby Rose'],
  },
  {
    family: 'Orchid & Lavender',
    h1Start: 256,
    h1Span: 42,
    h2Offset: 38,
    accentOffset: 62,
    satBase: 68,
    lTop: 52,
    lMid: 38,
    lDeep: 26,
    count: 50,
    adjectives: ['Orchid', 'Lavender', 'Lilac', 'Iris', 'Wisteria', 'Celestial', 'Dreamy', 'Silken', 'Frost', 'Starlight'],
    nouns: ['Crystal Mist', 'Petal Prism', 'Mauve Quartz', 'Violet Bloom', 'Amethyst Veil'],
  },
  {
    family: 'Ruby & Coral',
    h1Start: 340,
    h1Span: 36,
    h2Offset: 24,
    accentOffset: 36,
    satBase: 74,
    lTop: 49,
    lMid: 35,
    lDeep: 24,
    count: 50,
    adjectives: ['Ruby', 'Coral', 'Crimson', 'Garnet', 'Scarlet', 'Cherry', 'Flamingo', 'Carnation', 'Carmine', 'Flame'],
    nouns: ['Velvet Rose', 'Crystal Coral', 'Hibiscus Red', 'Sunset Blush', 'Gemstone Glow'],
  },
  {
    family: 'Peacock & Aqua',
    h1Start: 176,
    h1Span: 42,
    h2Offset: 28,
    accentOffset: -18,
    satBase: 70,
    lTop: 45,
    lMid: 32,
    lDeep: 22,
    count: 50,
    adjectives: ['Peacock', 'Aqua', 'Turquoise', 'Lagoon', 'Teal', 'Caribbean', 'Glacier', 'Marine', 'Cyan', 'Mermaid'],
    nouns: ['Crystal Wave', 'Prism Tide', 'Azure Mist', 'Ocean Glass', 'Coral Reef'],
  },
  {
    family: 'Emerald & Mint',
    h1Start: 136,
    h1Span: 42,
    h2Offset: 32,
    accentOffset: 26,
    satBase: 68,
    lTop: 44,
    lMid: 32,
    lDeep: 21,
    count: 50,
    adjectives: ['Emerald', 'Jade', 'Mint', 'Malachite', 'Viridian', 'Spring', 'Beryl', 'Botanical', 'Verdant', 'Crystal'],
    nouns: ['Jewel Glow', 'Lagoon Leaf', 'Prism Mint', 'Forest Glass', 'Lotus Silk'],
  },
  {
    family: 'Sapphire & Sky',
    h1Start: 208,
    h1Span: 44,
    h2Offset: 36,
    accentOffset: -24,
    satBase: 74,
    lTop: 48,
    lMid: 34,
    lDeep: 23,
    count: 50,
    adjectives: ['Sapphire', 'Cobalt', 'Azure', 'Cerulean', 'Indigo', 'Periwinkle', 'Skyline', 'Royal', 'Horizon', 'Starlit'],
    nouns: ['Blue Crystal', 'Sky Prism', 'Cobalt Mist', 'Ocean Silk', 'Twilight Glass'],
  },
  {
    family: 'Sunset & Amber',
    h1Start: 14,
    h1Span: 40,
    h2Offset: -28,
    accentOffset: 22,
    satBase: 76,
    lTop: 49,
    lMid: 36,
    lDeep: 24,
    count: 50,
    adjectives: ['Sunset', 'Amber', 'Tangerine', 'Peach', 'Marigold', 'Saffron', 'Golden', 'Apricot', 'Topaz', 'Sunburst'],
    nouns: ['Rose Horizon', 'Crystal Amber', 'Coral Dawn', 'Honey Glass', 'Mango Glow'],
  },
  {
    family: 'Rose Gold & Blush',
    h1Start: 328,
    h1Span: 46,
    h2Offset: 32,
    accentOffset: 44,
    satBase: 66,
    lTop: 52,
    lMid: 38,
    lDeep: 26,
    count: 50,
    adjectives: ['Rose Gold', 'Champagne', 'Blush', 'Pearl', 'Peony', 'Sakura', 'Dusty Rose', 'Silk', 'Gilded', 'Velvet'],
    nouns: ['Crystal Sheen', 'Petal Glow', 'Champagne Pink', 'Quartz Rose', 'Lotus Mist'],
  },
  {
    family: 'Aurora & Opal',
    h1Start: 192,
    h1Span: 155,
    h2Offset: 98,
    accentOffset: 142,
    satBase: 76,
    lTop: 49,
    lMid: 35,
    lDeep: 24,
    count: 50,
    adjectives: ['Aurora', 'Opal', 'Prismatic', 'Iridescent', 'Nebula', 'Hologram', 'Rainbow', 'Spectra', 'Cosmic', 'Mirage'],
    nouns: ['Violet Dawn', 'Pink Borealis', 'Crystal Opal', 'Prism Halo', 'Starlight Glass'],
  },
  {
    family: 'Crystal Pearl & Obsidian',
    h1Start: 198,
    h1Span: 148,
    h2Offset: 54,
    accentOffset: -42,
    satBase: 60,
    lTop: 44,
    lMid: 30,
    lDeep: 19,
    count: 61, // 61 Crystal Pearl & Obsidian themes (561 total)
    adjectives: [
      'Frosted',
      'Obsidian',
      'Arctic',
      'Platinum',
      'Silver',
      'Champagne',
      'Diamond',
      'Moonstone',
      'Titanium',
      'Prism',
      'Crystal',
    ],
    nouns: [
      'Pearl Dome',
      'Obsidian Sheen',
      'Arctic Ice',
      'Studio Quartz',
      'Liquid Chrome',
      'Alpha Prism',
    ],
  },
];

function wrapHue(h: number): number {
  return ((Math.round(h) % 360) + 360) % 360;
}

function hsl(h: number, s: number, l: number): string {
  return `hsl(${wrapHue(h)}, ${Math.round(s)}%, ${Math.round(l)}%)`;
}

function hsla(h: number, s: number, l: number, a: number): string {
  return `hsla(${wrapHue(h)}, ${Math.round(s)}%, ${Math.round(l)}%, ${a})`;
}

function buildAll561CrystalThemes(): CrystalTheme500[] {
  const list: CrystalTheme500[] = [];

  // #001 Signature Flagship Default: Luminous Royal Plum Rose Crystal (Matches JIO TV 3D Glass Palette — ZERO black!)
  list.push({
    id: 'theme-001',
    index: 1,
    code: '#001',
    name: 'Crystal Royal Plum Rose',
    family: 'Violet & Rose',
    swatch: 'linear-gradient(135deg, #8b2660 0%, #5c1841 52%, #3a0d29 100%)',
    accent: '#fde68a',
    accentSoft: '#ffffff',
    accentSecondary: '#f9a8d4',
    accentGlow: 'rgba(255,220,242,0.52)',
    background:
      'radial-gradient(ellipse 78% 58% at 50% 0%, rgba(255,255,255,0.14) 0%, transparent 62%), linear-gradient(155deg, #5e1a42 0%, #481232 52%, #2f0921 100%)',
    orbIdle:
      'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.24) 0%, rgba(186,88,146,0.14) 50%, rgba(72,16,48,0.24) 100%)',
    orbActive:
      'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.38) 0%, rgba(216,112,172,0.24) 48%, rgba(92,22,62,0.34) 100%)',
    panelBg:
      'linear-gradient(148deg, rgba(255,255,255,0.16) 0%, rgba(176,82,138,0.14) 48%, rgba(68,14,46,0.28) 100%)',
    panelBorder: 'rgba(255,255,255,0.74)',
    dockBg: 'rgba(92, 22, 62, 0.34)',
    isLight: false,
    homeWash: ['#5e1a42', '#481232', '#2f0921'],
  });

  // Generate #002 .. #561 across all 11 curated crystal families
  let seq = 2;
  for (let fIdx = 0; fIdx < FAMILY_SPECS.length; fIdx++) {
    const spec = FAMILY_SPECS[fIdx];
    const countForFamily = spec.count;

    for (let i = 0; i < countForFamily; i++) {
      const idx = seq++;
      const t = i / Math.max(1, countForFamily - 1);
      const wave = ((i * 7) % 10) / 10;

      const h1 = wrapHue(spec.h1Start + t * spec.h1Span);
      const h2 = wrapHue(h1 + spec.h2Offset + (wave - 0.5) * 18);
      const h3 = wrapHue(h1 - 20 + wave * 34);
      const hAccent = wrapHue(h1 + spec.accentOffset);

      const s1 = Math.min(78, Math.max(46, spec.satBase + (wave - 0.4) * 12));
      const s2 = Math.min(82, Math.max(50, spec.satBase + 4));
      const lTop = Math.min(54, Math.max(36, spec.lTop + (wave - 0.5) * 8));
      const lMid = Math.min(42, Math.max(26, spec.lMid + (wave - 0.5) * 6));
      const lDeep = Math.min(30, Math.max(19, spec.lDeep + (wave - 0.5) * 4));

      const adj = spec.adjectives[i % spec.adjectives.length];
      const noun = spec.nouns[Math.floor(i / spec.adjectives.length) % spec.nouns.length];
      const variantNum = Math.floor(i / (spec.adjectives.length * spec.nouns.length));
      const baseName = `${adj} ${noun}`;
      const name = variantNum > 0 ? `${baseName} ${variantNum + 1}` : baseName;

      const cTop = hsl(h1, s1, lTop);
      const cMid = hsl(h2, s2, lMid);
      const cDeep = hsl(h3, Math.max(36, s1 - 6), lDeep);
      const accent = hsl(hAccent, 82, 80);
      const accentSoft = hsl(hAccent, 86, 92);

      const code = `#${String(idx).padStart(3, '0')}`;
      list.push({
        id: `theme-${String(idx).padStart(3, '0')}`,
        index: idx,
        code,
        name,
        family: spec.family,
        swatch: `linear-gradient(135deg, ${hsl(h1, s2, Math.min(72, lTop + 14))} 0%, ${hsl(h2, s2, Math.min(64, lTop + 6))} 52%, ${hsl(h3, s1, lMid + 4)} 100%)`,
        accent,
        accentSoft,
        accentSecondary: hsl(h2, 76, 84),
        accentGlow: hsla(hAccent, 85, 76, 0.52),
        background: `radial-gradient(ellipse 76% 56% at 50% 0%, rgba(255,255,255,0.14) 0%, transparent 62%), linear-gradient(155deg, ${cTop} 0%, ${cMid} 52%, ${cDeep} 100%)`,
        orbIdle:
          'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.06) 50%, rgba(255,255,255,0.02) 100%)',
        orbActive:
          'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.14) 48%, rgba(255,255,255,0.05) 100%)',
        panelBg:
          'linear-gradient(148deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.06) 48%, rgba(255,255,255,0.03) 100%)',
        panelBorder: 'rgba(255,255,255,0.68)',
        dockBg: 'rgba(255, 255, 255, 0.10)',
        isLight: false,
        homeWash: [cTop, cMid, cDeep],
      });
    }
  }

  return list;
}

export const CRYSTAL_THEMES_561: readonly CrystalTheme561[] = buildAll561CrystalThemes();

/** Backwards-compatible alias referencing the full 561 Alpha + Named Glass Theme catalog */
export const CRYSTAL_THEMES_500: readonly CrystalTheme500[] = CRYSTAL_THEMES_561;

export const DEFAULT_CRYSTAL_THEME_500: CrystalTheme500 = CRYSTAL_THEMES_561[0];
export const DEFAULT_CRYSTAL_THEME_561: CrystalTheme561 = CRYSTAL_THEMES_561[0];

export const APP_THEME_500_STORAGE_KEY = 'stv_app_theme_500_v1';

export function getCrystalTheme500ById(id?: string | null): CrystalTheme500 {
  if (!id) return DEFAULT_CRYSTAL_THEME_561;
  return CRYSTAL_THEMES_561.find((t) => t.id === id) || DEFAULT_CRYSTAL_THEME_561;
}

export const getCrystalTheme561ById = getCrystalTheme500ById;

export function filterCrystalThemes500(
  familyOrParams:
    | CrystalThemeFamily
    | 'ALL'
    | { family?: CrystalThemeFamily | 'ALL'; query?: string },
  queryArg?: string
): CrystalTheme500[] {
  const family =
    typeof familyOrParams === 'string' ? familyOrParams : familyOrParams.family;
  const query =
    typeof familyOrParams === 'string' ? queryArg : familyOrParams.query;
  const fam = family && family !== 'ALL' ? family : null;
  const q = (query || '').trim().toLowerCase();
  return CRYSTAL_THEMES_561.filter((t) => {
    if (fam && t.family !== fam) return false;
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.family.toLowerCase().includes(q) ||
      t.code.toLowerCase().includes(q) ||
      String(t.index).includes(q) ||
      t.id.includes(q)
    );
  });
}

export const filterCrystalThemes561 = filterCrystalThemes500;
