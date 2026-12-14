function injectGmailHandler(view, id) {
  // Blokovanie Notification
  view.webContents
    .executeJavaScript(
      `
    (function() {
      const OriginalNotification = window.Notification;
      window.Notification = function (title, options) {
        if (window.electron && window.electron.getUnreadEmail) {
          window.electron.getUnreadEmail('${id}', window.location.href);
        }
        console.log("Blocked notification:", { title, options });
      };
      Object.defineProperty(window, "Notification", {
        configurable: true,
        enumerable: true,
        writable: true,
        value: window.Notification,
      });
      window.Notification.permission = "granted";
      window.Notification.requestPermission = () => Promise.resolve("granted");
    })();
  `
    )
    .catch((error) => console.error("Error injecting Notification handler:", error));

  // Blokovanie Service Worker
  view.webContents
    .executeJavaScript(
      `
    (function() {
      if (navigator.serviceWorker) {
        navigator.serviceWorker.register = function() {
          console.log("Service Worker registration blocked");
          return Promise.resolve();
        };
        navigator.serviceWorker.getRegistration = function() {
          console.log("Service Worker getRegistration blocked");
          return Promise.resolve(null);
        };
        navigator.serviceWorker.getRegistrations = function() {
          console.log("Service Worker getRegistrations blocked");
          return Promise.resolve([]);
        };
      }
    })();
  `
    )
    .catch((error) => console.error("Error injecting Gmail handler:", error));
}

module.exports = {
  injectGmailHandler,
};
