const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Window controls
  minimizeWindow: () => ipcRenderer.invoke('window-control', 'minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window-control', 'maximize'),
  closeWindow: () => ipcRenderer.invoke('window-control', 'close'),
  isMaximized: () => ipcRenderer.invoke('window-control', 'isMaximized'),

  // System stats & RAM cleaner
  getSystemStats: () => ipcRenderer.invoke('get-system-stats'),
  cleanRamCache: () => ipcRenderer.invoke('clean-ram-cache'),

  // Persistence (Settings, IPTV, Jio TV, Airtel TV)
  loadConfig: () => ipcRenderer.invoke('load-config'),
  saveConfig: (data) => ipcRenderer.invoke('save-config', data),

  // File dialog & local media scanner
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  scanMediaFolder: (folderPath, mediaType) => ipcRenderer.invoke('scan-media-folder', folderPath, mediaType),

  // MPV hardware playback
  playMpv: (url, options) => ipcRenderer.invoke('play-mpv', url, options),
  stopMpv: () => ipcRenderer.invoke('stop-mpv')
});
