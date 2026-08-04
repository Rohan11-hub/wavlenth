/* ============================================
   WAVELENGTH — POMODORO.JS
   Focus page logic: timer engine, session
   modes, task list, current task, stats,
   motivational quote. Auth/theme/logout
   handled by auth.js / theme.js.
============================================ */

// ============================
// ROUTE PROTECTION
// ============================
redirectIfLoggedOut();

/* ============================================================
   TIMER STATE
   ============================================================ */
const MODES = {
  focus: { minutes: 25, label: 'Focus' },
  short: { minutes: 5, label: 'Short Break' },
  long: { minutes: 15, label: 'Long Break' },
};

let currentMode = 'focus';
let totalSeconds = MODES.focus.minutes * 60;
let secondsLeft = totalSeconds;
let timerInterval = null;
let isRunning = false;

/* ============================================================
   TIMER RING SETUP
   ============================================================ */
const progressCircle = document.getElementById('timerProgress');
const RADIUS = 100;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function initRing() {
  if (!progressCircle) return;
  progressCircle.style.strokeDasharray = `${CIRCUMFERENCE}`;
  progressCircle.style.strokeDashoffset = '0';
}

function updateRing() {
  if (!progressCircle) return;
  const fraction = secondsLeft / totalSeconds;
  const offset = CIRCUMFERENCE * (1 - fraction);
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
   TIMER CONTROLS
   ============================================================ */
function startTimer() {
  if (isRunning) return;
  isRunning = true;

  document.querySelector('.timer-ring-wrap')?.classList.add('running');

  const startPauseBtn = document.getElementById('startPauseBtn');
  if (startPauseBtn) {
    startPauseBtn.textContent = '⏸';
    startPauseBtn.setAttribute('aria-label', 'Pause');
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
  totalSeconds = MODES[currentMode].minutes * 60;
  secondsLeft = totalSeconds;
  updateDisplay();
}

function onSessionComplete() {
  document.querySelector('.timer-ring-wrap')?.classList.remove('running');
  const startPauseBtn = document.getElementById('startPauseBtn');
  if (startPauseBtn) {
    startPauseBtn.textContent = '▶';
    startPauseBtn.setAttribute('aria-label', 'Start');
  }

  if (currentMode === 'focus') {
    incrementSessionStats();
  }

  resetTimer();
}

/* ============================================================
   MODE SWITCHING
   ============================================================ */
function switchMode(mode) {
  currentMode = mode;
  totalSeconds = MODES[mode].minutes * 60;
  secondsLeft = totalSeconds;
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
   CURRENT TASK (autosave)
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
   TASK LIST (add / complete / delete)
   ============================================================ */
const TASKS_KEY = 'wavelength_focus_tasks';

function getTasks() {
  return JSON.parse(localStorage.getItem(TASKS_KEY) || '[]');
}

function saveTasks(tasks) {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
}

function renderTasks() {
  const list = document.getElementById('focusTaskList');
  if (!list) return;

  const tasks = getTasks();
  list.innerHTML = '';

  tasks.forEach(task => {
    const li = document.createElement('li');
    li.className = 'task-item';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = `focusTask-${task.id}`;
    checkbox.checked = task.done;
    checkbox.addEventListener('change', () => toggleTask(task.id));

    const label = document.createElement('label');
    label.setAttribute('for', checkbox.id);
    label.textContent = task.text;

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'task-delete-btn';
    deleteBtn.textContent = '✕';
    deleteBtn.type = 'button';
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
  const tasks = getTasks().map(t =>
    t.id === id ? { ...t, done: !t.done } : t
  );
  saveTasks(tasks);
  renderTasks();
}

function deleteTask(id) {
  const tasks = getTasks().filter(t => t.id !== id);
  saveTasks(tasks);
  renderTasks();
}

function initTaskForm() {
  const form = document.getElementById('addTaskForm');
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
   SESSION STATISTICS (placeholder-backed, persisted daily)
   ============================================================ */
const STATS_KEY = 'wavelength_focus_stats';

function getStats() {
  return JSON.parse(localStorage.getItem(STATS_KEY) || '{"sessions":0,"focusMinutes":0}');
}

function saveStats(stats) {
  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

function incrementSessionStats() {
  const stats = getStats();
  stats.sessions += 1;
  stats.focusMinutes += MODES.focus.minutes;
  saveStats(stats);
  renderStats();
}

function renderStats() {
  const stats = getStats();
  const sessionsEl = document.getElementById('statSessions');
  const focusTimeEl = document.getElementById('statFocusTime');

  if (sessionsEl) sessionsEl.textContent = stats.sessions;
  if (focusTimeEl) focusTimeEl.textContent = `${stats.focusMinutes}m`;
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
  { text: 'The future depends on what you do today.', attr: 'Mahatma Gandhi' },
  { text: 'Small steps every day lead to big results.', attr: 'Unknown' },
  { text: 'Discipline is choosing between what you want now and what you want most.', attr: 'Abraham Lincoln' },
  { text: 'Focus on being productive instead of busy.', attr: 'Tim Ferriss' },
  { text: 'The secret of getting ahead is getting started.', attr: 'Mark Twain' },
];

function renderQuote() {
  const quote = QUOTES[Math.floor(Math.random() * QUOTES.length)];
  const quoteEl = document.getElementById('motivationQuote');
  const attrEl = document.getElementById('motivationAttr');
  if (quoteEl) quoteEl.textContent = `"${quote.text}"`;
  if (attrEl) attrEl.textContent = `— ${quote.attr}`;
}

/* ============================================================
   INIT
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  initRing();
  updateDisplay();
  initModeCards();
  initCurrentTask();
  initTaskForm();
  renderTasks();
  renderStats();
  renderQuote();

  document.getElementById('startPauseBtn')?.addEventListener('click', () => {
    isRunning ? pauseTimer() : startTimer();
  });

  document.getElementById('resetBtn')?.addEventListener('click', resetTimer);
});