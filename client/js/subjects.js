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
   --card-accent is now driven by --accent-subjects (the
   per-page accent the user picks in Settings), so we no
   longer override it with each card's individual color.
   The data-color attribute is kept for recent-subject
   history but is not applied visually.
   ============================================================ */
function applyCardAccents() {
  // No override needed: subjects.css sets --card-accent to
  // var(--accent-subjects) which theme.js keeps in sync.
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
  recent.unshift({ name, color }); // color kept for future use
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
    // Don't override --chip-accent so it inherits
    // --accent-subjects (the page accent from Settings)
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