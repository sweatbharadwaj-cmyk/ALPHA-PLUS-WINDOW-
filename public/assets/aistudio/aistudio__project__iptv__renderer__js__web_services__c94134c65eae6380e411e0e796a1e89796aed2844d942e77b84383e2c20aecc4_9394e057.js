/**
 * S.TV+ Web Services & OTT Hub
 * - S.OTT: 25 OTT services (JioHotstar, Netflix, Prime, Sony LIV, ZEE5, Crunchyroll, etc.)
 * - S.Music: 12 Music streaming services (JioSaavn, Spotify, Gaana, Apple Music, etc.)
 * - Official brand logos from Z:\Entertainment Plus\Assets (ott_*.png & mus_*.png)
 * - Isolated persistent cookies per service (desktop User-Agent)
 * - Dedicated header with Back, Forward, Reload, and Exit
 */

const OTT_SERVICES = [
  { id: "hotstar", name: "JioHotstar", url: "https://www.hotstar.com/in/home", logo: "assets/services/ott_hotstar.png", color: "#3b82f6", desc: "Cricket, Movies & Specials" },
  { id: "netflix", name: "Netflix", url: "https://www.netflix.com/browse", logo: "assets/services/ott_netflix.png", color: "#e50914", desc: "Originals, Series & Blockbusters" },
  { id: "prime", name: "Prime Video", url: "https://www.primevideo.com", logo: "assets/services/ott_prime.png", color: "#00a8e1", desc: "Blockbusters & Amazon Originals" },
  { id: "sonyliv", name: "Sony LIV", url: "https://www.sonyliv.com", logo: "assets/services/ott_sonyliv.png", color: "#f59e0b", desc: "Live Sports & Sony Shows" },
  { id: "zee5", name: "ZEE5", url: "https://www.zee5.com", logo: "assets/services/ott_zee5.png", color: "#8b5cf6", desc: "Indian Series & Regional Hits" },
  { id: "crunchyroll", name: "Crunchyroll", url: "https://www.crunchyroll.com", logo: "assets/services/ott_crunchyroll.png", color: "#f47521", desc: "Anime & Manga Streaming" },
  { id: "mxplayer", name: "MX Player", url: "https://www.mxplayer.in", logo: "assets/services/ott_mxplayer.png", color: "#2563eb", desc: "Free Web Series & Movies" },
  { id: "appletv", name: "Apple TV+", url: "https://tv.apple.com", logo: "assets/services/ott_appletv.png", color: "#94a3b8", desc: "Apple Originals & 4K Cinema" },
  { id: "sunnxt", name: "Sun NXT", url: "https://www.sunnxt.com", logo: "assets/services/ott_sunnxt.png", color: "#dc2626", desc: "South Indian Hits & Live TV" },
  { id: "aha", name: "aha Video", url: "https://www.aha.video", logo: "assets/services/ott_aha.png", color: "#ff6700", desc: "100% Telugu & Tamil Cinema" },
  { id: "hoichoi", name: "hoichoi", url: "https://www.hoichoi.tv", logo: "assets/services/ott_hoichoi.png", color: "#ef4444", desc: "Bengali Movies & Web Series" },
  { id: "manorama", name: "ManoramaMAX", url: "https://www.manoramamax.com", logo: "assets/services/ott_manorama.png", color: "#6366f1", desc: "Malayalam Entertainment" },
  { id: "chaupal", name: "Chaupal", url: "https://chaupal.tv", logo: "assets/services/ott_chaupal.png", color: "#e11d48", desc: "Bhojpuri, Punjabi & Haryanvi" },
  { id: "stage", name: "STAGE OTT", url: "https://www.stage.in", logo: "assets/services/ott_stage.png", color: "#dc2626", desc: "Haryanvi & Rajasthani Cinema" },
  { id: "shemaroo", name: "ShemarooMe", url: "https://www.shemaroome.com", logo: "assets/services/ott_shemaroo.png", color: "#db2777", desc: "Bollywood Classics & Plays" },
  { id: "erosnow", name: "Eros Now", url: "https://erosnow.com", logo: "assets/services/ott_erosnow.png", color: "#0ea5e9", desc: "Hindi Movies & Music" },
  { id: "hungama", name: "Hungama Play", url: "https://www.hungama.com/movies/", logo: "assets/services/ott_hungama.png", color: "#f97316", desc: "Movies, Shows & Short Films" },
  { id: "epicon", name: "EPIC ON", url: "https://www.epicon.in", logo: "assets/services/ott_epicon.png", color: "#7c3aed", desc: "Indian History & Culture" },
  { id: "waves", name: "WAVES OTT", url: "https://waves.pb.gov.in", logo: "assets/services/ott_waves.png", color: "#6366f1", desc: "Prasar Bharati · Official DD OTT" },
  { id: "discovery", name: "discovery+", url: "https://www.discoveryplus.com", logo: "assets/services/ott_discovery.png", color: "#0284c7", desc: "Real Life, Nature & Science" },
  { id: "docubay", name: "DocuBay", url: "https://www.docubay.com", logo: "assets/services/ott_docubay.png", color: "#dc2626", desc: "Global Documentaries" },
  { id: "lionsgate", name: "Lionsgate Play", url: "https://www.lionsgateplay.com", logo: "assets/services/ott_lionsgate.png", color: "#fbbf24", desc: "Hollywood Blockbusters" },
  { id: "mubi", name: "MUBI", url: "https://mubi.com", logo: "assets/services/ott_mubi.png", color: "#3b82f6", desc: "World Cinema & Festivals" },
  { id: "viki", name: "Rakuten Viki", url: "https://www.viki.com", logo: "assets/services/ott_viki.png", color: "#0ea5e9", desc: "K-Dramas & Asian Cinema" },
  { id: "iqiyi", name: "iQIYI", url: "https://www.iq.com", logo: "assets/services/ott_iqiyi.png", color: "#22c55e", desc: "C-Drama & Asian Anime" }
];

const MUSIC_SERVICES = [
  { id: "saavn", name: "JioSaavn", url: "https://www.jiosaavn.com", logo: "assets/services/mus_saavn.png", color: "#2dd4bf", desc: "Bollywood & Regional Hits" },
  { id: "spotify", name: "Spotify Web", url: "https://open.spotify.com", logo: "assets/services/mus_spotify.png", color: "#1db954", desc: "Global Hits & Podcasts" },
  { id: "ytmusic", name: "YouTube Music", url: "https://music.youtube.com", logo: "assets/services/mus_ytmusic.png", color: "#ef4444", desc: "Official Tracks & Live Music" },
  { id: "gaana", name: "Gaana", url: "https://gaana.com", logo: "assets/services/mus_gaana.png", color: "#e11d48", desc: "Trending Hindi & Regional" },
  { id: "apple", name: "Apple Music", url: "https://music.apple.com", logo: "assets/services/mus_applemusic.png", color: "#fa243c", desc: "Lossless Audio & Spatial Music" },
  { id: "amazon", name: "Amazon Music", url: "https://music.amazon.in", logo: "assets/services/mus_amazonmusic.png", color: "#00a8e1", desc: "Prime Music & Podcasts" },
  { id: "saregama", name: "Saregama Carvaan", url: "https://www.saregama.com", logo: "assets/services/mus_saregama.png", color: "#f59e0b", desc: "Evergreen Golden Classics" },
  { id: "hungamamusic", name: "Hungama Music", url: "https://www.hungama.com/music", logo: "assets/services/mus_hungamamusic.png", color: "#f97316", desc: "Latest Hindi & Punjabi Hits" },
  { id: "soundcloud", name: "SoundCloud", url: "https://soundcloud.com", logo: "assets/services/mus_soundcloud.png", color: "#ff5500", desc: "Indie Artists & DJ Mixes" },
  { id: "audiomack", name: "Audiomack", url: "https://audiomack.com", logo: "assets/services/mus_audiomack.png", color: "#fbbf24", desc: "Free Mixtapes & Hip Hop" },
  { id: "kukufm", name: "Kuku FM", url: "https://kukufm.com", logo: "assets/services/mus_kukufm.png", color: "#fde047", desc: "Audiobooks & Stories in Hindi" },
  { id: "pocketfm", name: "Pocket FM", url: "https://pocketfm.com", logo: "assets/services/mus_pocketfm.png", color: "#f472b6", desc: "Audio Series & Thrillers" }
];

let activeWebserviceType = 'ott'; // 'ott' or 'music'

window.onEnterOtt = function(type) {
  activeWebserviceType = type;
  const titleEl = document.getElementById('web-hub-title');
  if (titleEl) {
    titleEl.textContent = type === 'ott' ? "S.OTT+ — 25 Official Streaming Apps" : "S.Music+ — 12 Official Music Apps";
  }
  renderWebServicesGrid();
};

function renderWebServicesGrid() {
  const grid = document.getElementById('web-services-grid');
  if (!grid) return;
  grid.innerHTML = '';

  const list = activeWebserviceType === 'ott' ? OTT_SERVICES : MUSIC_SERVICES;

  list.forEach(svc => {
    const card = document.createElement('div');
    card.className = 'web-service-card';
    card.style.setProperty('--service-accent', svc.color);
    card.innerHTML = `
      <div class="web-badge-tag">OFFICIAL</div>
      <div class="web-logo-wrap">
        <img src="${svc.logo}" class="web-service-img" alt="${svc.name}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"/>
        <div class="web-initials" style="display:none; background:${svc.color};">${svc.name.slice(0, 2).toUpperCase()}</div>
      </div>
      <div class="web-service-name">${svc.name}</div>
      <div class="web-service-desc">${svc.desc}</div>
    `;

    card.addEventListener('click', () => {
      window.openWebService(svc.name, svc.url, svc.id);
    });

    grid.appendChild(card);
  });
}

window.openWebService = function(title, url, id) {
  const browserView = document.getElementById('web-browser-container');
  const titleEl = document.getElementById('web-browser-title');

  if (titleEl) titleEl.textContent = `${title} (Official Service)`;
  if (browserView) {
    browserView.style.display = 'flex';
    browserView.classList.add('active');
  }

  // Remove existing webview to avoid DOMException on partition change
  const oldWebview = document.getElementById('web-service-webview');
  if (oldWebview) {
    try {
      oldWebview.src = 'about:blank';
      oldWebview.remove();
    } catch (e) {}
  }

  const newWebview = document.createElement('webview');
  newWebview.id = 'web-service-webview';
  newWebview.style.width = '100%';
  newWebview.style.height = '100%';
  newWebview.style.flex = '1';
  newWebview.style.border = 'none';
  newWebview.setAttribute('partition', `persist:service_${id || 'default'}`);
  newWebview.setAttribute('useragent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36');
  newWebview.setAttribute('allowpopups', 'true');
  newWebview.src = url;

  if (browserView) {
    browserView.appendChild(newWebview);
  }
};

window.closeWebBrowser = function() {
  const browserView = document.getElementById('web-browser-container');
  if (browserView) {
    browserView.style.display = 'none';
    browserView.classList.remove('active');
  }
  const webview = document.getElementById('web-service-webview');
  if (webview) {
    try {
      webview.src = 'about:blank';
      webview.remove();
    } catch (e) {}
  }
};

window.initWebServices = function() {
  const backBtn = document.getElementById('web-nav-back');
  const reloadBtn = document.getElementById('web-nav-reload');
  const closeBtn = document.getElementById('web-nav-close');
  const webview = document.getElementById('web-service-webview');

  if (backBtn && webview) {
    backBtn.addEventListener('click', () => {
      try {
        if (webview.canGoBack()) webview.goBack();
      } catch (e) {}
    });
  }

  if (reloadBtn && webview) {
    reloadBtn.addEventListener('click', () => {
      try {
        webview.reload();
      } catch (e) {}
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', window.closeWebBrowser);
  }
};
