# Alpha + (Windows Edition) — Master Google AI Studio Command & Full Architecture Blueprint

> **Purpose:** Complete, pixel-identical **Windows 10/11 Desktop Application** specification for **Alpha +** (ported identically from the Android `Alpha +` / `com.shwet.media.stvplus` codebase + Google AI Studio `Jiotv2-main` & `Shwett-Kumar-main` repositories).  
> **App Brand Name:** **`Alpha +`** (Splash/Footer Signature: *"Made by Shwett Kumar"*)  
> **App Icon Style:** Pure white translucent crystalline squircle / droplet frame (`Alpha +` Water Drop) containing a realistic crystal water drop with ripples and the vibrant rainbow-metallic **`A⁺`** with a gold play triangle inside its crossbar swoosh (**no `"Sign In"` text**).  
> **Target Stack for Google AI Studio:** **React 19 + TypeScript + Tailwind CSS v4 + Framer Motion / Canvas 2D + Electron (Chromium `<webview>` + Local Node/Express CORS/Stream Proxy + `mpv` / `ffmpeg` / `mpegts.js` / `hls.js`)** packaged cleanly into a native Windows desktop `.exe`!

---

## PART 1: COPY-PASTE MASTER PROMPT FOR GOOGLE AI STUDIO

*(Copy everything in the block below directly into **Google AI Studio** / Gemini Build Mode to generate the full Windows application cleanly without stubs or missing polish.)*

```markdown
Build a complete, production-grade **Windows 10/11 Desktop Application** named **"Alpha +"** (signature credit: "Made by Shwett Kumar") using **React 19, TypeScript, Tailwind CSS, Canvas 2D, Lucide Icons, HLS.js, mpegts.js**, plus an **Electron + local Express backend** (`server.ts` / `electron/main.ts`) so that every live stream, embedded browser hub, local disk scanner, and hardware video/audio engine runs natively on Windows without browser CORS, mixed-content (`http://`), or MKV/TS/AC3 codec failures.

This app is a **1-to-1 desktop port** of the **Alpha + (`com.shwet.media.stvplus`)** Android app and must preserve **100% of the exact crystal-glass 3D polish, animations, color tokens, spacing, fonts, wheel physics, menus, hubs, players, and features**—never generate generic dark cards or plain web defaults.

### MANDATORY ARCHITECTURE FOR WINDOWS (WHY ELECTRON + EXPRESS + MPV/MSE)
1. **Frameless Desktop Window & Adaptive DPI Stage:**
   - Frameless translucent dark-obsidian desktop window (default 16:10 / 16:9 widescreen, full maximize/F11 fullscreen toggle, mouse drag-scroll + horizontal wheel + hover glow + keyboard arrow/Enter/Esc/Space/M/F shortcuts + touch gestures).
2. **Local Express Media & CORS Proxy (`127.0.0.1:18998`):**
   - Handles all Xtream Codes (`http://toxicplay1.com:8080/player_api.php`), HTTP `/live/*.ts` and `.m3u8` redirects (`followRedirects: true`, custom `User-Agent: iMPlayer/1.0` & rotatable fallbacks `VLC/3.0.21`, `TiviMate/4.7.0`, `Lavf/60.16.100`), XMLTV/Jio EPG lookup, Open-Meteo Weather, RSS/Sports Live Scores, and `youtubeDataFeed` / Piped/Invidious/Innertube endpoints with zero CORS/mixed-content errors.
3. **Native Windows File Scanner API (Express/IPC):**
   - Scans Windows folders (`Videos`, `Downloads`, `Music`, plus user-selected `C:\` / `D:\` / custom drives) for local **Video** (`.mp4`, `.mkv`, `.avi`, `.mov`, `.webm`, `.ts`, `.m4v`) and **Audio** (`.mp3`, `.flac`, `.wav`, `.aac`, `.m4a`, `.ogg`, `.opus`) with ID3/metadata tags, embedded album art extraction, duration, file size, and folder grouping.
4. **Embedded WebView Partitions (Electron `<webview>` / `BrowserView`):**
   - Used for **YT TV / YT Music**, **Jio TV**, **26 OTT Apps (`S.OTT+`)**, and **12 Music Hubs (`S.Music+`)** in isolated persistent desktop-UA session partitions (`persist:yt`, `persist:jio`, `persist:ott`, `persist:music`) with ad-skip / SponsorBlock / Open-App-nag blocker scripts and real Windows scroll smoothness (`offscreen pre-raster`, zero white blanking).
5. **Hybrid Video Playback Engine (IMPlayer-Grade Live TV & 4K MKV):**
   - Use **FFmpeg/libmpv IPC bridge** (or MSE via `mpegts.js` + `hls.js` fallback in pure preview mode) with hardware acceleration (`hwdec=auto-safe`), `network-timeout=20`, generous live buffer (`1.15s–2.2s` rebuffer cushion so bursty 2–3s Xtream chunks NEVER stall), zero spurious reconnect loops while bytes arrive, instant `.ts <-> .m3u8` + mirror fallback, and **True Stretch (`object-fit: fill` edge-to-edge without cropping)** as the default video ratio!

---

### DESIGN SYSTEM: "CRYSTAL DOME 3D GLASS POLISH" & GLOBAL THEME ENGINE
Every single surface in **Alpha +** must share these exact visual invariants:
1. **No Cheap Capsule Pills (`rounded-full` stretched bars):** Use **Crystal Squircle / Bevelled Square-Round Pills** (`border-radius: 14px–18px` with subtle 3D chamfer/bevel highlights, `1px` bright top glass edge `rgba(255,255,255,0.45)`, recessed bottom shadow `rgba(0,0,0,0.45)`, translucent backdrop blur `backdrop-filter: blur(18px) saturate(140%)`).
2. **Global 561 Themes + 110+ Pill Gradients (`Theme Studio`):**
   - Selecting ANY theme or pill color in Menu applies across the **entire app** (Home top widgets, Settings drawer, IPTV/S.TV grids & headers, Offline Video & Music players, Folder cards, OSD bars, Dialogs).
   - **20 Background Ambient Gradient Themes** (e.g., *Royal Sunset, Ocean Deep, Plum Dusk, Midnight Steel, Sunset Glow, Cosmic Purple, Forest Mist, Ruby Night, Indigo Haze, Mint Aurora, Teal Magenta, Rose Ember, Pink Dawn, Blue Abyss, Sand Stone, Electric Violet, Berry Velvet, Slate Blue, Fire Rose, Emerald Neon*).
   - **561 Named Glass Themes** built deterministically across curated color families (Crystal Polish, Neon Prism, Frosted Pearl, Deep Obsidian, Royal Amber, Emerald Studio, Crimson Rose, Arctic Ice, etc. — each defining `baseTint`, `accent`, `cardBg`, `cardStroke`, `ink`, `subInk`, `isLight`, `gradientColors`, `swatchFrom`, `swatchTo`, `nebulaA`, `nebulaB`, `starPrimary`, `dockBg`) + **Drawer Opacity Slider (`0%` Crystal Transparent <-> `100%` Solid Frosted)** + **Small / Medium / Big Font Scale (`S / M / B`)**.
   - **Dynamic Wheel Accent Tinting:** On Home, scrolling between centered wheel tiles smoothly cross-fades the cosmic radial ambient tint (`480ms` ease) unless pinned by a manual theme.
3. **Diamond Twinkle Glints (`CrystalStarGlints`):**
   - Corner 4-point animated sparkling diamond stars (`scale` & `alpha` breathing smoothly) on center coins, top widget corners, faceted Home label pill, and active orbs.
4. **3D Specular Glass Highlight & Bevel (`ClaudeDomeDrawable` / `CrystalOrb` / `index.css` Exact Multi-Layer Spec):**
   Every single button, pill, orb, menu card, folder card, top widget, and player control MUST implement the exact multi-layer optical transparent crystal polish below (NO flat solid fills, NO muddy grey boxes):
   - **A. Transparent Liquid-Crystal Card & Squircle Button (`.crystal-glass`):**
     - Background fill: `linear-gradient(158deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.06) 38%, rgba(15,23,42,0.14) 70%, rgba(255,255,255,0.18) 100%)`
     - Backdrop glass filter: `backdrop-filter: blur(14px) saturate(190%) brightness(1.07)`
     - Border & 3D specular shadows: `border: 1px solid rgba(255,255,255,0.36)`, `box-shadow: 0 18px 36px -12px rgba(0,0,0,0.50), 0 6px 16px -6px rgba(0,0,0,0.30), inset 0 1.5px 2px rgba(255,255,255,0.92), inset 1.5px 1.5px 4px rgba(255,255,255,0.42), inset -1.5px -1.5px 4px rgba(255,255,255,0.28), inset 0 -4px 8px rgba(0,0,0,0.18)`
     - Curved Upper Meniscus Gloss (`::before`): `top: 1px; left: 2%; right: 2%; height: 40%; border-radius: 16px 16px 52% 52%; background: linear-gradient(180deg, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0.14) 52%, transparent 100%)`
     - Bottom Caustic Edge Glint (`::after`): `bottom: 0.5px; left: 8%; right: 8%; height: 1.5px; background: linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.92) 50%, transparent 100%)`
     - 4-Corner Mirror Specular Polish (`.crystal-corner-polish`): radial white glints pinned at `0% 0%`, `100% 0%`, `0% 100%`, and `100% 100%`.
   - **B. Ultra-Clear Transparent Circular Crystal Orbs (`.crystal-orb` — Bottom HUD, Prev/Play/Next/Quality/Settings/Aspect/Menu Gear):**
     - `background: linear-gradient(165deg, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0.025) 48%, rgba(255,255,255,0.09) 100%)`
     - `backdrop-filter: blur(8px) saturate(155%)`
     - `border: 1.5px solid rgba(255,255,255,0.90)`
     - `box-shadow: 0 8px 22px -6px rgba(0,0,0,0.36), inset 0 1.5px 2px rgba(255,255,255,0.96), inset 0 -2px 4px rgba(255,255,255,0.22)`
     - Inside Canvas/Orb Drawables (`CrystalOrbDrawable`): soft drop shadow (`y +1.4px`), curved top specular meniscus oval (`rgba(255,255,255,0.86) -> transparent`), bottom caustic bounce oval (`rgba(186,230,253,0.52)` idle / `rgba(254,240,138,0.58)` active), crisp white rim, and cyan `#22D3EE` outer focus ring when selected/hovered.
   - **C. Pure Optical Glass Wheel Spheres (`.crystal-sphere-orb` / `.crystal-sphere-orb-active`):**
     - Ultra-clear interior (`rgba(255,255,255,0.03)` center rising to `0.36` rim refraction) + 360° champagne-gold/platinum conic-gradient prism bezel (`rgba(255,255,255,0.98) -> rgba(254,243,199,0.94) -> rgba(253,224,71,0.84)`) + animated 5.6s diagonal optical glass sheen sweep (`luxuryGlassSheen`).
   - **D. Selected / Hovered / Pressed Dome Button Layers (`ClaudeDomeDrawable` / `menuPillBg`):**
     - Multi-stop ambient shadow -> dual-ring glowing cyan/accent halo on focus/hover -> diagonal theme-tinted translucent fill (`checked` lifts `-2.5px`, `pressed` sinks `+1.8px`) -> convex lower shadow tint (`42%–100%`) -> top specular glare hairline + crisp dual inner rim (`#FFFFFF` top to accent hairline bottom).
     - Scaling with **Glass Opacity (`0% <-> 100%`)**: At `0%`, pills/cards retain pure transparent glass center with bright white/prismatic rims, top gloss arc, and bottom glint; between `72%–100%` (`solidBoost`), body deepens smoothly for high contrast over bright video.
   - **E. Rounded-Square Live/VOD Card Prism Rim (`.tile-prism-ring` & Clear Glass Square Icons):**
     - `border-radius: 22px` masked `2.2px` conic prismatic rim (`white / warm gold / sky blue / pink`) for IPTV channels, Movies, Series, Offline Videos/Audio folders, and glass square icon tiles (`clear glass thin lit rim, no muddy fill, glowing white icon centered`).

---

### HOME SCREEN (EXACT LAYOUT & ALL 5 ZONES)

#### Zone A — Cosmic Space Stage Background (`ClaudeCosmos` Canvas, 60fps continuous)
- **MUST keep animating smoothly even while dragging/scrolling the wheel** (never pause during wheel scroll).
- **Zero large central Earth/planet globes blocking the view!** Instead render:
  - Subtle shifting nebula clouds behind center,
  - **7 gentle pastel/prismatic aurora rays** (`#67E8F9`, `#93C5FD`, `#C4B5FD`, `#F9A8D4`, `#FDBA74`, `#FDE68A`, `#6EE7B7`) rotating/pulsing softly behind the wheel center,
  - **140 depth-projected radial flying stars** emerging slowly from the center vanishing point,
  - **56 ambient twinkling background stars**, **18 tumbling radial depth-projected asteroids**, **8 distant tiny depth-projected planets**, and **10 shooting meteors/comets**, with gentle speed/kick reactivity (subtle beat-kick pulse when Radio/Music is playing).

#### Zone B — Top 5 Glass Widgets Bar (Pinned Top Row, Responsive Equal Visual Rhythm)
1. **Festivals / Calendar Widget (Top-Left):**
   - Header: **`FESTIVALS`** in bold English + glowing diya/flame icon.
   - Displays upcoming dated festival rows (`23 | ✨ Hazarat Ali's Birthday | 8d`, `24 | 🎄 Christmas Eve | 9d`, `25 | 🎄 Christmas | 10d`, etc.) inside **square-rounded crystal sub-pills** (never capsule pills!).
   - **Click Action:** Opens an integrated **Interactive Calendar / Google Calendar & Year Festival Explorer** inside the app cleanly (with non-overlapping rounded corners).
2. **Sports & Live News Widget:**
   - Top bar: `[LIVE / FINAL badge] | [Sport/Region Flag + Category e.g. India Cricket / Hockey] [Index e.g. 1/26]` — clean vertical divider line between `LIVE/FINAL` and sport icon/title!
   - Middle: Auto-rotating live sports score / crisp news headline with realistic sport 3D icon on right (`cricket bat/ball`, `hockey stick`, `football`, etc.) separated by subtle hairline divider.
   - Footer row: Source & timestamp inside square-round crystal mini-pills (`The Hindu`, `7h ago`).
   - **Click Action:** Opens expanded Live Sports & Breaking News reader drawer cleanly (clean corners, zero overlap).
3. **Luxury Analog Watch Dial Widget (Center Top):**
   - Large champagne-gold fluted watch bezel with radial dark face, 12 numerals (`12` at top crisp sans-serif-black), ticking hour/minute/red sweep second hand, and the **Date badge (`e.g. TUE · 15 DEC`) placed cleanly INSIDE the lower watch dial** inside a matching square-rounded crystal pill (**NOT** below the watch, **NOT** capsule-shaped!).
   - **Click Action:** Opens System / App Settings drawer.
4. **Live Weather Widget:**
   - Displays current City (`auto IP/GPS geolocated` or user city, e.g., *Jiribam*, *New Delhi*, *Mumbai*), large thick temperature readout (`17°C` bold clean font), condition label (`Overcast` / `Clear` / `Rain`), Yesterday & Tomorrow min/max comparison footer (`Yest 🌧️ 24°/16° · Tom ☀️ 24°/13°`).
   - **Realistic Animated Weather Canvas:** Realistic glowing sun rays (larger luminous sun), realistic layered volumetric clouds, glowing cratered moon at night, and slow realistic tapered diagonal rain droplets when raining.
   - **Click Action:** Opens 7-day & hourly forecast modal (clean margins/corners).
5. **System Telemetry Gauges Pill (Top-Right):**
   - 4 matching brushed metallic circular speedometer gauges side-by-side: **RAM** (free GB + %), **CPU** (app/system %), **STORAGE** (free GB + %), **SPEED** (live Rx `↓ Kb/s` or `Mb/s`).
   - Big legible centered percentages inside each dial + clean metric sublabel underneath.
   - *(On Windows, feed via Node/Electron `os.freemem()`, CPU usage delta, `statfs` disk free space, and active proxy/network RX speed!)*

#### Zone C — Center 3D Carousel Wheel (3 User-Selectable Styles in Menu)
Contains the **9 Core Modules** (circular wrap-around wheel, smooth inertia flick + wheel scroll + Left/Right keyboard arrows + click to center or launch):
1. **`IPTV`** — Gold palette `#EAB308 -> #F59E0B` (`Live TV / Movies / Series` icon) -> Opens IPTV Mode
2. **`Jio TV`** — Crimson/Gold `#FF2E55 -> #FBBF24` (Jio TV emblem) -> Opens Jio TV Hub
3. **`S.OTT`** — Amber/Gold `#F59E0B -> #FBBF24` -> Opens 26 OTT Platforms Hub
4. **`S.MUSIC`** — Emerald Green `#22C55E -> #4ADE80` -> Opens 12 Online Music & Podcast Hub
5. **`YT TV`** — Ruby Red/Gold `#FF3B30 -> #FBBF24` -> Opens YouTube + YT Music UI
6. **`Music Player+`** — Cyan Sky/Gold `#38BDF8 -> #FBBF24` -> Opens Offline Music Player
7. **`Video Player+`** — Neon Magenta/Gold `#E879F9 -> #FBBF24` -> Opens Offline Video Player
8. **`Radio & Music`** — Rose Coral/Gold `#FB7185 -> #FBBF24` -> Opens 1,380+ Live Radio Stations
9. **`S.TV`** — Royal Amethyst `#A855F7 -> #C084FC` -> Opens 1,183+ Free Dish / Web TV Channels

**All 3 Wheel Styles (Must Match Android `ClaudeWheel` Physics & Proportions):**
- **Style 0 — `Golden 3D`:** Large foreground champagne-gold orb with crystal outer dome & 4 twinkling corner stars; angled perspective wings (`4` visible on left + `4` on right = **9 total coins**, tilts `{0°, 38°, 45°, 51°, 56°}`, scales `{1.0, 0.84, 0.74, 0.65, 0.57}`, perspective ratio `2.05`, tight clean overlapping arc). Never let IPTV channels leak into the Home wheel!
- **Style 1 — `Horizontal 9` (`H9`):** Full-height enlarged horizontal 9-coin brushed champagne-gold medallion bar (`tilts {0°, 38°, 45°, 51°, 56°}`, relative wing ratios `{1.0, 0.77, 0.65, 0.55, 0.46}`) scaled generously to fill the vertical space cleanly between the top widgets and bottom Home label without edge clipping.
- **Style 2 — `Classic Round`:** Classic large vertical rounded-rectangle (`3:4` aspect) glowing glass cards arranged in a clean horizontal 3D carousel fan (`+` & `Free` badges where enabled).

#### Zone D — Bottom Bar & Anchored Corners (Strict Corner-Flush Placement)
- **Bottom-Left Corner (`0px` flush corner):** Single compact dark frosted glass **Menu / Control Orb** (`MENU` 4-dot crystal grid icon). Opens the full Crystal Glass Settings/Module Drawer.
- **Bottom-Center:** **Faceted 3D Cut-Crystal Hexagonal Label Pill** (`<IPTV>` / `<JIO TV>` etc.) with champagne-gold 3D bevel rim, flanking colored diamonds, corner twinkling stars, and bold luminous white crystal typography (`sans-serif-black`, same weight/clarity as Weather `20°C`).
- **Bottom-Right Corner (`0px` flush corner):** Unified **Mini Music & Radio Dock**: `[⏮ Prev] [▶ Pink/Gold Center Play-Pause Orb] [⏭ Next] [🎵 Radio+ Shortcut Orb]`, synced bidirectionally with background Radio, YT Music, and Offline Music playback!

---

### EVERY APPLICATION MODULE IN FULL FUNCTIONAL DETAIL

#### Module 1: IPTV+ (`ClaudeIptv` + `ClaudeImPlayer` Architecture)
1. **Xtream Codes & M3U Client:**
   - Default Account Pre-configured (`toxicplay1.com:8080`, user `shwettkumar`, pass `@Bittu123456`) + ability to add/switch/edit accounts, upload custom `.m3u/.m3u8` URLs/files, refresh playlists, and auto-demote dead streams to the bottom (`deadLast` cache).
   - **Zero Unnecessary Counts on Cards:** Do **not** print cluttered counters (`All 14728`, `16475`) floating over Live/Movies/Series channel cards or top bar headers! Show only clean corner `currentIdx / totalCount` during playback.
2. **Browse Grid Screen:**
   - **Unified Equal-Ratio Top Orb Navigation Bar:** All top navigation orbs (**Menu, Live TV, Movies, Series, Radio, Favourites, Search**) MUST have the **exact same circular orb ratio & icon scale** (`Menu` must never be oversized!). Top row must have breathing gap below top edge (no clipping against screen border).
   - **Cascading 3-Level Filter Bar:** **Country (`50+ countries`) -> Language (`Hindi`, `English`, `Tamil`, etc.) -> Category/Genre**, with Search pill.
   - **Live TV 15-Orb 3x5 Grid:** Clean **3 rows x 5 columns (`15` square-round/crystal cards visible per view)** with transparent channel logos, crystal glass gloss, twinkling active/hover border glow (replace ugly overlapping selector boxes with clean scale + inner glow!), auto-fetched TV Guide/EPG snippets, and Adult category `17 ('FOR Adults')` protected by **Parental Lock PIN**.
   - **Movies & Series Grids:** **2x5 (`10`-card)** rich poster grids with synopsis, year/genre, Series Season/Episode selector drawer, and Watch Progress persistence.
3. **Live Player & Bottom 9-Coin Curved Channel Strip:**
   - **Default Aspect Ratio:** **`Stretch (Full Display)`** (`ratio = 1`, `object-fit: fill` edge-to-edge on Windows screen with **0% cropping** — never zoom/crop on Stretch!).
   - **7 Ratio Modes:** `Fit`, `Stretch (Full Display)`, `Fill (Crop)`, `Zoom (125%)`, `Zoom (150%)`, `16:9`, `4:3`.
   - **Quality Modes (MUST include BOTH 4K & 2K!):** `Best (Adaptive)`, **`4K (2160p)`**, **`2K (1440p)`**, `1080p (FHD)`, `720p (HD)`, `480p (SD)` + live resolution/FPS/codec telemetry (`1920x1080 FHD`, `3840x2160 4K`, `H264/HEVC`, `AAC/EAC3/MP2`).
   - **Bottom Channel Scrolling Wheel (Double-Tap or Up/Down Key):**
     - **9-Coin Curved Horizontal Channel Bar (`1` Center Coin + `4` Left Tilted Coins + `4` Right Tilted Coins)** anchored tight at the very bottom edge (identical geometry to Home `Golden 3D` wheel, tight spacing, transparent channel logos — download missing logos cleanly — NO giant progress bars or redundant `"Loading Star Plus"` channel text banners cluttering the middle when zapping!). Only a tiny clean corner index (`12 / 14728`).
   - **Player HUD Controls (Single-Tap / Mouse Move Auto-Hide HUD matching YouTube HUD Polish):**
     - Left group: `[Lock 🔒] [Channels / EPG 📋]`
     - Center group: `[⏮ Prev] [▶/⏸ Play-Pause] [⏭ Next]`
     - Right group: `[Quality (4K/2K badge)] [Settings ⚙️] [Ratio ⛶ (use sleek new expand-frame aspect icon!)]`
     - EPG Program Card (`NOW` title + start–end time + progress pipe + `NEXT` pill) integrated inside single-tap overlay cleanly.
   - **Hardware/Instant-Zap Rules:** `mpv` / `ffmpeg` backend on Windows with multi-UA fallback (`iMPlayer`, `VLC`, `TiviMate`), fast dead-stream rejection (`text/html`, `404/410`, `0-byte` `200`s) moving cleanly to mirrors (`.ts <-> .m3u8` + `altFor`), while keeping generous `20s` read timeout & `1.15s` startup / `2.2s` rebuffer cushion so bursty live TS channels **never** loop-buffer.
   - **Pointer/Gesture Zones:** Drag left vertical half = Brightness; drag right vertical half = Volume; double-tap left/right (for VOD/Movies) = ±10s seek; double-tap center or channel strip = toggle bottom 9-coin channel wheel; mouse wheel = zap / seek.

#### Module 2: S.TV+ Free Dish (`1,183` Live Channels)
- Built from the curated `ClaudeVideoData` catalog (`18` language/genre categories: *Hindi, English, Sports, News, Tamil, Telugu, Marathi, Bengali, Gujarati, Punjabi, Malayalam, Kannada, Bhojpuri, Odia, Assamese, Nepali, Urdu, World*).
- Shares the **exact same IMPlayer/mpv streaming core**, **Stretch default**, **9-coin bottom curved channel wheel**, **4K/2K quality + new Ratio icon HUD**, and **auto-skip dead `403` mirrors**.

#### Module 3: Jio TV+
- Supports Jio account **OTP Login** / web session inside an isolated Electron `<webview>` partition + native overlay controls:
  - Uses the **same tilted 9-coin curved channel strip** (transparent logos, center coin straight, flanks tilted) & **same YouTube-style crystal bottom player HUD** (`Lock`, `Channels/Guide`, `Prev/Play/Next`, `4K/2K/1080p Quality`, `Ratio`, `Audio/Subtitles`, `Settings`).
  - Interactive TV Guide (`ClaudeGuide` style Now/Next timeline) & multi-language / category chips (`Language`, `Category`, `Channel Bar Position`).

#### Module 4: YouTube TV+, YouTube Music & Offline Audio (`Shwett-Kumar` Reference UI, 100% Native Smooth Feel)
- **Reference Implementation:** Combine `Shwett-Kumar-main` (`YtProApp`, `MxVideoPlayer`, `VideoCard`, `YtMusicView`, `RadioHubView`, `OfflineMusicView`, `CosmicMusicStage`, `BottomSearchSheet`, `YouSettingsDrawer`) directly as native React components in the Windows app — **NO sluggish nested WebView blanking during scrolling!**
- **Key Features & Fixes Required:**
  1. **Zero Blank-Screen Fast Scrolling:** Render YouTube Home, Premium, and Motivation feeds with native virtualized React cards + eager image pre-decoding (`decoding="async"` + LRU thumbnail cache + instant shimmer skeleton placeholder) so scrolling at any speed stays silky **60–120fps with ZERO white/blank frames**.
  2. **Embedded Signed-In YouTube & Player Controls (`MxVideoPlayer`):**
     - Support persistent Google Sign-In session (`YouTube` cookies shared cleanly across Electron session), ad-skip + SponsorBlock + Shorts/Music filters, Voice + Keyboard search (`BottomSearchSheet`), endless Recommended queue, thumbnail-while-loading (zero black screen), and native-feeling responsive single-click interactions (never require double clicks or feel like Android TV D-pad focus traps).
  3. **In-YouTube Offline Music & Audio Player (Upgraded to Full Native Desktop Standard):**
     - **Top Bar Single-Row Alignment:** Put `Favorites`, `All Songs`, `Downloads`, `Notifications` inside **one crisp horizontal row at the very top corner** using uniform-ratio crystal square-round pills (NO capsule pills, NO wrapping onto two messy lines). Keep empty-state messages (`No favorite tracks yet`) clean in one line at top.
     - **Folder Management + Folder Color Picker:** Scan local Windows `Music` / `Downloads` / custom folders automatically (`Scan Folders` + `Add Songs/Folder` instant 1-click native Windows file/folder dialog). Clicking a folder card's action/menu (`Play`, `Rename`, `Move`, `Copy`, `Hide`, `Delete`) includes **Folder Color Picker** with crystal transparent UI.
     - **Radio/YT-Music Matching Stage:** Spinning gold-rim vinyl disc with album artwork & rotating crystalline headphones arch behind it, crystal transparency across all popups, working swipe/wheel brightness & volume, `0.5x–2x` speed, shuffle/repeat, ±10s, favorites toggle, equalizer presets, and smooth scrollable track queue drawer.

#### Module 5: Standalone `Music Player+` (Offline Music) & `Video Player+` (Offline Video — MX Player Replica)
1. **`Video Player+`:**
   - **macOS-style sleek luminous folder icons** (crystal-tinted folder badge + crisp video count `"25 Videos"` pill on top), **no clutter top titles/back buttons**, uniform rounded top bar (`Folders`, `All Videos`, `Movies`, `Downloads`, `Search`) with real crisp icons and full global Theme inheritance.
   - Right-aligned non-overlapping crystal transparent action menu (`Play`, `Rename`, `Folder Color`, `Delete`, `Hide`, `Properties`) that never covers folder tiles.
   - MX-Player desktop player: Left drag = Brightness, Right drag = Volume, Horizontal scrub = Seek preview (`+/- seconds`), Double-click left/right = `-10s / +10s`, Lock button, Speed `0.5x–2x`, HW/SW decoder badge, Aspect ratio (`Stretch` default without zoom crop), Resume timestamp memory.
2. **`Music Player+`:**
   - Same polished `Folders` / `All Tracks` / `Artists` / `Albums` tabs, Folder Color customization, ID3/album art viewer, 10-band WebAudio EqFX, bottom-right Home dock sync.

#### Module 6: Radio & Music+ (`1,380` Live Stations across `38` Languages/Genres)
- `CosmicMusicStage` behind a spinning/glowing station disc + live animated **radial equalizer bars** & **headphone emblem** around the station logo (matching YT Music player polish — **zero ugly 3-wave sine ribbons!**).
- Station search, 38 category filters (*Hindi, English, Punjabi, Bengali, Bhojpuri, Haryanvi, Tamil, Telugu, Retro, Devotional, International cities*), Favorites, background playback synced with Home bottom-right Music Widget & Windows SMTC tray controls.

#### Module 7: `S.CINEMA+` Movies Hub
- Curated movie & series portals (*Castle TV — Bollywood*, *MovieBox — Hollywood 4K*, *PikaShow — South Dubbed*, *Netflix Hub — Originals*) with search, poster grid (`LruCache`), category chips, and shared **IMPlayer/mpv** OSD (`ClaudeYtHud`) with `4K/2K/1080p` quality, `Stretch` mode, and ±10s seek.

#### Module 8: `S.OTT+` (`26` Platforms) & `S.MUSIC+` (`12` Platforms)
- **`S.OTT+` (26 exact platforms):** *Bilibili, JioHotstar, Netflix, Prime Video, Sony LIV, ZEE5, Crunchyroll, MX Player, Apple TV+, Sun NXT, aha, hoichoi, ManoramaMAX, Chaupal, STAGE, ShemarooMe, Eros Now, Hungama, EPIC ON, WAVES, discovery+, DocuBay, Lionsgate Play, MUBI, Viki, iQIYI.*
- **`S.MUSIC+` (12 exact platforms):** *JioSaavn, Spotify, YouTube Music, Gaana, Apple Music, Amazon Music, Saregama, Hungama Music, SoundCloud, Audiomack, Kuku FM, Pocket FM.*
- Uses isolated Electron desktop-mode `<webview>` (`desktop Chrome UA`) + crystal top/corner Hub Menu drawer (**zero intrusive floating web Back buttons**; clean switch/reload inside Menu orb) + automatic global theme background & crystal polished platform launcher cards.

#### Module 9: Unified Crystal Glass Settings & Control Drawer (`ClaudeSet` Replica)
Opened from bottom-left **Menu Orb** (`0% <-> 100%` Opacity Blur slider + Font size `S / M / B` + Global Theme header with RAM & Net chips):
- **Quick Home & Launcher Grid:** **Equal-sized large 360° glowing round crystal orbs** across *TV, YouTube & Broadcast* (`IPTV+`, `S.Cinema+`, `YT TV`, `YT Music`, `Jio TV+`, `S.TV+`, `Home Wheel`, `Themes 561`) and *OTT, Music, Radio & Offline* (`S.OTT+`, `JioHotstar`, `Netflix`, `S.Music+`, `Spotify`, `JioSaavn`, `Radio+`, `Offline Music+`, `Offline Video+`).
- **Home Style Selector (3 Large Round Crystal Cards):** `Golden 3D`, `Horizontal 9`, `Classic Round`.
- **Playback Settings:** `Screen Ratio`, `Video Quality (Auto / 4K / 2K / 1080p / 720p / 480p)`, `Buffer Profile`, `Hardware/Software Decoder`, `User-Agent Presets`, `Audio Delay`, `Parental Lock PIN`, `Xtream Server Manager`, `Voice Search`, and `About Alpha +` (bilingual English + Hindi how-to guide).

---

### WINDOWS BUILD & VERIFICATION CHECKLIST FOR AI STUDIO
1. Generate full runnable **Electron + Vite + React 19 + TypeScript + Express** project (`npm run dev`, `npm run build`, and `npm run dist:win` via `electron-builder` producing `AlphaPlus-Setup.exe` / portable `.exe` with the pure white crystal water-drop `A⁺` icon).
2. Ensure **zero placeholder links, zero mock arrays for IPTV/Radio/S.TV, and zero browser CORS blocks** (all remote playlists/APIs route cleanly through the local Node Express stream proxy).
3. Visually verify every screen on Windows `1920x1080` & `2560x1600`: Home (`Golden 3D` / `H9` / `Classic Round`), Top 5 Widgets, Bottom Flush Corners + Faceted Home Label, IPTV 15-Orb Grid & 9-Coin Curved Player Bar + Stretch + `4K/2K` + New Ratio Icon, S.TV, Jio TV, YouTube smooth scroll + Offline Audio Player, Offline Video Player, Radio, S.OTT+, S.Music+, S.Cinema+, and 561-Theme Crystal Settings Drawer.
```

---

## PART 2: EXACT SOURCE REFERENCE MAP (FOR VERIFYING DETAILS WHILE BUILDING)

If implementing alongside the local disk workspaces on this PC (`E:\APP\STVPlus\Tablet_Touch\` and `Desktop`), pull exact logos, data catalogs, and CSS/Canvas shaders from:

| Component / Assets | Exact Local Path |
|---|---|
| **Android `Alpha +` Java Source (`73` files)** | `E:\APP\STVPlus\Tablet_Touch\Source\claude_java\com\jio\jioplay\jiotvplustwo\` |
| **Home Wheel 3 Styles (`Golden 3D`, `H9`, `Classic`)** | `ClaudeHome.java` (`L276-320`, `L2365-2393`, `L2585-2652`) & `ClaudeWheel.java` (`L261-428`, `L1140-1495`) |
| **Top 5 Widgets & Music Dock** | `ClaudePills.java` (`L415-520` + Calendar/Sports/Watch/Weather/Gauges) |
| **Cosmos Background (`7` pastel rays, stars, asteroids)** | `ClaudeCosmos.java` (`L28-120`, `120` palettes) |
| **561 Themes & Crystal Glass Settings Drawer** | `ClaudeSet.java` (`L278-375`, `L3770-4315`, `L6298-6348`) |
| **IPTV Xtream Client & RE Backup** | `ClaudeIptv.java`, `ClaudeImPlayer.java`, `E:\APP\STVPlus\Tablet_Touch\Backup_IPTV_IMPlayer_RE\` |
| **S.TV Free Dish (`1,183` channels)** | `ClaudeVideoData.java` |
| **Radio & Music (`1,380` stations)** | `ClaudeData.java` |
| **S.OTT+ (`26` apps) & S.Music+ (`12` apps)** | `ClaudeOtt.java`, `ClaudeOnlineMusic.java`, `ClaudeWebHub.java` |
| **YouTube / YT Music / Radio Web Bundle** | `E:\APP\STVPlus\Tablet_Touch\Base\logos_override\assets\ytpro\` + `ClaudeYtWeb.java` + `ClaudeYtServer.java` |
| **MX Offline Video & Offline Music Players** | `ClaudeOfflineVideo.java`, `ClaudeOfflineMusic.java`, `ClaudeCinema.java` |
| **Crystal Icons & Player HUD** | `ClaudeIcon.java`, `ClaudeLogo.java`, `ClaudeDomeDrawable.java`, `ClaudeYtHud.java` |
| **Alpha + Water-Drop Icon Artwork** | `E:\APP\STVPlus\Tablet_Touch\Base\shwett_plus_icon.png` & `icons_shwett\` |
| **AI Studio React/TS Repos (Starter Code!)** | `C:\Users\sweat\Desktop\New folder\Jiotv2-main\Jiotv2-main\` & `C:\Users\sweat\Desktop\New folder\Shwett-Kumar-main (1)\Shwett-Kumar-main\` |
| **PremiumPlus LAN Source** | `\\192.168.1.11\Drive_D\PremiumPlus` |
