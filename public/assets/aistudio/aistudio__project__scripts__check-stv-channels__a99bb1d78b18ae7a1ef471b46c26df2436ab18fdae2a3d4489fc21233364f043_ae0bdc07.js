// Prunes dead channels from iptv/renderer/data/india-channels.json: a channel survives only if its
// playlist loads AND the first media segment (or first bytes of a direct stream) actually downloads.
//   node scripts/check-stv-channels.js
const fs = require("fs"), path = require("path");
const FILE = path.join(__dirname, "..", "iptv", "renderer", "data", "india-channels.json");
const list = JSON.parse(fs.readFileSync(FILE, "utf8"));
const CONC = 90, TMO = 9000;

async function grab(url, c, maxBytes) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), TMO);
  try {
    const h = { "User-Agent": c.ua || "VLC/3.0.20 LibVLC/3.0.20", Accept: "*/*" };
    if (c.ref) { h.Referer = c.ref; try { h.Origin = new URL(c.ref).origin; } catch {} }
    const r = await fetch(url, { headers: h, signal: ac.signal, redirect: "follow" });
    if (!r.ok) return null;
    const rd = r.body.getReader(); const chunks = []; let n = 0;
    while (n < maxBytes) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); n += value.length; }
    try { ac.abort(); } catch {}
    return { buf: Buffer.concat(chunks.map((x) => Buffer.from(x))), url: r.url || url, ct: r.headers.get("content-type") || "" };
  } catch { return null; } finally { clearTimeout(t); }
}
const abs = (u, b) => { try { return new URL(u, b).toString(); } catch { return null; } };

async function alive(c) {
  let r = await grab(c.url, c, 300000); if (!r) return false;
  let txt = r.buf.slice(0, 16).toString("utf8");
  if (!txt.startsWith("#EXTM3U")) return r.buf.length >= 1500 && !/html/i.test(r.ct);
  for (let depth = 0; depth < 3; depth++) {
    const lines = r.buf.toString("utf8").split(/\r?\n/).map((s) => s.trim());
    const master = lines.some((l) => l.startsWith("#EXT-X-STREAM-INF"));
    const uris = lines.filter((l) => l && !l.startsWith("#"));
    if (!uris.length) return false;
    const next = abs(uris[master ? 0 : 0], r.url); if (!next) return false;
    let isPl = master; try { isPl = isPl || /.m3u8/i.test(new URL(next).pathname); } catch {}
    if (isPl) {
      r = await grab(next, c, 300000); if (!r) return false;
      if (!r.buf.slice(0, 7).toString().startsWith("#EXTM3U")) return r.buf.length >= 1500;
      continue;
    }
    const seg = await grab(next, c, 4096); return !!seg && seg.buf.length >= 188;
  }
  return false;
}

(async () => {
  let i = 0, done = 0; const ok = new Array(list.length).fill(false);
  async function worker() { while (i < list.length) { const k = i++; try { ok[k] = await alive(list[k]); } catch { ok[k] = false; } if (++done % 200 === 0) console.log(done + "/" + list.length, "alive so far:", ok.filter(Boolean).length); } }
  await Promise.all(Array.from({ length: CONC }, worker));
  const live = list.filter((_, k) => ok[k]);
  fs.writeFileSync(FILE + ".all", JSON.stringify(list));
  fs.writeFileSync(FILE, JSON.stringify(live));
  const counts = {}; live.forEach((c) => { counts[c.group] = (counts[c.group] || 0) + 1; });
  console.log("DONE alive", live.length, "of", list.length); console.log(counts);
})();
