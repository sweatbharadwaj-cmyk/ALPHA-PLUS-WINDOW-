// Builds iptv/renderer/data/india-channels.json for the S.TV tab from the public
// iptv-org playlists on GitHub (https://github.com/iptv-org/iptv), grouped the way the
// owner asked: "Hindi Entertainment", "Hindi Movies", "Hindi News", "English News",
// "Sports" (all together), regional languages, etc.
//
//   node scripts/build-stv-channels.js
//
// Only text playlists are downloaded; nothing is executed.
const fs = require("fs");
const path = require("path");

const BASE = "https://iptv-org.github.io/iptv";
const OUT = path.join(__dirname, "..", "iptv", "renderer", "data", "india-channels.json");

const REGIONAL = {
  tam: "Tamil", tel: "Telugu", mal: "Malayalam", kan: "Kannada", ben: "Bengali", mar: "Marathi",
  guj: "Gujarati", pan: "Punjabi", ori: "Odia", asm: "Assamese", urd: "Urdu", bho: "Bhojpuri",
};

// iptv-org category -> our category
const CAT = {
  News: "News", Legislative: "News", Business: "Business News", Weather: "News",
  Movies: "Movies", Classic: "Movies",
  Entertainment: "Entertainment", General: "Entertainment", Series: "Entertainment", Comedy: "Entertainment",
  Family: "Entertainment", Lifestyle: "Entertainment", Culture: "Entertainment", Relax: "Entertainment",
  Music: "Music", Kids: "Kids", Animation: "Kids",
  Religious: "Devotional",
  Documentary: "Infotainment", Science: "Infotainment", Education: "Infotainment", Travel: "Infotainment",
  Outdoor: "Infotainment", Cooking: "Infotainment", Auto: "Infotainment",
  Shop: "Shopping", Sports: "Sports",
};

// Global English channels: only these categories (the full English list is thousands of FAST channels).
const ENGLISH_GLOBAL_CATS = new Set(["News", "Business News", "Movies", "Kids", "Infotainment", "Music"]);

async function get(url) {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!r.ok) throw new Error(url + " -> HTTP " + r.status);
  return await r.text();
}

function parseM3U(text) {
  const out = [];
  let cur = null, opts = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXTINF")) {
      const attr = (k) => { const m = new RegExp(k + '="([^"]*)"').exec(line); return m ? m[1] : ""; };
      // name = text after the first comma that follows the last attribute quote
      const lastQ = line.lastIndexOf('"');
      const comma = line.indexOf(",", lastQ >= 0 ? lastQ : 0);
      let name = comma >= 0 ? line.slice(comma + 1).trim() : "";
      name = name.replace(/\s*\[(Geo-blocked|Not 24\/7)\]/gi, "").trim();
      cur = { id: attr("tvg-id"), name, logo: attr("tvg-logo"), cats: attr("group-title").split(";").map((s) => s.trim()).filter(Boolean) };
      opts = {};
    } else if (line.startsWith("#EXTVLCOPT")) {
      const m = /^#EXTVLCOPT:http-(user-agent|referrer)=(.*)$/i.exec(line);
      if (m) opts[m[1].toLowerCase() === "user-agent" ? "ua" : "ref"] = m[2].trim();
    } else if (!line.startsWith("#") && cur) {
      if (/^https?:\/\//i.test(line)) out.push({ ...cur, url: line, ...opts });
      cur = null; opts = {};
    }
  }
  return out;
}

function ourCat(cats) {
  const mapped = cats.map((c) => CAT[c]).filter(Boolean);
  if (mapped.includes("Sports")) return "Sports";
  if (mapped.includes("News")) return "News";
  if (mapped.includes("Business News")) return "Business News";
  return mapped[0] || "Entertainment";
}

const key = (c) => c.url.split("?")[0].toLowerCase();

(async () => {
  const fetchList = async (p) => { try { return parseM3U(await get(`${BASE}/${p}.m3u`)); } catch (e) { console.warn("skip", p, e.message); return []; } };

  const [hin, ind, eng, sports, pak, urd] = await Promise.all([
    fetchList("languages/hin"), fetchList("countries/in"), fetchList("languages/eng"), fetchList("categories/sports"), fetchList("countries/pk"), fetchList("languages/urd"),
  ]);
  const regional = {};
  for (const code of Object.keys(REGIONAL)) regional[code] = await fetchList("languages/" + code);
  console.log(`fetched: hin=${hin.length} in=${ind.length} eng=${eng.length} sports=${sports.length} regional=${Object.values(regional).reduce((a, b) => a + b.length, 0)}`);

  const indiaIds = new Set(ind.map((c) => c.id).filter(Boolean));
  const indiaUrls = new Set(ind.map(key));
  const isIndia = (c) => (c.id && (indiaIds.has(c.id) || /\.in(@|$)/i.test(c.id))) || indiaUrls.has(key(c));

  const result = new Map(); // url-key -> channel
  const add = (c, group) => {
    const k = key(c);
    if (result.has(k)) return;
    const ch = { name: c.name, logo: c.logo, group, url: c.url };
    if (c.ua) ch.ua = c.ua;
    if (c.ref) ch.ref = c.ref;
    result.set(k, ch);
  };

  // 1) Sports — everything together (India first, then the world).
  [...sports.filter(isIndia), ...hin, ...ind, ...eng].forEach((c) => { if (ourCat(c.cats) === "Sports") add(c, "Sports"); });
  sports.forEach((c) => add(c, "Sports"));

  // 2) Hindi, by category.
  hin.forEach((c) => add(c, "Hindi " + ourCat(c.cats)));

  // 3) Regional Indian languages (only channels that are Indian).
  for (const [code, label] of Object.entries(REGIONAL)) regional[code].filter(isIndia).forEach((c) => add(c, label));

  // 4) English — EVERY country, every category.
  eng.forEach((c) => add(c, "English " + ourCat(c.cats)));

  // 4b) Pakistan (all languages) + Urdu from anywhere.
  [...pak, ...urd].forEach((c) => add(c, "Pakistan " + ourCat(c.cats)));

  // 5) Anything else from India we have not placed yet.
  ind.forEach((c) => add(c, "India " + ourCat(c.cats)));

  const ORDER = [
    "Hindi Entertainment", "Hindi Movies", "Hindi News", "Hindi Music", "Hindi Kids", "Hindi Devotional", "Hindi Infotainment", "Hindi Business News",
    "Sports",
    "English News", "English Business News", "English Movies", "English Entertainment", "English Kids", "English Infotainment", "English Music",
    ...Object.values(REGIONAL),
    "Pakistan News", "Pakistan Entertainment", "Pakistan Movies", "Pakistan Music", "Pakistan Kids", "Pakistan Devotional", "Pakistan Infotainment", "Pakistan Business News",
  ];
  const rank = (g) => { const i = ORDER.indexOf(g); return i < 0 ? 999 : i; };
  const list = [...result.values()].sort((a, b) => rank(a.group) - rank(b.group) || a.group.localeCompare(b.group) || a.name.localeCompare(b.name));

  fs.writeFileSync(OUT, JSON.stringify(list));
  const counts = {};
  list.forEach((c) => { counts[c.group] = (counts[c.group] || 0) + 1; });
  console.log("total:", list.length);
  Object.entries(counts).sort((a, b) => rank(a[0]) - rank(b[0]) || b[1] - a[1]).forEach(([g, n]) => console.log(String(n).padStart(5), g));
})().catch((e) => { console.error(e); process.exit(1); });
