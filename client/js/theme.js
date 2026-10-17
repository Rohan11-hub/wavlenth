/* ============================================
   WAVLENTH — THEME.JS
   Handles dark/light mode toggle + persistence.
   Loaded on every page, right after global.js.
============================================ */

const THEME_KEY = "wavlenth_theme";
const ACCENT_KEY = "wavlenth_accent";
const DEFAULT_ACCENT = "#E11D74";
const PRIMARY_ACCENT_PAGES = new Set([
  "settings.html",
  "dashboard.html",
  "subjects.html",
  "subject.html",
  "topic.html",
  "exercise.html",
]);
const NEUTRAL_SUBJECT_PAGES = new Set(["subjects.html", "subject.html"]);

// CMS subject colour only applies on topic/exercise drill-down pages.
function getSubjectColour() {
  const page = window.location.pathname.split("/").pop() || "";
  if (!["topic.html", "exercise.html"].includes(page)) return null;

  const stored = sessionStorage.getItem("wavlenth_subject_accent");
  if (/^#[0-9a-f]{6}$/i.test(stored || "")) return stored;
  return null;
}

function shouldApplyPrimaryAccent() {
  const page = window.location.pathname.split("/").pop() || "index.html";
  return PRIMARY_ACCENT_PAGES.has(page);
}

function getStoredAccent() {
  const saved = localStorage.getItem(ACCENT_KEY);
  if (/^#[0-9a-f]{6}$/i.test(saved || "")) return saved;

  try {
    const profile = JSON.parse(
      localStorage.getItem("wavlenth_profile") ||
        localStorage.getItem("wavlenth_user") ||
        "{}",
    );
    return /^#[0-9a-f]{6}$/i.test(profile.accent || "")
      ? profile.accent
      : DEFAULT_ACCENT;
  } catch {
    return DEFAULT_ACCENT;
  }
}

function applyAccentTheme(accent = DEFAULT_ACCENT) {
  const value = /^#[0-9a-f]{6}$/i.test(accent) ? accent : DEFAULT_ACCENT;
  const page = window.location.pathname.split("/").pop() || "index.html";

  // Dashboard and Settings always use the user's global accent preference
  document.documentElement.style.setProperty("--accent-dashboard", value);
  document.documentElement.style.setProperty("--accent-settings", value);

  // Load per-page accents saved by the user in Settings
  let pageAccents = {};
  try {
    pageAccents =
      JSON.parse(localStorage.getItem("wavlenth_page_accents")) || {};
  } catch {}

  // Apply per-page saved accents — subjects included.
  const features = ["ai", "music", "focus", "progress", "leaderboard", "subjects"];
  features.forEach((feature) => {
    if (pageAccents[feature] && /^#[0-9a-f]{6}$/i.test(pageAccents[feature])) {
      document.documentElement.style.setProperty(
        `--accent-${feature}`,
        pageAccents[feature],
      );
    }
  });

  // If no saved subjects preference, fall back to the design-system default.
  if (!pageAccents["subjects"]) {
    document.documentElement.style.setProperty("--accent-subjects", "#FF5722");
  }

  // ── Apply subject group colour on subject/topic pages ──────
  const subjectColour = getSubjectColour();
  if (subjectColour) {
    document.documentElement.style.setProperty(
      "--accent-subjects",
      subjectColour,
    );
    document.documentElement.style.setProperty(
      "--subject-accent",
      subjectColour,
    );
  } else if (NEUTRAL_SUBJECT_PAGES.has(page) && !pageAccents["subjects"]) {
    document.documentElement.style.setProperty("--accent-subjects", "#FF5722");
  }

  // ── Determine --accent-preferred for the custom cursor ─────
  let currentPageAccent = value;

  features.forEach((feature) => {
    if (
      page === `${feature}.html` ||
      (feature === "focus" && page === "pomodoro.html")
    ) {
      if (
        pageAccents[feature] &&
        /^#[0-9a-f]{6}$/i.test(pageAccents[feature])
      ) {
        currentPageAccent = pageAccents[feature];
      } else {
        const computed = getComputedStyle(document.documentElement)
          .getPropertyValue(`--accent-${feature}`)
          .trim();
        if (computed) currentPageAccent = computed;
      }
    }
  });

  if (subjectColour) {
    currentPageAccent = subjectColour;
  } else if (NEUTRAL_SUBJECT_PAGES.has(page)) {
    currentPageAccent = pageAccents["subjects"] || "#FF5722";
  }

  document.documentElement.style.setProperty(
    "--accent-preferred",
    currentPageAccent,
  );

  if (!shouldApplyPrimaryAccent()) {
    document.documentElement.style.removeProperty("--accent-primary");
    return;
  }
  document.documentElement.style.setProperty(
    "--accent-primary",
    currentPageAccent,
  );
}

// ============================
// APPLY THEME
// ============================
function applyTheme(theme) {
  if (theme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  } else {
    document.documentElement.removeAttribute("data-theme"); // dark is default
  }
  updateToggleIcon(theme);
}

// ============================
// GET INITIAL THEME
// (saved choice > OS preference > dark default)
// ============================
function getInitialTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "light" || saved === "dark") return saved;

  const prefersLight = window.matchMedia(
    "(prefers-color-scheme: light)",
  ).matches;
  return prefersLight ? "light" : "dark";
}

// ============================
// TOGGLE LABEL
// ============================
function updateToggleIcon(theme) {
  const label = document.querySelector(".theme-label");
  if (!label) return;
  label.textContent = theme === "light" ? "LIGHT" : "DARK";
}

// ============================
// TOGGLE THEME (on click)
// ============================
function toggleTheme() {
  const current =
    document.documentElement.getAttribute("data-theme") === "light"
      ? "light"
      : "dark";
  const next = current === "light" ? "dark" : "light";
  applyTheme(next);
  localStorage.setItem(THEME_KEY, next);
}

// ============================
// INIT
// ============================
function initTheme() {
  applyTheme(getInitialTheme());
  applyAccentTheme(getStoredAccent());

  document.addEventListener("DOMContentLoaded", () => {
    applyTheme(getInitialTheme());
    applyAccentTheme(getStoredAccent());
    const toggleBtn = document.querySelector(".theme-toggle");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", toggleTheme);
    }
  });
}

initTheme();

window.applyAccentTheme = applyAccentTheme;
window.getStoredAccent = getStoredAccent;
