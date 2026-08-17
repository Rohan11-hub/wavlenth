/* ============================================
   WAVELENGTH — PLAYLIST.JS
   Playlist detail page: loads JSON, renders
   track list per duration tier, drives
   Spotify embed, updates mini-player state.
============================================ */

redirectIfLoggedOut();

const params     = new URLSearchParams(window.location.search);
const playlistId = params.get('id') || '';
let   playlistData = null;
let   currentTier  = '25';
let   currentTrackIndex = -1;

/* ── Load playlist JSON ──────────────────────────────────── */
async function loadPlaylist() {
  try {
    const res  = await fetch(`data/playlists/${playlistId}.json`);
    if (!res.ok) throw new Error('Not found');
    playlistData = await res.json();
    renderHeader();
    renderTracks();
  } catch (err) {
    console.error('[Playlist] Failed to load:', err);
    document.getElementById('playlistTitle').textContent = 'Playlist not found';
    document.getElementById('trackList').innerHTML =
      '<li class="playlist-track-loading">Could not load this playlist. Please check the JSON file.</li>';
  }
}

/* ── Render header ───────────────────────────────────────── */
function renderHeader() {
  if (!playlistData) return;
  document.title = `${playlistData.name} — Wavelength`;
  document.getElementById('playlistTitle').textContent  = playlistData.name;
  document.getElementById('playlistDesc').textContent   = playlistData.desc;
}

/* ── Get tracks for current tier ────────────────────────── */
function getTracksForTier() {
  if (!playlistData) return [];
  const indices = playlistData.tiers?.[currentTier] || [];
  return indices.map(i => playlistData.tracks[i]).filter(Boolean);
}

/* ── Render track list ───────────────────────────────────── */
function renderTracks() {
  const list     = document.getElementById('trackList');
  const heading  = document.getElementById('tracksHeading');
  const countEl  = document.getElementById('trackCount');
  if (!list || !playlistData) return;

  const tracks   = getTracksForTier();
  const tierLabel = currentTier === '60' ? '1 hour' : `${currentTier} min`;
  heading.textContent  = `Tracks — ${tierLabel}`;
  countEl.textContent  = `${tracks.length} tracks`;

  list.innerHTML = tracks.map((t, i) => {
    const isPlaceholder = t.id.startsWith('SPOTIFY_TRACK_ID_');
    const activeClass   = i === currentTrackIndex ? 'active' : '';
    return `
      <li class="playlist-track-item ${activeClass}" data-index="${i}" data-track-id="${t.id}">
        <span class="track-num">${i + 1}</span>
        <span class="track-play-icon">▶</span>
        <div class="track-info">
          <div class="track-title">${t.title}</div>
          <div class="track-artist">${t.artist}</div>
        </div>
        ${isPlaceholder
          ? '<span class="track-has-preview">PLACEHOLDER</span>'
          : '<span class="track-has-preview">SPOTIFY</span>'}
      </li>`;
  }).join('');

  // Bind click
  list.querySelectorAll('.playlist-track-item').forEach(item => {
    item.addEventListener('click', () => {
      const index   = Number(item.dataset.index);
      const trackId = item.dataset.trackId;
      playTrack(index, trackId);
    });
  });
}

/* ── Play a track ────────────────────────────────────────── */
function playTrack(index, trackId) {
  currentTrackIndex = index;
  const tracks = getTracksForTier();
  const track  = tracks[index];
  if (!track) return;

  // Update now-playing meta
  document.getElementById('nowTrackTitle').textContent  = track.title;
  document.getElementById('nowTrackArtist').textContent = track.artist;

  // Show/hide Spotify embed or placeholder
  const iframe      = document.getElementById('spotifyIframe');
  const placeholder = document.getElementById('embedPlaceholder');
  const isPlaceholder = trackId.startsWith('SPOTIFY_TRACK_ID_');

  if (isPlaceholder) {
    iframe.style.display      = 'none';
    placeholder.style.display = 'flex';
    placeholder.innerHTML = `
      <span class="embed-placeholder-icon">⚠️</span>
      <span>This track has a placeholder Spotify ID.<br>Replace <strong>${trackId}</strong> with a real Spotify track or playlist ID.</span>`;
  } else {
    placeholder.style.display = 'none';
    iframe.style.display      = 'block';
    // Detect if the ID belongs to a track or playlist.
    // Spotify track IDs are 22 chars; playlist IDs are also 22 chars.
    // We check if a "type" is stored alongside the ID in the track object.
    const trackObj = tracks[index];
    const embedType = (trackObj?.type === 'playlist') ? 'playlist' : 'track';
    iframe.src = `https://open.spotify.com/embed/${embedType}/${trackId}?utm_source=generator&theme=0`;
  }

  // Highlight active track in list
  document.querySelectorAll('.playlist-track-item').forEach((el, i) => {
    el.classList.toggle('active', i === index);
  });

  // Persist to localStorage for mini-player
  const allTrackIds = tracks.map(t => t.id).join(',');
  saveMiniPlayerState(track, trackId, playlistId, playlistData?.name || '', allTrackIds);
}

/* ── Mini-player state persistence ──────────────────────── */
function saveMiniPlayerState(track, trackId, pid, playlistName, allTrackIds = '') {
  const state = {
    trackId,
    trackTitle:  track.title,
    trackArtist: track.artist,
    playlistId:  pid,
    playlistName,
    playlistUrl: `playlist.html?id=${pid}`,
    isPlaceholder: trackId.startsWith('SPOTIFY_TRACK_ID_'),
    spotifyPlaylistId: playlistData?.spotifyPlaylistId || null,
    allTrackIds: allTrackIds || trackId,
    updatedAt: Date.now(),
  };

  // Local fallback persistence
  localStorage.setItem('wl_miniplayer', JSON.stringify(state));
  if (typeof window.wlMiniPlayerRefresh === 'function') window.wlMiniPlayerRefresh();

  // Send event to Chrome Extension (content.js)
  window.dispatchEvent(new CustomEvent('wavelength-play', { detail: state }));
}

/* ── Duration tier switching ─────────────────────────────── */
function initTierButtons() {
  document.querySelectorAll('.tier-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tier-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTier = btn.dataset.tier;
      currentTrackIndex = -1;

      // Reset embed
      document.getElementById('spotifyIframe').style.display      = 'none';
      document.getElementById('embedPlaceholder').style.display   = 'flex';
      document.getElementById('embedPlaceholder').innerHTML = `
        <span class="embed-placeholder-icon">▶</span>
        <span>Click a track below to play it</span>`;
      document.getElementById('nowTrackTitle').textContent  = 'Select a track to play';
      document.getElementById('nowTrackArtist').textContent = '';

      renderTracks();
    });
  });
}

/* ── INIT ───────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  if (!playlistId) {
    document.getElementById('playlistTitle').textContent = 'No playlist specified';
    return;
  }
  loadPlaylist();
  initTierButtons();
});
