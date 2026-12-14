# @wuxxu/iap-electron

Pluggable **Microsoft Store in-app-purchase** SDK for Electron. Mirrors the
Tauri IAP contract used by the converter apps, so paywall/settings UI code is
portable between the two runtimes.

> Lives in this project for now; designed to be lifted into a standalone
> package/repo later (it depends only on the `ipcMain`/`BrowserWindow` you hand
> it — nothing app-specific).

## Contract (identical to the Tauri crate)

```ts
type PurchaseStatus = "succeeded" | "already_owned" | "cancelled" | "error" | "unsupported";
type PurchaseErrorKind = "network" | "server" | "other";
interface PurchaseResult { status: PurchaseStatus; kind: PurchaseErrorKind | null; message: string | null; }
interface LicenseResult  { status: "ok" | "unsupported"; isPro: boolean; price: string | null; activatedAt: string | null; }
```

`cancelled` = user closed the dialog (silent, no error). `unsupported` =
non-Windows build, or the native module isn't installed → the app falls back to
its dev toggle / hides the Store button.

## Wiring (already done in this repo)

**Main process** — `libs/shellMain.js`:
```js
require("./iap/main.js").registerIap(ipcMain, {
  getWindow:  () => mainWindow,                 // dialog parent (HWND)
  productId:  config.__IAP_PRODUCT_ID__ || process.env.MM_IAP_PRODUCT_ID || null,
});
```

**Preload** — `libs/preload-main.js`:
```js
require("./iap/preload.js").exposeIap(contextBridge, ipcRenderer); // → window.iap
```

**Renderer / UI** — `hub/src/lib/iap.ts`:
```ts
import { purchase, queryLicense, isProFromStore } from "@/lib/iap";

const r = await purchase();
switch (r.status) {
  case "succeeded":
  case "already_owned": /* unlock Pro, show success */ break;
  case "cancelled":     /* silent */ break;
  case "error":         /* show error modal with r.kind / r.message */ break;
  case "unsupported":   /* hide Store button / dev fallback */ break;
}
```

## What it does / doesn't

- **Does:** trigger a purchase, classify every outcome, and read license state
  (`isPro` + price) for Settings. Both parameterised only by the add-on
  product id.
- **Doesn't (by design):** premium state, UI, price formatting logic, server
  validation / customer-id acquisition. The app owns those.

## To finish on Windows

1. Create the **add-on (durable) product** in Partner Center; put its Store ID
   in `config.__IAP_PRODUCT_ID__` (per brand) or `MM_IAP_PRODUCT_ID`.
2. Install the native module in the Windows build:
   `pnpm add @nodert-win10-au/windows.services.store` (or add to
   `optionalDependencies` — it is intentionally NOT added here so macOS installs
   don't try to pull a Windows-only native package).
3. **Validate the `IInitializeWithWindow` step** in `libs/iap/main.js`
   (`newStoreContext`). Binding the StoreContext to the window HWND is the
   most-missed prerequisite; the exact nodeRT surface varies by version and may
   need a small native shim. This is the one spot to test on a real Windows +
   Store-installed build.

Until (2)/(3), everything resolves to `unsupported` and the app degrades
gracefully — safe to ship without the IAP wired.

## Tests

`node tests/iap-contract.test.js` — guards the status mapping + stub behavior.
