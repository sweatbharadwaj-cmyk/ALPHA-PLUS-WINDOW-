const logger = require("./logger.js");
const { Notification, nativeImage } = require("electron");
const toastWindow = require("./toastWindow.js");
const glowWindow = require("./glowWindow.js");

const unreadEmailCounts = new Map();
// Track if this is the first load for each service (to skip notification on initial load)
const initialLoadComplete = new Map();
// Track if service has reached "stable" state (after initial load period)
const serviceStable = new Map();
// Track first load timestamp to determine stability
const serviceFirstLoadTime = new Map();
// Time in ms after which service is considered stable (after first report)
const STABILITY_DELAY_MS = 5000; // 5 seconds
// Store service display names (customName or name from installedServices)
const serviceNames = new Map();
// Secondary identity line (e.g. the account address when a custom name is set)
// — the toast shows "Name · detail" like the in-app account rail.
const serviceDetails = new Map();
// Per-account notification icon (data-URL), resolved + rasterized by the renderer
// (avatar / custom upload / pictogram / initials-on-colour) so notifications show
// the same identity as the sidebar. Keyed by id WITHOUT the /services/ prefix.
const accountIcons = new Map();
// Store service URLs to check for native notification services
const serviceUrls = new Map();
// Current language for notifications
let currentLang = "en";
// Notifications enabled flag. Default ON (Mail X parity: newMailNotifyEnabled
// defaults true) — a fresh install must notify without the user ever opening
// Settings. The renderer/hub-state can still turn it off.
let notificationsEnabled = true;
// Keep native Notification objects referenced until dismissed — Windows can GC
// a function-local before the toast renders, which presents as "notifications
// sometimes fire, sometimes don't" (learned the hard way in Mail X).
const activeNotifications = new Set();
// Snooze: while Date.now() < snoozeUntil, new-mail notifications are muted
// (unread badges keep updating). 0 = not snoozed.
let snoozeUntil = 0;
// New-mail chime + screen-corner glow (Mail X features). Both default ON;
// toggleable in Settings → Notifications, mirrored from the hub at startup.
let soundEnabled = true;
let glowEnabled = true;
// Debounce so a burst of arriving mail plays ONE pulse (Mail X: 3s).
const GLOW_DEBOUNCE_MS = 3000;
let lastGlowTriggeredAt = 0;

/** One glow/chime pulse per new-mail burst — respects snooze + per-account mute. */
function maybeTriggerGlow(cleanId) {
  if (isSnoozed()) return;
  if (mutedAccounts.has(cleanId)) return;
  if (!glowEnabled && !soundEnabled) return;
  const now = Date.now();
  if (now - lastGlowTriggeredAt < GLOW_DEBOUNCE_MS) return;
  lastGlowTriggeredAt = now;
  glowWindow.showGlow({ visual: glowEnabled, sound: soundEnabled });
}

function setSoundEnabled(on) {
  soundEnabled = !!on;
  logger.log(`🔔 New-mail chime ${soundEnabled ? "enabled" : "disabled"}`);
}
function setGlowEnabled(on) {
  glowEnabled = !!on;
  logger.log(`🔔 New-mail glow ${glowEnabled ? "enabled" : "disabled"}`);
}
// Per-account (per-webview) mute — persistent. Holds clean ids (no /services/).
let mutedAccounts = new Set();

// Services that have their own native notifications (we shouldn't duplicate)
// NOTE: We now block native notifications via setPermissionRequestHandler
// and use our own badge-based notifications for all services
const servicesWithNativeNotifications = [
  // Empty - all services now use our badge-based notifications
];

// Notification translations (using "message" instead of "email" to support all services)
const notificationTranslations = {
  ar: {
    newMessage: "رسالة جديدة",
    newMessages: "رسائل جديدة",
    youHave: "لديك",
    newSingular: "رسالة جديدة",
    newPlural: "رسائل جديدة",
    in: "في",
  },
  cs: {
    newMessage: "Nová zpráva",
    newMessages: "Nové zprávy",
    youHave: "Máš",
    newSingular: "novou zprávu",
    newPlural: "nové zprávy",
    in: "v",
  },
  da: {
    newMessage: "Ny besked",
    newMessages: "Nye beskeder",
    youHave: "Du har",
    newSingular: "ny besked",
    newPlural: "nye beskeder",
    in: "i",
  },
  de: {
    newMessage: "Neue Nachricht",
    newMessages: "Neue Nachrichten",
    youHave: "Du hast",
    newSingular: "neue Nachricht",
    newPlural: "neue Nachrichten",
    in: "in",
  },
  en: {
    newMessage: "New Message",
    newMessages: "New Messages",
    youHave: "You have",
    newSingular: "new message",
    newPlural: "new messages",
    in: "in",
  },
  es: {
    newMessage: "Mensaje nuevo",
    newMessages: "Mensajes nuevos",
    youHave: "Tienes",
    newSingular: "mensaje nuevo",
    newPlural: "mensajes nuevos",
    in: "en",
  },
  fi: {
    newMessage: "Uusi viesti",
    newMessages: "Uudet viestit",
    youHave: "Sinulla on",
    newSingular: "uusi viesti",
    newPlural: "uutta viestiä",
    in: "palvelussa",
  },
  fr: {
    newMessage: "Nouveau message",
    newMessages: "Nouveaux messages",
    youHave: "Vous avez",
    newSingular: "nouveau message",
    newPlural: "nouveaux messages",
    in: "dans",
  },
  he: {
    newMessage: "הודעה חדשה",
    newMessages: "הודעות חדשות",
    youHave: "יש לך",
    newSingular: "הודעה חדשה",
    newPlural: "הודעות חדשות",
    in: "בחשבון",
  },
  hu: {
    newMessage: "Új üzenet",
    newMessages: "Új üzenetek",
    youHave: "Érkezett",
    newSingular: "új üzenet",
    newPlural: "új üzenet",
    in: "itt:",
  },
  it: {
    newMessage: "Nuovo messaggio",
    newMessages: "Nuovi messaggi",
    youHave: "Hai",
    newSingular: "nuovo messaggio",
    newPlural: "nuovi messaggi",
    in: "in",
  },
  jp: {
    newMessage: "新着メッセージ",
    newMessages: "件の新着メッセージ",
    youHave: "新着メール",
    newSingular: "件",
    newPlural: "件",
    in: "—",
  },
  kr: {
    newMessage: "새 메시지",
    newMessages: "개의 새 메시지",
    youHave: "새 메일",
    newSingular: "개",
    newPlural: "개",
    in: "—",
  },
  nl: {
    newMessage: "Nieuw bericht",
    newMessages: "Nieuwe berichten",
    youHave: "Je hebt",
    newSingular: "nieuw bericht",
    newPlural: "nieuwe berichten",
    in: "in",
  },
  no: {
    newMessage: "Ny melding",
    newMessages: "Nye meldinger",
    youHave: "Du har",
    newSingular: "ny melding",
    newPlural: "nye meldinger",
    in: "i",
  },
  pl: {
    newMessage: "Nowa wiadomość",
    newMessages: "Nowe wiadomości",
    youHave: "Masz",
    newSingular: "nową wiadomość",
    newPlural: "nowe wiadomości",
    in: "w",
  },
  pt: {
    newMessage: "Nova mensagem",
    newMessages: "Novas mensagens",
    youHave: "Você tem",
    newSingular: "nova mensagem",
    newPlural: "novas mensagens",
    in: "em",
  },
  se: {
    newMessage: "Nytt meddelande",
    newMessages: "Nya meddelanden",
    youHave: "Du har",
    newSingular: "nytt meddelande",
    newPlural: "nya meddelanden",
    in: "i",
  },
  sk: {
    newMessage: "Nová správa",
    newMessages: "Nové správy",
    youHave: "Máš",
    newSingular: "novú správu",
    newPlural: "nové správy",
    in: "v",
  },
  tr: {
    newMessage: "Yeni Mesaj",
    newMessages: "Yeni Mesajlar",
    youHave: "Sizi bekleyen",
    newSingular: "yeni mesaj",
    newPlural: "yeni mesaj",
    in: "şurada:",
  },
  uk: {
    newMessage: "Новий лист",
    newMessages: "Нові листи",
    youHave: "У вас",
    newSingular: "новий лист",
    newPlural: "нових листів",
    in: "у",
  },
  vi: {
    newMessage: "Thư mới",
    newMessages: "Thư mới",
    youHave: "Bạn có",
    newSingular: "thư mới",
    newPlural: "thư mới",
    in: "trong",
  },
  zh: {
    newMessage: "新邮件",
    newMessages: "封新邮件",
    youHave: "您有",
    newSingular: "封新邮件",
    newPlural: "封新邮件",
    in: "来自",
  },
};

let appInstance = null;
let winBadgeInstance = null;
// True when the app runs the new in-DOM <webview> shell (accounts are not manager
// BrowserViews). Gates syncUnreadCountsWithBrowserViews so it doesn't wipe counts.
let webviewMode = false;
let mainWindowInstance = null;
let browserApiInstance = null;

/**
 * Initializes app, winBadge, and mainWindow for badge and notification updates.
 * @param {Object} app - Electron app instance.
 * @param {Object} winBadge - Instance of winBadge for Windows.
 * @param {Object} mainWindow - Main application window.
 * @param {Object} browserApi - Browser API instance.
 */
function initializeBadge(app, winBadge, mainWindow, browserApi) {
  appInstance = app;
  winBadgeInstance = winBadge;
  mainWindowInstance = mainWindow;
  browserApiInstance = browserApi;
}

/**
 * Synchronizes unreadEmailCounts based on the current BrowserView instances from browserApi.
 */
function syncUnreadCountsWithBrowserViews() {
  // New shell: accounts are in-DOM <webview>s, NOT manager BrowserViews, so there
  // are zero "active instances" and this cleanup would delete EVERY unread count
  // on each update → the taskbar badge stayed empty. Skip it entirely in webview
  // mode (counts are keyed by the reporting webview and never go stale here).
  if (webviewMode) return;
  if (!browserApiInstance || typeof browserApiInstance.getWebViewInstances !== "function") {
    logger.warn("⚠️ browserApi is not available or does not provide getWebViewInstances.");
    return;
  }

  // Get all active BrowserView instances from browserApi
  const activeInstances = browserApiInstance.getWebViewInstances().map((instance) => {
    return instance.id;
  });

  logger.log("🔄 Synchronizing unreadEmailCounts with active BrowserViews:", activeInstances);

  // Remove invalid entries from unreadEmailCounts
  for (const id of unreadEmailCounts.keys()) {
    if (!activeInstances.includes(id)) {
      unreadEmailCounts.delete(id);
      logger.log(`🗑️ Removed stale unreadEmailCount entry for ${id}`);
    }
  }
}

/**
 * Updates the badge based on the total number of unread emails.
 */
// App-icon badge preferences (Settings → Appearance, via mm:setBadgeStyle):
// gate for the taskbar/Dock count + optional custom colour for the Windows
// overlay badge (the macOS Dock badge is system-drawn, colour ignored).
let appBadgeEnabled = true;
let badgeColor = null; // hex string or null = system accent / theme default

function readableBadgeInk(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#17171a" : "#FFFFFF";
}

// electron-taskbar-badge has no runtime style API, but both the live
// generator style and the opts (used to rebuild the generator on
// accent-color-changed) are plain objects we can retint.
function applyWinBadgeStyle() {
  if (!winBadgeInstance) return;
  try {
    for (const target of [winBadgeInstance.generator && winBadgeInstance.generator.style, winBadgeInstance.opts]) {
      if (!target) continue;
      if (badgeColor) {
        target.color = badgeColor;
        target.fontColor = readableBadgeInk(badgeColor);
        target.useSystemAccentTheme = false;
      } else {
        target.color = "#FF0000";
        target.fontColor = "#FFFFFF";
        target.useSystemAccentTheme = true;
      }
    }
  } catch (err) {
    logger.error("badge style apply failed:", err);
  }
}

function setAppBadgeEnabled(on) {
  appBadgeEnabled = !!on;
  updateBadge();
}

function setBadgeColor(hex) {
  badgeColor = typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : null;
  updateBadge();
}

function updateBadge() {
  syncUnreadCountsWithBrowserViews();
  const totalUnreadCount = appBadgeEnabled ? getTotalUnreadCount() : 0;

  const badgeText = totalUnreadCount > 99 ? "99+" : totalUnreadCount > 0 ? `${totalUnreadCount}` : "";

  if (appInstance && process.platform === "darwin") {
    appInstance.dock.setBadge(badgeText);
  }

  if (winBadgeInstance) {
    // Never call into the badge once its window is gone. electron-taskbar-badge
    // keeps its own reference and reaches for win.setOverlayIcon inside
    // update(); when the window has been destroyed that throws where our
    // try/catch below cannot see it, and an uncaught main-process error takes
    // the app down. Sentry: 89 fatal events in 24h, culprit
    // Badge.update(electron-taskbar-badge.lib.cjs). Dropping the reference also
    // stops the next tick from trying again.
    if (!mainWindowInstance || (typeof mainWindowInstance.isDestroyed === "function" && mainWindowInstance.isDestroyed())) {
      winBadgeInstance = null;
      return;
    }
    // The badge generator dies with its window ("Object has been destroyed")
    // — a cosmetic subsystem must never take the app down or spam rejections.
    try {
      applyWinBadgeStyle();
      const r = winBadgeInstance.update(totalUnreadCount);
      if (r && typeof r.catch === "function") r.catch(() => { /* ignore */ });
    } catch (err) {
      logger.error("badge update failed:", err);
    }
  }

  logger.log(`🔔 Badge updated: ${badgeText}`);
}

/**
 * Sends unread email information to the BrowserWindow.
 * @param {string} id - Service ID.
 * @param {number} count - Number of unread emails.
 */
function notifyBrowserWindow(id, count) {
  const totalUnreadCount = getTotalUnreadCount();

  if (mainWindowInstance && !mainWindowInstance.isDestroyed()) {
    mainWindowInstance.webContents.executeJavaScript(`
      window.postMessage({ type: "UPDATE_UNREAD_COUNT", data: { id: "${id}", count: ${count}, total: ${totalUnreadCount} } }, "*");
    `);
  }
}

/**
 * Gets translation for current language with fallback to English.
 * @param {string} key - Translation key.
 * @returns {string} - Translated string.
 */
function t(key) {
  const lang = currentLang.split("-")[0]; // Handle "de-DE" -> "de"
  const translations = notificationTranslations[lang] || notificationTranslations.en;
  return translations[key] || notificationTranslations.en[key] || key;
}

/**
 * Sets the current language for notifications.
 * @param {string} lang - Language code (e.g., "en", "de", "sk").
 */
function setLanguage(lang) {
  currentLang = lang;
  logger.log(`🌐 Notification language set: ${lang}`);
}

/**
 * Enables or disables notifications.
 * @param {boolean} enabled - Whether notifications are enabled.
 */
function setNotificationsEnabled(enabled) {
  notificationsEnabled = enabled;
  logger.log(`🔔 Notifications ${enabled ? "enabled" : "disabled"}`);
}

/**
 * Returns whether notifications are currently enabled.
 * @returns {boolean}
 */
function getNotificationsEnabled() {
  return notificationsEnabled;
}

/**
 * Mute new-mail notifications until the given epoch-ms timestamp (0 = resume now).
 * @param {number} until
 */
function setSnoozeUntil(until) {
  snoozeUntil = Number(until) || 0;
  logger.log(snoozeUntil ? `🔕 Notifications snoozed until ${new Date(snoozeUntil).toISOString()}` : "🔔 Notifications snooze cleared");
}
function isSnoozed() {
  return snoozeUntil > 0 && Date.now() < snoozeUntil;
}

/**
 * Replace the set of per-account muted ids (raw ids, no /services/ prefix).
 * @param {string[]} ids
 */
function setMutedAccounts(ids) {
  mutedAccounts = new Set((Array.isArray(ids) ? ids : []).map((x) => String(x).replace(/^\/services\//, "")));
  logger.log(`🔕 Muted accounts: ${mutedAccounts.size ? [...mutedAccounts].join(", ") : "none"}`);
}

/**
 * Shows a native notification for new emails.
 * @param {string} id - Service ID.
 * @param {number} newEmailCount - Number of new emails.
 */
function showNewEmailNotification(id, newEmailCount) {
  if (!notificationsEnabled) {
    return;
  }
  if (isSnoozed()) {
    return;
  }

  // ID from unreadEmail has /services/ prefix, but installedServices stores without it
  const cleanId = id.replace(/^\/services\//, "");
  // Per-account (per-webview) mute: skip this account's notification (the unread
  // badge still updates via updateBadge()).
  if (mutedAccounts.has(cleanId)) {
    return;
  }
  const displayName = serviceNames.get(cleanId) || serviceNames.get(id) || cleanId;
  const detail = serviceDetails.get(cleanId) || serviceDetails.get(id) || "";

  // Mockup style: title = "2 new messages", body = "Personal · address" —
  // the identity line matches the in-app account rail.
  const title = newEmailCount === 1 ? t("newMessage") : `${newEmailCount} ${t("newMessages")}`;
  const body = detail && detail !== displayName ? `${displayName} · ${detail}` : displayName;
  const iconDataUrl = accountIcons.get(cleanId) || null;

  // Mail X principle: native Notification API on macOS ONLY (there it just
  // works). Windows/Linux render our own always-on-top toast window instead —
  // zero dependence on AUMID registration, Focus Assist, per-app notification
  // switches or the Action Center, which are exactly the things that silently
  // swallow OS toasts.
  if (process.platform !== "darwin") {
    toastWindow.showToast({
      accountId: id,
      title,
      body,
      name: displayName,
      count: newEmailCount,
      iconDataUrl,
    });
    logger.log(`📬 Toast shown: ${title} - ${body}`);
    return;
  }

  if (!Notification.isSupported()) {
    logger.warn("⚠️ Notifications are not supported on this platform");
    return;
  }

  // Account image (avatar / custom / pictogram / initials) so the notification
  // shows whose inbox it is — parity with the Mail X reference.
  let icon;
  try {
    if (iconDataUrl) {
      const img = nativeImage.createFromDataURL(iconDataUrl);
      if (img && !img.isEmpty()) icon = img;
    }
  } catch { /* malformed data URL — just skip the icon */ }

  const notification = new Notification({
    title,
    body,
    icon,
    silent: false,
  });

  notification.on("click", () => {
    activeNotifications.delete(notification);
    focusAndNavigate(id, cleanId);
  });
  notification.on("close", () => activeNotifications.delete(notification));
  notification.on("failed", () => activeNotifications.delete(notification));

  activeNotifications.add(notification);
  notification.show();
  logger.log(`📬 Notification shown: ${title} - ${body}`);
}

/**
 * Focus the main window and navigate the hub to the account's inbox — shared
 * by the macOS native-notification click and the Windows/Linux toast click.
 */
function focusAndNavigate(id, cleanId) {
  logger.log(`🔔 Notification clicked for service: ${id}, cleanId: ${cleanId}`);
  if (mainWindowInstance && !mainWindowInstance.isDestroyed()) {
    mainWindowInstance.show();
    mainWindowInstance.focus();
    // Navigate to the service that triggered the notification
    const servicePath = id.startsWith("/services/") ? id : `/services/${cleanId}`;
    const navData = { pathname: servicePath };
    logger.log(`🔔 Navigating to: ${servicePath}`);
    // Use setTimeout to ensure window is ready after show/focus
    setTimeout(() => {
      if (mainWindowInstance && !mainWindowInstance.isDestroyed()) {
        // Use JSON.stringify like navigateMain does for proper escaping
        mainWindowInstance.webContents.executeJavaScript(`
          window.postMessage({ type: "NAVIGATE", data: ${JSON.stringify(navData)} }, "*");
        `).then(() => {
          logger.log(`🔔 Navigation script executed successfully`);
        }).catch((err) => {
          logger.error(`🔔 Navigation script failed:`, err);
        });
      }
    }, 200);
  } else {
    logger.warn(`🔔 mainWindowInstance not available for navigation`);
  }
}

// Toast clicks funnel into the same focus+navigate path (Mail X parity).
toastWindow.onToastClick((accountId) => {
  const cleanId = String(accountId).replace(/^\/services\//, "");
  focusAndNavigate(String(accountId), cleanId);
});

/**
 * Checks if a service has its own native notifications (WhatsApp, Telegram, etc.)
 * @param {string} id - Service ID.
 * @returns {boolean} - True if service has native notifications.
 */
function hasNativeNotifications(id) {
  const url = serviceUrls.get(id);
  if (!url) return false;
  return servicesWithNativeNotifications.some((domain) => url.includes(domain));
}

/**
 * Adds or updates the unread email count for the given ID.
 * @param {string} id - Service ID.
 * @param {number} count - Number of unread emails.
 * @param {string} [url] - Optional URL of the service.
 */
function updateUnreadCount(id, count, url) {
  const previousCount = unreadEmailCounts.get(id) || 0;
  const isFirstLoad = !initialLoadComplete.has(id);
  const now = Date.now();

  unreadEmailCounts.set(id, count);

  // Store URL if provided
  if (url) {
    serviceUrls.set(id, url);
  }

  // Mark initial load as complete and record timestamp
  if (isFirstLoad) {
    initialLoadComplete.set(id, true);
    serviceFirstLoadTime.set(id, now);
    logger.log(`📧 Initial load complete for ${id}, count: ${count}`);
  }

  // Check if service is stable (enough time has passed since first load)
  const firstLoadTime = serviceFirstLoadTime.get(id) || now;
  const timeSinceFirstLoad = now - firstLoadTime;
  const isStable = serviceStable.get(id) || false;

  // Service becomes "stable" after STABILITY_DELAY_MS from first load
  if (!isStable && timeSinceFirstLoad >= STABILITY_DELAY_MS) {
    serviceStable.set(id, true);
    logger.log(`📧 Service ${id} is now stable (${timeSinceFirstLoad}ms since first load)`);
  }

  // Get current stable status (may have just changed)
  const currentlyStable = serviceStable.get(id) || false;

  // Show notification only if:
  // 1. Service is stable (enough time has passed since first load)
  // 2. The new count is higher than the previous count (new messages arrived)
  // 3. The service doesn't have its own native notifications
  if (currentlyStable && count > previousCount && !hasNativeNotifications(id)) {
    const newMessageCount = count - previousCount;
    showNewEmailNotification(id, newMessageCount);
    // Glow + chime pulse (independent of the toast; own settings + debounce).
    maybeTriggerGlow(id.replace(/^\/services\//, ""));
  }

  updateBadge();
  notifyBrowserWindow(id, count);
}

/**
 * Removes the record for the given ID.
 * @param {string} id - Service ID.
 */
function removeUnreadCount(id) {
  unreadEmailCounts.delete(id);
  initialLoadComplete.delete(id); // Reset initial load state
  serviceStable.delete(id); // Reset stable state
  serviceFirstLoadTime.delete(id); // Reset first load timestamp
  updateBadge();
  notifyBrowserWindow(id, 0); // After removal, set the count to 0
}

/**
 * Cleans up records for non-existent WebView instances.
 * @param {Array<string>} activeInstances - List of active WebView IDs.
 */
function cleanUpUnreadCounts(activeInstances) {
  for (const id of unreadEmailCounts.keys()) {
    if (!activeInstances.includes(id)) {
      unreadEmailCounts.delete(id);
      logger.log(`🗑️ Removed stale entry for ${id}`);
    }
  }
  updateBadge();
}

function getTotalUnreadCount() {
  logger.log(unreadEmailCounts);
  return Array.from(unreadEmailCounts.values()).reduce((sum, count) => sum + count, 0);
}

/**
 * Sets the display name for a service.
 * @param {string} id - Service ID.
 * @param {string} name - Display name (customName or name).
 */
function setWebviewMode(on) {
  webviewMode = !!on;
}

function setAccountIcon(id, dataUrl) {
  const cleanId = String(id || "").replace(/^\/services\//, "");
  if (!cleanId) return;
  if (dataUrl) accountIcons.set(cleanId, dataUrl);
  else accountIcons.delete(cleanId);
}

function setServiceName(id, name, detail) {
  serviceNames.set(id, name);
  if (detail !== undefined) serviceDetails.set(id, String(detail || ""));
  logger.log(`📛 Service name set: ${id} -> ${name}${detail ? ` (${detail})` : ""}`);
}

/**
 * Gets the display name for a service.
 * @param {string} id - Service ID.
 * @returns {string} - Display name or id if not found.
 */
function getServiceDisplayName(id) {
  return serviceNames.get(id) || id;
}

module.exports = {
  initializeBadge,
  updateUnreadCount,
  removeUnreadCount,
  cleanUpUnreadCounts,
  getTotalUnreadCount,
  setServiceName,
  setAccountIcon,
  setWebviewMode,
  getServiceDisplayName,
  setLanguage,
  setNotificationsEnabled,
  getNotificationsEnabled,
  setSnoozeUntil,
  isSnoozed,
  setMutedAccounts,
  setSoundEnabled,
  setGlowEnabled,
  setAppBadgeEnabled,
  setBadgeColor,
  getLanguage: () => currentLang,
};
