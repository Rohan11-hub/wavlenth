const emptyState = document.getElementById('emptyState');
const playerState = document.getElementById('playerState');
const iframeContainer = document.getElementById('iframeContainer');
const plName = document.getElementById('plName');

// Initial load
chrome.storage.local.get(['wavelengthState'], (result) => {
  if (result.wavelengthState) {
    updatePlayer(result.wavelengthState);
  }
});

// Listen for updates from the content script
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.wavelengthState) {
    updatePlayer(changes.wavelengthState.newValue);
  }
});

function updatePlayer(state) {
  if (!state || state.isPlaceholder) {
    emptyState.style.display = 'block';
    playerState.style.display = 'none';
    if (state && state.isPlaceholder) {
       emptyState.innerHTML = `<div class="empty-icon">⚠️</div><p>This playlist uses placeholder data. Add a real Spotify ID to play.</p>`;
    }
    return;
  }

  emptyState.style.display = 'none';
  playerState.style.display = 'flex';
  plName.textContent = state.playlistName || 'Wavelength Music';

  // Check if we are embedding a playlist or a trackset
  let embedUrl = '';
  if (state.spotifyPlaylistId) {
    // Native Spotify playlist
    embedUrl = `https://open.spotify.com/embed/playlist/${state.spotifyPlaylistId}?utm_source=generator&theme=0`;
  } else if (state.allTrackIds) {
    // Comma-separated trackset - allows full auto-advance throughout the web
    embedUrl = `https://open.spotify.com/embed/trackset/${encodeURIComponent(state.playlistName)}/${state.allTrackIds}?utm_source=generator&theme=0`;
  } else {
    // Fallback to track if no list is provided at all
    const embedType = state.type === 'playlist' ? 'playlist' : 'track';
    embedUrl = `https://open.spotify.com/embed/${embedType}/${state.trackId}?utm_source=generator&theme=0`;
  }

  // Only update iframe if the URL changed to prevent reloading the same music
  const currentIframe = iframeContainer.querySelector('iframe');
  if (!currentIframe || currentIframe.src !== embedUrl) {
    iframeContainer.innerHTML = `<iframe 
      src="${embedUrl}" 
      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" 
      loading="lazy">
    </iframe>`;
  }
}
