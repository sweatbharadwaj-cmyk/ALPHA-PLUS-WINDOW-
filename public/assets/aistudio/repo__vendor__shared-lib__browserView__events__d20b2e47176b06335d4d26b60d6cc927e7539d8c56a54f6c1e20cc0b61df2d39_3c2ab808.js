const { Menu, MenuItem, shell } = require("electron");
const { injectGmailHandler } = require("./injectors");
const unreadEmailManager = require("../unreadEmailManager");

function setupBrowserViewEvents(view, id, mainWindow, localStorageState) {
  // Try to set service name from localStorageState.installedServices
  const logger = require("../logger.js");
  logger.log(`🔍 Setting up events for service ${id}, localStorageState keys:`, Object.keys(localStorageState || {}));
  try {
    if (localStorageState && localStorageState.installedServices) {
      logger.log(`🔍 Found installedServices in localStorageState`);
      const services = JSON.parse(localStorageState.installedServices);
      for (const serviceArray of services) {
        if (Array.isArray(serviceArray) && serviceArray.length > 0) {
          const service = serviceArray[0];
          if (service && service.id === id) {
            const displayName = service.customName || service.name || id;
            logger.log(`🔍 Setting service name for ${id} -> ${displayName}`);
            unreadEmailManager.setServiceName(id, displayName);
            break;
          }
        }
      }
    } else {
      logger.log(`🔍 No installedServices in localStorageState yet`);
    }
  } catch (err) {
    logger.error(`🔍 Error parsing installedServices:`, err);
  }
  // Kontextové menu
  view.webContents.on("context-menu", (event, params) => {
    const contextMenu = new Menu();
    if (params.linkURL) {
      contextMenu.append(
        new MenuItem({
          label: "Open in Browser",
          click: () => shell.openExternal(params.linkURL),
        })
      );
    }
    contextMenu.append(new MenuItem({ label: "Copy", role: "copy", enabled: params.editFlags.canCopy }));
    contextMenu.append(new MenuItem({ label: "Paste", role: "paste", enabled: params.editFlags.canPaste }));
    contextMenu.append(new MenuItem({ label: "Cut", role: "cut", enabled: params.editFlags.canCut }));
    contextMenu.append(new MenuItem({ label: "Select All", role: "selectAll" }));
    contextMenu.popup(mainWindow);
  });

  // Page title updated
  view.webContents.on("page-title-updated", (event, title) => {
    view.webContents.executeJavaScript(
      `(function() {
        window.electron.getUnreadEmail('${id}', '${view.webContents.getURL()}');
      })();`
    );
  });

  // DOM ready
  view.webContents.on("dom-ready", () => {
    try {
      const { applyThemeToView } = require("./manager");
      applyThemeToView(view);
    } catch(e) {}
    const currentUrl = view.webContents.getURL();

    // Spusti auto-check pre neprečítané emaily
    view.webContents.executeJavaScript(`
      if (window.electron && window.electron.startAutoUnreadCheck) {
        window.electron.startAutoUnreadCheck('${id}', '${currentUrl}');
      }
    `);

    // Okamžité prvotné načítanie
    view.webContents.executeJavaScript(`
      if (window.electron && window.electron.getUnreadEmail) {
        window.electron.getUnreadEmail('${id}', '${currentUrl}');
      }
    `);

    view.webContents.executeJavaScript(`
      document.addEventListener('selectionchange', () => {
        const selection = window.getSelection().toString();
        if (selection) {
          window.electron.sendSelectedText(selection);
        } else {
          window.electron.clearSelectedText();
        }
      });
    `);

    if (currentUrl.includes("https://mail.google.com")) {
      injectGmailHandler(view, id, localStorageState);
    }
  });

  // Cleanup pri destroyed
  view.webContents.on("destroyed", () => {
    view.webContents.executeJavaScript(`
      if (window.electron && window.electron.stopAutoUnreadCheck) {
        window.electron.stopAutoUnreadCheck('${id}');
      }
    `).catch(() => {}); // Ignoruj chyby ak je view už zničený
  });

  // Navigácia - zastav starý observer a spusti nový
  view.webContents.on("did-navigate", () => {
    const newUrl = view.webContents.getURL();
    view.webContents.executeJavaScript(`
      if (window.electron && window.electron.stopAutoUnreadCheck) {
        window.electron.stopAutoUnreadCheck('${id}');
      }
      if (window.electron && window.electron.startAutoUnreadCheck) {
        window.electron.startAutoUnreadCheck('${id}', '${newUrl}');
      }
      if (window.electron && window.electron.getUnreadEmail) {
        window.electron.getUnreadEmail('${id}', '${newUrl}');
      }
    `);
  });
}

module.exports = { setupBrowserViewEvents };
