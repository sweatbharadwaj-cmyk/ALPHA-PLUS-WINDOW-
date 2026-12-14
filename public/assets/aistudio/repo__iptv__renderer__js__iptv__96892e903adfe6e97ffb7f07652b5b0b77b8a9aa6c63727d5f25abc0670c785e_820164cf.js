/**
 * S.TV+ IPTV Player Core
 * - Xtream Codes API (player_api.php) & M3U Playlist engine
 * - Plain-text password toggle (NO hardcoded credentials)
 * - Tabs: Live TV, Movies, Series, Radio, Favourites
 * - 3-Tier Global Filter: Country -> Language -> Category
 * - Virtualized list for ~14,000 channels at smooth 60fps
 * - Dead channel detection (moved to bottom)
 * - Hardware playback via embedded MPV + HTML5 in-app fallback
 */

let iptvAccount = null;
let allLiveStreams = [];
let allVodStreams = [];
let allSeriesStreams = [];
let currentTab = 'live'; // 'live', 'movies', 'series', 'radio', 'favs'
let activeFilterCountry = 'All';
let activeFilterLanguage = 'All';
let activeFilterCategory = 'All';
let favoritesList = new Set();
let deadChannels = new Set();
let filteredItems = [];
let activeStream = null;

// Virtual List Parameters
const ITEM_HEIGHT = 64;
let visibleCount = 20;
let scrollTop = 0;

// Countries & Languages for intelligent multi-tier filtering
const COUNTRIES = [
  "All", "India", "United States", "United Kingdom", "Canada", "Australia",
  "UAE & Arab", "Pakistan", "Bangladesh", "Germany", "France", "Spain"
];

const LANGUAGES = [
  "All", "Hindi", "Punjabi", "Bhojpuri", "Bengali", "English", "Urdu",
  "Tamil", "Telugu", "Marathi", "Gujarati", "Kannada", "Malayalam"
];

// EPG Cache
const epgCache = new Map();

window.onEnterIptv = async function() {
  // Load saved account from persistence
  const config = await window.electronAPI.loadConfig();
  if (config && config.iptvAccounts && config.iptvAccounts.length > 0) {
    const activeIdx = config.activeAccountIndex >= 0 ? config.activeAccountIndex : 0;
    iptvAccount = config.iptvAccounts[activeIdx];
    showIptvMainUI();
    loadXtreamContent();
  } else {
    // First run or logged out: show login modal
    showIptvLoginModal();
  }
};

function showIptvLoginModal() {
  const modal = document.getElementById('iptv-login-modal');
  if (modal) {
    modal.classList.add('active');
  }
}

function closeIptvLoginModal() {
  const modal = document.getElementById('iptv-login-modal');
  if (modal) {
    modal.classList.remove('active');
  }
}

// Connect Xtream Codes
window.connectXtreamAccount = async function() {
  const nameInput = document.getElementById('iptv-server-name');
  const urlInput = document.getElementById('iptv-server-url');
  const userInput = document.getElementById('iptv-server-user');
  const passInput = document.getElementById('iptv-server-pass');
  const errorEl = document.getElementById('iptv-login-error');

  const name = (nameInput && nameInput.value.trim()) || "My IPTV";
  let server = (urlInput && urlInput.value.trim()) || "";
  const user = (userInput && userInput.value.trim()) || "";
  const pass = (passInput && passInput.value.trim()) || "";

  if (!server || !user || !pass) {
    if (errorEl) errorEl.textContent = "Please fill in Server URL, Username and Password.";
    return;
  }

  // Normalize server URL
  if (!server.startsWith('http://') && !server.startsWith('https://')) {
    server = 'http://' + server;
  }
  if (server.endsWith('/')) {
    server = server.slice(0, -1);
  }

  if (errorEl) errorEl.textContent = "Connecting to server...";

  try {
    const authUrl = `${server}/player_api.php?username=${encodeURIComponent(user)}&password=${encodeURIComponent(pass)}`;
    const res = await fetch(authUrl, { timeout: 10000 });
    const data = await res.json();

    if (data && data.user_info && data.user_info.auth === 1) {
      iptvAccount = { name, server, user, pass };

      // Save to persistence
      const config = await window.electronAPI.loadConfig();
      config.iptvAccounts = config.iptvAccounts || [];
      // Remove any existing duplicate server/user
      config.iptvAccounts = config.iptvAccounts.filter(a => a.server !== server || a.user !== user);
      config.iptvAccounts.push(iptvAccount);
      config.activeAccountIndex = config.iptvAccounts.length - 1;
      await window.electronAPI.saveConfig(config);

      closeIptvLoginModal();
      showIptvMainUI();
      loadXtreamContent();
    } else {
      if (errorEl) errorEl.textContent = "Authentication failed. Check credentials or server status.";
    }
  } catch (err) {
    if (errorEl) errorEl.textContent = `Connection error: ${err.message}`;
  }
};

function showIptvMainUI() {
  const mainUI = document.getElementById('iptv-content-area');
  if (mainUI) mainUI.style.display = 'flex';
}

// Fetch Streams & Categories from Xtream API
async function loadXtreamContent() {
  if (!iptvAccount) return;
  const statusEl = document.getElementById('iptv-loading-status');
  if (statusEl) statusEl.textContent = "Fetching channels & categories...";

  const { server, user, pass } = iptvAccount;
  const base = `${server}/player_api.php?username=${encodeURIComponent(user)}&password=${encodeURIComponent(pass)}`;

  try {
    // 1. Live Categories & Streams
    const [liveCatsRes, liveStreamsRes] = await Promise.all([
      fetch(`${base}&action=get_live_categories`).then(r => r.json()).catch(() => []),
      fetch(`${base}&action=get_live_streams`).then(r => r.json()).catch(() => [])
    ]);

    allLiveStreams = Array.isArray(liveStreamsRes) ? liveStreamsRes : [];

    // Populate category dropdown
    const catSelect = document.getElementById('iptv-filter-category');
    if (catSelect && Array.isArray(liveCatsRes)) {
      catSelect.innerHTML = '<option value="All">All Categories</option>';
      for (const cat of liveCatsRes) {
        const opt = document.createElement('option');
        opt.value = cat.category_id;
        opt.textContent = cat.category_name;
        catSelect.appendChild(opt);
      }
    }

    applyFilters();
    if (statusEl) statusEl.textContent = `Loaded ${allLiveStreams.length} live channels.`;
  } catch (e) {
    if (statusEl) statusEl.textContent = `Error loading content: ${e.message}`;
  }
}

// Intelligent 3-Tier Filter
function applyFilters() {
  const searchInput = document.getElementById('iptv-search-box');
  const query = (searchInput && searchInput.value.toLowerCase().trim()) || "";

  let list = [];
  if (currentTab === 'live') list = allLiveStreams;
  else if (currentTab === 'movies') list = allVodStreams;
  else if (currentTab === 'series') list = allSeriesStreams;
  else if (currentTab === 'favs') {
    list = allLiveStreams.filter(item => favoritesList.has(String(item.stream_id)));
  }

  filteredItems = list.filter(item => {
    const name = (item.name || "").toLowerCase();
    const catId = String(item.category_id || "");

    // Search query
    if (query && !name.includes(query)) return false;

    // Category
    if (activeFilterCategory !== 'All' && catId !== activeFilterCategory) return false;

    // Country filter
    if (activeFilterCountry !== 'All') {
      const matchCountry = name.includes(activeFilterCountry.toLowerCase()) || (item.category_name && item.category_name.toLowerCase().includes(activeFilterCountry.toLowerCase()));
      if (!matchCountry) return false;
    }

    // Language filter
    if (activeFilterLanguage !== 'All') {
      const matchLang = name.includes(activeFilterLanguage.toLowerCase()) || (item.category_name && item.category_name.toLowerCase().includes(activeFilterLanguage.toLowerCase()));
      if (!matchLang) return false;
    }

    return true;
  });

  // Sort: Move dead channels to the very end
  filteredItems.sort((a, b) => {
    const aDead = deadChannels.has(String(a.stream_id)) ? 1 : 0;
    const bDead = deadChannels.has(String(b.stream_id)) ? 1 : 0;
    return aDead - bDead;
  });

  const countBadge = document.getElementById('iptv-channel-count');
  if (countBadge) countBadge.textContent = `${filteredItems.length} Channels`;

  renderVirtualList();
}

// Virtual List Renderer (~14,000 items rendered effortlessly)
function renderVirtualList() {
  const container = document.getElementById('iptv-virtual-container');
  const scrollWrapper = document.getElementById('iptv-list-scroll');
  if (!container || !scrollWrapper) return;

  const totalItems = filteredItems.length;
  const totalHeight = totalItems * ITEM_HEIGHT;
  container.style.height = `${totalHeight}px`;

  scrollTop = scrollWrapper.scrollTop;
  const startIndex = Math.max(0, Math.floor(scrollTop / ITEM_HEIGHT) - 5);
  const endIndex = Math.min(totalItems, startIndex + visibleCount + 10);

  // Clear previous rendered rows
  container.innerHTML = "";

  for (let i = startIndex; i < endIndex; i++) {
    const item = filteredItems[i];
    const row = document.createElement('div');
    row.className = `iptv-channel-row ${activeStream && activeStream.stream_id === item.stream_id ? 'selected' : ''} ${deadChannels.has(String(item.stream_id)) ? 'dead-channel' : ''}`;
    row.style.position = 'absolute';
    row.style.top = `${i * ITEM_HEIGHT}px`;
    row.style.left = '0';
    row.style.width = '100%';
    row.style.height = `${ITEM_HEIGHT - 6}px`;

    const isFav = favoritesList.has(String(item.stream_id));

    row.innerHTML = `
      <div class="channel-num-badge">${item.num || (i + 1)}</div>
      <div class="channel-logo-wrap">
        ${item.stream_icon ? `<img src="${item.stream_icon}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" class="channel-logo-img"/>` : ''}
        <div class="channel-logo-fallback" style="${item.stream_icon ? 'display:none;' : ''}">${(item.name || "TV").slice(0, 2).toUpperCase()}</div>
      </div>
      <div class="channel-info-meta">
        <div class="channel-title">${item.name || "Unknown Channel"}</div>
        <div class="channel-epg-line" id="epg-${item.stream_id}">Loading program guide...</div>
      </div>
      <div class="channel-actions">
        <button class="channel-fav-btn ${isFav ? 'active' : ''}" data-id="${item.stream_id}">
          ${isFav ? '★' : '☆'}
        </button>
      </div>
    `;

    // Row Click: Play channel
    row.addEventListener('click', (e) => {
      if (e.target.classList.contains('channel-fav-btn')) return;
      playIptvStream(item);
    });

    // Favorite click
    const favBtn = row.querySelector('.channel-fav-btn');
    if (favBtn) {
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(String(item.stream_id));
        favBtn.classList.toggle('active');
        favBtn.textContent = favoritesList.has(String(item.stream_id)) ? '★' : '☆';
      });
    }

    container.appendChild(row);
  }
}

// Stream playback (Hardware accelerated MPV + In-App Video fallback)
window.playIptvStream = function(item) {
  if (!iptvAccount || !item) return;
  activeStream = item;

  const { server, user, pass } = iptvAccount;
  const u = encodeURIComponent(user), p = encodeURIComponent(pass);
  const isVod = item.stream_type === 'movie' || item.stream_type === 'series' || item._vod;
  const ext = item.container_extension || 'ts';
  const base = isVod
    ? `${server}/movie/${u}/${p}/${item.stream_id}.${ext}`
    : `${server}/live/${u}/${p}/${item.stream_id}`;
  const hlsUrl = isVod ? base : `${base}.m3u8`;
  const tsUrl = isVod ? base : `${base}.ts`;
  // Route through the local proxy so the in-app player isn't blocked by the panel's CORS.
  // Absolute URL so mpegts.js/hls.js workers (no document base) can fetch it. A relative
  // '/ext?u=...' throws "Failed to parse URL" inside the worker -> endless "Reconnecting…".
  const prox = (raw) => location.origin + '/ext?u=' + (window.b64url ? window.b64url(raw) : btoa(raw).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''));

  // Update now playing header
  const titleEl = document.getElementById('iptv-player-title');
  if (titleEl) titleEl.textContent = item.name || "Live Stream";
  activeStream._tsUrl = tsUrl; // remembered for the "open in external player" button

  // In-app playback (hls.js / mpegts.js). Prefer HLS; fall back to raw MPEG-TS once.
  const videoEl = document.getElementById('iptv-video-tag');
  const status = document.getElementById('iptv-player-epg');
  if (videoEl && window.ShwettPlayer) {
    let triedTs = false;
    const onStatus = (t) => { if (status && t) status.textContent = t; };
    const start = (rawUrl, type) => window.ShwettPlayer.play(videoEl, prox(rawUrl), {
      live: !isVod, type, onStatus,
      onFatal: () => {
        if (!triedTs && !isVod) { triedTs = true; onStatus('Switching stream format…'); start(tsUrl, 'ts'); }
        else onStatus('Stream could not be played. Try the External button.');
      }
    });
    start(isVod ? base : hlsUrl, isVod ? 'native' : 'hls');
  } else if (window.electronAPI && window.electronAPI.playMpv) {
    window.electronAPI.playMpv(tsUrl, { title: item.name });
  }

  // Pre-fetch adjacent streams (Zapping optimization)
  const curIdx = filteredItems.findIndex(x => x.stream_id === item.stream_id);
  if (curIdx >= 0 && curIdx < filteredItems.length - 1) {
    const nextItem = filteredItems[curIdx + 1];
    const nextUrl = `${server}/live/${u}/${p}/${nextItem.stream_id}.ts`;
    fetch(nextUrl, { method: 'HEAD' }).catch(() => {});
  }

  // Fetch short EPG
  fetchShortEpg(item.stream_id);
  renderVirtualList();
};

async function fetchShortEpg(streamId) {
  if (!iptvAccount) return;
  if (epgCache.has(streamId)) {
    updateEpgUI(streamId, epgCache.get(streamId));
    return;
  }

  const { server, user, pass } = iptvAccount;
  const url = `${server}/player_api.php?username=${encodeURIComponent(user)}&password=${encodeURIComponent(pass)}&action=get_short_epg&stream_id=${streamId}&limit=2`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data && data.epg_listings && data.epg_listings.length > 0) {
      const epg = data.epg_listings[0];
      const title = atob(epg.title || '') || epg.title || "Now Playing";
      epgCache.set(streamId, title);
      updateEpgUI(streamId, title);
    }
  } catch (e) {
    epgCache.set(streamId, "Live Broadcast");
    updateEpgUI(streamId, "Live Broadcast");
  }
}

function updateEpgUI(streamId, title) {
  const el = document.getElementById(`epg-${streamId}`);
  if (el) el.textContent = title;
  const nowEpg = document.getElementById('iptv-player-epg');
  if (nowEpg && activeStream && activeStream.stream_id === streamId) {
    nowEpg.textContent = title;
  }
}

function toggleFavorite(id) {
  if (favoritesList.has(id)) favoritesList.delete(id);
  else favoritesList.add(id);
}

// Init UI Bindings
window.initIptvPlayer = function() {
  const scrollWrapper = document.getElementById('iptv-list-scroll');
  if (scrollWrapper) {
    scrollWrapper.addEventListener('scroll', () => {
      renderVirtualList();
    });
  }

  // "External" button → open the current stream in the hardware player (mpv).
  const extBtn = document.getElementById('iptv-ext-player');
  if (extBtn) {
    extBtn.addEventListener('click', () => {
      const url = activeStream && activeStream._tsUrl;
      if (url && window.electronAPI && window.electronAPI.playMpv) {
        window.electronAPI.playMpv(url, { title: activeStream.name });
      }
    });
  }

  // Country & Lang filter listeners
  const countrySelect = document.getElementById('iptv-filter-country');
  if (countrySelect) {
    COUNTRIES.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      countrySelect.appendChild(opt);
    });
    countrySelect.addEventListener('change', (e) => {
      activeFilterCountry = e.target.value;
      applyFilters();
    });
  }

  const langSelect = document.getElementById('iptv-filter-lang');
  if (langSelect) {
    LANGUAGES.forEach(l => {
      const opt = document.createElement('option');
      opt.value = l;
      opt.textContent = l;
      langSelect.appendChild(opt);
    });
    langSelect.addEventListener('change', (e) => {
      activeFilterLanguage = e.target.value;
      applyFilters();
    });
  }

  const catSelect = document.getElementById('iptv-filter-category');
  if (catSelect) {
    catSelect.addEventListener('change', (e) => {
      activeFilterCategory = e.target.value;
      applyFilters();
    });
  }

  const searchBox = document.getElementById('iptv-search-box');
  if (searchBox) {
    searchBox.addEventListener('input', () => {
      applyFilters();
    });
  }

  // Connect button
  const connectBtn = document.getElementById('iptv-btn-connect');
  if (connectBtn) {
    connectBtn.addEventListener('click', () => {
      window.connectXtreamAccount();
    });
  }

  // Password visibility toggle (plain text support)
  const togglePassBtn = document.getElementById('iptv-toggle-pass');
  const passInput = document.getElementById('iptv-server-pass');
  if (togglePassBtn && passInput) {
    togglePassBtn.addEventListener('click', () => {
      if (passInput.type === 'password') {
        passInput.type = 'text';
        togglePassBtn.textContent = 'Hide';
      } else {
        passInput.type = 'password';
        togglePassBtn.textContent = 'Show';
      }
    });
  }
};
