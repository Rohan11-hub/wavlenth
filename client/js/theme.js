/* ============================================
   WAVELENGTH — THEME.JS
   Handles dark/light mode toggle + persistence.
   Loaded on every page, right after global.js.
============================================ */

const THEME_KEY = 'wavelength_theme';
const ACCENT_KEY = 'wavelength_accent';
const DEFAULT_ACCENT = '#E11D74';
const PRIMARY_ACCENT_PAGES = new Set(['settings.html', 'dashboard.html', 'subjects.html', 'subject.html', 'topic.html']);

// ── Subject group colour map ─────────────────────────────────
// Maps subject codes (URL param ?subject=X or page filename) to their
// group accent colour. Single source of truth on the frontend.
const SUBJECT_COLOURS = {
  // Sciences → #E11D74
  chemistry:                  '#E11D74',
  physics:                    '#E11D74',
  biology:                    '#E11D74',
  // Mathematics → #FF3333
  mathematics:                '#FF3333',
  // Languages → #C026D3
  english:                    '#C026D3',
  german:                     '#C026D3',
  french:                     '#C026D3',
  spanish:                    '#C026D3',
  // Business + Economics → #2F80ED
  'business-studies':         '#2F80ED',
  economics:                  '#2F80ED',
  // Computing → #00674F
  'computer-science':         '#00674F',
  ict:                        '#00674F',
  // SST + EVM → #D4AF37
  history:                    '#D4AF37',
  geography:                  '#D4AF37',
  'global-perspectives':      '#D4AF37',
  'environmental-management': '#D4AF37',
};

/**
 * Returns the group accent colour for the current page, or null if
 * this is not a subject-specific page.
 */
function getSubjectColour() {
  // Check URL param (?subject=chemistry etc.)
  const params = new URLSearchParams(window.location.search);
  const subjectCode = (params.get('subject') || '').toLowerCase();
  if (subjectCode && SUBJECT_COLOURS[subjectCode]) {
    return SUBJECT_COLOURS[subjectCode];
  }
  // Detect legacy chem-*.html pages by filename
  const page = window.location.pathname.split('/').pop() || '';
  if (page.startsWith('chem-')) return '#E11D74';
  return null;
}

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

  // Dashboard and Settings always use the user's global accent preference
  document.documentElement.style.setProperty('--accent-dashboard', value);
  document.documentElement.style.setProperty('--accent-settings', value);

  // Load per-page accents saved by the user in Settings
  let pageAccents = {};
  try {
    pageAccents = JSON.parse(localStorage.getItem('wavelength_page_accents')) || {};
  } catch {}

  // The Subjects LIST page is neutral — no group colour applied.
  // Individual subject/topic pages get their group colour below.
  document.documentElement.style.setProperty('--accent-subjects', '#F5F5F5');

  const features = ['ai', 'music', 'focus', 'progress', 'leaderboard'];
  features.forEach(feature => {
    if (pageAccents[feature] && /^#[0-9a-f]{6}$/i.test(pageAccents[feature])) {
      document.documentElement.style.setProperty(`--accent-${feature}`, pageAccents[feature]);
    }
  });

  // ── Apply subject group colour on subject/topic pages ──────
  const subjectColour = getSubjectColour();
  if (subjectColour) {
    // Override --accent-subjects so generic components that reference it
    // pick up the correct group colour on subject-specific pages.
    document.documentElement.style.setProperty('--accent-subjects', subjectColour);
    // Also expose as --subject-accent for targeted use in subject CSS
    document.documentElement.style.setProperty('--subject-accent', subjectColour);
    // Keep the group token accurate
    if (subjectColour === '#E11D74') {
      document.documentElement.style.setProperty('--accent-sciences', '#E11D74');
    }
  }

  // ── Determine --accent-preferred for the custom cursor ─────
  const page = window.location.pathname.split('/').pop() || 'index.html';
  let currentPageAccent = value;

  features.forEach(feature => {
    if (page === `${feature}.html` || (feature === 'focus' && page === 'pomodoro.html')) {
      if (pageAccents[feature] && /^#[0-9a-f]{6}$/i.test(pageAccents[feature])) {
        currentPageAccent = pageAccents[feature];
      } else {
        const computed = getComputedStyle(document.documentElement).getPropertyValue(`--accent-${feature}`).trim();
        if (computed) currentPageAccent = computed;
      }
    }
  });

  if (subjectColour) {
    // Subject/topic pages: cursor follows the group colour
    currentPageAccent = subjectColour;
  } else if (page === 'subjects.html') {
    // The subjects list page stays neutral
    currentPageAccent = '#F5F5F5';
  }

  document.documentElement.style.setProperty('--accent-preferred', currentPageAccent);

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
    document.documentElement.removeAttribute('data-theme'); // dark is default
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
  applyTheme(getInitialTheme());
  applyAccentTheme(getStoredAccent());

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(getInitialTheme());
    applyAccentTheme(getStoredAccent());
    const toggleBtn = document.querySelector('.theme-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', toggleTheme);
    }
  });
}

initTheme();
