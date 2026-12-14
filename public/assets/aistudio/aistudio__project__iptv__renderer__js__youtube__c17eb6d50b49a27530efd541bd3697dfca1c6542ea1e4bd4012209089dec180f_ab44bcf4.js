/**
 * S.TV+ YT TV Controller
 * - Clean YouTube desktop experience without nag banners or clutter
 * - Quality picker (Auto, 1080p, 2K, 4K) & Speed controls
 * - Search + Voice Search
 * - Switch to YT Music
 * - Endless recommended videos carousel
 */

const POPULAR_YT_VIDEOS = [
  { id: "jfKfPfyJRdk", title: "Lofi Hip Hop Radio — Beats to Relax/Study to", channel: "Lofi Girl", thumb: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg" },
  { id: "4xDzrJKXOOY", title: "Synthesize — 4K HDR 60FPS Nature & Wildlife", channel: "Nature Relaxation", thumb: "https://i.ytimg.com/vi/4xDzrJKXOOY/hqdefault.jpg" },
  { id: "kJQP7kiw5Fk", title: "Luis Fonsi — Despacito ft. Daddy Yankee", channel: "Luis Fonsi", thumb: "https://i.ytimg.com/vi/kJQP7kiw5Fk/hqdefault.jpg" },
  { id: "JGwWNGJdvx8", title: "Ed Sheeran — Shape of You (Official Music Video)", channel: "Ed Sheeran", thumb: "https://i.ytimg.com/vi/JGwWNGJdvx8/hqdefault.jpg" },
  { id: "9bZkp7q19f0", title: "PSY — GANGNAM STYLE (강남스타일) M/V", channel: "OfficialPsy", thumb: "https://i.ytimg.com/vi/9bZkp7q19f0/hqdefault.jpg" },
  { id: "OPf0YbXqDm0", title: "Mark Ronson — Uptown Funk ft. Bruno Mars", channel: "Mark Ronson", thumb: "https://i.ytimg.com/vi/OPf0YbXqDm0/hqdefault.jpg" },
  { id: "fJ9rUzIMcZQ", title: "Queen — Bohemian Rhapsody (Official Video Remastered)", channel: "Queen Official", thumb: "https://i.ytimg.com/vi/fJ9rUzIMcZQ/hqdefault.jpg" },
  { id: "CevxZvSJLk8", title: "Katy Perry — Roar (Official)", channel: "Katy Perry", thumb: "https://i.ytimg.com/vi/CevxZvSJLk8/hqdefault.jpg" }
];

let activeYtVideoId = "jfKfPfyJRdk";

window.onEnterYtTv = function() {
  renderYtRecommendations();
  loadYtVideo(activeYtVideoId);
};

function renderYtRecommendations() {
  const container = document.getElementById('yt-recommended-list');
  if (!container) return;
  container.innerHTML = '';

  POPULAR_YT_VIDEOS.forEach(v => {
    const card = document.createElement('div');
    card.className = `yt-card-item ${activeYtVideoId === v.id ? 'active' : ''}`;
    card.innerHTML = `
      <div class="yt-thumb-wrap">
        <img src="${v.thumb}" class="yt-thumb-img" onerror="this.src='https://images.unsplash.com/photo-1518770660439-4636190af475?w=300';"/>
        <div class="yt-play-badge">▶</div>
      </div>
      <div class="yt-card-info">
        <div class="yt-card-title">${v.title}</div>
        <div class="yt-card-channel">${v.channel}</div>
      </div>
    `;

    card.addEventListener('click', () => {
      loadYtVideo(v.id);
    });

    container.appendChild(card);
  });
}

function loadYtVideo(videoId) {
  activeYtVideoId = videoId;
  const webview = document.getElementById('yt-webview');

  const cleanUrl = `https://www.youtube.com/embed/${videoId}?autoplay=1&modestbranding=1&rel=0`;

  if (webview) {
    webview.src = cleanUrl;
  }

  renderYtRecommendations();
}

window.searchYouTube = function() {
  const input = document.getElementById('yt-search-input');
  const query = (input && input.value.trim()) || "";
  if (!query) return;

  const webview = document.getElementById('yt-webview');
  if (webview) {
    webview.src = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  }
};

window.switchToYtMusic = function() {
  window.openWebService('YouTube Music', 'https://music.youtube.com');
};

window.initYouTubePlayer = function() {
  const searchBtn = document.getElementById('yt-search-btn');
  const searchInput = document.getElementById('yt-search-input');
  const switchMusicBtn = document.getElementById('yt-switch-music-btn');

  if (searchBtn) searchBtn.addEventListener('click', window.searchYouTube);
  if (searchInput) {
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') window.searchYouTube();
    });
  }
  if (switchMusicBtn) switchMusicBtn.addEventListener('click', window.switchToYtMusic);
};
