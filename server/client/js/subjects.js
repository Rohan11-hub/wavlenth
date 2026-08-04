/* ============================================
   WAVELENGTH — SUBJECTS.JS
   Search filtering, per-card accent colors,
   and recently-opened tracking. Auth/theme/
   logout handled by auth.js / theme.js.
============================================ */

// ============================
// ROUTE PROTECTION
// ============================
redirectIfLoggedOut();

const RECENT_KEY = 'wavelength_recent_subjects';
const MAX_RECENT = 3;

/* ============================================================
   APPLY PER-CARD ACCENT COLORS
   Each card carries its color in data-color — this
   maps it onto the --card-accent custom property that
   subjects.css uses for the border, bar, and button.
   ============================================================ */
function applyCardAccents() {
  document.querySelectorAll('.subject-card').forEach(card => {
    const color = card.dataset.color;
    if (color) card.style.setProperty('--card-accent', color);
  });
}

/* ============================================================
   SEARCH FILTER
   Filters instantly as the user types, matching
   against subject name.
   ============================================================ */
function initSearch() {
  const input = document.getElementById('subjectSearch');
  const cards = document.querySelectorAll('.subject-card');
  const noResults = document.getElementById('noResults');
  if (!input) return;

  input.addEventListener('input', () => {
    const query = input.value.trim().toLowerCase();
    let visibleCount = 0;

    cards.forEach(card => {
      const name = card.dataset.subject.toLowerCase();
      const matches = name.includes(query);
      card.classList.toggle('hidden', !matches);
      if (matches) visibleCount++;
    });

    noResults?.classList.toggle('hidden', visibleCount !== 0);
  });
}

/* ============================================================
   RECENTLY OPENED
   Records a subject the moment its card is clicked
   (before navigation happens), keeping the 3 most recent.
   ============================================================ */
function getRecentSubjects() {
  return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
}

function saveRecentSubject(name, color) {
  let recent = getRecentSubjects().filter(s => s.name !== name);
  recent.unshift({ name, color });
  recent = recent.slice(0, MAX_RECENT);
  localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
}

function renderRecentSubjects() {
  const list = document.getElementById('recentList');
  const emptyMsg = document.getElementById('recentEmpty');
  if (!list) return;

  const recent = getRecentSubjects();

  if (!recent.length) {
    if (emptyMsg) emptyMsg.classList.remove('hidden');
    return;
  }

  emptyMsg?.classList.add('hidden');
  list.innerHTML = '';

  recent.forEach(subject => {
    const chip = document.createElement('span');
    chip.className = 'recent-chip';
    chip.style.setProperty('--chip-accent', subject.color);
    chip.textContent = subject.name;
    list.appendChild(chip);
  });
}

function initRecentTracking() {
  document.querySelectorAll('.subject-card').forEach(card => {
    card.addEventListener('click', () => {
      saveRecentSubject(card.dataset.subject, card.dataset.color);
      // localStorage write completes synchronously before the
      // browser follows the link's href, so no need to delay navigation.
    });
  });
}

/* ============================================================
   INIT
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  applyCardAccents();
  initSearch();
  initRecentTracking();
  renderRecentSubjects();
});