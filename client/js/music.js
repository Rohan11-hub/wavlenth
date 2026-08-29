/* ============================================
   WAVELENGTH — MUSIC.JS
   Playlist data + rendering, mood/category/genre
   filtering, favorites, and recently played.
   Auth/theme/logout handled by auth.js/theme.js.

   Structured so a real Spotify/YouTube Music/Apple
   Music API can replace the PLAYLISTS array later —
   render/filter functions read from that array only,
   nothing else needs to change.
============================================ */

// ============================
// ROUTE PROTECTION
// ============================
redirectIfLoggedOut();

/* ============================================================
   PLAYLIST DATA — loaded from JSON files in /data/playlists/
   The inline array is kept as a quick-fallback/display shell
   while JSON files load. JSON is authoritative for track data.
   ============================================================ */
const PLAYLIST_IDS = [
  "lofi-beats",
  "pop-revision",
  "rock-focus",
  "rap-flow",
  "classical-piano",
  "edm-synth",
  "instrumental-noise",
  "indian-classical",
  "white-girl-music",
  "throwback-hits",
  "rnb-vibes",
];

// Metadata for display cards (loaded before JSON fully loads)
const PLAYLIST_META = {
  "lofi-beats": {
    name: "Lo-Fi Study",
    desc: "Chill beats to keep you in the zone without breaking focus.",
    genre: "Lo-Fi",
    category: "Deep Focus",
    moods: ["coding", "problemSolving", "relaxing"],
    songs: 20,
    duration: "1h 10m",
    coverA: "#8B5CF6",
    coverB: "#EC4899",
  },
  "pop-revision": {
    name: "Pop Revision",
    desc: "Upbeat pop hits to power through revision cards.",
    genre: "Pop",
    category: "Revision",
    moods: ["memorising", "writing"],
    songs: 20,
    duration: "1h 10m",
    coverA: "#EC4899",
    coverB: "#F97316",
  },
  "rock-focus": {
    name: "Rock Energy",
    desc: "Driving rock riffs to keep your energy high while grinding.",
    genre: "Rock",
    category: "High Energy",
    moods: ["coding", "problemSolving"],
    songs: 20,
    duration: "1h 10m",
    coverA: "#ff3333",
    coverB: "#000000",
  },
  "rap-flow": {
    name: "Rap Flow & Beats",
    desc: "Lyrical depth and heavy flows to power your study momentum.",
    genre: "Rap",
    category: "High Energy",
    moods: ["coding"],
    songs: 20,
    duration: "1h 10m",
    coverA: "#F97316",
    coverB: "#000000",
  },
  "classical-piano": {
    name: "Soft Piano & Classical",
    desc: "Gentle classical pieces for calm, focused reading and writing.",
    genre: "Classical",
    category: "Relax",
    moods: ["reading", "relaxing"],
    songs: 20,
    duration: "1h 10m",
    coverA: "#FACC15",
    coverB: "#8B5CF6",
  },
  "edm-synth": {
    name: "EDM Synth Waves",
    desc: "Pumping progressive and synthwave beats for fast-paced work.",
    genre: "EDM",
    category: "High Energy",
    moods: ["coding", "problemSolving"],
    songs: 20,
    duration: "1h 10m",
    coverA: "#06B6D4",
    coverB: "#8B5CF6",
  },
  "instrumental-noise": {
    name: "Rainy Library & Noise",
    desc: "Rain sounds merged with library acoustics and white noise.",
    genre: "Instrumentals & Noise",
    category: "Rain Sounds",
    moods: ["reading", "relaxing"],
    songs: 20,
    duration: "1h 10m",
    coverA: "#9CA3AF",
    coverB: "#4B5563",
  },
  "indian-classical": {
    name: "Indian Calm",
    desc: "Soothe your mind with soft sitar, flute, and fusion instrumentals.",
    genre: "Indian",
    category: "Relax",
    moods: ["reading", "relaxing"],
    songs: 20,
    duration: "1h 10m",
    coverA: "#F97316",
    coverB: "#FACC15",
  },
  "white-girl-music": {
    name: "White Girl Music Hits 💅",
    desc: "Taylor Swift, Olivia Rodrigo, Sabrina Carpenter, and pop bop favorites.",
    genre: "White Girl Music",
    category: "Revision",
    moods: ["memorising", "writing", "relaxing"],
    songs: 20,
    duration: "1h 10m",
    coverA: "#EC4899",
    coverB: "#DC2626",
  },
  "throwback-hits": {
    name: "Throwback Notebook",
    desc: "Nostalgic hits and goldies from previous decades.",
    genre: "Throwbacks",
    category: "Late Night",
    moods: ["memorising", "relaxing"],
    songs: 20,
    duration: "1h 10m",
    coverA: "#6F4E37",
    coverB: "#EAB308",
  },
  "rnb-vibes": {
    name: "R&B Vibes",
    desc: "Late-night R&B and alternative vibes — smooth, moody, and effortlessly cool.",
    genre: "R&B",
    category: "Late Night",
    moods: ["relaxing", "writing"],
    songs: 20,
    duration: "1h 20m",
    coverA: "#8B2FC9",
    coverB: "#1A1A2E",
  },
};

const PLAYLISTS = PLAYLIST_IDS.map((id) => ({ id, ...PLAYLIST_META[id] }));

/* ============================================================
   FILTER STATE
   ============================================================ */
const state = {
  search: "",
  category: null,
  genre: null,
  mood: null,
};

function getFilteredPlaylists() {
  const query = state.search.trim().toLowerCase();

  return PLAYLISTS.filter((p) => {
    const matchesSearch =
      !query ||
      p.name.toLowerCase().includes(query) ||
      p.genre.toLowerCase().includes(query) ||
      p.desc.toLowerCase().includes(query);

    const matchesCategory = !state.category || p.category === state.category;
    const matchesGenre = !state.genre || p.genre === state.genre;
    const matchesMood = !state.mood || p.moods.includes(state.mood);

    return matchesSearch && matchesCategory && matchesGenre && matchesMood;
  });
}

/* ============================================================
   FAVORITES (localStorage)
   ============================================================ */
const FAVORITES_KEY = "wavelength_favorite_playlists";

function getFavorites() {
  return JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
}

function isFavorited(id) {
  return getFavorites().includes(id);
}

function toggleFavorite(id) {
  let favs = getFavorites();
  favs = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id];
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs));
  renderPlaylists();
  renderFavorites();
}

/* ============================================================
   RECENTLY PLAYED (localStorage)
   ============================================================ */
const RECENT_KEY = "wavelength_recent_playlists";
const MAX_RECENT = 5;

function getRecent() {
  return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
}

function addRecent(playlist) {
  let recent = getRecent().filter((p) => p.id !== playlist.id);
  recent.unshift({
    id: playlist.id,
    name: playlist.name,
    coverA: playlist.coverA,
    coverB: playlist.coverB,
  });
  recent = recent.slice(0, MAX_RECENT);
  localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
  renderRecent();
}

function openPlaylist(playlist) {
  addRecent(playlist);
  window.location.href = `playlist.html?id=${playlist.id}`;
}

/* ============================================================
   RENDER: PLAYLIST CARD
   ============================================================ */
function createPlaylistCard(playlist) {
  const card = document.createElement("div");
  card.className = "playlist-card";

  const favorited = isFavorited(playlist.id);

  card.innerHTML = `
    <div class="playlist-cover-wrapper">
      <div class="playlist-cover" style="background: linear-gradient(135deg, ${playlist.coverA}, ${playlist.coverB}); width:100%; height:100%;"></div>
      <div class="playlist-play-overlay">
        <button class="playlist-play-btn-overlay" aria-label="Play">▶</button>
      </div>
      <button class="playlist-favorite ${favorited ? "favorited" : ""}" aria-label="Toggle favorite">
        ${favorited ? "♥" : "♡"}
      </button>
    </div>
    <div class="playlist-info">
      <p class="playlist-name">${playlist.name}</p>
      <p class="playlist-desc">${playlist.desc}</p>
      <div class="playlist-meta">
        <span>${playlist.songs} songs</span>
        <span>${playlist.duration}</span>
      </div>
    </div>
  `;

  card.querySelector(".playlist-favorite").addEventListener("click", (e) => {
    e.stopPropagation();
    toggleFavorite(playlist.id);
  });

  card
    .querySelector(".playlist-play-btn-overlay")
    .addEventListener("click", (e) => {
      e.stopPropagation();
      openPlaylist(playlist);
    });

  card.addEventListener("click", () => openPlaylist(playlist));

  return card;
}

/* ============================================================
   RENDER: FEATURED PLAYLISTS (respects active filters)
   ============================================================ */
function renderPlaylists() {
  const grid = document.getElementById("playlistGrid");
  const noResults = document.getElementById("noResults");
  if (!grid) return;

  const filtered = getFilteredPlaylists();
  grid.innerHTML = "";

  filtered.forEach((p) => grid.appendChild(createPlaylistCard(p)));

  noResults?.classList.toggle("hidden", filtered.length !== 0);
}

/* ============================================================
   RENDER: FAVORITES
   ============================================================ */
function renderFavorites() {
  const grid = document.getElementById("favoritesGrid");
  const emptyMsg = document.getElementById("favoritesEmpty");
  if (!grid) return;

  const favIds = getFavorites();
  const favPlaylists = PLAYLISTS.filter((p) => favIds.includes(p.id));

  grid.innerHTML = "";
  favPlaylists.forEach((p) => grid.appendChild(createPlaylistCard(p)));

  emptyMsg?.classList.toggle("hidden", favPlaylists.length !== 0);
}

/* ============================================================
   RENDER: RECENTLY PLAYED
   ============================================================ */
function renderRecent() {
  const row = document.getElementById("recentRow");
  const emptyMsg = document.getElementById("recentEmpty");
  if (!row) return;

  const recent = getRecent();

  if (!recent.length) {
    emptyMsg?.classList.remove("hidden");
    return;
  }

  emptyMsg?.classList.add("hidden");
  row.innerHTML = "";

  recent.forEach((p) => {
    const item = document.createElement("button");
    item.className = "recent-item";
    item.innerHTML = `
      <span class="recent-swatch" style="background: linear-gradient(135deg, ${p.coverA}, ${p.coverB});"></span>
      ${p.name}
    `;
    item.addEventListener("click", () => {
      window.location.href = `playlist.html?id=${p.id}`;
    });
    row.appendChild(item);
  });
}

/* ============================================================
   ACTIVE FILTERS BAR
   ============================================================ */
function renderActiveFilters() {
  const bar = document.getElementById("activeFilters");
  const chipsWrap = document.getElementById("activeFilterChips");
  if (!bar || !chipsWrap) return;

  const filters = [];
  if (state.category) filters.push(state.category);
  if (state.genre) filters.push(state.genre);
  if (state.mood)
    filters.push(
      document.querySelector(`[data-mood="${state.mood}"]`)?.textContent.trim(),
    );

  if (!filters.length) {
    bar.classList.add("hidden");
    return;
  }

  bar.classList.remove("hidden");
  chipsWrap.innerHTML = filters
    .map((f) => `<span class="active-filter-chip">${f}</span>`)
    .join("");
}

function clearAllFilters() {
  state.category = null;
  state.genre = null;
  state.mood = null;
  document
    .querySelectorAll(".category-card, .genre-pill, .mood-pill")
    .forEach((el) => {
      el.classList.remove("active");
    });
  renderPlaylists();
  renderActiveFilters();
}

/* ============================================================
   FILTER CONTROLS (mood / category / genre — single-select each)
   ============================================================ */
function initMoodSelector() {
  document.querySelectorAll(".mood-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      const mood = pill.dataset.mood;
      const isActive = pill.classList.contains("active");

      document
        .querySelectorAll(".mood-pill")
        .forEach((p) => p.classList.remove("active"));

      state.mood = isActive ? null : mood;
      if (!isActive) pill.classList.add("active");

      renderPlaylists();
      renderActiveFilters();
    });
  });
}

function initCategoryFilter() {
  document.querySelectorAll(".category-card").forEach((card) => {
    card.addEventListener("click", () => {
      const category = card.dataset.category;
      const isActive = card.classList.contains("active");

      document
        .querySelectorAll(".category-card")
        .forEach((c) => c.classList.remove("active"));

      state.category = isActive ? null : category;
      if (!isActive) card.classList.add("active");

      renderPlaylists();
      renderActiveFilters();
    });
  });
}

function initGenreFilter() {
  document.querySelectorAll(".genre-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      const genre = pill.dataset.genre;
      const isActive = pill.classList.contains("active");

      document
        .querySelectorAll(".genre-pill")
        .forEach((p) => p.classList.remove("active"));

      state.genre = isActive ? null : genre;
      if (!isActive) pill.classList.add("active");

      renderPlaylists();
      renderActiveFilters();
    });
  });
}

function initSearch() {
  const input = document.getElementById("musicSearch");
  if (!input) return;

  input.addEventListener("input", () => {
    state.search = input.value;
    renderPlaylists();
  });
}

function initClearFilters() {
  document
    .getElementById("clearFiltersBtn")
    ?.addEventListener("click", clearAllFilters);
}

/* ============================================================
   INIT
   ============================================================ */
document.addEventListener("DOMContentLoaded", () => {
  renderPlaylists();
  renderFavorites();
  renderRecent();
  initMoodSelector();
  initCategoryFilter();
  initGenreFilter();
  initSearch();
  initClearFilters();
});
