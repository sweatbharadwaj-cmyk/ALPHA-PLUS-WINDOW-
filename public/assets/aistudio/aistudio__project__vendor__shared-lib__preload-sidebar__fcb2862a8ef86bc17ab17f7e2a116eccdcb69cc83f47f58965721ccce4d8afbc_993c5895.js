const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electron", {
  navigateMain: (options) => {
    ipcRenderer.send("navigateMain", options);
  },
});
