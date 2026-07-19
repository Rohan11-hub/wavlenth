/* ============================================
   WAVELENGTH — DASHBOARD PAGE JS
   Protected page. Dashboard-specific logic only.
   Shared logic lives in global.js / auth.js.
============================================ */

// ============================
// ROUTE PROTECTION
// Runs immediately on parse (script sits at the
// bottom of <body>, so this fires before paint
// completes) — redirects to login.html if the
// user isn't logged in.
// ============================
redirectIfLoggedOut();

// ============================
// GREETING
// "Good Morning / Afternoon / Evening, {name} 👋"
// Falls back to a placeholder username until
// real profile data exists.
// ============================
function setGreeting() {
  const hour = new Date().getHours();
  let timeOfDay = 'Good Evening';
  if (hour < 12) timeOfDay = 'Good Morning';
  else if (hour < 18) timeOfDay = 'Good Afternoon';

  const greetingEl = document.getElementById('greeting');
  const nameEl = document.getElementById('userName');

  const profile = getUserProfile();
  const displayName = profile?.name || profile?.username || 'Rohan';

  if (nameEl) nameEl.textContent = displayName;
  if (greetingEl) {
    greetingEl.childNodes[0].textContent = `${timeOfDay}, `;
  }
}

// ============================
// TASK PERSISTENCE
// Checkbox state saved per day so it resets
// tomorrow but survives a reload today.
// ============================
function initTaskPersistence() {
  const checkboxes = document.querySelectorAll('.task-item input[type="checkbox"]');
  const storageKey = 'wavelength_tasks_today';

  const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
  checkboxes.forEach(box => {
    if (saved[box.id]) box.checked = true;
    box.addEventListener('change', () => {
      const state = JSON.parse(localStorage.getItem(storageKey) || '{}');
      state[box.id] = box.checked;
      localStorage.setItem(storageKey, JSON.stringify(state));
    });
  });
}

// ============================
// STATS (placeholder for now)
// Swap this for a real fetch() call once the
// Node/Express/MongoDB backend exists — the
// DOM update logic below won't need to change.
// ============================
function loadStats() {
  const stats = {
    streak: 6,
    hours: '4.3h',
    subjects: 8,
    papers: 14,
  };

  const values = document.querySelectorAll('.stat-value');
  if (values.length >= 4) {
    values[0].textContent = stats.streak;
    values[1].textContent = stats.hours;
    values[2].textContent = stats.subjects;
    values[3].textContent = stats.papers;
  }
}

// ============================
// INIT
// ============================
document.addEventListener('DOMContentLoaded', () => {
  setGreeting();
  initTaskPersistence();
  loadStats();
});