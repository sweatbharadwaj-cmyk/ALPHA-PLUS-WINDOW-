/**
 * Shwett Plus — S.TV+ Native Windows Preload Bridge (Context-Isolated)
 * Safely exposes native Windows IPC capabilities on window.shwettElectron.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('shwettElectron', {
  isNativeWindows: true,
  platform: process.platform,
  pickMediaFolder: (kind) => ipcRenderer.invoke('shwett:pick-folder', kind),
  scanDefaultMedia: (kind) => ipcRenderer.invoke('shwett:scan-default-media', kind),
  getSystemStats: () => ipcRenderer.invoke('shwett:system-stats'),
  windowControl: (action) => ipcRenderer.invoke('shwett:window-control', action),
  openExternal: (url) => ipcRenderer.invoke('shwett:open-external', url),
});
