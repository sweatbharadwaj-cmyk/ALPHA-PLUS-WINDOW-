// Silent downloads (feedback-driven): by default every webview download goes
// straight to the OS Downloads folder — no per-file Save dialog. Users who
// prefer the dialog flip "Ask where to save downloads" in Settings → System
// (settings_askWhereToSave), pushed here via mm:setAskWhereToSave + the
// hub-state seed. Name collisions get the usual " (1)" suffix.
//
// Plays with pdfDetection.js: both hook will-download on the same session;
// this one resolves the save path first, the PDF toast then reads the final
// path at completion time.

const { app } = require("electron");
const path = require("path");
const fs = require("fs");
const logger = require("./logger.js");
const securityWall = require("./securityWall.js");

let askWhereToSave = false;
const attachedSessions = new WeakSet();

function setAskWhereToSave(on) {
  askWhereToSave = !!on;
}

function dedupedPath(dir, filename) {
  const ext = path.extname(filename);
  const stem = path.basename(filename, ext);
  let target = path.join(dir, filename);
  for (let i = 1; fs.existsSync(target); i++) {
    target = path.join(dir, `${stem} (${i})${ext}`);
  }
  return target;
}

/** Route this session's downloads into Downloads unless the user opted into
 *  the Save dialog. Idempotent per session. */
function attachSession(sess) {
  if (!sess || attachedSessions.has(sess)) return;
  attachedSessions.add(sess);
  sess.on("will-download", async (_e, item, webContents) => {
    const filename = item.getFilename() || "download";
    
    // Security Wall Check: intercept and block executables, scripts, and virus carriers
    if (securityWall.isDangerousFile(filename)) {
      const allowed = await securityWall.handleDangerousDownload(item, webContents);
      if (!allowed) {
        return; // Blocked and cancelled
      }
      // If user explicitly allowed, show save dialog so they pick the location
      return;
    }

    if (askWhereToSave) return; // untouched → Electron shows the Save dialog
    try {
      const dir = app.getPath("downloads");
      item.setSavePath(dedupedPath(dir, filename));
    } catch (err) {
      // Leave the item alone — worst case the user gets the dialog.
      logger.error("silent download routing failed:", err);
    }
  });
}

module.exports = { attachSession, setAskWhereToSave };
