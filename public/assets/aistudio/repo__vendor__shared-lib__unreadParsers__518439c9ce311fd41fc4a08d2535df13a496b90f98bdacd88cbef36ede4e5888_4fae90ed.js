// Conservative unread extraction from a guest page <title> for chat services
// that have no dedicated parser in preload-webview.js. Only unambiguous
// LEADING markers count — "(3) Telegram", "• Discord", "* Slack". A bare
// number anywhere else in the title is ignored (years, room names). Capped so
// a parser bug can never render a five-digit badge.
function genericTitleUnread(title) {
  if (typeof title !== "string" || !title) return 0;
  const n = title.match(/^\((\d{1,6})\)/);
  if (n) return Math.min(parseInt(n[1], 10), 999);
  if (/^[•*]\s/.test(title)) return 1;
  return 0;
}
module.exports = { genericTitleUnread };
