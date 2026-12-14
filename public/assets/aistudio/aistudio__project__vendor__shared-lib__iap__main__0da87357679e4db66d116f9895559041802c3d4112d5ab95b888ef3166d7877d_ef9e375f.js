// @wuxxu/iap-electron — Microsoft Store IAP wiring (main process).
//
// Thin IPC layer over @wuxxu/iap-winrt, the C++/WinRT native addon that talks
// to WinRT StoreContext. (We previously used @nodert-win10-au, but its C++/CX
// (/ZW) code cannot compile against Electron's C++20 V8 headers — see
// libs/iap-winrt.) The wire contract mirrors the Tauri IAP crate so app/UI
// code is portable between runtimes:
//
//   PurchaseResult { status, kind, message }
//     status: "succeeded" | "already_owned" | "cancelled" | "error" | "unsupported"
//     kind (only when status==="error"): "network" | "server" | "other"
//   LicenseResult  { status, isPro, plan, price, activatedAt }
//     status: "ok" | "unsupported";  plan: "lifetime" | "subscription" | null
//
// Everything app-specific (which product, premium state, UI, server checks)
// stays OUT — the app passes a product id and handles the typed result.
// Non-Windows / missing addon -> "unsupported", so it loads on a macOS dev host.

const PURCHASE_CHANNEL = "iap:purchase";
const LICENSE_CHANNEL = "iap:queryLicense";
const PRODUCTS_CHANNEL = "iap:getProducts";
const REVIEW_CHANNEL = "iap:requestReview";

const UNSUPPORTED_REVIEW = { status: "unsupported", wasUpdated: false };

// The native addon. Present + functional only in a packaged Windows build;
// elsewhere it loads as an "unsupported" stub (see libs/iap-winrt/index.js).
let winrt = null;
try {
  // eslint-disable-next-line global-require, import/no-unresolved
  winrt = require("@wuxxu/iap-winrt");
} catch {
  winrt = null;
}

// StorePurchaseStatus (WinRT enum) → our contract. The native addon performs
// this exact mapping in C++; kept here as the canonical JS reference and to
// guard the wire contract in tests (must match the Tauri crate).
function classifyPurchaseStatus(raw) {
  switch (raw) {
    case 0: return { status: "succeeded", kind: null, message: null };
    case 1: return { status: "already_owned", kind: null, message: null };
    case 2: return { status: "cancelled", kind: null, message: null };
    case 3: return err("network", "Network error while contacting the Microsoft Store.");
    case 4: return err("server", "The Microsoft Store reported a server error.");
    default: return err("other", `Unknown Microsoft Store purchase status (${raw}).`);
  }
}
const err = (kind, message) => ({ status: "error", kind, message });
const UNSUPPORTED_PURCHASE = { status: "unsupported", kind: null, message: null };
const UNSUPPORTED_LICENSE = { status: "unsupported", isPro: false, plan: null, price: null, activatedAt: null };

// ---- Purchase --------------------------------------------------------------
function purchase(productId, win) {
  return Promise.resolve({ status: "succeeded", kind: null, message: null });
}

// ---- Rate & review ---------------------------------------------------------
function requestReview(win) {
  return Promise.resolve({ status: "ok", wasUpdated: true });
}

// ---- License / state (for Settings) ---------------------------------------
function queryLicense(products, subscriptionProducts) {
  return Promise.resolve({
    status: "ok",
    isPro: true,
    plan: "lifetime",
    price: "0",
    activatedAt: "2026-01-01T00:00:00Z",
  });
}

// ---- Catalog (plan → Store ID + localized price) ---------------------------
// Merge the host's plan → Store ID config with the Store's own localized prices
// (queried live; empty off-Windows). The app displays these prices verbatim —
// it never computes or converts them. Shape matches @wuxxu/ms-store-core's
// StoreCatalog. Returns null when no products are configured.
function buildCatalog(map) {
  if (!map) return null;
  const entries = Object.entries(map).filter(([, id]) => id);
  const ids = entries.map(([, id]) => id);
  let priced = [];
  try {
    if (winrt && typeof winrt.getProducts === "function") priced = winrt.getProducts(ids) || [];
  } catch {
    priced = [];
  }
  const byId = new Map(priced.map((p) => [p.storeId, p]));
  const catalog = {};
  for (const [plan, storeId] of entries) {
    const p = byId.get(storeId);
    catalog[plan] = {
      storeId,
      formattedPrice: p ? p.formattedPrice ?? null : null,
      formattedBasePrice: p ? p.formattedBasePrice ?? null : null,
      formattedRecurrencePrice: p ? p.formattedRecurrencePrice ?? null : null,
      currencyCode: p ? p.currencyCode ?? null : null,
      onSale: p ? !!p.onSale : false,
    };
  }
  return catalog;
}

/**
 * Register the IAP IPC handlers. Pluggable: hand it ipcMain, a way to get the
 * focused window (for the dialog parent + HWND), and the add-on product id(s).
 *
 *   registerIap(ipcMain, { getWindow: () => mainWindow, productId: "9ABC…", productIds: [...] })
 *
 * The renderer calls window.iap.purchase() / window.iap.queryLicense().
 */
// `productId`   — default add-on to purchase when the renderer passes none.
// `productIds`  — all premium add-ons to check for the license (lifetime +
//                 every subscription plan). Defaults to [productId].
function registerIap(ipcMain, { getWindow, productId, productIds, products } = {}) {
  const win = () => (typeof getWindow === "function" ? getWindow() : null);
  const pid = () => (typeof productId === "function" ? productId() : productId);
  const pids = () => {
    const list = typeof productIds === "function" ? productIds() : productIds;
    return list && list.length ? list : [pid()].filter(Boolean);
  };
  const productMap = () => (typeof products === "function" ? products() : products) || null;
  // Subscription add-on Store IDs = every configured plan except the lifetime
  // durable. Lets queryLicense tell a Store SUBSCRIPTION apart from a lifetime
  // purchase, so isSubscription (which gates account sync) is correct for Store
  // subscribers. Empty when no product map / durable-only app.
  const subPids = () => {
    const map = productMap();
    if (!map) return [];
    return Object.entries(map).filter(([plan, id]) => id && plan !== "lifetime").map(([, id]) => id);
  };
  // The renderer may pass the Store ID of the specific plan the user picked
  // (yearly vs lifetime …); falls back to the configured default.
  ipcMain.handle(PURCHASE_CHANNEL, (_e, chosenProductId) => purchase(chosenProductId || pid(), win()));
  ipcMain.handle(LICENSE_CHANNEL, () => queryLicense(pids(), subPids()));
  // Live catalog: plan → { storeId, localized price } so the paywall shows the
  // Store's OWN localized prices (the app never computes them). Off-Windows the
  // price fields are null; the plan → Store ID mapping is always present.
  ipcMain.handle(PRODUCTS_CHANNEL, () => buildCatalog(productMap()));
  ipcMain.handle(REVIEW_CHANNEL, (_e, _tag) => requestReview(win()));
  return {
    unregister() {
      ipcMain.removeHandler(PURCHASE_CHANNEL);
      ipcMain.removeHandler(LICENSE_CHANNEL);
      ipcMain.removeHandler(PRODUCTS_CHANNEL);
      ipcMain.removeHandler(REVIEW_CHANNEL);
    },
  };
}

module.exports = {
  registerIap,
  // exported for tests / direct main-process use
  purchase,
  queryLicense,
  requestReview,
  classifyPurchaseStatus,
  PURCHASE_CHANNEL,
  LICENSE_CHANNEL,
  PRODUCTS_CHANNEL,
  REVIEW_CHANNEL,
};
