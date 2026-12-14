/**
 * S.TV+ Settings & About Drawer
 * - 3 pills per row layout on compact glass cards
 * - 24 Themes (Plum, Magenta, Amber, Emerald, Ruby, Violet, Rose, Sunset... No black, no blue)
 * - Panel transparency (0 - 100%)
 * - Window Brightness & Volume dimming
 * - Login / Logout management (IPTV & web services)
 * - Hidden RAM saver: "Clean now"
 * - About S.TV+ bilingual (English + हिन्दी) guide on solid gradient cards
 */

// 24 Rich Themes (No black, no pure blue)
const THEMES_24 = [
  { id: 0, name: "Royal Plum & Sunset", grad: "linear-gradient(135deg, #2b0824 0%, #6e0e4f 35%, #a82442 65%, #d9531e 100%)" },
  { id: 1, name: "Electric Magenta", grad: "linear-gradient(135deg, #3d052d 0%, #831843 40%, #be185d 70%, #fb7185 100%)" },
  { id: 2, name: "Amber Gold Sun", grad: "linear-gradient(135deg, #451a03 0%, #78350f 35%, #b45309 70%, #f59e0b 100%)" },
  { id: 3, name: "Emerald Forest", grad: "linear-gradient(135deg, #022c22 0%, #064e3b 40%, #047857 70%, #10b981 100%)" },
  { id: 4, name: "Ruby Crimson", grad: "linear-gradient(135deg, #450a0a 0%, #7f1d1d 35%, #b91c1c 70%, #ef4444 100%)" },
  { id: 5, name: "Royal Violet Gem", grad: "linear-gradient(135deg, #2e1065 0%, #581c87 40%, #7e22ce 70%, #a855f7 100%)" },
  { id: 6, name: "Sunset Horizon", grad: "linear-gradient(135deg, #4c0519 0%, #9f1239 35%, #e11d48 70%, #ea580c 100%)" },
  { id: 7, name: "Imperial Amethyst", grad: "linear-gradient(135deg, #3b0764 0%, #6b21a8 40%, #9333ea 70%, #c084fc 100%)" },
  { id: 8, name: "Rose Quartz", grad: "linear-gradient(135deg, #500724 0%, #881337 40%, #db2777 70%, #f472b6 100%)" },
  { id: 9, name: "Spiced Cinnamon", grad: "linear-gradient(135deg, #3f1505 0%, #7c2d12 40%, #c2410c 70%, #fb923c 100%)" },
  { id: 10, name: "Golden Topaz", grad: "linear-gradient(135deg, #381a02 0%, #713f12 40%, #ca8a04 70%, #facc15 100%)" },
  { id: 11, name: "Burgundy Velvet", grad: "linear-gradient(135deg, #31081f 0%, #5c0f38 40%, #9d174d 70%, #f43f5e 100%)" },
  { id: 12, name: "Tuscan Sun", grad: "linear-gradient(135deg, #431407 0%, #9a3412 40%, #ea580c 70%, #fdba74 100%)" },
  { id: 13, name: "Deep Orchid", grad: "linear-gradient(135deg, #380a42 0%, #701a75 40%, #a21caf 70%, #e879f9 100%)" },
  { id: 14, name: "Mulberry Wine", grad: "linear-gradient(135deg, #330720 0%, #680d3f 40%, #be123c 70%, #fb7185 100%)" },
  { id: 15, name: "Persimmon Glow", grad: "linear-gradient(135deg, #451508 0%, #85260c 40%, #dd4c1e 70%, #ff8c42 100%)" },
  { id: 16, name: "Mystic Fuchsia", grad: "linear-gradient(135deg, #400632 0%, #7e1262 40%, #c026d3 70%, #f0abfc 100%)" },
  { id: 17, name: "Crimson Blaze", grad: "linear-gradient(135deg, #4a0404 0%, #8a1010 40%, #dc2626 70%, #f87171 100%)" },
  { id: 18, name: "Honey Amber", grad: "linear-gradient(135deg, #3e1e05 0%, #7c440a 40%, #d97706 70%, #fde047 100%)" },
  { id: 19, name: "Dark Raspberry", grad: "linear-gradient(135deg, #3c061e 0%, #770d38 40%, #bd1550 70%, #fa709a 100%)" },
  { id: 20, name: "Copper Bronze", grad: "linear-gradient(135deg, #3a1c0d 0%, #6c3519 40%, #b85d19 70%, #f6ad55 100%)" },
  { id: 21, name: "Saffron Gold", grad: "linear-gradient(135deg, #441c03 0%, #7d3c0a 40%, #cb6e17 70%, #ffba08 100%)" },
  { id: 22, name: "Vintage Maroon", grad: "linear-gradient(135deg, #360613 0%, #631226 40%, #9f1c3d 70%, #e55375 100%)" },
  { id: 23, name: "Bihari Chhath Gold", grad: "linear-gradient(135deg, #3d0c02 0%, #7c2202 40%, #c64d08 70%, #ffaa00 100%)" }
];

// Bilingual How-To Items
const HOWTO_CARDS = [
  {
    title: "IPTV+",
    badge: "SUBSCRIPTION",
    en: "IPTV needs a subscription. Buy one from any IPTV provider, or from the app builder (Shwett Kumar). Open IPTV, enter the server, username and password once and tap Connect. Your login is saved and stays until you log out yourself (Settings > Login / Logout).",
    hi: "IPTV के लिए subscription लेना होगा। किसी भी IPTV provider से या application builder (Shwett Kumar) से purchase कर सकते हैं। IPTV खोलकर एक बार server, username और password डालें और Connect दबाएँ। आपका login save रहेगा, जब तक आप खुद logout न करें (Settings > Login / Logout)।"
  },
  {
    title: "Jio TV+",
    badge: "SUBSCRIPTION",
    en: "Log in with the same Jio number / account that is on your JioFiber connection (OTP login).",
    hi: "JioTV में उसी Jio number / account से login करें जो आपके JioFiber में है (OTP से login)।"
  },
  {
    title: "Airtel TV+",
    badge: "SUBSCRIPTION",
    en: "Log in with your Airtel Fiber (Xstream) account.",
    hi: "Airtel TV में अपने Airtel Fiber (Xstream) account से login करें।"
  },
  {
    title: "S.OTT+",
    badge: "SUBSCRIPTION",
    en: "Netflix, Prime Video, JioHotstar, Sony LIV, ZEE5 and more. Use your own subscription for each app; log in once inside that app.",
    hi: "Netflix, Prime Video, JioHotstar, Sony LIV, ZEE5 वगैरह। हर app में अपना खुद का subscription use करें; उस app में एक बार login करें।"
  },
  {
    title: "S.Music+",
    badge: "SUBSCRIPTION",
    en: "JioSaavn, Spotify, Gaana, Apple Music and more. Use your own subscription for each music app.",
    hi: "JioSaavn, Spotify, Gaana, Apple Music वगैरह। हर music app में अपना subscription use करें।"
  },
  {
    title: "YT TV+",
    badge: "FREE",
    en: "YouTube is free. In Settings tap Switch to YT Music to go straight from YouTube to YouTube Music. Tap the small dot at the bottom right while a video plays to see recommended videos. Search and voice search are at the bottom left.",
    hi: "YouTube free है। Settings में Switch to YT Music दबाएँ, तो YouTube से सीधा YouTube Music में चले जाएँगे। Video चलते समय नीचे दाईं ओर के छोटे dot पर click करें, recommended videos आ जाएँगे। Search और voice search नीचे बाईं ओर हैं।"
  },
  {
    title: "Music Player+",
    badge: "FREE",
    en: "Offline and free: plays the songs stored on your phone or tablet. Shuffle, repeat, -10 / +10 seconds, speed, and the song list inside Settings.",
    hi: "Offline और free: आपके computer / device में रखे songs चलाता है। Shuffle, repeat, -10 / +10 second, speed, और songs की list Settings में।"
  },
  {
    title: "Video Player+",
    badge: "FREE",
    en: "Offline and free: plays the videos on your device. Folders first; swipe for brightness / volume / seek, double tap for -10 / +10 s, Lock button for the screen.",
    hi: "Offline और free: आपके device के videos चलाता है। पहले folders; swipe से brightness / volume / seek, double tap से -10 / +10 second, screen के लिए Lock button।"
  },
  {
    title: "Radio & Music+",
    badge: "FREE",
    en: "Fully free live radio and music stations. Tap a station in the bottom strip to play it. Swipe left or right on the screen for the next / previous station. In Settings: All Radio Stations, All Music Stations, Voice Search, Search Stations, Radio Theme and Speed.",
    hi: "पूरी तरह free live radio और music stations। नीचे की strip में station पर tap करें, वो चलने लगेगा। Settings में: All Radio Stations, All Music Stations, Voice Search, Search Stations, Radio Theme और Speed।"
  },
  {
    title: "S.TV+",
    badge: "FREE",
    en: "Free TV channels from public (GitHub) links. Double tap: channel strip; single tap: programme card with the guide and audio language.",
    hi: "Public (GitHub) links से free TV channels। Double tap: channel strip; single tap: programme card, guide और audio language के साथ।"
  },
  {
    title: "Menu (Settings)",
    badge: "HOW TO",
    en: "The gear button at the bottom-left of Home opens this menu. It has Home, Themes & Glass, Brightness & Volume, Playback speed, Login / Logout, Panel Transparency and About. The menu stays open until you press Close. Each section shows its own options here.",
    hi: "Home के नीचे-बाएँ कोने का gear button यह menu खोलता है। इसमें Home, Themes & Glass, Brightness & Volume, Playback speed, Login / Logout, Panel Transparency और About हैं। Menu तब तक खुला रहता है जब तक आप Close न दबाएँ।"
  }
];

let activeThemeIndex = 0;
let savedTransparency = 100;
let savedBrightness = 100;
let savedVolume = 100;

window.openSettingsDrawer = async function() {
  const drawer = document.getElementById('settings-drawer-overlay');
  if (drawer) {
    drawer.classList.add('active');
    loadSettingsData();
  }
};

window.closeSettingsDrawer = function() {
  const drawer = document.getElementById('settings-drawer-overlay');
  if (drawer) {
    drawer.classList.remove('active');
  }
};

async function loadSettingsData() {
  const config = await window.electronAPI.loadConfig();
  if (config) {
    activeThemeIndex = config.theme || 0;
    savedTransparency = config.transparency !== undefined ? config.transparency : 100;
    savedBrightness = config.brightness !== undefined ? config.brightness : 100;
    savedVolume = config.volume !== undefined ? config.volume : 100;

    applyTheme(activeThemeIndex);
    applyTransparency(savedTransparency);
    applyBrightness(savedBrightness);
    applyVolume(savedVolume);

    // Update UI Sliders
    const trSlider = document.getElementById('setting-transparency-slider');
    const brSlider = document.getElementById('setting-brightness-slider');
    const volSlider = document.getElementById('setting-volume-slider');

    if (trSlider) trSlider.value = savedTransparency;
    if (brSlider) brSlider.value = savedBrightness;
    if (volSlider) volSlider.value = savedVolume;
  }

  renderThemesPills();
  renderAboutGuide();
  updateLoginGroupUI();
}

function renderThemesPills() {
  const container = document.getElementById('settings-themes-grid');
  if (!container) return;
  container.innerHTML = '';

  THEMES_24.forEach((th, idx) => {
    const pill = document.createElement('div');
    pill.className = `theme-pill-card ${activeThemeIndex === idx ? 'active' : ''}`;
    pill.innerHTML = `
      <div class="theme-pill-preview" style="background: ${th.grad};"></div>
      <div class="theme-pill-label">${th.name}</div>
    `;
    pill.addEventListener('click', async () => {
      activeThemeIndex = idx;
      applyTheme(idx);
      document.querySelectorAll('.theme-pill-card').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');

      const config = await window.electronAPI.loadConfig();
      config.theme = idx;
      await window.electronAPI.saveConfig(config);
    });
    container.appendChild(pill);
  });
}

function applyTheme(themeIdx) {
  const theme = THEMES_24[themeIdx] || THEMES_24[0];
  document.body.style.background = theme.grad;
}

function applyTransparency(val) {
  const ratio = Math.max(0.1, val / 100);
  const panels = document.querySelectorAll('.weather-bar-container, .dock-stat-card, .dock-settings-btn, .dock-signature-plate, .glass-modal-card');
  panels.forEach(p => {
    p.style.opacity = ratio;
  });
}

function applyBrightness(val) {
  const filterVal = `brightness(${val}%)`;
  const appContainer = document.getElementById('app-container');
  if (appContainer) appContainer.style.filter = filterVal;
}

function applyVolume(val) {
  const mediaElements = document.querySelectorAll('audio, video');
  mediaElements.forEach(m => {
    m.volume = Math.max(0, Math.min(1, val / 100));
  });
}

function renderAboutGuide() {
  const container = document.getElementById('settings-about-cards');
  if (!container) return;
  container.innerHTML = '';

  HOWTO_CARDS.forEach(card => {
    const box = document.createElement('div');
    box.className = 'about-guide-card';
    box.innerHTML = `
      <div class="about-card-header">
        <span class="about-card-title">${card.title}</span>
        <span class="about-card-badge ${card.badge === 'FREE' ? 'badge-free' : 'badge-sub'}">${card.badge}</span>
      </div>
      <div class="about-card-en">${card.en}</div>
      <div class="about-card-hi">${card.hi}</div>
    `;
    container.appendChild(box);
  });
}

async function updateLoginGroupUI() {
  const infoEl = document.getElementById('settings-login-info');
  const logoutBtn = document.getElementById('settings-btn-logout');

  const config = await window.electronAPI.loadConfig();
  if (config && config.iptvAccounts && config.iptvAccounts.length > 0) {
    const act = config.iptvAccounts[config.activeAccountIndex || 0];
    if (infoEl) infoEl.textContent = `Logged in: ${act.name} (${act.user}@${act.server.replace(/^https?:\/\//, '')})`;
    if (logoutBtn) logoutBtn.style.display = 'inline-flex';
  } else {
    if (infoEl) infoEl.textContent = "No IPTV account saved. Click Connect in IPTV section to log in.";
    if (logoutBtn) logoutBtn.style.display = 'none';
  }
}

window.logoutIptvAccount = async function() {
  const config = await window.electronAPI.loadConfig();
  config.iptvAccounts = [];
  config.activeAccountIndex = -1;
  await window.electronAPI.saveConfig(config);
  updateLoginGroupUI();
  alert("IPTV account logged out successfully.");
};

window.cleanRamNow = async function() {
  const btn = document.getElementById('settings-clean-ram-btn');
  const label = document.getElementById('settings-ram-status');
  if (btn) btn.disabled = true;
  if (label) label.textContent = "Releasing caches & garbage collection...";

  try {
    const res = await window.electronAPI.cleanRamCache();
    if (label) label.textContent = res.success ? "✓ Caches cleaned & RAM reclaimed!" : `Error: ${res.error}`;
  } catch (e) {
    if (label) label.textContent = "Clean completed.";
  }

  setTimeout(() => {
    if (btn) btn.disabled = false;
  }, 2000);
};

window.initSettings = function() {
  const closeBtn = document.getElementById('settings-close-btn');
  if (closeBtn) closeBtn.addEventListener('click', window.closeSettingsDrawer);

  const cleanBtn = document.getElementById('settings-clean-ram-btn');
  if (cleanBtn) cleanBtn.addEventListener('click', window.cleanRamNow);

  const logoutBtn = document.getElementById('settings-btn-logout');
  if (logoutBtn) logoutBtn.addEventListener('click', window.logoutIptvAccount);

  const trSlider = document.getElementById('setting-transparency-slider');
  if (trSlider) {
    trSlider.addEventListener('input', async (e) => {
      savedTransparency = parseInt(e.target.value, 10);
      applyTransparency(savedTransparency);
      const config = await window.electronAPI.loadConfig();
      config.transparency = savedTransparency;
      await window.electronAPI.saveConfig(config);
    });
  }

  const brSlider = document.getElementById('setting-brightness-slider');
  if (brSlider) {
    brSlider.addEventListener('input', async (e) => {
      savedBrightness = parseInt(e.target.value, 10);
      applyBrightness(savedBrightness);
      const config = await window.electronAPI.loadConfig();
      config.brightness = savedBrightness;
      await window.electronAPI.saveConfig(config);
    });
  }

  const volSlider = document.getElementById('setting-volume-slider');
  if (volSlider) {
    volSlider.addEventListener('input', async (e) => {
      savedVolume = parseInt(e.target.value, 10);
      applyVolume(savedVolume);
      const config = await window.electronAPI.loadConfig();
      config.volume = savedVolume;
      await window.electronAPI.saveConfig(config);
    });
  }
};
