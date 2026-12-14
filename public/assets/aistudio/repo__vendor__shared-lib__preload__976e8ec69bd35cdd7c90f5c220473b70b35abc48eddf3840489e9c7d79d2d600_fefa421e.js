// === PRELOAD SCRIPT FOR MAILHUB ===
// Sections:
// 1. Electron API & Notification Override
// 2. Global State Variables
// 3. Utility Functions
// 4. Email Unread Count Parsers (Gmail, Outlook, Roundcube)
// 5. AI Sidebar State & Handlers
// 6. Thread Detection (Gmail, Outlook, Roundcube)
// 7. Interval & Selection Handlers
// 8. ContextBridge API Exposure

// === 1. Electron API & Notification Override ===
const { contextBridge, ipcRenderer, webFrame } = require("electron");

webFrame.executeJavaScript(
  `
(() => {
  try {
    // úplne odstráň API
    Object.defineProperty(window, 'PublicKeyCredential', { value: undefined, configurable: true });

    // ak by stránka stále volala credentials.*
    Object.defineProperty(navigator, 'credentials', {
      value: {
        get: () => Promise.reject(new Error('WebAuthn disabled')),
        create: () => Promise.reject(new Error('WebAuthn disabled')),
        preventSilentAccess: () => Promise.resolve()
      },
      configurable: true
    });

    // pre istotu „neexistuje“ platform authenticator
    if (window.PublicKeyCredential && typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = async () => false;
    }
  } catch {}
})();
`,
  true
);

// Built-in DOM Ad Blocker & Instant Video Ad Defuser (YouTube, JioCinema, Hotstar, Web)
try {
  webFrame.executeJavaScript(
    `(() => {
      try {
        // --- 1. YouTube API-Level Ad Strip (Defuse before player starts) ---
        function sanitizeYtPayload(obj) {
          if (!obj || typeof obj !== 'object') return obj;
          if (obj.adPlacements) delete obj.adPlacements;
          if (obj.playerAds) delete obj.playerAds;
          if (obj.adSlots) delete obj.adSlots;
          if (obj.adBreakHeartbeatParams) delete obj.adBreakHeartbeatParams;
          return obj;
        }

        try {
          let _ytInitialPlayerResponse = window.ytInitialPlayerResponse;
          if (window.ytInitialPlayerResponse) {
            sanitizeYtPayload(window.ytInitialPlayerResponse);
          }
          Object.defineProperty(window, 'ytInitialPlayerResponse', {
            get() { return _ytInitialPlayerResponse; },
            set(v) { _ytInitialPlayerResponse = sanitizeYtPayload(v); },
            configurable: true
          });
        } catch (e) {}

        // Intercept fetch for YouTube player API
        try {
          const _origFetch = window.fetch;
          window.fetch = async function(...args) {
            const response = await _origFetch.apply(this, args);
            try {
              const url = args[0] ? (typeof args[0] === 'string' ? args[0] : args[0].url) : '';
              if (url && (url.includes('/youtubei/v1/player') || url.includes('/youtubei/v1/next'))) {
                const clone = response.clone();
                const json = await clone.json();
                sanitizeYtPayload(json);
                return new Response(JSON.stringify(json), {
                  status: response.status,
                  statusText: response.statusText,
                  headers: response.headers
                });
              }
            } catch (err) {}
            return response;
          };
        } catch (e) {}

        // --- 2. Cosmetic Ad Blocker Styles ---
        function injectAdBlocker() {
          if (document.getElementById('mm-adblock-styles')) return;
          const style = document.createElement('style');
          style.id = 'mm-adblock-styles';
          style.textContent = \`
            ins.adsbygoogle,
            div[id^="google_ads_"],
            div[id^="ad-"],
            div[id^="ad_"],
            div[class*="ad-container"],
            div[class*="ad-banner"],
            div[class*="advertisement"],
            div[class*="sponsored-post"],
            div[data-ad],
            div[data-ad-slot],
            iframe[src*="doubleclick"],
            iframe[src*="googleads"],
            iframe[src*="adservice"],
            iframe[title*="advertisement"],
            iframe[title*="Advertisement"],
            [aria-label*="advertisement"],
            [aria-label*="Advertisement"],
            .ad-slot,
            .ad-banner,
            .adsbygoogle,
            .trc_related_container,
            .trc_rbox_div,
            .OUTBRAIN,
            [data-widget-id*="taboola"],
            div[class*="floating-ad"],
            div[class*="sticky-ad"],
            div[id*="sticky-ad"],
            article:has([data-testid="placementTracking"]),
            [data-testid="placementTracking"],
            ytd-ad-slot-renderer,
            ytd-in-feed-ad-layout-renderer,
            ytd-banner-promo-renderer,
            #masthead-ad,
            .ytd-action-companion-ad-renderer,
            #player-ads,
            .ytp-ad-overlay-container,
            .ytp-ad-message-container,
            ytd-statement-banner-renderer,
            ytd-ad-hover-text-button-renderer,
            .ytp-suggested-action-badge,
            tp-yt-paper-dialog:has(ytd-enforcement-message-view-model),
            ytd-enforcement-message-view-model,
            [class*="sponsored_ad"],
            [id*="sponsored_ad"] {
              display: none !important;
              visibility: hidden !important;
              height: 0 !important;
              max-height: 0 !important;
              pointer-events: none !important;
            }
          \`;
          (document.head || document.documentElement).appendChild(style);
        }

        // --- 3. Instant Video Ad Skipper (YouTube, JioCinema, Hotstar, Web) ---
        function instantSkipAds() {
          // A. YouTube: #movie_player
          try {
            const moviePlayer = document.getElementById('movie_player') || document.querySelector('.html5-video-player');
            if (moviePlayer) {
              const isAd = (typeof moviePlayer.isAd === 'function' && moviePlayer.isAd()) ||
                           moviePlayer.classList.contains('ad-showing') ||
                           moviePlayer.classList.contains('ad-interrupting') ||
                           document.querySelector('.ad-showing, .ad-interrupting, .video-ads, .ytp-ad-player-overlay');
              if (isAd) {
                if (typeof moviePlayer.skipAd === 'function') {
                  moviePlayer.skipAd();
                }
                const video = moviePlayer.querySelector('video') || document.querySelector('video');
                if (video) {
                  video.muted = true;
                  video.playbackRate = 16.0;
                  if (isFinite(video.duration) && video.duration > 0) {
                    video.currentTime = video.duration;
                  } else {
                    video.currentTime = 99999;
                  }
                  video.dispatchEvent(new Event('ended'));
                }
              }
            }
          } catch (e) {}

          // B. Click Skip Buttons across all video players
          try {
            const skipSelectors = [
              '.ytp-ad-skip-button',
              '.ytp-ad-skip-button-modern',
              '.ytp-skip-ad-button',
              '.ytp-ad-overlay-close-button',
              'button.ytp-ad-skip-button-text',
              '.ytp-ad-skip-button-slot',
              '[class*="skipAd" i]',
              '[class*="skip-ad" i]',
              '[id*="skipAd" i]',
              '[id*="skip-ad" i]',
              '.video-ad-skip-button',
              '.ad-skip-button',
              'button[aria-label*="skip" i]'
            ];
            for (let i = 0; i < skipSelectors.length; i++) {
              const btns = document.querySelectorAll(skipSelectors[i]);
              for (let j = 0; j < btns.length; j++) {
                btns[j].click();
              }
            }
          } catch (e) {}

          // C. YouTube Term Warning Dismissal
          try {
            const dismissBtn = document.querySelector('ytd-enforcement-message-view-model #dismiss-button, tp-yt-paper-dialog #dismiss-button');
            if (dismissBtn) {
              dismissBtn.click();
              const v = document.querySelector('video');
              if (v && v.paused) v.play();
            }
          } catch (e) {}

          // D. JioCinema / Hotstar / Generic Streaming Players
          try {
            const allVideos = document.querySelectorAll('video');
            for (let i = 0; i < allVideos.length; i++) {
              const v = allVideos[i];
              const parentAd = v.closest('[class*="ad-"], [class*="ad_"], [id*="ad-"], [id*="ad_"], [class*="preroll"], [class*="midroll"]');
              if (parentAd && !v.classList.contains('html5-main-video')) {
                v.muted = true;
                v.playbackRate = 16.0;
                if (isFinite(v.duration) && v.duration > 0) {
                  v.currentTime = v.duration;
                }
              }
            }
          } catch (e) {}
        }

        // Bind instant triggers to all video elements
        function hookVideos() {
          const vids = document.querySelectorAll('video');
          for (let i = 0; i < vids.length; i++) {
            const v = vids[i];
            if (!v.__mm_hooked) {
              v.__mm_hooked = true;
              v.addEventListener('timeupdate', instantSkipAds);
              v.addEventListener('play', instantSkipAds);
              v.addEventListener('playing', instantSkipAds);
              v.addEventListener('loadeddata', instantSkipAds);
            }
          }
        }

        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', () => {
            injectAdBlocker();
            hookVideos();
            instantSkipAds();
          });
        } else {
          injectAdBlocker();
          hookVideos();
          instantSkipAds();
        }

        const obs = new MutationObserver(() => {
          injectAdBlocker();
          hookVideos();
          instantSkipAds();
        });
        obs.observe(document.documentElement, { childList: true, subtree: true });

        // Continuous high-frequency check during video playback
        setInterval(instantSkipAds, 100);
      } catch (e) {}
    })();`,
    true
  );
} catch (e) {}

class CustomNotification {
  constructor(title, options) {
    console.log("[PRELOAD] Captured Notification:", title, options);
    ipcRenderer.send("send-notification", title, options);
  }
}
window.Notification = CustomNotification;

// === 2. Global State Variables ===
window.aiAssistantAutoOpen = true;
window.sidebarState = {}; // stav podľa služby (hostname)
const intervalHandles = {}; // Map pre správu intervalov auto-check
const mutationObservers = {}; // Map pre MutationObserver inštancie

// Helper na získanie state pre aktuálnu službu
function getSidebarState() {
  const key = window.location.hostname;
  if (!window.sidebarState[key]) {
    window.sidebarState[key] = {
      isThreadOpen: false,
      lastThreadOpenState: false,
      lastThreadContent: "",
      isSelectionActive: false,
    };
  }
  return window.sidebarState[key];
}

// === 3. Utility Functions ===
function sendTextToSidePanel(text) {
  ipcRenderer.send("email-text", text);
}
function sendClearToSidePanel() {
  ipcRenderer.send("clear-email-text");
}

// === 4. Email Unread Count Parsers ===
function getGmailUnreadCount() {
  let countImportant = 0;
  let countNonImportant = 0;
  const inboxLinks = document.querySelectorAll(".J-Ke.n0");
  if (inboxLinks.length > 0) {
    const { parentNode } = inboxLinks[0];
    if (parentNode) {
      const parentNodeOfParentNode = parentNode.parentNode;
      if (parentNodeOfParentNode) {
        const unreadCounts = parentNodeOfParentNode.querySelectorAll(".bsU");
        if (unreadCounts.length > 0) {
          const unreadText = unreadCounts[0].textContent;
          if (unreadText.includes(":")) {
            const [important, total] = unreadText.split(":").map((s) => parseInt(s.replace(/[^\d]/g, ""), 10));
            countImportant = important;
            countNonImportant = total - important;
          } else {
            countImportant = parseInt(unreadText.replace(/[^\d]/g, ""), 10);
          }
        }
      }
    }
  }
  return countImportant + countNonImportant;
}

function getOutlookUnreadCount() {
  // Priečinky, ktoré ignorujeme (všetko okrem Inbox)
  const ignoredFolders = ["junk", "spam", "deleted", "drafts", "trash", "archive", "sent", "nevyžiadaná", "odoslané", "kôš", "koncepty", "scheduled", "naplánované"];

  function isIgnoredFolder(element) {
    // Hľadaj najbližší rodičovský element s názvom priečinka
    const folderRow = element.closest('[role="treeitem"]') || element.closest("[data-folder-name]");
    if (folderRow) {
      const folderName = folderRow.getAttribute("data-folder-name") || folderRow.innerText || "";
      return ignoredFolders.some((ignored) => folderName.toLowerCase().includes(ignored));
    }
    return false;
  }

  function collectCounts(selector) {
    let unreadCount = 0;
    const foldersElement = document.querySelector(selector);
    if (foldersElement) {
      const screenReaders = Array.from(foldersElement.querySelectorAll("span.screenReaderOnly")).filter((el) => !el.closest('div[aria-labelledby="favoritesRoot"]') && !isIgnoredFolder(el));
      for (const el of screenReaders) {
        const badge = el.previousElementSibling;
        if (badge && badge.textContent) {
          const num = parseInt(badge.textContent.replace(/[^\d]/g, ""), 10);
          if (!isNaN(num)) unreadCount += num;
        }
      }
    }
    return unreadCount;
  }

  let directUnreadCount = 0;
  if (/\/owa/.test(location.pathname)) {
    // OWA - hľadaj len Inbox
    const span = document.querySelector("span[title*='Inbox'] + div > span");
    if (span && span.textContent) {
      const num = parseInt(span.textContent.replace(/[^\d]/g, ""), 10);
      if (!isNaN(num)) directUnreadCount = num;
    }
  } else {
    // Nový Outlook - počítaj len Inbox
    const inboxFolder = document.querySelector('[data-folder-name="inbox"], [title="Inbox"], [aria-label*="Inbox"]');
    if (inboxFolder) {
      const badge = inboxFolder.querySelector('span[class*="unread"], span[class*="badge"]') || inboxFolder.parentElement?.querySelector("span:not(.screenReaderOnly)");
      if (badge && badge.textContent) {
        const num = parseInt(badge.textContent.replace(/[^\d]/g, ""), 10);
        if (!isNaN(num)) directUnreadCount = num;
      }
    }
    // Fallback na pôvodnú metódu ak sa nič nenašlo
    if (directUnreadCount === 0) {
      directUnreadCount = collectCounts("div[role=tree]:nth-child(1)");
    }
  }
  return directUnreadCount;
}

function getRoundcubeUnreadCount() {
  // Primárna metóda: DOM selector pre Inbox unread badge
  const inboxLink = document.querySelector('a[rel="INBOX"] .unreadcount, a[href*="_mbox=INBOX"] .unreadcount');
  if (inboxLink && inboxLink.textContent) {
    const num = parseInt(inboxLink.textContent.replace(/[^\d]/g, ""), 10);
    if (!isNaN(num)) return num;
  }

  // Fallback: extrahovanie z page title (napr. "Inbox (5) - Roundcube")
  const titleMatch = document.title.match(/\((\d+)\)/);
  if (titleMatch) {
    return parseInt(titleMatch[1], 10);
  }

  return 0;
}

function getWhatsAppUnreadCount() {
  // Primárna metóda: page title - napr. "(2) WhatsApp"
  const titleMatch = document.title.match(/^\((\d+)\)/);
  if (titleMatch) {
    return parseInt(titleMatch[1], 10);
  }

  // Ak title neobsahuje číslo, znamená to 0 neprečítaných
  // WhatsApp vždy zobrazuje "(X) WhatsApp" keď sú neprečítané správy
  if (document.title === "WhatsApp" || !document.title.startsWith("(")) {
    return 0;
  }

  // Fallback: DOM selector pre Chats button s aria-label "X unread messages"
  const chatsButton = document.querySelector('button[aria-label*="unread"]');
  if (chatsButton) {
    const ariaLabel = chatsButton.getAttribute("aria-label") || "";
    const match = ariaLabel.match(/(\d+)\s*unread/i);
    if (match) {
      return parseInt(match[1], 10);
    }
  }

  // Alternatívny fallback: span s aria-label obsahujúcim "unread messages"
  const unreadSpan = document.querySelector('span[aria-label*="unread message"]');
  if (unreadSpan) {
    const ariaLabel = unreadSpan.getAttribute("aria-label") || "";
    const match = ariaLabel.match(/(\d+)\s*unread/i);
    if (match) {
      return parseInt(match[1], 10);
    }
  }

  return 0;
}

const emailParsers = {
  "mail.google.com": getGmailUnreadCount,
  "outlook.live.com": getOutlookUnreadCount,
  "outlook.office.com": getOutlookUnreadCount,
  "outlook.office365.com": getOutlookUnreadCount,
  "hotmail.com": getOutlookUnreadCount,
  "webmail.getbloc.app": getRoundcubeUnreadCount,
  "web.whatsapp.com": getWhatsAppUnreadCount,
};

// === 5. AI Sidebar State & Handlers ===
ipcRenderer.on("update-preferences", (event, prefs) => {
  if (typeof prefs.aiAssistantAutoOpen !== "undefined") {
    window.aiAssistantAutoOpen = prefs.aiAssistantAutoOpen;
    detectEmailThreadContent();
  }
});

// === 6. Thread Detection (Gmail, Outlook, Roundcube) ===
function extractGmailContent(element) {
  if (!element) return "";
  const cloned = element.cloneNode(true);
  const unwantedSelectors = [".gmail_quote", ".gmail_extra", '[data-smartmail="gmail_signature"]', ".moz-cite-prefix", "blockquote"];
  unwantedSelectors.forEach((sel) => cloned.querySelectorAll(sel).forEach((el) => el.remove()));
  let content = cloned.textContent || "";
  content = content
    .replace(/\s+/g, " ")
    .replace(/^\s+|\s+$/g, "")
    .replace(/On .* wrote:/g, "")
    .replace(/From:.*$/gm, "")
    .replace(/To:.*$/gm, "")
    .replace(/Subject:.*$/gm, "")
    .replace(/Date:.*$/gm, "")
    .trim();
  return content;
}

// Gmail detection
function detectGmailThreadContent() {
  const state = getSidebarState();
  if (window.__aiSidebarLockUntil && Date.now() < window.__aiSidebarLockUntil) return;
  if (state.isSelectionActive) return;
  const threadContainer = document.querySelector('[role="main"]');
  if (!threadContainer || threadContainer.offsetParent === null) {
    if (state.isThreadOpen) sendClearToSidePanel();
    state.isThreadOpen = false;
    state.lastThreadContent = "";
  } else {
    const emailMessages = threadContainer.querySelectorAll("[data-message-id]");
    if (!emailMessages.length) {
      if (state.isThreadOpen) sendClearToSidePanel();
      state.isThreadOpen = false;
      state.lastThreadContent = "";
    } else {
      const lastEmail = emailMessages[emailMessages.length - 1];
      const bodyElement = lastEmail.querySelector(".a3s.aiL");
      if (!bodyElement) {
        if (state.isThreadOpen) sendClearToSidePanel();
        state.isThreadOpen = false;
        state.lastThreadContent = "";
      } else {
        const emailContent = extractGmailContent(bodyElement);
        if (emailContent && emailContent.length > 30) {
          if (emailContent !== state.lastThreadContent) {
            sendTextToSidePanel(emailContent);
          }
          state.isThreadOpen = true;
          state.lastThreadContent = emailContent;
        } else {
          if (state.isThreadOpen) sendClearToSidePanel();
          state.isThreadOpen = false;
          state.lastThreadContent = "";
        }
      }
    }
  }
  handleSidebarAutoOpen(state);
}

// Outlook detection (placeholder, implement podľa potreby)
function detectOutlookThreadContent() {
  const state = getSidebarState();
  if (window.__aiSidebarLockUntil && Date.now() < window.__aiSidebarLockUntil) return;
  if (state.isSelectionActive) return;
  try {
    const bodyElement = document.querySelector('div.allowTextSelection[id^="UniqueMessageBody"]');
    if (bodyElement && bodyElement.offsetParent !== null) {
      const emailText = bodyElement.innerText.trim();
      if (emailText && emailText.length > 20) {
        if (emailText !== state.lastThreadContent) {
          sendTextToSidePanel(emailText);
        }
        state.isThreadOpen = true;
        state.lastThreadContent = emailText;
        handleSidebarAutoOpen(state);
        return;
      }
    }
    if (state.isThreadOpen) sendClearToSidePanel();
    state.isThreadOpen = false;
    state.lastThreadContent = "";
    handleSidebarAutoOpen(state);
  } catch (e) {
    console.log("Outlook detection error:", e);
    if (state.isThreadOpen) sendClearToSidePanel();
    state.isThreadOpen = false;
    state.lastThreadContent = "";
    handleSidebarAutoOpen(state);
  }
}

// Roundcube detection (placeholder, implement podľa potreby)
function detectRoundcubeThreadContent() {
  // TODO: Implement Roundcube thread detection
}

// Generic detection
function detectEmailThreadContent() {
  const hostname = window.location.hostname;
  if (hostname.includes("mail.google.com")) {
    detectGmailThreadContent();
  } else if (hostname.includes("outlook.live.com") || hostname.includes("outlook.office.com") || hostname.includes("hotmail.com") || hostname.includes("live.com")) {
    detectOutlookThreadContent();
  } else if (hostname.includes("webmail.getbloc.app")) {
    detectRoundcubeThreadContent();
  }
}

// Sidebar auto open/close logic
function handleSidebarAutoOpen(state) {
  if (window.aiAssistantAutoOpen) {
    if (state.isThreadOpen !== state.lastThreadOpenState) {
      if (state.isThreadOpen) {
        ipcRenderer.send("show-sidebar");
      } else {
        ipcRenderer.send("hide-sidebar");
      }
      state.lastThreadOpenState = state.isThreadOpen;
    }
  } else {
    if (state.lastThreadOpenState && !state.isThreadOpen) {
      ipcRenderer.send("hide-sidebar");
      state.lastThreadOpenState = false;
    }
    if (state.isThreadOpen && !state.lastThreadOpenState) {
      state.lastThreadOpenState = true;
    }
  }
}

// === 7. Interval & Selection Handlers ===
if (window.__aiSidebarInterval) clearInterval(window.__aiSidebarInterval);

window.__aiSidebarInterval = setInterval(() => {
  detectEmailThreadContent();
}, 500);

if (window.__aiSidebarSelectionHandler) {
  document.removeEventListener("selectionchange", window.__aiSidebarSelectionHandler);
}
window.__aiSidebarLockUntil = 0;

window.__aiSidebarSelectionHandler = function () {
  console.log("[PRELOAD] Selection change detected");
  const state = getSidebarState();
  const selection = window.getSelection();
  if ((!selection || selection.isCollapsed) && state.isSelectionActive) {
    state.isSelectionActive = false;
    window.__aiSidebarLockUntil = Date.now() + 100;
    if (state.isThreadOpen && state.lastThreadContent) {
      sendTextToSidePanel(state.lastThreadContent);
    } else {
      detectEmailThreadContent();
    }
  } else if (selection && !selection.isCollapsed) {
    state.isSelectionActive = true;
    const selectedText = selection.toString().trim();
    if (selectedText.length > 0) {
      ipcRenderer.send("selected-text", selectedText);
    }
  }
};
document.addEventListener("selectionchange", window.__aiSidebarSelectionHandler);

// === 8. ContextBridge API Exposure ===
contextBridge.exposeInMainWorld("electron", {
  sendNotification: (title, options) => {
    ipcRenderer.send("send-notification", title, options);
  },
  sendMessage: (channel, args) => ipcRenderer.send(channel, args),
  on: (channel, func) => ipcRenderer.on(channel, func),
  removeListener: (channel, func) => ipcRenderer.removeListener(channel, func),
  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel),
  interceptNotification: (notification) => {
    ipcRenderer.send("notification-data", notification);
  },
  getUnreadEmail: (id, url) => {
    const parserKey = Object.keys(emailParsers).find((key) => url.includes(key));
    const getUnreadCount = parserKey ? emailParsers[parserKey] : () => 0;
    ipcRenderer.send("unreadEmail", {
      id,
      url,
      unreadEmailCount: getUnreadCount(),
    });
  },
  restoreLocalStorage: () => true,
  setServiceName: (id, name) => {
    ipcRenderer.send("setServiceName", { id, name });
  },
  sendSelectedText: (text) => ipcRenderer.send("selected-text", text),
  clearSelectedText: () => ipcRenderer.send("clear-selected-text"),
  sendEmailText: (text) => ipcRenderer.send("email-text", text),
  clearEmailText: () => ipcRenderer.send("clear-email-text"),
  enableDarkMode: () => {
    const NATIVE_DARK = ["youtube.com", "youtu.be", "jiosaavn.com", "spotify.com", "netflix.com", "primevideo.com", "hotstar.com", "jiocinema.com", "twitch.tv", "discord.com", "whatsapp.com", "outlook.live.com", "outlook.office.com", "outlook.com"];
    const host = (location.hostname || "").toLowerCase();
    if (NATIVE_DARK.some(d => host.includes(d))) {
      document.getElementById("__bloc_dark_toggle_style__")?.remove();
      return;
    }
    const id = "__bloc_dark_toggle_style__";
    let style = document.getElementById(id);
    if (!style) {
      style = document.createElement("style");
      style.id = id;
      style.type = "text/css";
      style.textContent = `
      html {
        filter: invert(1) hue-rotate(180deg) !important;
        background: #121212 !important;
      }
      img, video, canvas, svg, picture, [style*='background-image'] {
        filter: invert(1) hue-rotate(180deg) !important;
      }
    `;
      document.head.appendChild(style);
    }
  },
  disableDarkMode: () => {
    const id = "__bloc_dark_toggle_style__";
    const style = document.getElementById(id);
    if (style) {
      style.remove();
    }
  },
  startAutoUnreadCheck: (id, url) => {
    if (intervalHandles[id]) {
      return;
    }
    const parserKey = Object.keys(emailParsers).find((key) => url.includes(key));
    const getUnreadCount = parserKey ? emailParsers[parserKey] : () => 0;

    // Debounce funkcia pre MutationObserver
    let debounceTimer = null;
    const debouncedCheck = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        const unreadCount = getUnreadCount();
        ipcRenderer.send("unreadEmail", {
          id,
          unreadEmailCount: unreadCount,
        });
      }, 500); // 500ms debounce
    };

    // MutationObserver pre okamžitú detekciu zmien v DOM (body)
    const bodyObserver = new MutationObserver((mutations) => {
      // Kontrola či sa zmenili relevantné elementy (badge, unread count)
      for (const mutation of mutations) {
        if (mutation.type === "childList" || mutation.type === "characterData") {
          debouncedCheck();
          break;
        }
      }
    });

    // Spusti observer na celom body
    bodyObserver.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    // MutationObserver pre title element (pre WhatsApp a podobné služby)
    // Title zmeny sa dejú v <head>, nie v body
    const titleElement = document.querySelector("title");
    let titleObserver = null;
    if (titleElement) {
      titleObserver = new MutationObserver(() => {
        debouncedCheck();
      });
      titleObserver.observe(titleElement, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }

    mutationObservers[id] = { body: bodyObserver, title: titleObserver };

    // Fallback interval pre prípad, že MutationObserver niečo zmešká
    const intervalId = setInterval(() => {
      const unreadCount = getUnreadCount();
      ipcRenderer.send("unreadEmail", {
        id,
        unreadEmailCount: unreadCount,
      });
    }, 30000); // 30s fallback
    intervalHandles[id] = intervalId;

    // Prvotná kontrola
    debouncedCheck();
  },
  stopAutoUnreadCheck: (id) => {
    if (intervalHandles[id]) {
      clearInterval(intervalHandles[id]);
      delete intervalHandles[id];
    }
    if (mutationObservers[id]) {
      // Odpoj body observer
      if (mutationObservers[id].body) {
        mutationObservers[id].body.disconnect();
      }
      // Odpoj title observer
      if (mutationObservers[id].title) {
        mutationObservers[id].title.disconnect();
      }
      delete mutationObservers[id];
    }
  },
});

console.log("[PRELOAD] Preload script loaded");
