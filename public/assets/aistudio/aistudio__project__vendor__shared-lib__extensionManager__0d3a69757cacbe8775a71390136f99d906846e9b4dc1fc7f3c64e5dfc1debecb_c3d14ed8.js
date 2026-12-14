// extensionManager.js - Chrome Extensions Manager and Crash Shield for MultiMessenger
const path = require("path");
const fs = require("fs");
const { app, session, dialog, shell, ipcMain } = require("electron");

// Setup process-level error shielding so extension failures never crash the application
process.on("uncaughtException", (err) => {
  const msg = (err && err.message) || String(err || "");
  if (
    msg.includes("chrome-extension") ||
    msg.includes("extension") ||
    msg.includes("No tab with id") ||
    msg.includes("tabs") ||
    msg.includes("webNavigation")
  ) {
    console.warn("[ExtensionShield] Caught and neutralized extension exception:", msg);
    return;
  }
  console.error("Uncaught exception in main:", err);
});

process.on("unhandledRejection", (reason) => {
  const msg = (reason && reason.message) || String(reason || "");
  if (
    msg.includes("chrome-extension") ||
    msg.includes("extension") ||
    msg.includes("No tab with id") ||
    msg.includes("tabs") ||
    msg.includes("webNavigation")
  ) {
    console.warn("[ExtensionShield] Caught and neutralized extension rejection:", msg);
    return;
  }
});

let userExtDir = null;
let builtinExtDir = null;
const loadedExtensions = new Map(); // id -> { id, name, version, path, isBuiltin }

function getUserExtensionsDir() {
  if (!userExtDir) {
    userExtDir = path.join(app.getPath("userData"), "extensions");
    if (!fs.existsSync(userExtDir)) {
      try {
        fs.mkdirSync(userExtDir, { recursive: true });
      } catch {}
    }
  }
  return userExtDir;
}

function getBuiltinExtensionsDir(appDir) {
  if (!builtinExtDir && appDir) {
    const unpackedDir = appDir.replace(/app\.asar$/, "app.asar.unpacked");
    const testUnpacked = path.join(unpackedDir, "extensions");
    if (fs.existsSync(testUnpacked)) {
      builtinExtDir = testUnpacked;
    } else {
      builtinExtDir = path.join(appDir, "extensions");
    }
  }
  return builtinExtDir;
}

/**
 * Load an unpacked extension safely into an Electron session.
 */
async function loadSingleExtension(sess, extPath, isBuiltin = false) {
  if (!sess || !fs.existsSync(extPath)) return null;
  const manifestPath = path.join(extPath, "manifest.json");
  if (!fs.existsSync(manifestPath)) return null;

  try {
    const loadFn = (sess.extensions && typeof sess.extensions.loadExtension === "function")
      ? sess.extensions.loadExtension.bind(sess.extensions)
      : sess.loadExtension.bind(sess);
    const ext = await loadFn(extPath, { allowFileAccess: true });
    if (ext) {
      console.log(`[extensionManager] Successfully loaded extension: ${ext.name} (${ext.id})`);
      loadedExtensions.set(ext.id, {
        id: ext.id,
        name: ext.name,
        version: ext.version,
        path: extPath,
        isBuiltin
      });
      return ext;
    }
  } catch (err) {
    console.warn(`[extensionManager] Could not load extension from ${extPath}:`, err.message);
  }
  return null;
}

/**
 * Initialize and load all built-in and user-added extensions.
 */
async function initExtensions(appDir) {
  const defSession = session.defaultSession;
  if (!defSession) return;

  const bDir = getBuiltinExtensionsDir(appDir);
  const uDir = getUserExtensionsDir();

  // Copy built-in extensions (like uBlock Origin) to user directory so Chromium gets real filesystem paths
  if (bDir && fs.existsSync(bDir)) {
    try {
      const items = fs.readdirSync(bDir, { withFileTypes: true });
      for (const item of items) {
        if (item.isDirectory()) {
          const dest = path.join(uDir, item.name);
          const src = path.join(bDir, item.name);
          if (!fs.existsSync(dest) && fs.existsSync(src)) {
            try {
              fs.cpSync(src, dest, { recursive: true });
              console.log(`[extensionManager] Copied built-in extension ${item.name} to userData`);
            } catch (err) {
              console.warn(`[extensionManager] Failed copying ${item.name}:`, err.message);
            }
          }
        }
      }
    } catch (e) {
      console.warn("[extensionManager] Error reading builtin extensions dir:", e.message);
    }
  }

  // Load all extensions from user extensions directory
  if (uDir && fs.existsSync(uDir)) {
    try {
      const items = fs.readdirSync(uDir, { withFileTypes: true });
      for (const item of items) {
        if (item.isDirectory()) {
          const itemPath = path.join(uDir, item.name);
          const isUblock = item.name.toLowerCase().includes("ublock");
          // uBlock Origin cannot work inside Electron (its network engine never starts: no vAPI.net, no
          // browserAction/declarativeNetRequest), so it only wasted a background page of RAM. Ad blocking is done by
          // the built-in blocker instead (adblockEngine.js + adblock-inject.js). Other extensions load as before.
          if (isUblock) continue;
          await loadSingleExtension(defSession, itemPath, isUblock);
        }
      }
    } catch (e) {
      console.warn("[extensionManager] Error reading user extensions:", e.message);
    }
  }

  // Setup IPC handlers for front-end management
  setupIpcHandlers();
}

let ipcSetupDone = false;
function setupIpcHandlers() {
  if (ipcSetupDone) return;
  ipcSetupDone = true;

  // Get list of all installed/loaded extensions
  ipcMain.handle("mm:getExtensions", async () => {
    const result = [];
    for (const [id, ext] of loadedExtensions.entries()) {
      result.push({
        id: ext.id,
        name: ext.name,
        version: ext.version,
        isBuiltin: ext.isBuiltin
      });
    }
    return result;
  });

  // User adds extension by selecting a folder containing manifest.json
  ipcMain.handle("mm:addExtensionFolder", async () => {
    const dialogResult = await dialog.showOpenDialog({
      title: "Select Unpacked Chrome Extension Folder",
      properties: ["openDirectory"]
    });

    if (dialogResult.canceled || !dialogResult.filePaths.length) {
      return { success: false, cancelled: true };
    }

    const sourceDir = dialogResult.filePaths[0];
    const manifest = path.join(sourceDir, "manifest.json");
    if (!fs.existsSync(manifest)) {
      return { success: false, error: "The selected folder does not contain a manifest.json file." };
    }

    try {
      let extName = path.basename(sourceDir);
      try {
        const manifestData = JSON.parse(fs.readFileSync(manifest, "utf8"));
        if (manifestData.name) extName = manifestData.name.replace(/[^a-zA-Z0-9_-]/g, "_");
      } catch {}

      const destDir = path.join(getUserExtensionsDir(), extName);
      if (fs.existsSync(destDir)) {
        fs.rmSync(destDir, { recursive: true, force: true });
      }

      // Copy directory recursively
      copyDirRecursive(sourceDir, destDir);

      // Load into defaultSession
      const ext = await loadSingleExtension(session.defaultSession, destDir, false);
      if (ext) {
        return { success: true, name: ext.name, id: ext.id };
      } else {
        return { success: false, error: "Failed to load extension into session." };
      }
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // Remove a user-installed extension
  ipcMain.handle("mm:removeExtension", async (_event, extId) => {
    const ext = loadedExtensions.get(extId);
    if (!ext) return { success: false, error: "Extension not found" };
    if (ext.isBuiltin) {
      return { success: false, error: "Built-in protection extension cannot be removed." };
    }

    try {
      if (session.defaultSession.removeExtension) {
        session.defaultSession.removeExtension(extId);
      }
      loadedExtensions.delete(extId);
      if (fs.existsSync(ext.path)) {
        fs.rmSync(ext.path, { recursive: true, force: true });
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // Open the extensions directory in file explorer
  ipcMain.handle("mm:openExtensionsDir", async () => {
    try {
      await shell.openPath(getUserExtensionsDir());
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  });

  // Direct 1-Click Install from Chrome Web Store (by ID or URL)
  ipcMain.handle("mm:installFromWebStore", async (_event, extIdOrUrl) => {
    try {
      const result = await installFromWebStore(extIdOrUrl);
      return result;
    } catch (err) {
      console.warn("[extensionManager] Web Store install failed:", err.message);
      return { success: false, error: err.message };
    }
  });

  // User adds extension by selecting a .crx or .zip file
  ipcMain.handle("mm:addExtensionFile", async () => {
    try {
      const dialogResult = await dialog.showOpenDialog({
        title: "Select Chrome Extension Package (.crx or .zip)",
        filters: [{ name: "Chrome Extension / Zip", extensions: ["crx", "zip"] }],
        properties: ["openFile"]
      });

      if (dialogResult.canceled || !dialogResult.filePaths.length) {
        return { success: false, cancelled: true };
      }

      const filePath = dialogResult.filePaths[0];
      const extName = path.basename(filePath, path.extname(filePath)).replace(/[^a-zA-Z0-9_-]/g, "_");
      const destDir = path.join(getUserExtensionsDir(), extName);
      if (fs.existsSync(destDir)) {
        fs.rmSync(destDir, { recursive: true, force: true });
      }
      fs.mkdirSync(destDir, { recursive: true });

      const fileBuf = fs.readFileSync(filePath);
      let zipBuf = fileBuf;
      const magic = fileBuf.toString("utf8", 0, 4);
      if (magic === "Cr24") {
        const version = fileBuf.readUInt32LE(4);
        if (version === 3) {
          const headerLen = fileBuf.readUInt32LE(8);
          zipBuf = fileBuf.subarray(12 + headerLen);
        } else if (version === 2) {
          const pubKeyLen = fileBuf.readUInt32LE(8);
          const sigLen = fileBuf.readUInt32LE(12);
          zipBuf = fileBuf.subarray(16 + pubKeyLen + sigLen);
        }
      }

      const tempZip = path.join(app.getPath("temp"), `ext_${extName}_${Date.now()}.zip`);
      fs.writeFileSync(tempZip, zipBuf);

      const { execSync } = require("child_process");
      try {
        execSync(`tar -xf "${tempZip}" -C "${destDir}"`);
      } catch (e1) {
        execSync(`powershell -NoProfile -Command "Expand-Archive -Path '${tempZip}' -DestinationPath '${destDir}' -Force"`);
      } finally {
        try { fs.unlinkSync(tempZip); } catch {}
      }

      const ext = await loadSingleExtension(session.defaultSession, destDir, false);
      if (ext) {
        return { success: true, name: ext.name, id: ext.id };
      } else {
        return { success: false, error: "Failed to load extension package." };
      }
    } catch (err) {
      return { success: false, error: err.message };
    }
  });
}

const https = require("https");
const { execSync } = require("child_process");

function downloadBuffer(url) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
      }
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return downloadBuffer(res.headers.location).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`Download failed with status: ${res.statusCode}`));
      }
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve(Buffer.concat(chunks)));
      res.on("error", reject);
    }).on("error", reject);
  });
}

async function installFromWebStore(extIdOrUrl) {
  if (!extIdOrUrl || typeof extIdOrUrl !== "string") {
    throw new Error("Invalid Extension ID or URL");
  }
  const match = extIdOrUrl.match(/([a-z]{32})/i);
  if (!match) {
    throw new Error("Could not find a valid 32-character Chrome Extension ID");
  }
  const extId = match[1].toLowerCase();
  const crxUrl = `https://clients2.google.com/service/update2/crx?response=redirect&prodversion=128.0.6613.120&acceptformat=crx2,crx3&x=id%3D${extId}%26uc`;

  const crxBuf = await downloadBuffer(crxUrl);
  let zipBuf = crxBuf;
  const magic = crxBuf.toString("utf8", 0, 4);
  if (magic === "Cr24") {
    const version = crxBuf.readUInt32LE(4);
    if (version === 3) {
      const headerLen = crxBuf.readUInt32LE(8);
      zipBuf = crxBuf.subarray(12 + headerLen);
    } else if (version === 2) {
      const pubKeyLen = crxBuf.readUInt32LE(8);
      const sigLen = crxBuf.readUInt32LE(12);
      zipBuf = crxBuf.subarray(16 + pubKeyLen + sigLen);
    }
  }

  const tempZip = path.join(app.getPath("temp"), `ext_${extId}_${Date.now()}.zip`);
  fs.writeFileSync(tempZip, zipBuf);

  const destDir = path.join(getUserExtensionsDir(), extId);
  if (fs.existsSync(destDir)) {
    fs.rmSync(destDir, { recursive: true, force: true });
  }
  fs.mkdirSync(destDir, { recursive: true });

  try {
    execSync(`tar -xf "${tempZip}" -C "${destDir}"`);
  } catch (e1) {
    execSync(`powershell -NoProfile -Command "Expand-Archive -Path '${tempZip}' -DestinationPath '${destDir}' -Force"`);
  } finally {
    try { fs.unlinkSync(tempZip); } catch {}
  }

  // Load into Electron session
  const ext = await loadSingleExtension(session.defaultSession, destDir, false);
  if (!ext) {
    throw new Error("Failed to load unpacked extension into Electron session");
  }
  return { success: true, id: ext.id, name: ext.name, version: ext.version };
}

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

module.exports = {
  initExtensions,
  loadSingleExtension,
  getUserExtensionsDir
};
