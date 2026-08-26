/* ============================================
   WAVELENGTH — THEME.JS
   Handles dark/light mode toggle + persistence.
   Loaded on every page, right after global.js.
============================================ */

const THEME_KEY = 'wavelength_theme';
const ACCENT_KEY = 'wavelength_accent';
const DEFAULT_ACCENT = '#E11D74';
const PRIMARY_ACCENT_PAGES = new Set(['settings.html', 'dashboard.html', 'subjects.html', 'subject.html', 'topic.html']);

function shouldApplyPrimaryAccent() {
  const page = window.location.pathname.split('/').pop() || 'index.html';
  return PRIMARY_ACCENT_PAGES.has(page);
}

function getStoredAccent() {
  const saved = localStorage.getItem(ACCENT_KEY);
  if (/^#[0-9a-f]{6}$/i.test(saved || '')) return saved;

  try {
    const profile = JSON.parse(localStorage.getItem('wavelength_profile') || localStorage.getItem('wavelength_user') || '{}');
    return /^#[0-9a-f]{6}$/i.test(profile.accent || '') ? profile.accent : DEFAULT_ACCENT;
  } catch {
    return DEFAULT_ACCENT;
  }
}

function applyAccentTheme(accent = DEFAULT_ACCENT) {
  const value = /^#[0-9a-f]{6}$/i.test(accent) ? accent : DEFAULT_ACCENT;
  
  // Dashboard and Settings in the sidebar should always use the user's preferred global accent
  document.documentElement.style.setProperty('--accent-dashboard', value);
  document.documentElement.style.setProperty('--accent-settings', value);

  // Load per-page accents
  let pageAccents = {};
  try {
    pageAccents = JSON.parse(localStorage.getItem('wavelength_page_accents')) || {};
  } catch {}

  // Subjects use the fixed neutral #F5F5F5 accent; it is not a user preference.
  // The remaining page accents may be personalised in Settings.
  document.documentElement.style.setProperty('--accent-subjects', '#F5F5F5');
  const features = ['ai', 'music', 'focus', 'progress', 'leaderboard'];
  features.forEach(feature => {
    if (pageAccents[feature] && /^#[0-9a-f]{6}$/i.test(pageAccents[feature])) {
      document.documentElement.style.setProperty(`--accent-${feature}`, pageAccents[feature]);
    }
  });

  // Determine current page to set --accent-preferred (used for the custom cursor)
  const page = window.location.pathname.split('/').pop() || 'index.html';
  let currentPageAccent = value; // Default to global accent
  
  features.forEach(feature => {
    if (page === `${feature}.html` || (feature === 'focus' && page === 'pomodoro.html')) {
      if (pageAccents[feature] && /^#[0-9a-f]{6}$/i.test(pageAccents[feature])) {
        currentPageAccent = pageAccents[feature];
      } else {
        // Use the computed CSS variable if the user hasn't overridden it
        const computed = getComputedStyle(document.documentElement).getPropertyValue(`--accent-${feature}`).trim();
        if (computed) currentPageAccent = computed;
      }
    }
  });

  // Subject, topic and subjects-list pages always use the fixed neutral accent.
  if (page === 'subjects.html' || page === 'subject.html' || page === 'topic.html') {
    currentPageAccent = '#F5F5F5';
  }

  // Always set the preferred accent so we can use it for global elements like the cursor
  document.documentElement.style.setProperty('--accent-preferred', currentPageAccent);

  // Primary accent (which overrides global theme elements) only applies to specific pages
  if (!shouldApplyPrimaryAccent()) {
    document.documentElement.style.removeProperty('--accent-primary');
    return;
  }
  document.documentElement.style.setProperty('--accent-primary', currentPageAccent);
}

// ============================
// APPLY THEME
// ============================
function applyTheme(theme) {
  if (theme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  } else {
    document.documentElement.removeAttribute('data-theme'); // dark is default, no attribute needed
  }
  updateToggleIcon(theme);
}

// ============================
// GET INITIAL THEME
// (saved choice > OS preference > dark default)
// ============================
function getInitialTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'light' || saved === 'dark') return saved;

  const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  return prefersLight ? 'light' : 'dark';
}

// ============================
// TOGGLE LABEL
// ============================
function updateToggleIcon(theme) {
  const label = document.querySelector('.theme-label');
  if (!label) return;
  label.textContent = theme === 'light' ? 'LIGHT' : 'DARK';
}

// ============================
// TOGGLE THEME (on click)
// ============================
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  const next = current === 'light' ? 'dark' : 'light';

  applyTheme(next);
  localStorage.setItem(THEME_KEY, next);
}

// ============================
// INIT
// ============================
function initTheme() {
  // Apply theme immediately (before DOMContentLoaded ideally, but this file
  // loads in <head> order after body starts, so we apply on parse here
  // and re-confirm on DOMContentLoaded for the icon + button binding).
  applyTheme(getInitialTheme());
  applyAccentTheme(getStoredAccent());

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(getInitialTheme()); // ensure icon syncs once DOM is ready
    applyAccentTheme(getStoredAccent());
    const toggleBtn = document.querySelector('.theme-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', toggleTheme);
    }
  });
}

initTheme();
