/**
 * Alpha + (Shwett Plus) — Native Windows Preload Bridge (Context-Isolated)
 * Safely exposes native Windows IPC capabilities on window.shwettElectron.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('shwettElectron', {
  isNativeWindows: true,
  platform: process.platform,
  pickMediaFolder: (kind) => ipcRenderer.invoke('shwett:pick-folder', kind),
  scanDefaultMedia: (kind) => ipcRenderer.invoke('shwett:scan-default-media', kind),
  getSystemStats: () => ipcRenderer.invoke('shwett:system-stats'),
  clearCache: () => ipcRenderer.invoke('shwett:clear-cache'),
  windowControl: (action) => ipcRenderer.invoke('shwett:window-control', action),
  openExternal: (url) => ipcRenderer.invoke('shwett:open-external', url),
  connectXtream: (payload) => ipcRenderer.invoke('shwett:xtream-connect', payload),
});
