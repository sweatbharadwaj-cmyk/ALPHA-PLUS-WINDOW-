// Builds the filter-list engine OFF the main thread. Downloading and parsing
// EasyList + the uBlock Origin lists takes several seconds of pure CPU; done in
// the main process it froze the whole app (every tab, the sidebar, input) for
// ~3-4 s on first start and on every periodic list refresh. The serialized
// engine is handed back and deserialized by adblockEngine.js in ~50 ms.
const { parentPort } = require("worker_threads");
const { FiltersEngine } = require("@ghostery/adblocker");

FiltersEngine.fromPrebuiltAdsOnly(fetch)
  .then((engine) => {
    const bytes = engine.serialize();
    parentPort.postMessage({ ok: true, bytes }, [bytes.buffer]);
  })
  .catch((err) => parentPort.postMessage({ ok: false, error: String((err && err.message) || err) }));
