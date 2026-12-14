const { BrowserWindow, ipcMain } = require("electron");
const settingsManager = require("./settingsManager.js");
const { getModalWindowOptions } = require("./options");

let modalWindow = null;

function openModalWindow(url, mainWindow) {
  if (modalWindow && !modalWindow.isDestroyed()) {
    modalWindow.show();
    modalWindow.focus();
    modalWindow.loadURL(url);
    modalWindow.setAlwaysOnTop(true);
    setTimeout(() => modalWindow.setAlwaysOnTop(false), 1000);
    setTimeout(() => modalWindow.focus(), 1000);
    return;
  }
  modalWindow = new BrowserWindow(getModalWindowOptions());
  modalWindow.loadURL(url);
  modalWindow.setMenu(null);
  modalWindow.show();
  modalWindow.focus();
  setTimeout(() => modalWindow.setAlwaysOnTop(false), 1000);
  setTimeout(() => modalWindow.focus(), 1000);

  const { screen } = require("electron");
  let centered = false;
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
    const [mainX, mainY] = mainWindow.getPosition();
    const [mainWidth, mainHeight] = mainWindow.getSize();
    const [modalWidth, modalHeight] = modalWindow.getSize();
    const x = mainX + Math.round((mainWidth - modalWidth) / 2);
    const y = mainY + Math.round((mainHeight - modalHeight) / 2);
    modalWindow.setPosition(x, y);
    centered = true;
  }
  if (!centered) {
    const { width: screenWidth, height: screenHeight, x: screenX, y: screenY } = screen.getPrimaryDisplay().workArea;
    const [modalWidth, modalHeight] = modalWindow.getSize();
    const x = screenX + Math.round((screenWidth - modalWidth) / 2);
    const y = screenY + Math.round((screenHeight - modalHeight) / 2);
    modalWindow.setPosition(x, y);
  }

  const currentState = settingsManager.get("offerNotificationShown");
  modalWindow.webContents.once("did-finish-load", () => {
    modalWindow.webContents.send("modal:offerNotificationState", currentState);
  });

  modalWindow.on("closed", () => {
    modalWindow = null;
  });
}

// IPC handler for notification state
ipcMain.on("modal:setOfferNotificationShown", (event, shown) => {
  settingsManager.set("offerNotificationShown", shown);
  BrowserWindow.getAllWindows().forEach((win) => {
    win.webContents.send("modal:offerNotificationState", shown);
  });
});

// IPC handler for closing modal window
ipcMain.on("modal:closeWindow", () => {
  if (modalWindow && !modalWindow.isDestroyed()) {
    modalWindow.close();
  }
});

module.exports = { openModalWindow };
