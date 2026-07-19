/* ============================================
   WAVELENGTH — THEME.JS
   Handles dark/light mode toggle + persistence.
   Loaded on every page, right after global.js.
============================================ */

const THEME_KEY = 'wavelength_theme';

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

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(getInitialTheme()); // ensure icon syncs once DOM is ready
    const toggleBtn = document.querySelector('.theme-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', toggleTheme);
    }
  });
}

initTheme();