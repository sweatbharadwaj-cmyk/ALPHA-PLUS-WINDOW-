/**
 * Handles the resize event for the main window.
 * Saves the new window dimensions to the settings.
 *
 * @param {Electron.BrowserWindow} mainWindow - The main application window.
 * @param {Object} helpers - Helper utilities for the application.
 * @param {Function} saveSettings - Function to save settings.
 */
function handleResize(mainWindow, saveSettings) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    // Persist ONLY the normal (restore) size. Saving bounds while maximized or
    // full-screen overwrites the restore size with the maximized one, so the
    // window can never return to its previous dimensions and reopens as
    // "maximized-but-not-maximized". This was the "maximize drbe" bug.
    if (mainWindow.isMaximized() || mainWindow.isFullScreen()) return;
    // Save the full RESTORE geometry (size + position) so the window reopens
    // exactly where the user left it; loadSettings validates it against the
    // monitors present at next launch.
    const { x, y, width, height } = mainWindow.getBounds();
    saveSettings({ x, y, width, height });
  }
}

/**
 * Handles the event when the main window enters full-screen mode.
 * Adds a 'full-screen' class to the document body.
 *
 * @param {Electron.BrowserWindow} mainWindow - The main application window.
 */
function handleEnterFullScreen(mainWindow) {
  mainWindow.webContents.executeJavaScript(`
      document.body.classList.add('full-screen');
    `);
}

/**
 * Handles the event when the main window exits full-screen mode.
 * Removes the 'full-screen' class from the document body and resizes the browser view.
 *
 * @param {Electron.BrowserWindow} mainWindow - The main application window.
 * @param {Object} browserApi - API for managing browser views.
 * @param {Function} browserApi.resize - Function to resize the browser view.
 */
function handleLeaveFullScreen(mainWindow, browserApi) {
  mainWindow.webContents.executeJavaScript(`
      document.body.classList.remove('full-screen');
    `);
  browserApi.resize({ bounds: { width: 1663, height: 759, x: 76, y: 80 } });
}

module.exports = {
  handleResize,
  handleEnterFullScreen,
  handleLeaveFullScreen,
};
