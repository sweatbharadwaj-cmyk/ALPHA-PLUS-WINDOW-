# Merge Plan — Shwett-Kumar (YouTube/Radio UI) → Shwett Plus (S.TV+)

Dono project padh liye. Ye document batata hai ki kya kahan jaayega aur kaise.

## 1. Dono projects kya hain

| | **Shwett Plus** (`D:\04_Windows\Windows_MultiMessenger`) | **Shwett-Kumar** (GitHub: `sweatbharadwaj-cmyk/Shwett-Kumar`) |
|---|---|---|
| Type | Electron Windows app | React 19 + Vite + Express (web app) |
| Language | plain JS (CommonJS + vanilla renderer) | TypeScript + TSX |
| UI | `iptv/renderer/index.html` (49 KB) + `glass.css` | `src/App.tsx` (119 KB) + `index.css` (33 KB, Tailwind 4) |
| Player | mpv.exe + hls.js + mpegts.js | `MxVideoPlayer.tsx` (121 KB) + hls.js |
| Backend | `iptv/server.js` (port 5077) | `server.ts` (164 KB, Express) |
| Data | channels_data.js, stations_data.js, india-channels.json | radioDirectory.ts (40 KB), musicHubs.ts, presets.ts |

## 2. Shwett-Kumar ke views ↔ Shwett Plus ke modes

| Shwett-Kumar `activeView` | Shwett Plus mode | Merge decision |
|---|---|---|
| `home` (video feed + shorts) | `yttv` (`#layer-yttv`) | **replace** — purana `youtube.js` hatao |
| `watch` (player + related) | `yttv` ke andar | `MxVideoPlayer` use hoga |
| `music` (YT Music) | `smusic` (`#layer-smusic`) | **replace** — abhi webview hai |
| `radio` | `radio` (`#layer-radio`) | **replace** — `RadioHubView` + `useLiveRadioPlayer` |
| `offline` | `musicplayer` / `videoplayer` | **replace** — `OfflineMusicView` |
| — | theme | `ThemeStudioModal` + `themeCatalog.ts` → `glass.css` |

## 3. Architecture decision (recommended)

React app ko vanilla renderer ke andar seedha nahi daal sakte (JSX + Vite build chahiye).
Isliye **Option A** — sabse safe:

```
Shwett Plus (Electron)
└── iptv/server.js  (port 5077)
    ├── /            → purana vanilla renderer  (home, IPTV, Jio, Airtel, OTT, STV)
    └── /ent/        → Shwett-Kumar ka built React app  (Vite dist)
                        └── iframe ke andar #layer-yttv / radio / music me khulta hai
```

Matlab:
1. Shwett-Kumar ko `vite build` karo → `dist/` (static html+js+css).
2. Us `dist/` ko `iptv/ent/` me copy karo.
3. `iptv/server.js` me ek route jodo: `/ent/*` → `iptv/ent` se serve.
4. `index.html` me `#layer-yttv` ke andar `<iframe src="http://127.0.0.1:5077/ent/">` daal do.
5. Purana `js/youtube.js` delete (ya backup).

Fayda: dono codebase independent rehte hain, Shwett-Kumar ka future update sirf rebuild + copy.
Nuksan: iframe ke andar se mpv/electronAPI nahi milega — uske liye `postMessage` bridge likhna hoga
(youtube.js me `window.parent.postMessage` se `stopAllPlayback`, `openWebService` etc.).

**Option B** (poora vanilla port) — zyada kaam, 121 KB ka MxVideoPlayer dobara likhna padega. Nahi karna.

## 4. Backend endpoints jo port karne hain

`server.ts` (Express) ke ye routes `iptv/server.js` me jane hain (ya alag child server `:5078` par):

```
/api/youtube/feed            /api/youtube/search        /api/youtube/suggest
/api/youtube/recommended     /api/youtube/related       /api/youtube/chapters
/api/youtube/sponsorblock    /api/youtube/oembed        /api/youtube/playable-fallback
/api/ytmusic/home            /api/ytmusic/search
/api/radio/stations          /api/radio/stream          /api/radio/hls-proxy
```

Note: `server.ts` me Firebase + `@google/genai` bhi hai (cloudSync, accountManager).
Electron ke andar Firebase optional hai — pehle phase me hata kar local-only chalao.

## 5. Files: kahan se kahan

| Source (Shwett-Kumar) | Destination (Shwett Plus) |
|---|---|
| `src/App.tsx` | as-is (React app) |
| `src/components/MxVideoPlayer.tsx` | as-is |
| `src/components/YtMusicView.tsx`, `RadioHubView.tsx`, `OfflineMusicView.tsx` | as-is |
| `src/components/ThemeStudioModal.tsx`, `CosmicMusicStage.tsx` | as-is |
| `src/lib/*` | as-is |
| `src/index.css` | as-is (Tailwind) |
| `src/assets/images/*.jpg` | as-is (~10 MB, 15 images — build me hi rehne do) |
| `server.ts` routes | `iptv/yt-server.js` (naya, Express standalone) |
| — | `iptv/renderer/js/youtube.js` → **delete** |
| — | `index.html` `#layer-yttv` block → iframe |
| — | `css/glass.css` ke YT-specific rules → hata do |

## 6. Steps (order me)

1. Shwett-Kumar repo ko `D:\04_Windows\Shwett-Entertainment` par clone karo (permanent jagah).
2. `npm install` → `npm run build` → `dist/` banao. Build pass hona zaroori hai.
3. `dist/` ko `iptv/ent/` me copy karo.
4. `server.js` me `/ent` static route + `yt-server.js` (port 5078) mount karo.
5. `index.html`: `#layer-yttv` → iframe; purana YT markup hatao.
6. `youtube.js` delete; `home.js` me `onEnterYtTv` ko iframe load karne wala bana do.
7. `postMessage` bridge: iframe → parent (`home`, `stop-playback`, `open-url`).
8. Electron me iframe ke liye `webSecurity`/`allowRunningInsecureContent` check karo (same-origin 127.0.0.1 hai, theek hai).
9. Test: YT feed, search, music, radio, offline; phir baaki 6 modules (IPTV/Jio/Airtel/OTT/STV) ki regression.
10. `npm run dist` (electron-builder) → installer.

## 7. Risks

- **Tailwind 4 + Vite 8** — Electron ke Chromium version (38) ke saath modern CSS features check karne padenge.
- **Firebase** — Shwett-Kumar cloud sync use karta hai; Electron me network/permissions alag hote hain. Phase 1 me off.
- **Bundle size** — React build ~1.5-2 MB; iframe alag document hone se purana renderer slow nahi hoga.
- **Duplicate players** — dono taraf hls.js hoga; iframe isolate karta hai, isliye conflict nahi.
- **Signing key** — build ke waqt original `signing\` folder chahiye (repo me nahi hai, jaanbujh kar).

## 8. Abhi ka status

- [x] Shwett Plus source Desktop par (repo ready)
- [x] Shwett-Kumar clone + poora code padh liya
- [ ] GitHub par nayi repo banana + push (login/token ka intezaar)
- [ ] Shwett-Kumar ka build
- [ ] Merge step 3 se aage
