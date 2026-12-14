import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OFFICIAL_JIOTV_WEB_APP,
  getNativeWindowsBridge,
  isNativeWindowsDesktop,
} from './windowsNativeBridge';

test('getNativeWindowsBridge returns null in plain browser and resolves bridge in Electron Windows shell', () => {
  assert.equal(getNativeWindowsBridge({}), null);
  assert.equal(isNativeWindowsDesktop({}, 'Mozilla/5.0 Chrome/131.0'), false);

  const mockBridge = {
    isNativeWindows: true,
    platform: 'win32',
    pickMediaFolder: async () => ({ canceled: true, folder: '', items: [] }),
    scanDefaultMedia: async () => ({ ok: true, items: [] }),
    getSystemStats: async () => ({
      platform: 'win32',
      arch: 'x64',
      release: '10.0.22631',
      hostname: 'SHWETT-PC',
      cpuCount: 8,
      cpuModel: 'Intel Core',
      ramTotalGb: 16,
      ramUsedGb: 6.4,
      ramPct: 40,
    }),
    windowControl: async () => true,
    openExternal: async () => true,
  };

  assert.equal(getNativeWindowsBridge({ shwettElectron: mockBridge }), mockBridge);
  assert.equal(isNativeWindowsDesktop({ shwettElectron: mockBridge }, ''), true);
  assert.equal(isNativeWindowsDesktop({}, 'Mozilla/5.0 Electron/34.0.0 Chrome/132.0'), true);
});

test('OFFICIAL_JIOTV_WEB_APP points strictly to official https://jiotv.com with zero localhost dependency', () => {
  assert.equal(OFFICIAL_JIOTV_WEB_APP.url, 'https://jiotv.com');
  assert.equal(OFFICIAL_JIOTV_WEB_APP.domain, 'jiotv.com');
  assert.equal(OFFICIAL_JIOTV_WEB_APP.url.includes('127.0.0.1'), false);
  assert.equal(OFFICIAL_JIOTV_WEB_APP.url.includes('localhost'), false);
});
