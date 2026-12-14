const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("modalWindowAPI", {
  setOfferNotificationShown: (shown) => ipcRenderer.send("modal:setOfferNotificationShown", shown),
  onOfferNotificationState: (callback) => ipcRenderer.on("modal:offerNotificationState", (event, state) => callback(state)),
  close: () => ipcRenderer.send("modal:closeWindow"),
});
