import type { FestivalItem } from '../data/stvCatalog';

interface DatedFestivalDef {
  name: string;
  hindi: string;
  accent: string;
  /** Month (1-12) and Day (1-31), optionally scoped by year for lunar Indian festivals */
  dates: Array<{ year?: number; month: number; day: number }>;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const INDIAN_FESTIVAL_CALENDAR: DatedFestivalDef[] = [
  {
    name: 'New Year Day',
    hindi: 'नव वर्ष',
    accent: '#38bdf8',
    dates: [{ month: 1, day: 1 }],
  },
  {
    name: 'Makar Sankranti',
    hindi: 'मकर संक्रांति',
    accent: '#f59e0b',
    dates: [{ month: 1, day: 14 }],
  },
  {
    name: 'Republic Day',
    hindi: 'गणतंत्र दिवस',
    accent: '#10b981',
    dates: [{ month: 1, day: 26 }],
  },
  {
    name: 'Maha Shivaratri',
    hindi: 'महाशिवरात्रि',
    accent: '#8b5cf6',
    dates: [
      { year: 2025, month: 2, day: 26 },
      { year: 2026, month: 2, day: 15 },
      { year: 2027, month: 3, day: 6 },
      { year: 2028, month: 2, day: 23 },
    ],
  },
  {
    name: 'Holi Festival',
    hindi: 'होली',
    accent: '#ec4899',
    dates: [
      { year: 2025, month: 3, day: 14 },
      { year: 2026, month: 3, day: 4 },
      { year: 2027, month: 3, day: 22 },
      { year: 2028, month: 3, day: 11 },
    ],
  },
  {
    name: 'Ram Navami',
    hindi: 'राम नवमी',
    accent: '#f97316',
    dates: [
      { year: 2025, month: 4, day: 6 },
      { year: 2026, month: 3, day: 26 },
      { year: 2027, month: 4, day: 15 },
      { year: 2028, month: 4, day: 3 },
    ],
  },
  {
    name: 'Eid al-Fitr',
    hindi: 'ईद-उल-फितर',
    accent: '#22c55e',
    dates: [
      { year: 2025, month: 3, day: 31 },
      { year: 2026, month: 3, day: 20 },
      { year: 2027, month: 3, day: 10 },
      { year: 2028, month: 2, day: 27 },
    ],
  },
  {
    name: 'Independence Day',
    hindi: 'स्वतंत्रता दिवस',
    accent: '#16a34a',
    dates: [{ month: 8, day: 15 }],
  },
  {
    name: 'Raksha Bandhan',
    hindi: 'रक्षा बंधन',
    accent: '#f472b6',
    dates: [
      { year: 2025, month: 8, day: 9 },
      { year: 2026, month: 8, day: 28 },
      { year: 2027, month: 8, day: 17 },
      { year: 2028, month: 8, day: 5 },
    ],
  },
  {
    name: 'Janmashtami',
    hindi: 'कृष्ण जन्माष्टमी',
    accent: '#6366f1',
    dates: [
      { year: 2025, month: 8, day: 16 },
      { year: 2026, month: 9, day: 4 },
      { year: 2027, month: 8, day: 25 },
      { year: 2028, month: 8, day: 13 },
    ],
  },
  {
    name: 'Ganesh Chaturthi',
    hindi: 'गणेश चतुर्थी',
    accent: '#fb923c',
    dates: [
      { year: 2025, month: 8, day: 27 },
      { year: 2026, month: 9, day: 14 },
      { year: 2027, month: 9, day: 4 },
      { year: 2028, month: 8, day: 23 },
    ],
  },
  {
    name: 'Gandhi Jayanti',
    hindi: 'गांधी जयंती',
    accent: '#0ea5e9',
    dates: [{ month: 10, day: 2 }],
  },
  {
    name: 'Dussehra',
    hindi: 'विजयादशमी',
    accent: '#ef4444',
    dates: [
      { year: 2025, month: 10, day: 2 },
      { year: 2026, month: 10, day: 20 },
      { year: 2027, month: 10, day: 10 },
      { year: 2028, month: 9, day: 28 },
    ],
  },
  {
    name: 'Diwali Festival',
    hindi: 'दीपावली',
    accent: '#fbbf24',
    dates: [
      { year: 2025, month: 10, day: 20 },
      { year: 2026, month: 11, day: 8 },
      { year: 2027, month: 10, day: 29 },
      { year: 2028, month: 10, day: 17 },
    ],
  },
  {
    name: 'Chhath Puja',
    hindi: 'छठ पूजा',
    accent: '#eab308',
    dates: [
      { year: 2025, month: 10, day: 27 },
      { year: 2026, month: 11, day: 15 },
      { year: 2027, month: 11, day: 4 },
      { year: 2028, month: 10, day: 24 },
    ],
  },
  {
    name: 'Guru Nanak Jayanti',
    hindi: 'गुरु नानक जयंती',
    accent: '#f59e0b',
    dates: [
      { year: 2025, month: 11, day: 5 },
      { year: 2026, month: 11, day: 24 },
      { year: 2027, month: 11, day: 14 },
      { year: 2028, month: 11, day: 2 },
    ],
  },
  {
    name: 'Christmas Day',
    hindi: 'क्रिसमस',
    accent: '#f43f5e',
    dates: [{ month: 12, day: 25 }],
  },
];

function formatDaysLeft(diffDays: number): string {
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  return `${diffDays}d`;
}

function resolveNextOccurrence(def: DatedFestivalDef, todayStart: Date): Date {
  const curYear = todayStart.getFullYear();
  const candidates: Date[] = [];

  for (const yr of [curYear, curYear + 1, curYear + 2]) {
    const exact = def.dates.find((d) => d.year === yr);
    if (exact) {
      candidates.push(new Date(yr, exact.month - 1, exact.day));
      continue;
    }
    const fixed = def.dates.find((d) => d.year === undefined);
    if (fixed) {
      candidates.push(new Date(yr, fixed.month - 1, fixed.day));
      continue;
    }
    // Fallback if beyond 2028: use last known month/day in year
    const last = def.dates[def.dates.length - 1];
    candidates.push(new Date(yr, last.month - 1, last.day));
  }

  for (const dt of candidates) {
    if (dt.getTime() >= todayStart.getTime()) return dt;
  }
  return candidates[candidates.length - 1];
}

export function computeUpcomingFestivals(now: Date = new Date()): FestivalItem[] {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msPerDay = 86400000;

  return INDIAN_FESTIVAL_CALENDAR.map((def) => {
    const nextDate = resolveNextOccurrence(def, todayStart);
    const diffDays = Math.round((nextDate.getTime() - todayStart.getTime()) / msPerDay);
    const dd = String(nextDate.getDate()).padStart(2, '0');
    const mon = MONTH_SHORT[nextDate.getMonth()] || 'Jan';
    return {
      name: def.name,
      hindi: def.hindi,
      date: `${dd} ${mon}`,
      daysLeft: formatDaysLeft(diffDays),
      accent: def.accent,
      _sortDays: diffDays,
    };
  })
    .sort((a, b) => a._sortDays - b._sortDays)
    .map(({ _sortDays: _unused, ...item }) => item);
}
