/* ============================================
   WAVELENGTH — DASHBOARD.JS
   Connects to GET /api/dashboard and populates
   all widgets from real MongoDB data.
   Falls back gracefully when data is empty.
============================================ */

// ── ROUTE PROTECTION ─────────────────────────────────────────
// Declared inside DOMContentLoaded so auth.js is already parsed.

// ── API URL ──────────────────────────────────────────────────
const DASH_API = (
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.protocol === 'file:'
)
  ? 'http://localhost:5000/api'
  : (window.WAVELENGTH_API_URL || 'https://wavelength-backend.onrender.com/api');

// ── GREETING ─────────────────────────────────────────────────
function setGreeting(name) {
  const hour = new Date().getHours();
  let timeOfDay = 'Good Evening';
  if (hour < 12) timeOfDay = 'Good Morning';
  else if (hour < 18) timeOfDay = 'Good Afternoon';

  const greetingEl = document.getElementById('greeting');
  const nameEl = document.getElementById('userName');

  const displayName = name || getUserProfile()?.name || getUserProfile()?.username || 'there';

  if (nameEl) nameEl.textContent = displayName;
  if (greetingEl) {
    // Replace only the text node (first child), keeping the <span> intact
    const textNode = greetingEl.firstChild;
    if (textNode && textNode.nodeType === Node.TEXT_NODE) {
      textNode.textContent = `${timeOfDay}, `;
    }
  }
}

// ── STAT CARDS ───────────────────────────────────────────────
function renderStats(dashboard) {
  const { user, focus, goals, analytics } = dashboard;

  const values = document.querySelectorAll('.stat-value');
  const trends = document.querySelectorAll('.stat-trend');

  if (values.length >= 4) {
    // Streak
    values[0].textContent = user.streak || 0;
    if (trends[0]) trends[0].textContent = user.streak > 0 ? `${user.streak} day streak 🔥` : 'Start your streak!';

    // Study hours this week
    values[1].textContent = `${focus.weeklyHours}h`;
    if (trends[1]) trends[1].textContent = `${analytics.daysActive} active days`;

    // Subjects
    values[2].textContent = user.level || 1;
    if (trends[2]) trends[2].textContent = `${user.xp || 0} XP earned`;

    // Completed tasks / goals
    values[3].textContent = goals.completedCount || 0;
    if (trends[3]) trends[3].textContent = `${goals.activeCount || 0} goals in progress`;
  }
}

// ── TODAY'S TASKS ────────────────────────────────────────────
function renderTodaysTasks(planner) {
  const list = document.querySelector('.task-list');
  if (!list) return;

  const tasks = planner.todaysTasks || [];

  if (tasks.length === 0) {
    list.innerHTML = `
      <li class="task-item task-empty">
        <span style="color: var(--muted); font-size: 0.9rem;">No tasks scheduled for today 🎉</span>
      </li>
    `;
    return;
  }

  list.innerHTML = tasks.map((task, i) => {
    const id = `dash-task-${i}`;
    const label = task.title || task.description || 'Task';
    return `
      <li class="task-item">
        <input type="checkbox" id="${id}">
        <label for="${id}">${label}</label>
      </li>
    `;
  }).join('');

  // Persist checkbox state
  initTaskPersistence();
}

// ── TASK PERSISTENCE (checkbox state per day) ─────────────────
function initTaskPersistence() {
  const checkboxes = document.querySelectorAll('.task-item input[type="checkbox"]');
  const storageKey = `wavelength_tasks_${new Date().toDateString()}`;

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

// ── GOALS PREVIEW ────────────────────────────────────────────
function renderGoalsPreview(goals) {
  // Update stat cards with goal counts (already done in renderStats)
  // Also update the continue-grid section if goals are available
  const continueGrid = document.querySelector('.continue-grid');
  if (!continueGrid) return;

  const active = goals.active || [];
  if (active.length === 0) return; // Keep existing placeholder cards

  const priorityColors = {
    high: '#EF4444',
    medium: '#D4AF37',
    low: '#00674F',
  };

  continueGrid.innerHTML = active.slice(0, 3).map(goal => {
    const color = priorityColors[goal.priority] || '#5B7CFA';
    const deadlineText = goal.targetDate
      ? `Due ${new Date(goal.targetDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
      : 'No deadline';
    return `
      <div class="continue-card" data-accent="goals">
        <span class="continue-subject">${goal.category?.charAt(0).toUpperCase() + (goal.category?.slice(1) || '') || 'Goal'}</span>
        <span class="continue-topic">${goal.title}</span>
        <div class="continue-bar">
          <div class="continue-bar-fill" style="width: ${goal.progress || 0}%; background: ${color};"></div>
        </div>
        <span style="font-size: 0.75rem; color: var(--muted); margin-bottom: 4px;">${deadlineText} · ${goal.progress || 0}%</span>
        <a href="goals.html" class="continue-btn">View Goal</a>
      </div>
    `;
  }).join('');
}

// ── MOTIVATION QUOTE ─────────────────────────────────────────
const QUOTES = [
  { text: 'Success is the sum of small efforts, repeated day in and day out.', attr: 'Robert Collier' },
  { text: 'The future depends on what you do today.', attr: 'Mahatma Gandhi' },
  { text: 'Small steps every day lead to big results.', attr: 'Unknown' },
  { text: 'Discipline is choosing between what you want now and what you want most.', attr: 'Abraham Lincoln' },
  { text: 'Focus on being productive instead of busy.', attr: 'Tim Ferriss' },
  { text: 'The secret of getting ahead is getting started.', attr: 'Mark Twain' },
  { text: "Don't watch the clock; do what it does. Keep going.", attr: 'Sam Levenson' },
  { text: 'Education is the passport to the future.', attr: 'Malcolm X' },
  { text: "It always seems impossible until it's done.", attr: 'Nelson Mandela' },
  { text: 'The only way to do great work is to love what you do.', attr: 'Steve Jobs' },
];

function renderMotivationQuote() {
  const quoteEl = document.querySelector('.motivation-quote');
  const attrEl = document.querySelector('.motivation-attr');
  const q = QUOTES[Math.floor(Math.random() * QUOTES.length)];
  if (quoteEl) quoteEl.textContent = `"${q.text}"`;
  if (attrEl) attrEl.textContent = `— ${q.attr}`;
}

// ── FETCH & POPULATE ALL WIDGETS ─────────────────────────────
async function loadDashboard() {
  const token = getAuthToken();

  // If no token, populate from local profile and show static data
  if (!token) {
    setGreeting();
    renderMotivationQuote();
    initTaskPersistence();
    return;
  }

  try {
    const response = await fetch(`${DASH_API}/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.status === 401) {
      logout();
      return;
    }

    const data = await response.json();

    if (!data.success || !data.dashboard) {
      // Graceful fallback: use local profile
      setGreeting();
      renderMotivationQuote();
      initTaskPersistence();
      return;
    }

    const { dashboard } = data;

    // Populate each section
    setGreeting(dashboard.user?.name || dashboard.user?.username);
    renderStats(dashboard);
    renderTodaysTasks(dashboard.planner);
    renderGoalsPreview(dashboard.goals);
    renderMotivationQuote();

  } catch (err) {
    console.warn('Dashboard fetch failed; using local data.', err.message);
    setGreeting();
    renderMotivationQuote();
    initTaskPersistence();
  }
}

// ── INIT ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Route protection
  if (typeof redirectIfLoggedOut === 'function') {
    redirectIfLoggedOut();
  }

  // Set greeting immediately from localStorage (no flicker)
  setGreeting();

  // Load live data from backend
  loadDashboard();

  // Always render a motivational quote
  renderMotivationQuote();
});