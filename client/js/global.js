/* ============================================
   WAVELENGTH — GLOBAL JS
   Loaded on every page. Page-specific logic
   lives in its own file (e.g. index.js).
============================================ */

// ============================
// FOOTER YEAR
// ============================
function setFooterYear() {
  const yearEl = document.querySelector('.footer-year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}

// ============================
// MOBILE NAV TOGGLE
// ============================
function initMobileNav() {
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  if (!toggle || !links) return;

  toggle.addEventListener('click', () => {
    links.classList.toggle('active');
    toggle.classList.toggle('active');
  });
}

// ============================
// SMOOTH SCROLL FOR ANCHOR LINKS
// ============================
function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      const targetId = link.getAttribute('href');
      if (targetId.length < 2) return;
      const target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });
}

// ============================
// SHARED UTILITIES
// (reused by page-specific JS files later)
// ============================
function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function toggleElement(selector) {
  const el = document.querySelector(selector);
  if (el) el.classList.toggle('active');
}

// ============================
// CUSTOM CURSOR
// (skipped on touch devices — no mouse to track)
// ============================
function initCustomCursor() {
  const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  if (isTouch) return;

  const cursor = document.createElement('div');
  cursor.classList.add('custom-cursor');
  document.body.appendChild(cursor);

  window.addEventListener('mousemove', e => {
    cursor.style.left = `${e.clientX}px`;
    cursor.style.top = `${e.clientY}px`;
  });

  const hoverables = 'a, button, .btn-primary, .btn-secondary, .card, [data-cursor-hover]';
  document.querySelectorAll(hoverables).forEach(el => {
    el.addEventListener('mouseenter', () => cursor.classList.add('hover'));
    el.addEventListener('mouseleave', () => cursor.classList.remove('hover'));
  });
}

// ============================
// INIT — runs on every page load
// ============================
document.addEventListener('DOMContentLoaded', () => {
  setFooterYear();
  initMobileNav();
  initSmoothScroll();
  initCustomCursor();
  initMiniPlayer();
});

// ============================
// ALARM / NOTIFICATION SOUND
// Global utility used by pomodoro & anywhere else
// ============================
function wlPlayAlarm(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime;

    const pattern = type === 'focus'
      ? [{ f: 880, d: 0 }, { f: 987.77, d: 0.1 }, { f: 1108.73, d: 0.2 }, { f: 1318.51, d: 0.3 }]
      : [{ f: 660, d: 0 }, { f: 740, d: 0.1 }, { f: 830, d: 0.2 }];

    for (let i = 0; i < 4; i++) {
      const offset = i * 1.2;
      pattern.forEach(note => {
        const osc  = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.value = note.f;
        const st = t + offset + note.d;
        gain.gain.setValueAtTime(0, st);
        gain.gain.linearRampToValueAtTime(0.3, st + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.01, st + 0.4);
        osc.start(st);
        osc.stop(st + 0.5);
      });
    }
  } catch (_) { /* ignore if audio not allowed */ }
}

// ============================
// TOAST NOTIFICATION
// Global utility available on any page
// ============================
function wlShowToast(message) {
  let toast = document.getElementById('wlGlobalToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'wlGlobalToast';
    toast.style.cssText = `
      position:fixed; bottom:80px; right:24px; z-index:99999;
      background:var(--card,#252525); color:var(--text,#fff);
      border:1px solid var(--accent-focus,#C026D3); border-radius:12px;
      padding:12px 20px; font-size:0.9rem; font-family:var(--font-body,sans-serif);
      box-shadow:0 4px 20px rgba(0,0,0,0.4);
      transition:opacity .3s ease; opacity:0; pointer-events:none;
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = '1';
  setTimeout(() => { toast.style.opacity = '0'; }, 3500);
}

// ============================
// MINI MUSIC PLAYER
// Persistent across all app pages.
// State stored in localStorage key: wl_miniplayer
// Clicking redirects to playlist.html in same tab.
// ============================
function initMiniPlayer() {
  // Only show on app pages (not login/signup/index)
  const appPages = ['dashboard', 'music', 'playlist', 'subjects', 'subject', 'topic',
                    'pomodoro', 'progress', 'leaderboard', 'settings', 'ai'];
  const page = window.location.pathname.split('/').pop().replace('.html', '');
  if (!appPages.includes(page)) return;

  const state = getMiniPlayerState();
  if (!state) return; // No track ever played

  renderMiniPlayer(state);
}

function getMiniPlayerState() {
  try {
    return JSON.parse(localStorage.getItem('wl_miniplayer') || 'null');
  } catch { return null; }
}

function renderMiniPlayer(state) {
  if (window.WAVELENGTH_EXTENSION_INSTALLED) {
    // Chrome Extension is handling playback
    return;
  }

  // Remove any existing player
  document.getElementById('wlMiniPlayer')?.remove();

  const isPlaceholder = state.isPlaceholder;

  const bar = document.createElement('div');
  bar.id = 'wlMiniPlayer';
  bar.setAttribute('role', 'complementary');
  bar.setAttribute('aria-label', 'Now Playing');
  bar.style.cssText = `
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    z-index: 9998;
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 10px 24px;
    background: rgba(30, 30, 30, 0.95);
    border-top: 1px solid rgba(255,51,51,0.25);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    box-shadow: 0 -4px 24px rgba(0,0,0,0.4);
    cursor: pointer;
    transition: background 0.2s ease;
    font-family: var(--font-body, sans-serif);
  `;

  bar.innerHTML = `
    <div style="
      width: 36px; height: 36px; border-radius: 8px; flex-shrink:0;
      background: linear-gradient(135deg, #ff3333, #8B5CF6);
      display: flex; align-items: center; justify-content: center;
      font-size: 1rem;
    ">🎵</div>
    <div style="flex:1; min-width:0; overflow:hidden;">
      <div id="wlMpTitle" style="
        font-size: 0.88rem; font-weight: 600; color: #fff;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      ">${state.trackTitle}</div>
      <div id="wlMpArtist" style="
        font-size: 0.75rem; color: #A3A3A3; font-family: monospace;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        margin-top: 1px;
      ">${state.trackArtist} · ${state.playlistName}</div>
    </div>
    ${!isPlaceholder ? `
    <div style="flex-shrink:0; pointer-events:none;">
      <iframe
        src="https://open.spotify.com/embed/track/${state.trackId}?utm_source=generator&theme=0"
        width="80" height="40"
        frameborder="0"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        style="border-radius:6px; display:block; pointer-events:all;"
        loading="lazy"
      ></iframe>
    </div>` : ''}
    <div style="
      flex-shrink:0; font-size: 0.72rem; color: #ff3333; font-family: monospace;
      letter-spacing: 0.04em; white-space: nowrap;
    ">Tap to open playlist →</div>
    <button id="wlMpClose" aria-label="Close mini-player" style="
      flex-shrink:0; background:none; border:none; cursor:pointer;
      color:#A3A3A3; font-size:1rem; padding:4px 8px; border-radius:4px;
      transition: color 0.2s;
    ">✕</button>
  `;

  // Click bar → go to playlist (but not the close button or the iframe)
  bar.addEventListener('click', (e) => {
    if (e.target.closest('#wlMpClose') || e.target.tagName === 'IFRAME') return;
    window.location.href = state.playlistUrl;
  });

  // Close button
  bar.querySelector('#wlMpClose')?.addEventListener('click', (e) => {
    e.stopPropagation();
    bar.remove();
    localStorage.removeItem('wl_miniplayer');
  });

  document.body.appendChild(bar);

  // Add bottom padding to body content so the bar doesn't overlap content
  document.body.style.paddingBottom = '68px';

  // Expose refresh function for playlist.js to call
  window.wlMiniPlayerRefresh = () => {
    const s = getMiniPlayerState();
    if (s) renderMiniPlayer(s);
  };
}

// ============================
// SIDEBAR TOGGLE
// ============================
function initSidebarToggle() {
  const sidebar = document.querySelector('.sidebar');
  if (!sidebar) return; // Only on app pages

  const toggleBtn = document.createElement('button');
  toggleBtn.className = 'sidebar-toggle';
  toggleBtn.setAttribute('aria-label', 'Toggle Sidebar');
  // Simple chevron SVG
  toggleBtn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6 1.41-1.41z"/></svg>`;
  
  // Create a wrapper or just append to sidebar
  sidebar.appendChild(toggleBtn);

  // Load saved state
  if (localStorage.getItem('wavelength_sidebar_collapsed') === 'true') {
    document.body.classList.add('sidebar-collapsed');
  }

  toggleBtn.addEventListener('click', () => {
    document.body.classList.toggle('sidebar-collapsed');
    const isCollapsed = document.body.classList.contains('sidebar-collapsed');
    localStorage.setItem('wavelength_sidebar_collapsed', isCollapsed);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initSidebarToggle();
  // Any other global inits can go here
});