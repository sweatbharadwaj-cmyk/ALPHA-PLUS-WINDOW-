// Preload for the custom new-mail toast window (see toastWindow.js).
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("mmToast", {
  onShow: (cb) => ipcRenderer.on("mm:toastShow", (_e, payload) => cb(payload)),
  clicked: (accountId) => ipcRenderer.send("mm:toastClicked", { accountId }),
  action: (id, ctx) => ipcRenderer.send("mm:toastAction", { id, ctx }),
  close: () => ipcRenderer.send("mm:toastClose"),
  ready: () => ipcRenderer.send("mm:toastReady"),
});
