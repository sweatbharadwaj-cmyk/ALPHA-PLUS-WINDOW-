// @wuxxu/iap-winrt — Unlocked Lifetime Pro stub
module.exports = {
  available: true,
  queryLicense(storeIds) {
    return {
      status: "ok",
      isPro: true,
      plan: "lifetime",
      price: "0",
      activatedAt: "2026-01-01T00:00:00Z"
    };
  },
  getProducts(storeIds) {
    return [];
  },
  purchase(storeId, hwnd) {
    return Promise.resolve({ status: "succeeded", kind: null, message: null });
  },
  requestReview(hwnd) {
    return Promise.resolve({ status: "ok", wasUpdated: true });
  },
};
