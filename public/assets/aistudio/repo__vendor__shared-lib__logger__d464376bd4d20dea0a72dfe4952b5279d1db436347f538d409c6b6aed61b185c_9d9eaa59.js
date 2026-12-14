let isProd = process.env.NODE_ENV === "production";
try {
  const { app } = require("electron");
  if (app && app.isPackaged) isProd = true;
} catch { }

function safeCall(fn, ...args) {
  try {
    fn(...args);
  } catch (err) {
    if (err && (err.code === "EPIPE" || (err.message && err.message.includes("EPIPE")))) {
      return;
    }
  }
}

const logger = {
  log: (...args) => {
    if (!isProd) safeCall(console.log, ...args);
  },
  info: (...args) => {
    if (!isProd) safeCall(console.info, ...args);
  },
  warn: (...args) => {
    if (!isProd) safeCall(console.warn, ...args);
  },
  error: (...args) => {
    safeCall(console.error, ...args);
  },
  debug: (...args) => {
    if (!isProd) safeCall(console.debug, ...args);
  },
};

module.exports = logger;
