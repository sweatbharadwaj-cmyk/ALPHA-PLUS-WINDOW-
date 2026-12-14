// Smart PDF detection — successor of the removed global Downloads/Desktop
// watcher (downloadWatcher.js). Instead of fs-watching the whole filesystem,
// we hook `will-download` on each mail webview's session, so the toast fires
// ONLY for PDFs the user downloads from inside the app (attachments). Passive
// by construction: when the setting is off nothing runs, nothing polls.
//
// Windows-only: PDFly isn't on the Mac App Store, and the custom toast surface
// is the Windows/Linux notification path anyway (macOS uses native
// notifications). On other platforms every entry point here no-ops.
//
// The toast is utility-first: primary action opens the file. The PDFly
// cross-promo appears only as the secondary button, only for free users
// without PDFly installed, and leads to the existing server-side offers
// redirect in the system browser (attribution preserved, no in-app modal).

const { shell } = require("electron");
const toastWindow = require("./toastWindow.js");
const logger = require("./logger.js");

const PDFLY_IDENTITY = "Wuxxu.PDFlyPDFEditorReader";
const OFFER_URL = "https://offers.getbloc.app/redirects/mailhub/notification/pdfly-crosspromo";

// Same language set as unreadEmailManager's notification strings.
const STRINGS = {
  ar: { pdfDownloaded: "تم تنزيل PDF", open: "فتح", getPdfly: "احصل على PDFly", showInFolder: "إظهار في المجلد" },
  cs: { pdfDownloaded: "PDF staženo", open: "Otevřít", getPdfly: "Získat PDFly", showInFolder: "Zobrazit ve složce" },
  da: { pdfDownloaded: "PDF downloadet", open: "Åbn", getPdfly: "Hent PDFly", showInFolder: "Vis i mappe" },
  de: { pdfDownloaded: "PDF heruntergeladen", open: "Öffnen", getPdfly: "PDFly holen", showInFolder: "Im Ordner anzeigen" },
  en: { pdfDownloaded: "PDF downloaded", open: "Open", getPdfly: "Get PDFly", showInFolder: "Show in folder" },
  es: { pdfDownloaded: "PDF descargado", open: "Abrir", getPdfly: "Obtener PDFly", showInFolder: "Mostrar en la carpeta" },
  fi: { pdfDownloaded: "PDF ladattu", open: "Avaa", getPdfly: "Hanki PDFly", showInFolder: "Näytä kansiossa" },
  fr: { pdfDownloaded: "PDF téléchargé", open: "Ouvrir", getPdfly: "Obtenir PDFly", showInFolder: "Afficher dans le dossier" },
  he: { pdfDownloaded: "ה-PDF הורד", open: "פתיחה", getPdfly: "להורדת PDFly", showInFolder: "הצגה בתיקייה" },
  hu: { pdfDownloaded: "PDF letöltve", open: "Megnyitás", getPdfly: "PDFly letöltése", showInFolder: "Megjelenítés mappában" },
  it: { pdfDownloaded: "PDF scaricato", open: "Apri", getPdfly: "Ottieni PDFly", showInFolder: "Mostra nella cartella" },
  jp: { pdfDownloaded: "PDFをダウンロードしました", open: "開く", getPdfly: "PDFlyを入手", showInFolder: "フォルダーに表示" },
  kr: { pdfDownloaded: "PDF 다운로드 완료", open: "열기", getPdfly: "PDFly 받기", showInFolder: "폴더에서 보기" },
  nl: { pdfDownloaded: "PDF gedownload", open: "Openen", getPdfly: "PDFly downloaden", showInFolder: "Tonen in map" },
  no: { pdfDownloaded: "PDF lastet ned", open: "Åpne", getPdfly: "Hent PDFly", showInFolder: "Vis i mappe" },
  pl: { pdfDownloaded: "Pobrano PDF", open: "Otwórz", getPdfly: "Pobierz PDFly", showInFolder: "Pokaż w folderze" },
  pt: { pdfDownloaded: "PDF baixado", open: "Abrir", getPdfly: "Obter o PDFly", showInFolder: "Mostrar na pasta" },
  se: { pdfDownloaded: "PDF nedladdad", open: "Öppna", getPdfly: "Skaffa PDFly", showInFolder: "Visa i mapp" },
  sk: { pdfDownloaded: "PDF stiahnuté", open: "Otvoriť", getPdfly: "Získať PDFly", showInFolder: "Zobraziť v priečinku" },
  tr: { pdfDownloaded: "PDF indirildi", open: "Aç", getPdfly: "PDFly'ı edin", showInFolder: "Klasörde göster" },
  uk: { pdfDownloaded: "PDF завантажено", open: "Відкрити", getPdfly: "Отримати PDFly", showInFolder: "Показати в папці" },
  vi: { pdfDownloaded: "Đã tải PDF xuống", open: "Mở", getPdfly: "Tải PDFly", showInFolder: "Hiện trong thư mục" },
  zh: { pdfDownloaded: "PDF 已下载", open: "打开", getPdfly: "获取 PDFly", showInFolder: "在文件夹中显示" },
};

const isWindows = process.platform === "win32";

let enabled = false;       // effective toggle, hub-computed (free ON / paid OFF / user override)
let promoEligible = false; // free plan — combined with the install check below
let appName = "MultiMail";
let lang = "en";
let pdflyInstalledPromise = null;
const attachedSessions = new WeakSet();

function t(key) {
  const table = STRINGS[lang] || STRINGS.en;
  return table[key] || STRINGS.en[key] || key;
}

function setLanguage(next) {
  const base = String(next || "en").toLowerCase().split("-")[0];
  lang = STRINGS[base] ? base : "en";
}

function setEnabled(on) {
  enabled = !!on;
}

function setPromoEligible(on) {
  promoEligible = false;
}

// Is PDFly (MSIX identity Wuxxu.PDFlyPDFEditorReader) installed? Checked once
// per process via PowerShell; a failed/timed-out check counts as "not
// installed" (worst case the free user sees the promo button).
function checkPdflyInstalled() {
  if (!isWindows) return Promise.resolve(false);
  if (!pdflyInstalledPromise) {
    pdflyInstalledPromise = new Promise((resolve) => {
      try {
        const { execFile } = require("child_process");
        execFile(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-Command", `[bool](Get-AppxPackage -Name '${PDFLY_IDENTITY}')`],
          { timeout: 10000, windowsHide: true },
          (err, stdout) => resolve(!err && /true/i.test(String(stdout))),
        );
      } catch (err) {
        logger.error("PDFly install check failed:", err);
        resolve(false);
      }
    });
  }
  return pdflyInstalledPromise;
}

// Is PDFly running right now? Its own downloads watcher toasts for every new
// PDF while the app is up — showing ours too would double-notify. Checked per
// event (downloads are rare); errors/timeouts count as "not running".
function isPdflyRunning() {
  return new Promise((resolve) => {
    try {
      const { execFile } = require("child_process");
      execFile(
        "tasklist.exe",
        ["/FI", "IMAGENAME eq PDFly.exe", "/NH"],
        { timeout: 5000, windowsHide: true },
        (err, stdout) => resolve(!err && /PDFly\.exe/i.test(String(stdout))),
      );
    } catch {
      resolve(false);
    }
  });
}

async function showPdfToast(filePath, filename) {
  const installed = await checkPdflyInstalled();
  // Running PDFly notifies about the new PDF itself — stand down to avoid a
  // duplicate toast. Installed-but-not-running keeps ours (Open is useful).
  if (installed && (await isPdflyRunning())) return;
  const promo = false;
  toastWindow.showToast({
    icon: "pdf",
    title: filename,
    body: t("pdfDownloaded"),
    actions: [
      { id: "open", label: t("open"), primary: true },
      { id: "showInFolder", label: t("showInFolder") },
    ],
    ctx: { kind: "pdf", filePath },
  });
}

/** Hook a webview session's downloads. Idempotent per session. */
function attachSession(sess) {
  if (!isWindows || !sess || attachedSessions.has(sess)) return;
  attachedSessions.add(sess);
  sess.on("will-download", (_e, item) => {
    try {
      const filename = item.getFilename() || "";
      const isPdf = /\.pdf$/i.test(filename) || item.getMimeType() === "application/pdf";
      if (!isPdf) return;
      item.once("done", (_ev, state) => {
        // Gate at completion time so a mid-download toggle is respected.
        if (state !== "completed" || !enabled) return;
        const savePath = item.getSavePath();
        if (!savePath) return;
        showPdfToast(savePath, filename).catch((err) => logger.error("PDF toast failed:", err));
      });
    } catch (err) {
      logger.error("pdfDetection will-download handler failed:", err);
    }
  });
}

/** Call once at startup. Registers the toast action handler. */
function init(opts) {
  if (!isWindows) return;
  if (opts && opts.appName) appName = opts.appName;
  toastWindow.onToastAction((id, ctx) => {
    if (!ctx || ctx.kind !== "pdf") return;
    if (id === "open") {
      shell.openPath(ctx.filePath).then((err) => { if (err) logger.error("openPath failed:", err); });
    } else if (id === "showInFolder") {
      shell.showItemInFolder(ctx.filePath);
    } else if (id === "getPdfly") {
      // No default browser (Windows 0x483) must not become an unhandled rejection.
      shell.openExternal(`${OFFER_URL}?source=${encodeURIComponent(appName)}`).catch((err) => logger.error("openExternal failed:", err));
    }
  });
}

module.exports = { init, attachSession, setEnabled, setPromoEligible, setLanguage, checkPdflyInstalled };
