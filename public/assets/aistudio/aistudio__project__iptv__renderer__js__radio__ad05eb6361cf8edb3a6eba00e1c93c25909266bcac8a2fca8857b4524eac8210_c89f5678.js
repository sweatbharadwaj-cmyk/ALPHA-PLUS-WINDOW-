/**
 * S.TV+ Radio & Music Player
 * - 769 authentic live radio stations & 873 live music channels from ClaudeData.java
 * - Live animated audio waves pulsing around the station logo
 * - Coloured initials tile when station has no logo
 * - Search + Web Speech API Voice Search
 * - Bottom station strip + Genre tabs (Saregama Carvaan, Bhakti, Ghazals, 90s, Retro, FM)
 */

let activeRadioStation = null;
let currentRadioTab = 'all'; // 'all', 'carvaan', 'bhakti', 'retro', 'fm', 'music'
let filteredStations = [];
let radioRenderCount = 200;
let audioContext = null;
let analyser = null;
let dataArray = null;

const audioPlayer = new Audio();
audioPlayer.preload = 'none';

window.onEnterRadio = function() {
  radioRenderCount = 200;
  renderRadioGenres();
  filterRadioStations();
  initAudioWaves();
};

function renderRadioGenres() {
  const genres = [
    { id: 'all', name: 'All Stations (769+)' },
    { id: 'carvaan', name: 'Saregama Carvaan' },
    { id: 'bhakti', name: 'Bhakti & Aarti' },
    { id: 'retro', name: '60s-90s Retro' },
    { id: 'fm', name: 'Live FM Radio' },
    { id: 'ghazal', name: 'Ghazals & Sufi' },
    { id: 'music', name: 'Music Stations (873+)' }
  ];

  const strip = document.getElementById('radio-genre-strip');
  if (!strip) return;
  strip.innerHTML = '';

  genres.forEach(g => {
    const btn = document.createElement('button');
    btn.className = `radio-genre-pill ${currentRadioTab === g.id ? 'active' : ''}`;
    btn.textContent = g.name;
    btn.addEventListener('click', () => {
      currentRadioTab = g.id;
      radioRenderCount = 200;
      document.querySelectorAll('.radio-genre-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filterRadioStations();
    });
    strip.appendChild(btn);
  });
}

function filterRadioStations() {
  const searchInput = document.getElementById('radio-search-input');
  const query = (searchInput && searchInput.value.toLowerCase().trim()) || '';

  const radioList = (window.STATIONS_DATA && window.STATIONS_DATA.radio) || [];
  const musicList = (window.STATIONS_DATA && window.STATIONS_DATA.music) || [];

  let source = currentRadioTab === 'music' ? musicList : radioList;

  filteredStations = source.filter(st => {
    const name = (st.name || '').toLowerCase();
    const genre = (st.genre || '').toLowerCase();
    const lang = (st.lang || '').toLowerCase();

    if (query && !name.includes(query) && !genre.includes(query) && !lang.includes(query)) {
      return false;
    }

    if (currentRadioTab === 'carvaan') return genre.includes('carvaan') || name.includes('saregama');
    if (currentRadioTab === 'bhakti') return genre.includes('bhakti') || name.includes('bhakti') || name.includes('aarti') || name.includes('chalisa');
    if (currentRadioTab === 'retro') return genre.includes('retro') || genre.includes('classics') || name.includes('retro') || name.includes('90s');
    if (currentRadioTab === 'fm') return genre.includes('fm') || name.includes('mirchi') || name.includes('fm') || name.includes('city') || name.includes('fever');
    if (currentRadioTab === 'ghazal') return genre.includes('ghazal') || name.includes('ghazal') || name.includes('jagjit') || name.includes('nusrat');

    return true;
  });

  renderRadioGrid();
}

function renderRadioGrid() {
  const grid = document.getElementById('radio-stations-grid');
  if (!grid) return;
  grid.innerHTML = '';

  const displayList = filteredStations.slice(0, radioRenderCount);

  displayList.forEach(st => {
    const card = document.createElement('div');
    card.className = `radio-station-card ${activeRadioStation && activeRadioStation.name === st.name ? 'active' : ''}`;

    const initials = (st.name || 'RD').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

    card.innerHTML = `
      <div class="radio-card-logo-wrap">
        ${st.logo ? `<img src="${st.logo}" class="radio-card-logo" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"/>` : ''}
        <div class="radio-card-initials" style="${st.logo ? 'display:none;' : ''}">${initials}</div>
      </div>
      <div class="radio-card-name">${st.name}</div>
      <div class="radio-card-genre">${st.genre || st.lang}</div>
    `;

    card.addEventListener('click', () => {
      playRadioStation(st);
    });

    grid.appendChild(card);
  });

  if (filteredStations.length > radioRenderCount) {
    const moreBtn = document.createElement('div');
    moreBtn.className = 'radio-load-more-btn';
    moreBtn.style.cssText = 'grid-column: 1 / -1; text-align: center; padding: 14px; margin: 16px 0; background: linear-gradient(135deg, rgba(245,158,11,0.25), rgba(217,119,6,0.15)); border: 1px solid rgba(245,158,11,0.4); border-radius: 14px; cursor: pointer; font-weight: 800; color: #fde68a; font-size: 13px;';
    moreBtn.textContent = `Showing ${radioRenderCount} of ${filteredStations.length} stations • Click to Load Next 200 Stations...`;
    moreBtn.addEventListener('click', () => {
      radioRenderCount += 200;
      renderRadioGrid();
    });
    grid.appendChild(moreBtn);
  }
}

function playRadioStation(st) {
  activeRadioStation = st;

  const nowName = document.getElementById('radio-now-title');
  const nowGenre = document.getElementById('radio-now-genre');
  const nowLogo = document.getElementById('radio-now-logo');
  const nowInitials = document.getElementById('radio-now-initials');

  if (nowName) nowName.textContent = st.name;
  if (nowGenre) nowGenre.textContent = `${st.lang} • ${st.genre || 'Live Stream'}`;

  const initials = (st.name || 'RD').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  if (nowInitials) nowInitials.textContent = initials;

  if (nowLogo) {
    if (st.logo) {
      nowLogo.src = st.logo;
      nowLogo.style.display = 'block';
      if (nowInitials) nowInitials.style.display = 'none';
    } else {
      nowLogo.style.display = 'none';
      if (nowInitials) nowInitials.style.display = 'flex';
    }
  }

  // Play audio
  try {
    audioPlayer.pause();
    if (st.stream && st.stream.includes('.m3u8')) {
      if (window.electronAPI && window.electronAPI.playMpv) {
        window.electronAPI.playMpv(st.stream, { title: `Radio - ${st.name}` });
      }
    } else {
      audioPlayer.src = st.stream;
      audioPlayer.play().catch(e => {
        console.warn('Radio HTML5 fallback to MPV:', e.message);
        if (window.electronAPI && window.electronAPI.playMpv) {
          window.electronAPI.playMpv(st.stream, { title: `Radio - ${st.name}` });
        }
      });
    }
  } catch (e) {
    if (window.electronAPI && window.electronAPI.playMpv) {
      window.electronAPI.playMpv(st.stream, { title: `Radio - ${st.name}` });
    }
  }

  // Re-render grid selection indicator
  renderRadioGrid();
}

// Live Audio Waves pulsed around logo
function initAudioWaves() {
  const canvas = document.getElementById('radio-waves-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = 160;
  canvas.width = size * window.devicePixelRatio;
  canvas.height = size * window.devicePixelRatio;
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

  let waveOffset = 0;

  function renderWaves() {
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    const r = 58;

    const isPlaying = !audioPlayer.paused;
    waveOffset += isPlaying ? 0.08 : 0.02;

    ctx.save();
    // 3 Concentric pulsing rings
    for (let ring = 1; ring <= 3; ring++) {
      const pulse = isPlaying ? Math.sin(waveOffset * 1.5 + ring) * 5 : 0;
      const currentR = r + ring * 12 + pulse;
      const alpha = isPlaying ? Math.max(0.1, 0.45 - ring * 0.12) : 0.08;

      ctx.beginPath();
      ctx.arc(cx, cy, currentR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(16, 185, 129, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();

    requestAnimationFrame(renderWaves);
  }

  renderWaves();
}

// Voice Search using Web Speech API
window.startRadioVoiceSearch = function() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert("Speech recognition is not supported in this browser environment. Use the search box.");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = 'hi-IN'; // Supports Hindi / English
  recognition.continuous = false;
  recognition.interimResults = false;

  const voiceBtn = document.getElementById('radio-voice-btn');
  if (voiceBtn) voiceBtn.classList.add('listening');

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    const searchInput = document.getElementById('radio-search-input');
    if (searchInput) {
      searchInput.value = transcript;
      filterRadioStations();
    }
    if (voiceBtn) voiceBtn.classList.remove('listening');
  };

  recognition.onerror = () => {
    if (voiceBtn) voiceBtn.classList.remove('listening');
  };

  recognition.onend = () => {
    if (voiceBtn) voiceBtn.classList.remove('listening');
  };

  recognition.start();
};

window.initRadioPlayer = function() {
  const searchInput = document.getElementById('radio-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      filterRadioStations();
    });
  }

  const voiceBtn = document.getElementById('radio-voice-btn');
  if (voiceBtn) {
    voiceBtn.addEventListener('click', () => {
      window.startRadioVoiceSearch();
    });
  }

  // Play / Pause toggle
  const playPauseBtn = document.getElementById('radio-play-pause-btn');
  if (playPauseBtn) {
    playPauseBtn.addEventListener('click', () => {
      if (audioPlayer.paused) {
        audioPlayer.play();
        playPauseBtn.textContent = '⏸';
      } else {
        audioPlayer.pause();
        playPauseBtn.textContent = '▶';
      }
    });
  }
};
