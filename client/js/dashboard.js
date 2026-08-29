/* ============================================
   WAVELENGTH — DASHBOARD.JS
   Connects to GET /api/dashboard and populates
   all widgets from real MongoDB data.
   Falls back gracefully when data is empty.
============================================ */

// ── API URL ──────────────────────────────────────────────────
const DASH_API =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.protocol === "file:"
    ? "http://localhost:5000/api"
    : window.WAVELENGTH_API_URL || "https://wvl-try.onrender.com/api";

function setLoadingState() {
  const list = document.querySelector(".task-list");
  if (list) {
    list.innerHTML = `
      <li class="task-item task-empty">
        <span style="color: var(--muted); font-size: 0.9rem;">Loading your dashboard…</span>
      </li>
    `;
  }

  const continueGrid = document.querySelector(".continue-grid");
  if (continueGrid) {
    continueGrid.innerHTML = `
      <div class="continue-card" data-accent="progress">
        <span class="continue-subject">Loading</span>
        <span class="continue-topic">Fetching your latest progress…</span>
        <a href="progress.html" class="continue-btn">View Progress</a>
      </div>
    `;
  }

  const musicTitle = document.querySelector(".music-title");
  if (musicTitle) musicTitle.textContent = "Loading...";

  const musicArtist = document.querySelector(".music-artist");
  if (musicArtist) musicArtist.textContent = "Fetching music preview…";

  document.querySelectorAll(".stat-value").forEach((value) => {
    value.textContent = "—";
  });

  document.querySelectorAll(".stat-trend").forEach((trend) => {
    trend.textContent = "Loading...";
  });
}

// ── GREETING ─────────────────────────────────────────────────
function setGreeting(name) {
  const hour = new Date().getHours();
  let timeOfDay = "Good Evening";
  if (hour < 12) timeOfDay = "Good Morning";
  else if (hour < 18) timeOfDay = "Good Afternoon";

  const greetingEl = document.getElementById("greeting");
  const displayName =
    name || getUserProfile()?.name || getUserProfile()?.username || "there";

  if (greetingEl) {
    greetingEl.innerHTML = `${timeOfDay}, <span id="userName">${displayName}</span> 👋`;
  }
}

// ── STAT CARDS ───────────────────────────────────────────────
function renderStats(dashboard) {
  const { user, focus, goals, analytics, streak } = dashboard;

  const values = document.querySelectorAll(".stat-value");
  const trends = document.querySelectorAll(".stat-trend");

  if (values.length >= 4) {
    const currentStreak = streak?.current ?? user?.streak ?? 0;
    values[0].textContent = currentStreak;
    if (trends[0])
      trends[0].textContent =
        currentStreak > 0
          ? `${currentStreak} day streak 🔥`
          : "Start your streak!";

    // Use whichever is bigger: pure focus session hours or analytics-tracked study hours
    const weeklyHours = Math.max(
      focus?.weeklyHours ?? 0,
      focus?.weeklyStudyHours ?? 0,
    );
    values[1].textContent = `${weeklyHours}h`;
    if (trends[1])
      trends[1].textContent = `${analytics?.daysActive || 0} active days`;

    values[2].textContent = user?.level || 1;
    if (trends[2]) trends[2].textContent = `${user?.xp || 0} XP earned`;

    values[3].textContent = goals?.completedCount || 0;
    if (trends[3])
      trends[3].textContent = `${goals?.activeCount || 0} goals in progress`;
  }
}

// ── TODAY'S TASKS ────────────────────────────────────────────
function renderTodaysTasks(planner) {
  const list = document.querySelector(".task-list");
  if (!list) return;

  const tasks = planner?.todaysTasks || [];

  if (tasks.length === 0) {
    list.innerHTML = `
      <li class="task-item task-empty">
        <span style="color: var(--muted); font-size: 0.9rem;">No tasks scheduled for today 🎉</span>
      </li>
    `;
    return;
  }

  list.innerHTML = tasks
    .map((task, i) => {
      const id = `dash-task-${i}`;
      const label = task.title || task.description || "Task";
      return `
      <li class="task-item">
        <input type="checkbox" id="${id}">
        <label for="${id}">${label}</label>
      </li>
    `;
    })
    .join("");

  initTaskPersistence();
}

// ── TASK PERSISTENCE (checkbox state per day) ─────────────────
function initTaskPersistence() {
  const checkboxes = document.querySelectorAll(
    '.task-item input[type="checkbox"]',
  );
  const storageKey = `wavelength_tasks_${new Date().toDateString()}`;

  const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
  checkboxes.forEach((box) => {
    if (saved[box.id]) box.checked = true;
    box.addEventListener("change", () => {
      const state = JSON.parse(localStorage.getItem(storageKey) || "{}");
      state[box.id] = box.checked;
      localStorage.setItem(storageKey, JSON.stringify(state));
    });
  });
}

// ── GOALS PREVIEW ────────────────────────────────────────────
function renderGoalsPreview(goals) {
  const continueGrid = document.querySelector(".continue-grid");
  if (!continueGrid) return;

  const active = goals?.active || [];
  if (active.length === 0) {
    continueGrid.innerHTML = `
      <div class="continue-card" data-accent="progress">
        <span class="continue-subject">No progress yet</span>
        <span class="continue-topic">Start studying to build momentum.</span>
        <a href="progress.html" class="continue-btn">Check Progress</a>
      </div>
    `;
    return;
  }

  const priorityColors = {
    high: "#--accent-music",
    medium: "#D4AF37",
    low: "#00674F",
  };

  continueGrid.innerHTML = active
    .slice(0, 3)
    .map((goal) => {
      const color = priorityColors[goal.priority] || "#5B7CFA";
      const deadlineText = goal.targetDate
        ? `Due ${new Date(goal.targetDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
        : "No deadline";
      return `
      <div class="continue-card" data-accent="progress">
        <span class="continue-subject">${goal.category?.charAt(0).toUpperCase() + (goal.category?.slice(1) || "") || "Progress"}</span>
        <span class="continue-topic">${goal.title}</span>
        <div class="continue-bar">
          <div class="continue-bar-fill" style="width: ${goal.progress || 0}%; background: ${color};"></div>
        </div>
        <span style="font-size: 0.75rem; color: var(--muted); margin-bottom: 4px;">${deadlineText} · ${goal.progress || 0}%</span>
        <a href="progress.html" class="continue-btn">View Progress</a>
      </div>
    `;
    })
    .join("");
}

function renderMusicPreview(music) {
  const titleEl = document.querySelector(".music-title");
  const artistEl = document.querySelector(".music-artist");

  const fallbackTitle = "No playlists yet";
  const fallbackArtist = "Pick a playlist to set your focus mood";

  const current = music?.lastPlaylistPlayed || music?.favouritePlaylist || null;

  if (titleEl) titleEl.textContent = current?.title || fallbackTitle;
  if (artistEl) artistEl.textContent = current?.description || fallbackArtist;
}

// ── MOTIVATION QUOTE ─────────────────────────────────────────
const QUOTES = [
  {
    text: "Success is the sum of small efforts, repeated day in and day out.",
    attr: "Robert Collier",
  },
  { text: "The future depends on what you do today.", attr: "Mahatma Gandhi" },
  { text: "Small steps every day lead to big results.", attr: "Unknown" },
  {
    text: "Discipline is choosing between what you want now and what you want most.",
    attr: "Abraham Lincoln",
  },
  { text: "Focus on being productive instead of busy.", attr: "Tim Ferriss" },
  {
    text: "The secret of getting ahead is getting started.",
    attr: "Mark Twain",
  },
  {
    text: "Don't watch the clock; do what it does. Keep going.",
    attr: "Sam Levenson",
  },
  { text: "Education is the passport to the future.", attr: "Malcolm X" },
  {
    text: "It always seems impossible until it's done.",
    attr: "Nelson Mandela",
  },
  {
    text: "The only way to do great work is to love what you do.",
    attr: "Steve Jobs",
  },
];

function renderMotivationQuote() {
  const quoteEl = document.querySelector(".motivation-quote");
  const attrEl = document.querySelector(".motivation-attr");
  const q = QUOTES[Math.floor(Math.random() * QUOTES.length)];
  if (quoteEl) quoteEl.textContent = `"${q.text}"`;
  if (attrEl) attrEl.textContent = `— ${q.attr}`;
}

// ── FETCH & POPULATE ALL WIDGETS ─────────────────────────────
async function loadDashboard() {
  setLoadingState();

  const token = getAuthToken();

  if (!token) {
    setGreeting();
    renderTodaysTasks({ todaysTasks: [] });
    renderGoalsPreview({ active: [] });
    renderMusicPreview({});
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
      setGreeting();
      renderTodaysTasks({ todaysTasks: [] });
      renderGoalsPreview({ active: [] });
      renderMusicPreview({});
      renderMotivationQuote();
      return;
    }

    const { dashboard } = data;

    setGreeting(dashboard.user?.name || dashboard.user?.username);
    renderStats(dashboard);
    renderTodaysTasks(dashboard.planner);
    renderGoalsPreview(dashboard.goals);
    renderMusicPreview(dashboard.music);
    renderMotivationQuote();
  } catch (err) {
    console.warn("Dashboard fetch failed; using local fallback.", err.message);
    setGreeting();
    renderTodaysTasks({ todaysTasks: [] });
    renderGoalsPreview({ active: [] });
    renderMusicPreview({});
    renderMotivationQuote();
  }
}

// ── INIT ─────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  if (typeof redirectIfLoggedOut === "function") {
    redirectIfLoggedOut();
  }

  setGreeting();
  loadDashboard();
  renderMotivationQuote();
});
