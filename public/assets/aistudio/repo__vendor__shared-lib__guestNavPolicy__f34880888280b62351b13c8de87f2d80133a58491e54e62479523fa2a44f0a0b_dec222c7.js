// Policy for what a window.open() from an account guest (mail or chat webview)
// should do: stay in-app (allow the popup / auth window), open in the system
// browser (external), or be dropped (deny). Pure and unit-tested
// (tests/guest-nav-policy.test.js) so the decision can be reasoned about away
// from Electron.
//
// The crux is "is this popup part of THIS account's own session, or an outbound
// link the user wants in their real browser?". A brittle exact-host match
// (`host === guestHost`) mis-classified Slack: its login hops between
// slack.com and app.slack.com, so the popup was shoved to the system browser
// and the session never came back (same class of bug for any service whose
// login host differs from its app host by a subdomain). We compare the
// registrable domain (eTLD+1) instead, so app.slack.com and slack.com are one
// service.

// Multi-label public suffixes we care about, so registrableDomain() returns
// eTLD+1 and not a bare last-two-labels guess for these ccTLDs.
const MULTI_SUFFIX = new Set([
  "co.uk", "org.uk", "gov.uk", "ac.uk", "me.uk",
  "co.jp", "co.kr", "co.in", "co.za", "co.nz", "co.il",
  "com.au", "net.au", "org.au", "com.br", "com.cn", "com.mx",
  "com.tr", "com.sg", "com.hk", "com.tw", "com.ua", "com.pl",
]);

function registrableDomain(hostname) {
  if (!hostname || typeof hostname !== "string") return "";
  const h = hostname.toLowerCase().replace(/\.+$/, "");
  const parts = h.split(".").filter(Boolean);
  if (parts.length <= 2) return h;
  const lastTwo = parts.slice(-2).join(".");
  return MULTI_SUFFIX.has(lastTwo) ? parts.slice(-3).join(".") : lastTwo;
}

function sameService(a, b) {
  const ra = registrableDomain(a);
  const rb = registrableDomain(b);
  return !!ra && ra === rb;
}

// Identity providers whose popups are part of a login chain regardless of the
// guest's own domain ("Sign in with Google/Microsoft/Apple/Facebook", plus the
// enterprise SSO vendors). Substring test on the popup's target host.
// `googleusercontent` is listed separately on purpose: `google\.` needs a dot
// right after "google", so it does NOT match mail-attachment.googleusercontent.com
// (the host Gmail serves attachments from) — handing that popup to the system
// browser, which is not signed in, made Google answer "Error 43 … no access".
const IDENTITY_HOST = /google\.|googleusercontent|gmail\.|accounts\.|microsoft|live\.com|office|outlook|yahoo|icloud|apple\.|facebook|getbloc\.app|godaddy\.|okta|auth0|onelogin|pingidentity|duosecurity/i;

// The guest is itself sitting on a login surface: any popup it spawns is part
// of that (often unpredictable, federated) login chain, so keep it in-app.
const AUTH_SURFACE = /(^|\.)(login|signin|sso|auth|account|accounts)\.|msauth|msftauth|okta|auth0|onelogin|pingidentity|duosecurity/i;

// Tracking/redirect wrappers whose real destination is carried in a query param.
function unwrap(u) {
  const wrapped = u.searchParams.get("q") || u.searchParams.get("url") || u.searchParams.get("u");
  const isWrapper = !!wrapped && /^https?:/i.test(wrapped) && (
    (/(^|\.)google\.[a-z.]+$/i.test(u.hostname) && u.pathname === "/url") ||
    /(^|\.)safelinks\.protection\.outlook\.com$/i.test(u.hostname) ||
    /(^|\.)l\.facebook\.com$/i.test(u.hostname)
  );
  return { target: isWrapper ? wrapped : u.href, isWrapper };
}

/**
 * Decide what window.open({url}) from an account guest should do.
 * @param {string} url       the URL the guest asked to open
 * @param {string} guestUrl  the guest's current URL (wc.getURL())
 * @returns {{action:"allow"}|{action:"deny"}|{action:"external",target:string}}
 */
function decideGuestOpen(url, guestUrl) {
  if (url === "about:blank" || /^blob:/i.test(url) || /^data:image\//i.test(url) || /^data:audio\//i.test(url)) return { action: "allow" }; // print / compose / transient
  if (/^data:/i.test(url)) return { action: "deny" }; // Block dangerous data:text/html XSS/phishing payloads
  if (!/^https?:/i.test(url)) return { action: "deny" };                    // no file:/javascript:/protocol-handler children
  let u;
  try { u = new URL(url); } catch { return { action: "external", target: url }; }
  const { target, isWrapper } = unwrap(u);
  let host;
  try { host = new URL(target).hostname; } catch { return { action: "external", target }; }
  let guestHost = "";
  try { guestHost = new URL(guestUrl).hostname; } catch { /* no guest host */ }

  // Exact same host → a real popup window (Gmail "compose in new window" and
  // other deliberate pop-outs live on the service's own host and are meant to
  // be a separate window).
  if (guestHost && host === guestHost) return { action: "allow" };
  // Guest already on a login surface (login./sso./okta…) → the popup is part of
  // that federated chain; keep it a real popup window.
  if (guestHost && AUTH_SURFACE.test(guestHost)) return { action: "allow" };
  // Same service, DIFFERENT subdomain (Slack app.slack.com ↔ slack.com, and
  // similar login/redirect hops) → do NOT spawn a second app window; navigate
  // the guest itself, so the whole flow stays in the one webview (matches the
  // classic BrowserView shell, which loadURL'd these in the same view).
  if (guestHost && sameService(host, guestHost)) return { action: "navigate", target };
  // Known identity providers (not a tracking wrapper) → in-app login popup.
  if (!isWrapper && IDENTITY_HOST.test(host)) return { action: "allow" };
  // Everything else is an outbound link → the user's real browser.
  return { action: "external", target };
}

module.exports = { registrableDomain, sameService, decideGuestOpen };
