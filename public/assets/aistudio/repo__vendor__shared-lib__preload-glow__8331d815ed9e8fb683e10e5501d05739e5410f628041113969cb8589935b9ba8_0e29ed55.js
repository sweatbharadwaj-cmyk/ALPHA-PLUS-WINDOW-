// Minimal preload for the transparent glow overlay window (see glowWindow.js).
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("mmGlow", {
  onPlay: (cb) => ipcRenderer.on("mm:glowPlay", (_e, flags) => cb(flags)),
  ready: () => ipcRenderer.send("mm:glowReady"),
});
