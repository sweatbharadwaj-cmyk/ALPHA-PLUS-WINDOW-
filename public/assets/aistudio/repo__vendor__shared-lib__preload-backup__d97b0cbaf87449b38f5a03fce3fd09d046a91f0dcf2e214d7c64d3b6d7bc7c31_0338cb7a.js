const { contextBridge, ipcRenderer } = require("electron");

// --- EXISTUJÚCA LOGIKA (ponechaná) ---

class CustomNotification {
  constructor(title, options) {
    console.log("[PRELOAD] Captured Notification:", title, options);
    ipcRenderer.send("send-notification", title, options);
  }
}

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
  console.log("[PRELOAD] Captured Notification:", "Outlook Unread Count");

  function collectCounts(selector) {
    let unreadCount = 0;
    const foldersElement = document.querySelector(selector);

    if (foldersElement) {
      const screenReaders = Array.from(foldersElement.querySelectorAll("span.screenReaderOnly")).filter((el) => !el.closest('div[aria-labelledby="favoritesRoot"]'));

      console.log("[PRELOAD] Filtered spans:", screenReaders.length);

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
    console.log("[PRELOAD] Captured Notification:", "Outlook Unread Count OWA");
    const span = document.querySelector("span[title*='Inbox'] + div > span");
    console.log(span);
    if (span && span.textContent) {
      const num = parseInt(span.textContent.replace(/[^\d]/g, ""), 10);
      if (!isNaN(num)) directUnreadCount = num;
    }
  } else {
    directUnreadCount = collectCounts("div[role=tree]:nth-child(1)");
  }

  console.log("[PRELOAD] Total unread count:", directUnreadCount);
  return directUnreadCount;
}

function getRoundcubeUnreadCount() {
  function extractNumberFromString(str) {
    const match = str.match(/\((\d+)\)/);
    return match ? parseInt(match[1], 10) : null;
  }

  return extractNumberFromString(document.title);
}

const emailParsers = {
  "mail.google.com": getGmailUnreadCount,
  "outlook.live.com": getOutlookUnreadCount,
  "webmail.getbloc.app": getRoundcubeUnreadCount,
};

const intervalHandles = {}; // ukladá intervaly podľa ID

// Exposing APIs to the renderer process
contextBridge.exposeInMainWorld("electron", {
  sendNotification: (title, options) => {
    console.log("[PRELOAD] API Call: sendNotification", title, options);
    ipcRenderer.send("send-notification", title, options);
  },

  sendMessage: (channel, args) => ipcRenderer.send(channel, args),
  on: (channel, func) => ipcRenderer.on(channel, func),
  removeListener: (channel, func) => ipcRenderer.removeListener(channel, func),

  interceptNotification: (notification) => {
    ipcRenderer.send("notification-data", notification);
  },

  getUnreadEmail: (id, url) => {
    console.log("[PRELOAD] API Call: getUnreadEmail", id, url);
    const parserKey = Object.keys(emailParsers).find((key) => url.includes(key));
    console.log(parserKey, emailParsers[parserKey]);
    const getUnreadCount = parserKey ? emailParsers[parserKey] : () => 0;
    console.log(getUnreadCount());

    ipcRenderer.send("unreadEmail", {
      id,
      unreadEmailCount: getUnreadCount(),
    });
  },

  restoreLocalStorage: () => {
    return true;
  },

  sendSelectedText: (text) => ipcRenderer.send("selected-text", text),
  clearSelectedText: () => ipcRenderer.send("clear-selected-text"),
  sendEmailText: (text) => ipcRenderer.send("email-text", text),
  clearEmailText: () => ipcRenderer.send("clear-email-text"),

  enableDarkMode: () => {
    const id = "__bloc_dark_toggle_style__";
    let style = document.getElementById(id);

    if (!style) {
      style = document.createElement("style");
      style.id = id;
      style.type = "text/css";
      style.textContent = `
      html {
        filter: invert(1) hue-rotate(180deg) !important;
        background: #111 !important;
      }
      img, video {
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

  // ✅ Automatické spúšťanie každých 30 sekúnd
  startAutoUnreadCheck: (id, url) => {
    if (intervalHandles[id]) {
      console.log(`[PRELOAD] Interval for '${id}' already running. Skipping.`);
      return;
    }

    const parserKey = Object.keys(emailParsers).find((key) => url.includes(key));
    const getUnreadCount = parserKey ? emailParsers[parserKey] : () => 0;

    const intervalId = setInterval(() => {
      const unreadCount = getUnreadCount();
      ipcRenderer.send("unreadEmail", {
        id,
        unreadEmailCount: unreadCount,
      });
    }, 30000);

    intervalHandles[id] = intervalId;
    console.log(`[PRELOAD] Started interval for '${id}'`);
  },

  // ✅ Možnosť zastaviť interval
  stopAutoUnreadCheck: (id) => {
    if (intervalHandles[id]) {
      clearInterval(intervalHandles[id]);
      delete intervalHandles[id];
      console.log(`[PRELOAD] Stopped interval for '${id}'`);
    }
  },
});

// --- AI SIDEBAR LOGIKA ---

// Globálny stav pre AI sidebar preferenciu
window.aiAssistantAutoOpen = true; // default

// Umožni meniť preferencie za behu
ipcRenderer.on("update-preferences", (event, prefs) => {
  if (typeof prefs.aiAssistantAutoOpen !== "undefined") {
    window.aiAssistantAutoOpen = prefs.aiAssistantAutoOpen;
    console.log("[PRELOAD] Updated aiAssistantAutoOpen:", window.aiAssistantAutoOpen);
    // Okamžite vyhodnoť stav sidebaru po zmene preferencie
    detectGmailThreadContent();
  }
});

// Gmail thread detection a sidebar control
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

function sendTextToSidePanel(text) {
  ipcRenderer.send("email-text", text);
}
function sendClearToSidePanel() {
  ipcRenderer.send("clear-email-text");
}

function detectGmailThreadContent() {
  // LOCK: ak je lock aktívny, neprepisuj sidebar
  if (window.__aiSidebarLockUntil && Date.now() < window.__aiSidebarLockUntil) {
    return;
  }
  if (window.isSelectionActive) return;
  console.log("[PRELOAD] detectGmailThreadContent called");
  const threadContainer = document.querySelector('[role="main"]');
  if (!threadContainer || threadContainer.offsetParent === null) {
    if (window.isThreadOpen) sendClearToSidePanel();
    window.isThreadOpen = false;
    window.lastThreadContent = "";
  } else {
    const emailMessages = threadContainer.querySelectorAll("[data-message-id]");
    if (!emailMessages.length) {
      if (window.isThreadOpen) sendClearToSidePanel();
      window.isThreadOpen = false;
      window.lastThreadContent = "";
    } else {
      const lastEmail = emailMessages[emailMessages.length - 1];
      const bodyElement = lastEmail.querySelector(".a3s.aiL");
      if (!bodyElement) {
        if (window.isThreadOpen) sendClearToSidePanel();
        window.isThreadOpen = false;
        window.lastThreadContent = "";
      } else {
        const emailContent = extractGmailContent(bodyElement);
        if (emailContent && emailContent.length > 30) {
          if (emailContent !== window.lastThreadContent) {
            sendTextToSidePanel(emailContent);
          }
          window.isThreadOpen = true;
          window.lastThreadContent = emailContent;
        } else {
          if (window.isThreadOpen) sendClearToSidePanel();
          window.isThreadOpen = false;
          window.lastThreadContent = "";
        }
      }
    }
  }
  console.log({ aiAssistantAutoOpen, isThreadOpen, lastThreadOpenState }, window.isThreadOpen !== window.lastThreadOpenState);
  // --- AUTOMATICKÉ VYSÚVANIE SIDEBARU ---
  if (window.aiAssistantAutoOpen) {
    // Automaticky ovládaj sidebar podľa threadu
    if (window.isThreadOpen !== window.lastThreadOpenState) {
      if (window.isThreadOpen) {
        ipcRenderer.send("show-sidebar");
      } else {
        ipcRenderer.send("hide-sidebar");
      }
      window.lastThreadOpenState = window.isThreadOpen;
    }
  } else {
    // Ak je autoOpen vypnutý, sidebar nikdy automaticky neotváraj,
    // ale ak opustíš thread (prechod z true na false), sidebar skry
    if (window.lastThreadOpenState && !window.isThreadOpen) {
      ipcRenderer.send("hide-sidebar");
      window.lastThreadOpenState = false;
    }
    // Ak si vo thread-e, NEROB NIČ (nechaj sidebar v stave, aký si užívateľ zvolil manuálne)
    if (window.isThreadOpen && !window.lastThreadOpenState) {
      // Práve si vošiel do threadu, zapamätaj si to, ale sidebar neriadiš
      window.lastThreadOpenState = true;
    }
  }
}

// --- Cleanup a interval ---
if (window.__aiSidebarInterval) clearInterval(window.__aiSidebarInterval);
window.isThreadOpen = false;
window.lastThreadOpenState = false;
window.lastThreadContent = "";
window.isSelectionActive = false;
window.__aiSidebarInterval = setInterval(() => {
  console.log("[PRELOAD] Interval tick");
  detectGmailThreadContent();
}, 500);

// --- (voliteľne) selectionchange handler, ak používaš výber textu ---
// Ak nepotrebuješ, môžeš tento blok vynechať
if (window.__aiSidebarSelectionHandler) {
  document.removeEventListener("selectionchange", window.__aiSidebarSelectionHandler);
}
window.__aiSidebarLockUntil = 0;

window.__aiSidebarSelectionHandler = function () {
  console.log("[PRELOAD] __aiSidebarSelectionHandler Selection change detected");
  const selection = window.getSelection();
  if ((!selection || selection.isCollapsed) && window.isSelectionActive) {
    window.isSelectionActive = false;
    // Nastav lock na 100 ms, aby interval neprepisoval sidebar
    window.__aiSidebarLockUntil = Date.now() + 100;
    if (window.isThreadOpen && window.lastThreadContent) {
      console.log("[PRELOAD] __aiSidebarSelectionHandler Sending last thread content to side panel");
      sendTextToSidePanel(window.lastThreadContent);
    } else {
      console.log("[PRELOAD] __aiSidebarSelectionHandler No selection, clearing side panel");
      detectGmailThreadContent();
    }
  } else if (selection && !selection.isCollapsed) {
    window.isSelectionActive = true;
  }
};
document.addEventListener("selectionchange", window.__aiSidebarSelectionHandler);

// --- EXISTUJÚCE contextBridge.exposeInMainWorld ponechaj ---

contextBridge.exposeInMainWorld("electron", {
  sendNotification: (title, options) => {
    console.log("[PRELOAD] API Call: sendNotification", title, options);
    ipcRenderer.send("send-notification", title, options);
  },
  sendMessage: (channel, args) => ipcRenderer.send(channel, args),
  on: (channel, func) => ipcRenderer.on(channel, func),
  removeListener: (channel, func) => ipcRenderer.removeListener(channel, func),
  interceptNotification: (notification) => {
    ipcRenderer.send("notification-data", notification);
  },
  // getUnreadEmail: (id, url) => {
  //   console.log("[PRELOAD] API Call: getUnreadEmail", id, url);
  //   const parserKey = Object.keys(emailParsers).find((key) => url.includes(key));
  //   const getUnreadCount = parserKey ? emailParsers[parserKey] : () => 0;
  //   ipcRenderer.send("unreadEmail", {
  //     id,
  //     unreadEmailCount: getUnreadCount(),
  //   });
  // },
  restoreLocalStorage: () => true,
  sendSelectedText: (text) => ipcRenderer.send("selected-text", text),
  clearSelectedText: () => ipcRenderer.send("clear-selected-text"),
  sendEmailText: (text) => ipcRenderer.send("email-text", text),
  clearEmailText: () => ipcRenderer.send("clear-email-text"),
  enableDarkMode: () => {
    const id = "__bloc_dark_toggle_style__";
    let style = document.getElementById(id);
    if (!style) {
      style = document.createElement("style");
      style.id = id;
      style.type = "text/css";
      style.textContent = `
      html {
        filter: invert(1) hue-rotate(180deg) !important;
        background: #111 !important;
      }
      img, video {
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
      console.log(`[PRELOAD] Interval for '${id}' already running. Skipping.`);
      return;
    }
    const parserKey = Object.keys(emailParsers).find((key) => url.includes(key));
    const getUnreadCount = parserKey ? emailParsers[parserKey] : () => 0;
    const intervalId = setInterval(() => {
      const unreadCount = getUnreadCount();
      ipcRenderer.send("unreadEmail", {
        id,
        unreadEmailCount: unreadCount,
      });
    }, 30000);
    intervalHandles[id] = intervalId;
    console.log(`[PRELOAD] Started interval for '${id}'`);
  },
  stopAutoUnreadCheck: (id) => {
    if (intervalHandles[id]) {
      clearInterval(intervalHandles[id]);
      delete intervalHandles[id];
      console.log(`[PRELOAD] Stopped interval for '${id}'`);
    }
  },
});

document.addEventListener("DOMContentLoaded", () => {
  // Custom Notification override (zatiaľ len zachytenie, môžeš rozšíriť)
});

window.Notification = CustomNotification;

console.log("[PRELOAD] Preload script loaded");
