const path = require("path");
const os = require("os");

function getDesktopFolder() {
  const home = os.homedir();
  if (process.platform === "win32") {
    return path.join(home, "Desktop");
  } else if (process.platform === "darwin") {
    return path.join(home, "Desktop");
  } else {
    // fallback pre Linux
    return path.join(home, "Desktop");
  }
}

function getDownloadsFolder() {
  const home = os.homedir();
  if (process.platform === "win32") {
    return path.join(home, "Downloads");
  } else if (process.platform === "darwin") {
    return path.join(home, "Downloads");
  } else {
    // fallback pre Linux
    return path.join(home, "Downloads");
  }
}

// The legacy watchDownloadsForPdf (global fs.watch over Downloads + Desktop)
// was removed with the PDF-watcher redesign — Smart PDF detection hooks
// per-webview-session downloads instead (see pdfDetection.js).

module.exports = { getDownloadsFolder, getDesktopFolder };
