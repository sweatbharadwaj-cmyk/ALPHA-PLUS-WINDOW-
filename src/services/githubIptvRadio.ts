import { RadioCategory, RadioStation } from '../data/stvCatalog';

/**
 * Official Open-Source GitHub iptv-org M3U Playlists (Free-to-Air India, Music, Sports & News)
 */
export const GITHUB_IPTV_SOURCES = {
  india: 'https://iptv-org.github.io/iptv/countries/in.m3u',
  hindi: 'https://iptv-org.github.io/iptv/languages/hin.m3u',
  music: 'https://iptv-org.github.io/iptv/categories/music.m3u',
  sports: 'https://iptv-org.github.io/iptv/categories/sports.m3u',
  news: 'https://iptv-org.github.io/iptv/categories/news.m3u',
};

const ACCENT_PALETTE: [string, string][] = [
  ['#e11d48', '#facc15'],
  ['#0ea5e9', '#38bdf8'],
  ['#10b981', '#34d399'],
  ['#8b5cf6', '#ec4899'],
  ['#f97316', '#fde047'],
  ['#2563eb', '#06b6d4'],
  ['#db2777', '#fb7185'],
  ['#14b8a6', '#a7f3d0'],
];

const REGIONAL_KEYWORDS =
  /bhojpuri|punjabi|tashan|ptc|chakde|pitaara|balle|tabbar|haryanvi|haryana|tamil|sun music|7s music|isai|aaryaa|peppers|raj musix|k tv|polimer|puthiya|telugu|gemini|maa|tv9 telugu|malayalam|tunes 6|surya|asianet|manorama|kannada|udaya|marathi|jhakaas|majha|sangeet marathi|bangla|bengali|ananda|orange bangla|gujarati|odia|tarang|assam|urdu|mh\s?1|tara|rang|vaanavil|ultimate tv|wah punjabi|zb music/i;

const ENGLISH_KEYWORDS =
  /bbc|cnn|sky news|al jazeera|dw |euronews|wion|india today|ndtv 24x7|republic world|cnbc|bloomberg|france 24|mtv|vh1|trace|clubbing|deluxe|kiss|capital|heart|vevo|stingray|qello|now 80s|now 90s|english/i;

const HINDI_KEYWORDS =
  /9xm|9x jalwa|zoom|e24|b4u|mastiii|masti|zing|showbox|epic music|yrf music|shemaroo|boogle|dhoom|etv beats|etv music|songdew|insync|music india|mtv beats|aaj tak|abp news|ndtv india|dd news|dd sports|kabaddi|zee news|india tv|news18 india|republic bharat|tv9 bharat|good news|hindi|bollywood|sanskar|aastha|hare krsna|bharat/i;

const MUSIC_KEYWORDS =
  /music|fm|radio|9x|zoom|e24|mastiii|masti|mtv|vh1|zing|showbox|sangeet|tashan|jhakaas|jalwa|beats|b4u|yrf|filmi gaane|boogle|dhoom|songdew|insync|balle|tabbar|tarang music|tunes 6|isai|musix|dj|hits|songs|melod|bollywood|pop|rock|jazz|lofi|club|trace|vevo|stingray|qello|chakde|mh\s?1/i;

const SPORTS_KEYWORDS =
  /sport|cricket|kabaddi|ipl|dd sport|star sport|sony sport|sony ten|t sport|m sport|pk sport|ptv sport|geo super|willow|espn|euro ?sport|bein sport|fifa|red bull|tennis|dazn|fight|glory|boxing|hockey|football|racing|f1|moto|khel/i;

const NEWS_KEYWORDS =
  /news|tak|samachar|abp|ndtv|republic|wion|cnn|bbc|al jazeera|dw |sky news|tv9|india tv|zee news|bharat|polimer|asianet|majha|ananda|dd news|cnbc|times now|mirror now/i;

const BHAKTI_KEYWORDS =
  /bhakti|aastha|sanskar|satsang|hare krsna|iskcon|bhajan|aarti|devotional|spiritual|vedic|sharnam|shradha|shraddha|svbc|ttd|darshan|ramayan|hanuman|shiv|krishna|sai baba|gurbani|shabad|mh1 shraddha/i;

export function parseGithubM3u(
  text: string,
  sourceHint: 'india' | 'hindi' | 'music' | 'sports' | 'news' | 'custom',
  limit = 120
): RadioStation[] {
  const lines = text.split(/\r?\n/);
  const out: RadioStation[] = [];
  const seenNames = new Set<string>();

  let pendingName = '';
  let pendingLogo = '';
  let pendingGroup = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF')) {
      const logoMatch = line.match(/tvg-logo="([^"]+)"/i);
      const groupMatch = line.match(/group-title="([^"]+)"/i);
      const commaIdx = line.lastIndexOf(',');
      pendingLogo = logoMatch ? logoMatch[1].trim() : '';
      pendingGroup = groupMatch ? groupMatch[1].trim() : '';
      pendingName =
        commaIdx >= 0
          ? line
              .slice(commaIdx + 1)
              .replace(/\([^)]*\)/g, '')
              .replace(/\[[^\]]*\]/g, '')
              .trim()
          : '';
    } else if (line.startsWith('https://')) {
      const url = line;
      const name = pendingName || `GitHub Channel ${out.length + 1}`;
      const normKey = name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const combined = `${name} ${pendingGroup}`;

      const isMusic =
        sourceHint === 'music' ||
        /music/i.test(pendingGroup) ||
        MUSIC_KEYWORDS.test(combined);
      const isSports =
        sourceHint === 'sports' ||
        /sport/i.test(pendingGroup) ||
        SPORTS_KEYWORDS.test(combined);
      const isNews =
        sourceHint === 'news' ||
        /news/i.test(pendingGroup) ||
        NEWS_KEYWORDS.test(combined);

      const isBhakti =
        /religious|spiritual|devotional/i.test(pendingGroup) ||
        BHAKTI_KEYWORDS.test(combined);

      const shouldInclude = sourceHint === 'custom' || isMusic || isSports || isNews || isBhakti;

      if (shouldInclude && normKey && !seenNames.has(normKey)) {
        seenNames.add(normKey);

        let category: RadioCategory = 'MusicTV';
        let subRegion: string | undefined;

        if (isBhakti) {
          category = 'Bhakti';
          subRegion = 'Devotional TV Audio';
        } else if (isSports && !isMusic) {
          category = 'Sports';
          if (/dd sport|kabaddi|india|hindi|cricket|star sport|sony sport|sony ten|t sport|ptv|willow|khel/i.test(combined)) {
            subRegion = 'India & Cricket';
          } else {
            subRegion = 'World Sports';
          }
        } else if (isNews && !isMusic) {
          category = 'News';
          if (ENGLISH_KEYWORDS.test(combined)) subRegion = 'English News';
          else if (REGIONAL_KEYWORDS.test(combined)) subRegion = 'Regional News';
          else subRegion = 'Hindi News';
        } else if (/akashvani|all india radio|\bair\b/i.test(combined)) {
          category = 'AIR';
          subRegion = 'Regional AIR';
        } else if (REGIONAL_KEYWORDS.test(combined)) {
          category = 'MusicTV';
          subRegion = 'Bhojpuri & Regional';
        } else if (ENGLISH_KEYWORDS.test(combined) && !HINDI_KEYWORDS.test(combined)) {
          category = 'MusicTV';
          subRegion = 'English Music TV';
        } else if (sourceHint === 'music' && !HINDI_KEYWORDS.test(combined)) {
          category = 'MusicTV';
          subRegion = 'English Music TV';
        } else {
          category = 'MusicTV';
          subRegion = 'Hindi Music TV';
        }

        const [accent, accent2] = ACCENT_PALETTE[out.length % ACCENT_PALETTE.length];

        out.push({
          id: `gh_${sourceHint}_${normKey.slice(0, 18)}_${out.length}`,
          language: category,
          subRegion,
          channelType:
            category === 'Sports'
              ? 'sports-tv'
              : category === 'News'
              ? 'news-tv'
              : category === 'AIR'
              ? 'air'
              : 'music-tv',
          name,
          stream: url,
          genre:
            category === 'Sports'
              ? `${subRegion || 'Live Sports'} · Audio Mode`
              : category === 'News'
              ? `${subRegion || 'Live News'} · Audio Mode`
              : `${subRegion || category} · Audio Mode`,
          freq:
            category === 'Sports'
              ? 'SPORTS'
              : category === 'News'
              ? 'NEWS'
              : category === 'Bhakti'
              ? 'BHAKTI'
              : category === 'AIR'
              ? 'AIR'
              : 'MUSIC TV',
          accent,
          accent2,
          logoUrl:
            pendingLogo && /^https?:\/\//i.test(pendingLogo) ? pendingLogo : undefined,
          sourceTag: 'GitHub M3U',
        });

        if (out.length >= limit) break;
      }

      pendingName = '';
      pendingLogo = '';
      pendingGroup = '';
    } else if (line.startsWith('http://')) {
      pendingName = '';
      pendingLogo = '';
      pendingGroup = '';
    }
  }

  return out;
}

let cachedGithubStations: RadioStation[] | null = null;
let inflightPromise: Promise<RadioStation[]> | null = null;

export async function fetchLiveGithubIptvChannels(force = false): Promise<RadioStation[]> {
  if (!force && cachedGithubStations) return cachedGithubStations;
  if (!force && inflightPromise) return inflightPromise;

  inflightPromise = (async () => {
    const collected: RadioStation[] = [];
    const seen = new Set<string>();

    const fetchOne = async (
      url: string,
      hint: 'india' | 'hindi' | 'music' | 'sports' | 'news',
      cap: number
    ) => {
      try {
        const ctrl = new AbortController();
        const timer = window.setTimeout(() => ctrl.abort(), 7500);
        const res = await fetch(url, { signal: ctrl.signal });
        window.clearTimeout(timer);
        if (!res.ok) return;
        const txt = await res.text();
        const items = parseGithubM3u(txt, hint, cap);
        for (const st of items) {
          const k = st.name.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (!seen.has(k)) {
            seen.add(k);
            collected.push(st);
          }
        }
      } catch {
        // Keep built-in verified GitHub IPTV catalog if offline
      }
    };

    await Promise.all([
      fetchOne(GITHUB_IPTV_SOURCES.india, 'india', 120),
      fetchOne(GITHUB_IPTV_SOURCES.hindi, 'hindi', 60),
      fetchOne(GITHUB_IPTV_SOURCES.sports, 'sports', 45),
      fetchOne(GITHUB_IPTV_SOURCES.music, 'music', 35),
      fetchOne(GITHUB_IPTV_SOURCES.news, 'news', 24),
    ]);

    cachedGithubStations = collected;
    inflightPromise = null;
    return collected;
  })();

  return inflightPromise;
}
