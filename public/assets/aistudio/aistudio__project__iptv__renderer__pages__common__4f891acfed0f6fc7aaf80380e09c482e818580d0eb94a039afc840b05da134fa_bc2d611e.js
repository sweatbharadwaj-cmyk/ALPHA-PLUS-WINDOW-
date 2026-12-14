// Shared helpers for the standalone feature tabs.
window.b64url = function (s) {
  return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
// Route a cross-origin URL through the local proxy (avoids the panel's missing CORS).
// Use an ABSOLUTE URL: mpegts.js/hls.js fetch segments from a Web Worker, which has no
// document base, so a relative '/ext?u=...' throws "Failed to parse URL" and the stream
// never starts (shows endless "Reconnecting…"). location.origin pins it to the local server.
window.prox = function (raw) { return location.origin + '/ext?u=' + window.b64url(raw); };
window.proxJson = async function (raw) {
  const r = await fetch(window.prox(raw));
  const t = await r.text();
  try { return JSON.parse(t); } catch { return null; }
};
window.el = function (tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
