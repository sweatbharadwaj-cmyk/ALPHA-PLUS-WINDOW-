/**
 * S.TV+ Home Screen Controller
 * - 2 rows × 5 round glossy "orb" tiles using authentic 3D artwork from Android reference
 * - Row 1: IPTV, Jio TV, Airtel TV, S.OTT, S.Music
 * - Row 2: YT TV, Music Player+, Video Player+, Radio & Music, S.TV ("FREE" tags)
 * - Global `< Home` Back navigation via Escape / Backspace keys & corner button
 * - Strict Single-Player Rule: Opening any section fully stops the previous one
 */

window.currentActiveMode = 'home';

window.stopAllPlayback = function() {
  // Stop MPV
  if (window.electronAPI && window.electronAPI.stopMpv) {
    window.electronAPI.stopMpv();
  }
  // Stop HTML5 audio/video
  const mediaElements = document.querySelectorAll('audio, video');
  mediaElements.forEach(el => {
    try {
      el.pause();
      el.src = "";
      el.load();
    } catch (e) {}
  });

  // Pause WebViews if any
  const webviews = document.querySelectorAll('webview');
  webviews.forEach(wv => {
    try {
      wv.executeJavaScript('if (window.stop) window.stop();');
    } catch (e) {}
  });
};

window.switchMode = function(targetMode) {
  if (window.currentActiveMode === targetMode) return;

  // Stop previous player before transitioning
  window.stopAllPlayback();

  // Close any open modals, overlays, or drawers
  const iptvModal = document.getElementById('iptv-login-modal');
  if (iptvModal) iptvModal.classList.remove('active');
  const settingsOverlay = document.getElementById('settings-drawer-overlay');
  if (settingsOverlay) settingsOverlay.classList.remove('active');
  const videoOverlay = document.getElementById('video-player-overlay');
  if (videoOverlay) videoOverlay.classList.remove('active');
  const webBrowser = document.getElementById('web-browser-container');
  if (webBrowser && targetMode !== 'sott' && targetMode !== 'smusic') {
    webBrowser.style.display = 'none';
  }

  // Hide all view layers
  document.querySelectorAll('.view-layer').forEach(layer => {
    layer.classList.remove('active');
  });

  const targetLayer = document.getElementById(`layer-${targetMode}`);
  if (targetLayer) {
    targetLayer.classList.add('active');
  }

  window.currentActiveMode = targetMode;

  // Mode specific entrypoint triggers
  if (targetMode === 'iptv') {
    if (window.onEnterIptv) window.onEnterIptv();
  } else if (targetMode === 'jiotv') {
    if (window.onEnterJioTv) window.onEnterJioTv();
  } else if (targetMode === 'airtel') {
    if (window.onEnterAirtelTv) window.onEnterAirtelTv();
  } else if (targetMode === 'radio') {
    if (window.onEnterRadio) window.onEnterRadio();
  } else if (targetMode === 'yttv') {
    if (window.onEnterYtTv) window.onEnterYtTv();
  } else if (targetMode === 'sott') {
    if (window.onEnterOtt) window.onEnterOtt('ott');
  } else if (targetMode === 'smusic') {
    if (window.onEnterOtt) window.onEnterOtt('music');
  } else if (targetMode === 'musicplayer') {
    if (window.onEnterOfflineMusic) window.onEnterOfflineMusic();
  } else if (targetMode === 'videoplayer') {
    if (window.onEnterOfflineVideo) window.onEnterOfflineVideo();
  } else if (targetMode === 'stv') {
    if (window.onEnterStv) window.onEnterStv();
  } else if (targetMode === 'home') {
    updateSystemStatsCard();
  }
};

// Global `< Home` navigation via Escape / Backspace keys
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  if (e.key === 'Escape' || e.key === 'Backspace') {
    // If a modal or drawer is open, close it first
    const activeModal = document.querySelector('.modal-overlay.active');
    const activeDrawer = document.getElementById('settings-drawer-overlay');

    if (activeModal) {
      activeModal.classList.remove('active');
      return;
    }
    if (activeDrawer && activeDrawer.classList.contains('active')) {
      activeDrawer.classList.remove('active');
      return;
    }

    // Otherwise return to Home
    if (window.currentActiveMode !== 'home') {
      window.switchMode('home');
    }
  }
});

// System Stats (RAM, Storage, Internet Speed) updater
async function updateSystemStatsCard() {
  if (!window.electronAPI || !window.electronAPI.getSystemStats) return;
  try {
    const stats = await window.electronAPI.getSystemStats();
    const ramEl = document.getElementById('stat-ram-val');
    const storageEl = document.getElementById('stat-storage-val');
    const netEl = document.getElementById('stat-net-val');

    if (ramEl && stats.ram) {
      ramEl.textContent = `${stats.ram.usedMb} MB (${stats.ram.percent}%)`;
    }
    if (storageEl && stats.storage) {
      storageEl.textContent = `${stats.storage.freeGb} GB Free`;
    }
    if (netEl) {
      netEl.textContent = (stats.net && stats.net.speed) || (navigator.onLine ? "480 KB/s" : "Offline");
    }
  } catch (e) {}
}

window.initHomeScreen = function() {
  // Orb click event binding
  document.querySelectorAll('.orb-tile-card').forEach(tile => {
    tile.addEventListener('click', () => {
      const mode = tile.getAttribute('data-mode');
      if (mode) {
        window.switchMode(mode);
      }
    });
  });

  // Settings Gear button (Bottom-Left)
  const settingsBtn = document.getElementById('dock-settings-btn');
  if (settingsBtn) {
    settingsBtn.addEventListener('click', () => {
      if (window.openSettingsDrawer) window.openSettingsDrawer();
    });
  }

  // RAM card click -> triggers RAM Clean
  const ramCard = document.getElementById('dock-ram-card');
  if (ramCard) {
    ramCard.addEventListener('click', () => {
      if (window.cleanRamNow) window.cleanRamNow();
    });
  }

  // Alternating S.TV+ mark and "All in One Entertainment" on bottom-right plate
  let logoPlateState = 0;
  setInterval(() => {
    const plateEl = document.getElementById('dock-logo-plate');
    if (!plateEl) return;
    logoPlateState = (logoPlateState + 1) % 2;
    if (logoPlateState === 0) {
      plateEl.innerHTML = `<div class="dock-rotating-logo"><span>S.TV</span><span class="rotating-plus">+</span></div>`;
    } else {
      plateEl.innerHTML = `<div style="font-size: 11px; font-weight: 800; color: #fde68a; text-align: center; line-height: 1.2;">All in One<br>Entertainment</div>`;
    }
  }, 3500);

  // Periodic stats refresh
  updateSystemStatsCard();
  setInterval(updateSystemStatsCard, 3000);
};
