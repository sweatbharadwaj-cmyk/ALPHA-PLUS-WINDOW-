// Shwett Plus Security Wall (Anti-Malware & Virus Shield)
// Protects the user from malicious downloads, dangerous executable files,
// phishing URL schemes, and unverified local code execution.

const path = require("path");
const { dialog } = require("electron");
const logger = require("./logger.js");

// File extensions known to execute arbitrary code or commonly abused by malware
const DANGEROUS_EXTENSIONS = new Set([
  // Windows executables & libraries
  ".exe", ".msi", ".msp", ".scr", ".pif", ".cpl", ".dll", ".sys", ".drv", ".ocx", ".com",
  // Windows & cross-platform scripts
  ".bat", ".cmd", ".vbs", ".vbe", ".js", ".jse", ".wsf", ".wsh", ".ps1", ".ps1xml",
  ".ps2", ".ps2xml", ".psc1", ".psc2", ".hta", ".reg",
  // Shell scripts & Unix/Mac packages
  ".sh", ".bash", ".bin", ".command", ".app", ".dmg", ".pkg", ".deb", ".rpm",
  // Disk / Virtual images frequently used to bypass mark-of-the-web
  ".iso", ".img", ".vhd", ".vhdx",
  // Java / other executable archives
  ".jar", ".gadget"
]);

// Blocked dangerous navigation schemes
const DANGEROUS_SCHEMES = [
  "javascript:",
  "vbscript:",
  "ms-msdt:",
  "search-ms:",
  "ms-excel:",
  "ms-word:",
  "cmd:",
  "powershell:",
  "vbs:"
];

/**
 * Checks if a filename has a dangerous executable extension
 * or uses double-extension deception (e.g., photo.jpg.exe, invoice.pdf.scr).
 */
function isDangerousFile(filename) {
  if (!filename || typeof filename !== "string") return false;
  const cleanName = filename.trim().toLowerCase();
  
  const ext = path.extname(cleanName);
  if (DANGEROUS_EXTENSIONS.has(ext)) {
    return true;
  }
  
  // Double extension detection (e.g., sample.pdf.exe, file.zip.vbs)
  const parts = cleanName.split(".").filter(Boolean);
  if (parts.length > 2) {
    const lastPart = "." + parts[parts.length - 1];
    if (DANGEROUS_EXTENSIONS.has(lastPart)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Validates whether a navigation URL is safe from dangerous schemes and local file exploits.
 */
function isSafeNavigation(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim().toLowerCase();
  
  // Check for disallowed protocol schemes
  for (const scheme of DANGEROUS_SCHEMES) {
    if (trimmed.startsWith(scheme)) {
      return false;
    }
  }
  
  // Block dangerous data: text/html (often used for XSS/phishing)
  if (trimmed.startsWith("data:") && !trimmed.startsWith("data:image/") && !trimmed.startsWith("data:audio/")) {
    return false;
  }
  
  // Disallow arbitrary local file navigation inside webviews
  if (trimmed.startsWith("file://") && !trimmed.includes("offline.html")) {
    return false;
  }
  
  return true;
}

/**
 * Handles dangerous download items by pausing the download,
 * alerting the user with a Security Wall warning modal,
 * and cancelling malicious files unless explicitly approved.
 */
async function handleDangerousDownload(item, webContents) {
  try {
    const filename = item.getFilename() || "unknown_executable";
    const ext = path.extname(filename).toLowerCase();
    
    // Immediately pause to prevent background silent write
    try {
      if (typeof item.pause === "function" && !item.isPaused()) {
        item.pause();
      }
    } catch { }
    
    logger.warn(`[SecurityWall] Intercepted dangerous download: ${filename} (ext: ${ext})`);
    
    // Show Security Warning to the user
    const choice = await dialog.showMessageBox({
      type: "error",
      buttons: ["🛡️ Block & Discard (Recommended)", "⚠️ Allow Download Anyway"],
      defaultId: 0,
      cancelId: 0,
      title: "Security Wall — Malware & Virus Protection",
      message: `Potentially Dangerous File Detected!`,
      detail: `File: "${filename}"\n\nThis file is an executable application or script (${ext}). Such files can contain viruses, trojans, ransomware, or spyware that could harm your computer.\n\nFor your safety, the Security Wall has blocked this automatic download.\n\nDo you want to discard this file?`
    });
    
    if (choice.response !== 1) {
      // User chose to block (or closed modal)
      logger.log(`[SecurityWall] Blocked and cancelled download: ${filename}`);
      try {
        item.cancel();
      } catch { }
      return false;
    }
    
    // User explicitly chose to proceed
    logger.warn(`[SecurityWall] User manually allowed download: ${filename}`);
    try {
      if (typeof item.resume === "function" && item.isPaused()) {
        item.resume();
      }
    } catch { }
    return true;
  } catch (err) {
    logger.error("[SecurityWall] Error handling dangerous download:", err);
    try {
      item.cancel();
    } catch { }
    return false;
  }
}

module.exports = {
  isDangerousFile,
  isSafeNavigation,
  handleDangerousDownload,
  DANGEROUS_EXTENSIONS
};
