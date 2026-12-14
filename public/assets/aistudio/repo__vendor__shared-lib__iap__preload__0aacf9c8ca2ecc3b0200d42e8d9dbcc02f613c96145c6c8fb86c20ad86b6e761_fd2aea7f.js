// @wuxxu/iap-electron — preload glue.
//
// Exposes a minimal, typed-on-the-renderer-side surface:
//   window.iap.purchase()      -> Promise<PurchaseResult>
//   window.iap.queryLicense()  -> Promise<LicenseResult>
//
// Both always resolve (never reject) — a broken IPC boundary maps to
// "unsupported" so the app falls back gracefully, exactly like the Tauri
// bridge. Call from your preload:
//
//   const { exposeIap } = require("shared-lib/iap/preload.js");
//   exposeIap(contextBridge, ipcRenderer);
const PURCHASE_CHANNEL = "iap:purchase";
const LICENSE_CHANNEL = "iap:queryLicense";
const PRODUCTS_CHANNEL = "iap:getProducts";
const REVIEW_CHANNEL = "iap:requestReview";

function exposeIap(contextBridge, ipcRenderer) {
  contextBridge.exposeInMainWorld("iap", {
    // plan → Store ID map (e.g. { lifetime: "9N…" }); null off-Windows.
    getProducts: () => ipcRenderer.invoke(PRODUCTS_CHANNEL).catch(() => null),
    // Optional productId = the Store ID of the plan the user picked
    // (yearly / lifetime …); omitted → the configured default add-on.
    purchase: (productId) =>
      ipcRenderer
        .invoke(PURCHASE_CHANNEL, productId)
        .catch(() => ({ status: "unsupported", kind: null, message: null })),
    queryLicense: () =>
      ipcRenderer
        .invoke(LICENSE_CHANNEL)
        .catch(() => ({ status: "unsupported", isPro: false, plan: null, price: null, activatedAt: null })),
    // Trigger the Store rate-and-review prompt → { status, wasUpdated }.
    // Optional tag identifies the call site in the main-process debug log.
    requestReview: (tag) =>
      ipcRenderer.invoke(REVIEW_CHANNEL, tag).catch(() => ({ status: "unsupported", wasUpdated: false })),
  });
}

module.exports = { exposeIap, PURCHASE_CHANNEL, LICENSE_CHANNEL, PRODUCTS_CHANNEL, REVIEW_CHANNEL };
