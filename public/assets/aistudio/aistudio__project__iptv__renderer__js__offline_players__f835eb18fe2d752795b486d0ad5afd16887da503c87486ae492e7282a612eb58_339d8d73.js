/**
 * S.TV+ Offline Media Players:
 * - Music Player+: Scans folders, spinning album art disc, animated EQ bars, shuffle, repeat, ±10s, speed
 * - Video Player+: Folders first, MX-style mouse/keyboard gestures (wheel volume, double-click ±10s, aspect ratio, lock, hardware decode)
 */

// Music Player+ State
let musicTracks = [];
let currentTrackIndex = -1;
let isMusicShuffle = false;
let isMusicRepeat = false;
const musicAudio = new Audio();

// Video Player+ State
let videoFolders = [];
let videoFiles = [];
let currentVideoFolder = null;
let activeVideo = null;
let isControlsLocked = false;

// ------------------------------------------------------------------ MUSIC PLAYER+
window.onEnterOfflineMusic = async function() {
  const config = await window.electronAPI.loadConfig();
  if (config && config.musicFolders && config.musicFolders.length > 0) {
    loadMusicFromFolders(config.musicFolders);
  } else {
    // Default to Windows standard Music folder
    const defaultMusic = "C:\\Users\\shwet\\Music";
    loadMusicFromFolders([defaultMusic]);
  }
};

async function loadMusicFromFolders(folders) {
  const all = [];
  for (const f of folders) {
    try {
      const items = await window.electronAPI.scanMediaFolder(f, 'music');
      all.push(...items);
    } catch (e) {}
  }
  musicTracks = all;
  renderMusicPlaylist();
}

window.addMusicFolder = async function() {
  const folder = await window.electronAPI.selectFolder();
  if (folder) {
    const config = await window.electronAPI.loadConfig();
    config.musicFolders = config.musicFolders || [];
    if (!config.musicFolders.includes(folder)) {
      config.musicFolders.push(folder);
      await window.electronAPI.saveConfig(config);
    }
    loadMusicFromFolders(config.musicFolders);
  }
};

function renderMusicPlaylist() {
  const listEl = document.getElementById('music-playlist-items');
  if (!listEl) return;
  listEl.innerHTML = '';

  if (musicTracks.length === 0) {
    listEl.innerHTML = `<div class="media-empty-state">No music found. Click "Add Folder" to scan your songs.</div>`;
    return;
  }

  musicTracks.forEach((track, idx) => {
    const row = document.createElement('div');
    row.className = `media-track-row ${currentTrackIndex === idx ? 'playing' : ''}`;
    row.innerHTML = `
      <div class="track-num">${idx + 1}</div>
      <div class="track-info">
        <div class="track-title">${track.name}</div>
        <div class="track-meta">${track.folder} • ${track.type}</div>
      </div>
      <div class="track-play-icon">${currentTrackIndex === idx && !musicAudio.paused ? '⏸' : '▶'}</div>
    `;
    row.addEventListener('click', () => {
      playMusicTrack(idx);
    });
    listEl.appendChild(row);
  });
}

function playMusicTrack(idx) {
  if (idx < 0 || idx >= musicTracks.length) return;
  currentTrackIndex = idx;
  const track = musicTracks[idx];

  const titleEl = document.getElementById('music-now-title');
  const artistEl = document.getElementById('music-now-folder');
  const discEl = document.getElementById('music-vinyl-disc');
  const playBtn = document.getElementById('music-play-btn');

  if (titleEl) titleEl.textContent = track.name;
  if (artistEl) artistEl.textContent = track.folder;

  // Start spinning disc
  if (discEl) discEl.classList.add('spinning');
  if (playBtn) playBtn.textContent = '⏸';

  musicAudio.src = `/file?p=${encodeURIComponent(track.path)}`;
  musicAudio.play().catch(e => console.warn('Music play error:', e.message));

  renderMusicPlaylist();
}

window.toggleMusicPlay = function() {
  const discEl = document.getElementById('music-vinyl-disc');
  const playBtn = document.getElementById('music-play-btn');

  if (musicAudio.paused) {
    if (currentTrackIndex === -1 && musicTracks.length > 0) {
      playMusicTrack(0);
    } else {
      musicAudio.play();
      if (discEl) discEl.classList.add('spinning');
      if (playBtn) playBtn.textContent = '⏸';
    }
  } else {
    musicAudio.pause();
    if (discEl) discEl.classList.remove('spinning');
    if (playBtn) playBtn.textContent = '▶';
  }
  renderMusicPlaylist();
};

window.musicSeekDelta = function(seconds) {
  if (musicAudio.duration) {
    musicAudio.currentTime = Math.max(0, Math.min(musicAudio.duration, musicAudio.currentTime + seconds));
  }
};

window.musicNextTrack = function() {
  if (musicTracks.length === 0) return;
  if (isMusicShuffle) {
    const nextIdx = Math.floor(Math.random() * musicTracks.length);
    playMusicTrack(nextIdx);
  } else {
    const nextIdx = (currentTrackIndex + 1) % musicTracks.length;
    playMusicTrack(nextIdx);
  }
};

window.musicPrevTrack = function() {
  if (musicTracks.length === 0) return;
  const prevIdx = (currentTrackIndex - 1 + musicTracks.length) % musicTracks.length;
  playMusicTrack(prevIdx);
};

musicAudio.addEventListener('ended', () => {
  if (isMusicRepeat) {
    musicAudio.currentTime = 0;
    musicAudio.play();
  } else {
    window.musicNextTrack();
  }
});

// Update music progress & EQ
musicAudio.addEventListener('timeupdate', () => {
  const seekSlider = document.getElementById('music-seek-bar');
  const curTimeEl = document.getElementById('music-cur-time');
  const durTimeEl = document.getElementById('music-dur-time');

  if (seekSlider && musicAudio.duration) {
    seekSlider.value = (musicAudio.currentTime / musicAudio.duration) * 100;
  }
  if (curTimeEl) curTimeEl.textContent = formatTime(musicAudio.currentTime);
  if (durTimeEl && musicAudio.duration) durTimeEl.textContent = formatTime(musicAudio.duration);
});

function formatTime(sec) {
  if (isNaN(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}


// ------------------------------------------------------------------ VIDEO PLAYER+
window.onEnterOfflineVideo = async function() {
  const config = await window.electronAPI.loadConfig();
  if (config && config.videoFolders && config.videoFolders.length > 0) {
    loadVideoFolders(config.videoFolders);
  } else {
    const defaultVideos = "C:\\Users\\shwet\\Videos";
    loadVideoFolders([defaultVideos]);
  }
};

async function loadVideoFolders(folders) {
  const all = [];
  for (const f of folders) {
    try {
      const items = await window.electronAPI.scanMediaFolder(f, 'video');
      all.push(...items);
    } catch (e) {}
  }
  videoFiles = all;
  renderVideoFoldersList();
}

window.addVideoFolder = async function() {
  const folder = await window.electronAPI.selectFolder();
  if (folder) {
    const config = await window.electronAPI.loadConfig();
    config.videoFolders = config.videoFolders || [];
    if (!config.videoFolders.includes(folder)) {
      config.videoFolders.push(folder);
      await window.electronAPI.saveConfig(config);
    }
    loadVideoFolders(config.videoFolders);
  }
};

function renderVideoFoldersList() {
  const folderGrid = document.getElementById('video-folders-grid');
  const fileGrid = document.getElementById('video-files-grid');
  if (!folderGrid || !fileGrid) return;

  fileGrid.style.display = 'none';
  folderGrid.style.display = 'grid';
  folderGrid.innerHTML = '';

  // Group by folder
  const groups = {};
  videoFiles.forEach(v => {
    groups[v.folder] = groups[v.folder] || [];
    groups[v.folder].push(v);
  });

  const folderNames = Object.keys(groups);
  if (folderNames.length === 0) {
    folderGrid.innerHTML = `<div class="media-empty-state">No videos found. Click "Add Folder" to scan your videos.</div>`;
    return;
  }

  folderNames.forEach(fName => {
    const count = groups[fName].length;
    const card = document.createElement('div');
    card.className = 'video-folder-card';
    card.innerHTML = `
      <div class="video-folder-icon">📁</div>
      <div class="video-folder-name">${fName}</div>
      <div class="video-folder-count">${count} Videos</div>
    `;
    card.addEventListener('click', () => {
      openVideoFolder(fName, groups[fName]);
    });
    folderGrid.appendChild(card);
  });
}

function openVideoFolder(folderName, files) {
  currentVideoFolder = folderName;
  const folderGrid = document.getElementById('video-folders-grid');
  const fileGrid = document.getElementById('video-files-grid');
  const folderTitle = document.getElementById('video-current-folder-title');

  if (folderTitle) folderTitle.textContent = `📁 ${folderName}`;
  if (folderGrid) folderGrid.style.display = 'none';
  if (fileGrid) {
    fileGrid.style.display = 'grid';
    fileGrid.innerHTML = '';

    files.forEach(file => {
      const card = document.createElement('div');
      card.className = 'video-file-card';
      card.innerHTML = `
        <div class="video-file-thumb">🎬</div>
        <div class="video-file-title">${file.name}</div>
        <div class="video-file-type">${file.type} • ${(file.sizeBytes / (1024 * 1024)).toFixed(1)} MB</div>
      `;
      card.addEventListener('click', () => {
        playVideoFile(file);
      });
      fileGrid.appendChild(card);
    });
  }
}

window.backToVideoFolders = function() {
  const folderGrid = document.getElementById('video-folders-grid');
  const fileGrid = document.getElementById('video-files-grid');
  if (folderGrid) folderGrid.style.display = 'grid';
  if (fileGrid) fileGrid.style.display = 'none';
};

function playVideoFile(file) {
  activeVideo = file;
  const playerOverlay = document.getElementById('video-player-overlay');
  const videoEl = document.getElementById('video-player-element');
  const titleEl = document.getElementById('video-playing-title');

  if (titleEl) titleEl.textContent = file.name;
  if (playerOverlay) playerOverlay.classList.add('active');

  const fileUrl = `/file?p=${encodeURIComponent(file.path)}`;

  // Embedded MPV hardware decoding trigger
  if (window.electronAPI && window.electronAPI.playMpv) {
    window.electronAPI.playMpv(fileUrl, { title: file.name });
  }

  if (videoEl) {
    videoEl.src = fileUrl;
    videoEl.play().catch(e => console.warn('Video element note:', e.message));
  }
}

window.closeVideoPlayer = function() {
  const playerOverlay = document.getElementById('video-player-overlay');
  const videoEl = document.getElementById('video-player-element');
  if (playerOverlay) playerOverlay.classList.remove('active');
  if (videoEl) {
    videoEl.pause();
    videoEl.src = '';
  }
  if (window.electronAPI && window.electronAPI.stopMpv) {
    window.electronAPI.stopMpv();
  }
};

// MX-Style Mouse & Keyboard Gestures
window.initVideoGestures = function() {
  const videoEl = document.getElementById('video-player-element');
  const playerOverlay = document.getElementById('video-player-overlay');
  if (!videoEl || !playerOverlay) return;

  // Double click seek: Left half = -10s, Right half = +10s
  playerOverlay.addEventListener('dblclick', (e) => {
    if (isControlsLocked) return;
    const rect = playerOverlay.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX < rect.width / 2) {
      videoEl.currentTime = Math.max(0, videoEl.currentTime - 10);
      showGestureFeedback("⏪ -10s");
    } else {
      videoEl.currentTime = Math.min(videoEl.duration, videoEl.currentTime + 10);
      showGestureFeedback("⏩ +10s");
    }
  });

  // Mouse wheel volume control
  playerOverlay.addEventListener('wheel', (e) => {
    if (isControlsLocked) return;
    e.preventDefault();
    if (e.deltaY < 0) {
      videoEl.volume = Math.min(1, videoEl.volume + 0.05);
      showGestureFeedback(`🔊 Volume ${Math.round(videoEl.volume * 100)}%`);
    } else {
      videoEl.volume = Math.max(0, videoEl.volume - 0.05);
      showGestureFeedback(`🔉 Volume ${Math.round(videoEl.volume * 100)}%`);
    }
  });

  // Keyboard hotkeys
  window.addEventListener('keydown', (e) => {
    if (!playerOverlay.classList.contains('active') || isControlsLocked) return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (videoEl.paused) videoEl.play();
      else videoEl.pause();
    } else if (e.code === 'ArrowLeft') {
      videoEl.currentTime = Math.max(0, videoEl.currentTime - 5);
      showGestureFeedback("⏪ -5s");
    } else if (e.code === 'ArrowRight') {
      videoEl.currentTime = Math.min(videoEl.duration, videoEl.currentTime + 5);
      showGestureFeedback("⏩ +5s");
    } else if (e.code === 'ArrowUp') {
      videoEl.volume = Math.min(1, videoEl.volume + 0.05);
      showGestureFeedback(`🔊 Volume ${Math.round(videoEl.volume * 100)}%`);
    } else if (e.code === 'ArrowDown') {
      videoEl.volume = Math.max(0, videoEl.volume - 0.05);
      showGestureFeedback(`🔉 Volume ${Math.round(videoEl.volume * 100)}%`);
    } else if (e.code === 'Escape') {
      window.closeVideoPlayer();
    }
  });

  // Lock Button
  const lockBtn = document.getElementById('video-lock-btn');
  if (lockBtn) {
    lockBtn.addEventListener('click', () => {
      isControlsLocked = !isControlsLocked;
      lockBtn.textContent = isControlsLocked ? '🔒 Locked' : '🔓 Lock';
      const controls = document.getElementById('video-controls-bar');
      if (controls) controls.style.opacity = isControlsLocked ? '0.3' : '1';
    });
  }

  // Aspect ratio switch
  const aspectBtn = document.getElementById('video-aspect-btn');
  const aspectRatios = ['contain', 'cover', 'fill'];
  let aspectIdx = 0;
  if (aspectBtn) {
    aspectBtn.addEventListener('click', () => {
      aspectIdx = (aspectIdx + 1) % aspectRatios.length;
      videoEl.style.objectFit = aspectRatios[aspectIdx];
      aspectBtn.textContent = `Ratio: ${aspectRatios[aspectIdx].toUpperCase()}`;
    });
  }
};

function showGestureFeedback(text) {
  const el = document.getElementById('video-gesture-osd');
  if (!el) return;
  el.textContent = text;
  el.style.opacity = '1';
  clearTimeout(el.fadeTimer);
  el.fadeTimer = setTimeout(() => {
    el.style.opacity = '0';
  }, 900);
}
