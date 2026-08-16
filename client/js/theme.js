/* ============================================
   WAVELENGTH — THEME.JS
   Handles dark/light mode toggle + persistence.
   Loaded on every page, right after global.js.
============================================ */

const THEME_KEY = 'wavelength_theme';
const ACCENT_KEY = 'wavelength_accent';
const DEFAULT_ACCENT = '#E11D74';
const PRIMARY_ACCENT_PAGES = new Set(['settings.html', 'dashboard.html', 'subject.html', 'topic.html']);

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
  
  // Always set the user's preferred accent so we can use it for global elements like the cursor
  document.documentElement.style.setProperty('--accent-preferred', value);

  // Dashboard and Settings in the sidebar should always use the user's preferred accent
  document.documentElement.style.setProperty('--accent-dashboard', value);
  document.documentElement.style.setProperty('--accent-settings', value);

  // Primary accent (which overrides global theme elements) only applies to specific pages
  if (!shouldApplyPrimaryAccent()) {
    document.documentElement.style.removeProperty('--accent-primary');
    return;
  }
  document.documentElement.style.setProperty('--accent-primary', value);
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