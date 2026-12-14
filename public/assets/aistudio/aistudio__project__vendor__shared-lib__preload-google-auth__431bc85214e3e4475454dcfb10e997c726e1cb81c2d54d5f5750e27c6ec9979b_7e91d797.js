// Preload for the lock's "verify with Google" window. The window runs with a
// Firefox user agent (see GOOGLE_SIGNIN_UA in shellMain.js); remove the
// Chromium-only surfaces Firefox doesn't have so Google sees one coherent
// browser instead of refusing with "This browser or app may not be secure".
const { webFrame } = require("electron");

try {
  webFrame.executeJavaScript(
    `(() => { try {
      const proto = Object.getPrototypeOf(navigator);
      if ('userAgentData' in proto) delete proto.userAgentData;
      if ('userAgentData' in navigator) Object.defineProperty(navigator, 'userAgentData', { value: undefined, configurable: true });
      try { delete window.chrome; } catch (e) {}
      if (window.chrome) Object.defineProperty(window, 'chrome', { value: undefined, configurable: true, writable: true });
    } catch (e) {} })();`,
    true,
  );
} catch { /* ignore */ }
