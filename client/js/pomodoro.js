/* ============================================
   WAVELENGTH — POMODORO.JS
   Focus page logic: timer engine, session
   modes, task list, current task, stats,
   motivational quote. Auth/theme/logout
   handled by auth.js / theme.js.
   Backend: /api/focus/* (JWT protected)
============================================ */

// ============================
// ROUTE PROTECTION
// ============================
redirectIfLoggedOut();

/* ============================================================
   API
   ============================================================ */
const API_BASE = (
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.protocol === 'file:'
)
  ? 'http://localhost:5000/api'
  : (window.WAVELENGTH_API_URL || 'https://wvl-try.onrender.com/api');

function authHeaders() {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/* ============================================================
   TIMER STATE
   ============================================================ */
// These will be overridden by user settings from the backend
let MODES = {
  focus25: { minutes: 25, label: 'Focus · 25m' },
  focus45: { minutes: 45, label: 'Focus · 45m' },
  focus60: { minutes: 60, label: 'Focus · 1hr' },
  short:   { minutes: 5,  label: 'Short Break'  },
  mid:     { minutes: 15, label: 'Mid Break'    },
  long:    { minutes: 25, label: 'Long Break'   },
};

let currentMode   = 'focus25';
let totalSeconds  = MODES.focus25.minutes * 60;
let secondsLeft   = totalSeconds;
let timerInterval = null;
let isRunning     = false;

// Backend session tracking
let activeSessionId   = null;  // ID of current open FocusSession on the backend
let sessionStartTime  = null;  // Date when start was pressed
let pomodorosThisSession = 0;  // Pomodoros in the current open session
let breaksThisSession    = 0;

/* ============================================================
   TIMER RING SETUP
   ============================================================ */
const progressCircle = document.getElementById('timerProgress');
const RADIUS         = 100;
const CIRCUMFERENCE  = 2 * Math.PI * RADIUS;

function initRing() {
  if (!progressCircle) return;
  progressCircle.style.strokeDasharray  = `${CIRCUMFERENCE}`;
  progressCircle.style.strokeDashoffset = '0';
}

function updateRing() {
  if (!progressCircle) return;
  const fraction = secondsLeft / totalSeconds;
  const offset   = CIRCUMFERENCE * (1 - fraction);
  progressCircle.style.strokeDashoffset = `${offset}`;
}

/* ============================================================
   TIMER DISPLAY
   ============================================================ */
function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function updateDisplay() {
  const timeEl = document.getElementById('timerTime');
  const modeEl = document.getElementById('timerModeLabel');
  if (timeEl) timeEl.textContent = formatTime(secondsLeft);
  if (modeEl) modeEl.textContent = MODES[currentMode].label;
  updateRing();
}

/* ============================================================
   BACKEND: Start a focus session
   ============================================================ */
async function apiStartSession() {
  try {
    const res  = await fetch(`${API_BASE}/focus/sessions`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (data.success) {
      activeSessionId  = data.session._id;
      sessionStartTime = new Date();
      pomodorosThisSession = 0;
      breaksThisSession    = 0;
    }
  } catch (err) {
    console.warn('[Pomodoro] Could not start session on backend:', err);
  }
}

/* ============================================================
   BACKEND: End a focus session + log to analytics
   ============================================================ */
async function apiEndSession(extra = {}) {
  if (!activeSessionId) return;
  const sessionId = activeSessionId;
  activeSessionId = null; // clear immediately so double-calls are no-ops

  try {
    const durationMinutes = MODES[currentMode]?.minutes || 25;
    const res = await fetch(`${API_BASE}/focus/sessions/${sessionId}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({
        pomodorosCompleted: pomodorosThisSession,
        breaks:             breaksThisSession,
        notes:              document.getElementById('currentTaskInput')?.value || '',
        ...extra,
      }),
    });
    const data = await res.json();
    if (data.success) {
      // Also log to analytics so dashboard/streak update correctly
      await fetch(`${API_BASE}/analytics/log`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          studyMinutes:       durationMinutes,
          focusSessions:      1,
          pomodorosCompleted: pomodorosThisSession || 0,
          xpEarned:           (pomodorosThisSession || 0) * 10,
        }),
      });
      // Refresh stats after session ends
      await loadStatsFromBackend();
    }
  } catch (err) {
    console.warn('[Pomodoro] Could not end session on backend:', err);
  }
}

/* ============================================================
   BACKEND: Load stats
   ============================================================ */
async function loadStatsFromBackend() {
  try {
    const [statsRes, userRes] = await Promise.all([
      fetch(`${API_BASE}/focus/stats`,    { headers: authHeaders() }),
      fetch(`${API_BASE}/auth/me`,        { headers: authHeaders() }),
    ]);

    const statsData = await statsRes.json();
    const userData  = await userRes.json();

    if (statsData.success) {
      const { totalPomodoros } = statsData.stats;

      // Sessions today — count sessions created today
      const sessionsRes  = await fetch(`${API_BASE}/focus/sessions`, { headers: authHeaders() });
      const sessionsData = await sessionsRes.json();
      if (sessionsData.success) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todaySessions = sessionsData.sessions.filter(s => new Date(s.startedAt) >= today && s.completed);
        const todayPomodoros = todaySessions.reduce((sum, s) => sum + (s.pomodorosCompleted || 0), 0);
        const todayMinutes   = todaySessions.reduce((sum, s) => sum + (s.durationMinutes   || 0), 0);

        const sessionsEl   = document.getElementById('statSessions');
        const focusTimeEl  = document.getElementById('statFocusTime');
        if (sessionsEl)   sessionsEl.textContent  = todayPomodoros;
        if (focusTimeEl)  focusTimeEl.textContent = `${todayMinutes}m`;
      }
    }

    if (userData.success) {
      const streakEl = document.getElementById('statStreak');
      if (streakEl) streakEl.textContent = userData.user.streak ?? 0;
    }
  } catch (err) {
    console.warn('[Pomodoro] Could not load stats from backend:', err);
    // Fall back to local storage stats
    renderLocalStats();
  }
}

/* ============================================================
   BACKEND: Load user settings (pomodoro lengths)
   ============================================================ */
async function loadUserSettings() {
  try {
    const res  = await fetch(`${API_BASE}/auth/me`, { headers: authHeaders() });
    const data = await res.json();
    if (!data.success) return;

    const s = data.user.settings || {};
    if (s.pomodoroLength) MODES.focus.minutes = s.pomodoroLength;
    if (s.shortBreak)     MODES.short.minutes  = s.shortBreak;
    if (s.longBreak)      MODES.long.minutes   = s.longBreak;

    // Reset display with the new durations
    totalSeconds  = MODES[currentMode].minutes * 60;
    secondsLeft   = totalSeconds;
    updateDisplay();
  } catch (err) {
    console.warn('[Pomodoro] Could not load user settings:', err);
  }
}

/* ============================================================
   TIMER CONTROLS
   ============================================================ */
async function startTimer() {
  if (isRunning) return;
  isRunning = true;

  document.querySelector('.timer-ring-wrap')?.classList.add('running');
  const startPauseBtn = document.getElementById('startPauseBtn');
  if (startPauseBtn) {
    startPauseBtn.textContent = '⏸';
    startPauseBtn.setAttribute('aria-label', 'Pause');
  }

  // Open a backend session when the user starts a focus block
  const isFocusMode = currentMode.startsWith('focus');
  if (isFocusMode && !activeSessionId) {
    await apiStartSession();
  }

  timerInterval = setInterval(() => {
    secondsLeft--;
    updateDisplay();

    if (secondsLeft <= 0) {
      clearInterval(timerInterval);
      isRunning = false;
      onSessionComplete();
    }
  }, 1000);
}

function pauseTimer() {
  isRunning = false;
  clearInterval(timerInterval);
  document.querySelector('.timer-ring-wrap')?.classList.remove('running');

  const startPauseBtn = document.getElementById('startPauseBtn');
  if (startPauseBtn) {
    startPauseBtn.textContent = '▶';
    startPauseBtn.setAttribute('aria-label', 'Start');
  }
}

function resetTimer() {
  pauseTimer();

  // If abandoning a focus session, close it on backend
  if (currentMode.startsWith('focus') && activeSessionId) {
    apiEndSession();
  }

  totalSeconds = MODES[currentMode].minutes * 60;
  secondsLeft  = totalSeconds;
  updateDisplay();
}

async function onSessionComplete() {
  document.querySelector('.timer-ring-wrap')?.classList.remove('running');
  const startPauseBtn = document.getElementById('startPauseBtn');
  if (startPauseBtn) {
    startPauseBtn.textContent = '▶';
    startPauseBtn.setAttribute('aria-label', 'Start');
  }

  if (currentMode.startsWith('focus')) {
    pomodorosThisSession++;
    incrementLocalSessionStats();    // instant UI update
    await apiEndSession();           // persist to backend + refreshes stats
    playNotificationSound('focus');
    (typeof wlShowToast === 'function' ? wlShowToast : showToast)('🍅 Focus session complete! Take a break.');
  } else {
    breaksThisSession++;
    playNotificationSound('break');
    (typeof wlShowToast === 'function' ? wlShowToast : showToast)('☕ Break over! Back to focus.');
  }

  resetTimer();
}

/* ============================================================
   NOTIFICATION SOUND — delegates to global wlPlayAlarm if available
   Falls back to local Web Audio implementation.
   ============================================================ */
function playNotificationSound(type) {
  // Use the global function from global.js if available
  if (typeof wlPlayAlarm === 'function') {
    wlPlayAlarm(type);
    return;
  }
  // Local fallback
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime;
    const pattern = [
      { f: 880, d: 0 }, { f: 987.77, d: 0.1 }, { f: 1108.73, d: 0.2 }, { f: 1318.51, d: 0.3 }
    ];
    for (let i = 0; i < 4; i++) {
      const offset = i * 1.2;
      pattern.forEach(note => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.value = note.f;
        const startTime = t + offset + note.d;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.3, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.4);
        osc.start(startTime);
        osc.stop(startTime + 0.5);
      });
    }
  } catch (_) { /* ignore if audio not allowed */ }
}

/* ============================================================
   TOAST NOTIFICATION
   ============================================================ */
function showToast(message) {
  let toast = document.getElementById('pomodoroToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'pomodoroToast';
    toast.style.cssText = `
      position:fixed; bottom:24px; right:24px; z-index:9999;
      background:var(--surface-2, #1e1e2e); color:var(--text-primary, #fff);
      border:1px solid var(--accent, #00674f); border-radius:12px;
      padding:12px 20px; font-size:0.9rem; box-shadow:0 4px 20px rgba(0,0,0,0.4);
      transition:opacity .3s ease; opacity:0; pointer-events:none;
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = '1';
  setTimeout(() => { toast.style.opacity = '0'; }, 3500);
}

/* ============================================================
   MODE SWITCHING
   ============================================================ */
function switchMode(mode) {
  // End any open backend session when switching modes
  if (activeSessionId && currentMode.startsWith('focus')) apiEndSession();

  currentMode  = mode;
  totalSeconds = MODES[mode].minutes * 60;
  secondsLeft  = totalSeconds;
  pauseTimer();
  updateDisplay();

  document.querySelectorAll('.mode-card').forEach(card => {
    card.classList.toggle('active', card.dataset.mode === mode);
  });
}

function initModeCards() {
  document.querySelectorAll('.mode-card').forEach(card => {
    card.addEventListener('click', () => switchMode(card.dataset.mode));
  });
}

/* ============================================================
   CURRENT TASK (autosave to localStorage)
   ============================================================ */
function initCurrentTask() {
  const input = document.getElementById('currentTaskInput');
  if (!input) return;

  const saved = localStorage.getItem('wavelength_current_task');
  if (saved) input.value = saved;

  input.addEventListener('input', () => {
    localStorage.setItem('wavelength_current_task', input.value);
  });
}

/* ============================================================
   TASK LIST (localStorage — no backend model for focus tasks)
   ============================================================ */
const TASKS_KEY = 'wavelength_focus_tasks';

function getTasks()        { return JSON.parse(localStorage.getItem(TASKS_KEY) || '[]'); }
function saveTasks(tasks)  { localStorage.setItem(TASKS_KEY, JSON.stringify(tasks)); }

function renderTasks() {
  const list = document.getElementById('focusTaskList');
  if (!list) return;

  const tasks = getTasks();
  list.innerHTML = '';

  tasks.forEach(task => {
    const li = document.createElement('li');
    li.className = 'task-item';

    const checkbox      = document.createElement('input');
    checkbox.type       = 'checkbox';
    checkbox.id         = `focusTask-${task.id}`;
    checkbox.checked    = task.done;
    checkbox.addEventListener('change', () => toggleTask(task.id));

    const label = document.createElement('label');
    label.setAttribute('for', checkbox.id);
    label.textContent = task.text;

    const deleteBtn       = document.createElement('button');
    deleteBtn.className   = 'task-delete-btn';
    deleteBtn.textContent = '✕';
    deleteBtn.type        = 'button';
    deleteBtn.setAttribute('aria-label', 'Delete task');
    deleteBtn.addEventListener('click', () => deleteTask(task.id));

    li.appendChild(checkbox);
    li.appendChild(label);
    li.appendChild(deleteBtn);
    list.appendChild(li);
  });

  updateTasksCompletedStat(tasks);
}

function addTask(text) {
  const tasks = getTasks();
  tasks.push({ id: Date.now(), text, done: false });
  saveTasks(tasks);
  renderTasks();
}

function toggleTask(id) {
  const tasks = getTasks().map(t => t.id === id ? { ...t, done: !t.done } : t);
  saveTasks(tasks);
  renderTasks();
}

function deleteTask(id) {
  const tasks = getTasks().filter(t => t.id !== id);
  saveTasks(tasks);
  renderTasks();
}

function initTaskForm() {
  const form  = document.getElementById('addTaskForm');
  const input = document.getElementById('newTaskInput');
  if (!form || !input) return;

  form.addEventListener('submit', e => {
    e.preventDefault();
    const value = input.value.trim();
    if (!value) return;
    addTask(value);
    input.value = '';
  });
}

/* ============================================================
   SESSION STATISTICS — local fallback
   ============================================================ */
const STATS_KEY = 'wavelength_focus_stats';

function getLocalStats()        { return JSON.parse(localStorage.getItem(STATS_KEY) || '{"sessions":0,"focusMinutes":0}'); }
function saveLocalStats(stats)  { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); }

function incrementLocalSessionStats() {
  const stats = getLocalStats();
  stats.sessions    += 1;
  stats.focusMinutes += MODES[currentMode]?.minutes || 25;
  saveLocalStats(stats);
  renderLocalStats();
}

function renderLocalStats() {
  const stats      = getLocalStats();
  const sessionsEl  = document.getElementById('statSessions');
  const focusTimeEl = document.getElementById('statFocusTime');
  if (sessionsEl)   sessionsEl.textContent  = stats.sessions;
  if (focusTimeEl)  focusTimeEl.textContent = `${stats.focusMinutes}m`;
}

function updateTasksCompletedStat(tasks) {
  const doneCount = tasks.filter(t => t.done).length;
  const el = document.getElementById('statTasksDone');
  if (el) el.textContent = doneCount;
}

/* ============================================================
   MOTIVATIONAL QUOTE (random per page load)
   ============================================================ */
const QUOTES = [
  { text: 'The future depends on what you do today.',                                    attr: 'Mahatma Gandhi'    },
  { text: 'Small steps every day lead to big results.',                                  attr: 'Unknown'           },
  { text: 'Discipline is choosing between what you want now and what you want most.',    attr: 'Abraham Lincoln'   },
  { text: 'Focus on being productive instead of busy.',                                  attr: 'Tim Ferriss'       },
  { text: 'The secret of getting ahead is getting started.',                             attr: 'Mark Twain'        },
  { text: 'It always seems impossible until it\'s done.',                                attr: 'Nelson Mandela'    },
  { text: 'You don\'t have to be great to start, but you have to start to be great.',   attr: 'Zig Ziglar'        },
];

function renderQuote() {
  const quote   = QUOTES[Math.floor(Math.random() * QUOTES.length)];
  const quoteEl = document.getElementById('motivationQuote');
  const attrEl  = document.getElementById('motivationAttr');
  if (quoteEl) quoteEl.textContent = `"${quote.text}"`;
  if (attrEl)  attrEl.textContent  = `— ${quote.attr}`;
}

/* ============================================================
   INIT
   ============================================================ */
document.addEventListener('DOMContentLoaded', async () => {
  initRing();
  updateDisplay();
  initModeCards();
  initCurrentTask();
  initTaskForm();
  renderTasks();
  renderLocalStats();  // show local stats instantly while backend loads
  renderQuote();

  document.getElementById('startPauseBtn')?.addEventListener('click', () => {
    isRunning ? pauseTimer() : startTimer();
  });
  document.getElementById('resetBtn')?.addEventListener('click', resetTimer);

  // Load real data from backend in background
  await loadUserSettings();
  await loadStatsFromBackend();
});