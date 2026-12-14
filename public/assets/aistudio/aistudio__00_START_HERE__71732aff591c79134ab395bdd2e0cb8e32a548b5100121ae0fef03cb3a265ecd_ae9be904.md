# Google AI Studio — इस folder को ऐसे दो

## क्या upload करना है

`aistudio\project\` का **पूरा folder** upload कर दो (135 files, ~6 MB)।
हर file 1 MB से छोटी है, इसलिए AI Studio की file-size limit की problem नहीं आएगी।

बस एक file 2.4 MB की थी (IPTVnator backend) — उसे 4 हिस्सों में तोड़ा है:
`main.cjs.part1of4.txt` … `main.cjs.part4of4.txt` (हर हिस्सा ~700 KB)।
वहाँ `main.cjs.SPLIT_README.txt` भी है जो बताता है कि इन्हें कैसे जोड़ना है।

## क्या upload नहीं करना

- `logo*.png`, `*.ico`, `assets\orbs\*.png`, `assets\services\*.png` — ये images हैं, code नहीं।
  (अगर design के लिए ज़रूरी हों तो बाद में अलग से दे देना।)
- `vendor\hls.min.js` और `vendor\mpegts.js` — ये third-party minified libraries हैं, AI Studio में
  इनकी ज़रूरत नहीं (इन्हें npm से आ जाता है)।

## AI Studio में paste करने के लिए prompt

```
I am uploading the full source code of a Windows Electron desktop application called
"Shwett Plus" (internally "Shwet Messenger"). Please read all files first and confirm
you understand the architecture before changing anything.

WHAT THE APP IS
- An Electron multi-messenger hub (WhatsApp/Telegram/Instagram as webview tabs) — main.js
  + vendor/shared-lib/*.
- Plus an embedded entertainment module called "S.TV+" that runs on a local HTTP server
  at http://127.0.0.1:5077 (iptv/server.js, iptv/renderer/*). Plain HTML/CSS/vanilla JS,
  no bundler, no framework.

S.T.V+ HOME = a 2x5 grid of 10 round "orb" tiles (iptv/renderer/js/home.js + index.html).
Each tile opens one "view layer" (#layer-<mode>) and calls an onEnter*() function:
  1 IPTV        layer-iptv         js/iptv.js
  2 Jio TV      layer-jiotv        js/jiotv.js  + iptv/jio.js
  3 Airtel TV   layer-airtel       js/airtel.js
  4 S.OTT       layer-sott         js/web_services.js
  5 S.Music     layer-smusic       js/web_services.js
  6 YT TV       layer-yttv         js/youtube.js
  7 Music+      layer-musicplayer  js/offline_players.js
  8 Video+      layer-videoplayer  js/offline_players.js
  9 Radio       layer-radio        js/radio.js
 10 S.TV        layer-stv          js/stv.js (+ sports.js)

RULES OF THIS CODEBASE (please keep following them)
- Plain vanilla JS, no frameworks inside iptv/renderer. Do not introduce React/Vue there.
- Every section switch must call window.stopAllPlayback() first (single-player rule).
- Playback engines: external mpv.exe via POST /api/mpv/play, hls.js for .m3u8,
  mpegts.js for .ts, plain <audio>/<video> for local files, <webview> for OTT/YouTube.
- All backend calls go through the local server (iptv/server.js): /api/config,
  /api/mpv/play, /api/stats, /api/scan, /api/pick-folder, /ext (stream proxy), /file.
- Keep every file small (under ~500 KB). Split data files instead of making them huge.

FIRST TASK
Replace the current YouTube module (js/youtube.js + the #layer-yttv block in index.html)
with a new YouTube / YouTube Music experience that I will describe next. Do not touch
the other 9 modules. Show me the diff plan before writing code.
```

## उसके बाद

जो-जो change चाहिए, एक-एक करके बताओ (theme, scrolling feed, player UI, etc.)।
AI Studio से code आए तो मुझे देना — मैं `repo\` में merge करके build/test कर दूँगा।

## पूरी file list

`MANIFEST.csv` — हर file का path, size (KB) और status (copied / split)।
