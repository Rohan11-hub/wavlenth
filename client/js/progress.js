/* ============================================
   WAVELENGTH — PROGRESS PAGE LOGIC
   Handles: tab switching, overview, planner,
   goals, and analytics tabs.
============================================ */

// ── API BASE (comes from auth.js which loads first) ──────────

// ── TAB SWITCHING ────────────────────────────────────────────
let plannerInitialized = false;
let overviewLoaded = false;

function switchTab(tabName) {
  document
    .querySelectorAll(".progress-tab")
    .forEach((t) => t.classList.remove("active"));
  document.querySelectorAll(".progress-pane").forEach((p) => {
    p.style.display = "none";
    p.classList.remove("active");
  });

  const btn = document.querySelector(`.progress-tab[data-tab="${tabName}"]`);
  const pane = document.getElementById(`tab-${tabName}`);
  if (btn) btn.classList.add("active");
  if (pane) {
    pane.style.display = "block";
    pane.classList.add("active");
  }

  // When planner is opened from overview, make sure it's initialized
  if (tabName === "planner") {
    if (!plannerInitialized) {
      initPlanner();
      plannerInitialized = true;
    } else {
      renderMiniCal();
      renderTasks();
    }
  }

  // When overview is re-activated, sync today's task list from plannerState
  // so tasks added in the Planner tab immediately appear here
  if (tabName === "overview" && overviewLoaded) {
    syncOverviewTasks();
  }
}

function initTabs() {
  document.querySelectorAll(".progress-tab").forEach((tab) => {
    tab.addEventListener("click", () => switchTab(tab.dataset.tab));
  });
}

// ── OVERVIEW ─────────────────────────────────────────────────
async function fetchOverview() {
  const token = getAuthToken();
  if (!token) return;

  try {
    const res = await fetch(`${API_BASE_URL}/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok && data.success) renderOverview(data.dashboard);
  } catch (e) {
    console.warn("[Progress] Overview fetch error:", e.message);
  }
}

function renderOverview(d) {
  overviewLoaded = true;
  // Stats
  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  set("ovStreak", `${d.streak?.current || 0} 🔥`);
  set("ovHours", `${d.focus?.weeklyHours || 0}h`);
  set("ovGoals", d.goals?.activeCount || 0);
  set("ovTasks", d.planner?.todayTaskCount || 0);
  set("ovWeekHours", `${d.focus?.weeklyHours || 0}h`);
  set("ovWeekPomodoros", d.analytics?.weeklyPomodoros || 0);
  set("ovDaysActive", d.analytics?.daysActive || 0);

  // Today's tasks — render from dashboard data initially
  const taskList = document.getElementById("ovTaskList");
  if (taskList) {
    const tasks = d.planner?.todaysTasks || [];
    renderOverviewTaskList(taskList, tasks);
  }

  // Active goals
  const goalList = document.getElementById("ovGoalList");
  if (goalList) {
    const goals = d.goals?.active || [];
    if (goals.length === 0) {
      goalList.innerHTML = '<li class="ov-empty">No active goals yet.</li>';
    } else {
      goalList.innerHTML = goals
        .slice(0, 4)
        .map(
          (g) =>
            `<li>🎯 <span>${g.title}</span> <span style="margin-left:auto;color:var(--accent-progress)">${g.progress || 0}%</span></li>`,
        )
        .join("");
    }
  }

  // Deadlines
  const dlList = document.getElementById("ovDeadlineList");
  if (dlList) {
    const upcoming = d.planner?.upcomingTasks || [];
    if (upcoming.length === 0) {
      dlList.innerHTML = '<li class="ov-empty">No upcoming deadlines.</li>';
    } else {
      dlList.innerHTML = upcoming
        .slice(0, 4)
        .map((t) => {
          const date = t.dueDate
            ? new Date(t.dueDate).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })
            : "";
          return `<li>📅 <span>${t.title}</span><span style="margin-left:auto;color:var(--muted)">${date}</span></li>`;
        })
        .join("");
    }
  }
}

/* Render the overview task list from any task array */
function renderOverviewTaskList(taskListEl, tasks) {
  if (!taskListEl) return;
  if (!tasks || tasks.length === 0) {
    taskListEl.innerHTML = '<li class="ov-empty">No tasks for today 🎉</li>';
  } else {
    taskListEl.innerHTML = tasks
      .map(
        (t) => `<li>${t.completed ? "✅" : "⬜"} <span>${t.title}</span></li>`,
      )
      .join("");
  }
}

/* Sync the overview task list from plannerState (called on tab switch) */
function syncOverviewTasks() {
  const taskListEl = document.getElementById("ovTaskList");
  if (!taskListEl) return;

  // Filter plannerState tasks for today
  const todayStr = formatDateStr(new Date());
  const todayTasks = plannerState.tasks.filter((t) => {
    return (t.dueDate || "").split("T")[0] === todayStr;
  });

  renderOverviewTaskList(taskListEl, todayTasks);

  // Also update the task count badge
  const countEl = document.getElementById("ovTasks");
  if (countEl)
    countEl.textContent = todayTasks.filter((t) => !t.completed).length;
}

// ── PLANNER ──────────────────────────────────────────────────
let plannerState = {
  selectedDate: new Date(),
  calViewDate: new Date(),
  tasks: [],
  filter: "all",
};

function formatDateStr(date) {
  return date.toISOString().split("T")[0];
}

function initPlanner() {
  renderMiniCal();
  fetchPlannerTasks();

  document.getElementById("calPrev")?.addEventListener("click", () => {
    plannerState.calViewDate.setMonth(plannerState.calViewDate.getMonth() - 1);
    renderMiniCal();
  });
  document.getElementById("calNext")?.addEventListener("click", () => {
    plannerState.calViewDate.setMonth(plannerState.calViewDate.getMonth() + 1);
    renderMiniCal();
  });

  document
    .getElementById("addTaskBtn")
    ?.addEventListener("click", () => openTaskModal(null));
  document
    .getElementById("taskModalClose")
    ?.addEventListener("click", closeTaskModal);
  document
    .getElementById("taskModalCancel")
    ?.addEventListener("click", closeTaskModal);
  document
    .getElementById("taskForm")
    ?.addEventListener("submit", handleTaskSubmit);

  document.querySelectorAll(".filter-pill[data-filter]").forEach((pill) => {
    pill.addEventListener("click", () => {
      document
        .querySelectorAll(".filter-pill[data-filter]")
        .forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      plannerState.filter = pill.dataset.filter;
      renderTasks();
    });
  });
}

async function fetchPlannerTasks() {
  const token = getAuthToken();
  if (!token) return;
  try {
    const res = await fetch(`${API_BASE_URL}/planner`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok && data.success) {
      plannerState.tasks = data.tasks || data.data || [];
      renderTasks();
      renderMiniCal(); // refresh dots
    }
  } catch (e) {
    console.warn("[Progress] Planner fetch error:", e.message);
  }
}

function renderMiniCal() {
  const grid = document.getElementById("calGrid");
  const label = document.getElementById("calMonthLabel");
  if (!grid) return;

  const viewDate = plannerState.calViewDate;
  const today = new Date();
  const todayStr = formatDateStr(today);
  const selectedStr = formatDateStr(plannerState.selectedDate);

  label.textContent = viewDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Get dates with tasks for dots
  const taskDates = new Set(
    plannerState.tasks.map((t) => t.dueDate?.split("T")[0]).filter(Boolean),
  );

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const dayNames = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  grid.innerHTML = dayNames
    .map((d) => `<div class="cal-day-label">${d}</div>`)
    .join("");

  // Empty cells before first day
  for (let i = 0; i < firstDay; i++) {
    grid.innerHTML += '<div class="cal-day empty"></div>';
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const isToday = dateStr === todayStr;
    const isSelected = dateStr === selectedStr;
    const hasTasks = taskDates.has(dateStr);
    const classes = [
      "cal-day",
      isToday ? "today" : "",
      isSelected ? "selected" : "",
      hasTasks ? "has-tasks" : "",
    ]
      .filter(Boolean)
      .join(" ");

    grid.innerHTML += `<div class="${classes}" data-date="${dateStr}">${day}</div>`;
  }

  // Click to select day
  grid.querySelectorAll(".cal-day:not(.empty)").forEach((cell) => {
    cell.addEventListener("click", () => {
      plannerState.selectedDate = new Date(cell.dataset.date + "T12:00:00");
      updatePlannerDateLabel();
      renderMiniCal();
      renderTasks();
    });
  });

  updatePlannerDateLabel();
}

function updatePlannerDateLabel() {
  const sel = plannerState.selectedDate;
  const today = new Date();
  const isToday = formatDateStr(sel) === formatDateStr(today);
  const label = isToday
    ? "Today"
    : sel.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      });
  const el = document.getElementById("plannerDateLabel");
  const heading = document.getElementById("plannerDateHeading");
  if (el) el.textContent = label;
  if (heading)
    heading.textContent = isToday
      ? "today"
      : sel.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function renderTasks() {
  const list = document.getElementById("plannerTaskList");
  if (!list) return;
  const selStr = formatDateStr(plannerState.selectedDate);

  let filtered = plannerState.tasks.filter((t) => {
    const tDate = (t.dueDate || "").split("T")[0];
    return tDate === selStr;
  });

  if (plannerState.filter !== "all") {
    filtered = filtered.filter((t) => t.type === plannerState.filter);
  }

  if (filtered.length === 0) {
    list.innerHTML = '<li class="task-empty">No tasks for this date.</li>';
  } else {
    list.innerHTML = filtered
      .map((t) => {
        const typeClass = ["exam", "assignment", "revision"].includes(t.type)
          ? t.type
          : "";
        return `
        <li class="task-item ${t.completed ? "completed" : ""}" data-id="${t._id}">
          <div class="task-check" data-id="${t._id}" title="Toggle complete"></div>
          <div class="task-info">
            <div class="task-title">${t.title}</div>
            <div class="task-meta">${t.notes || ""}</div>
          </div>
          ${t.type ? `<span class="task-type-badge ${typeClass}">${t.type}</span>` : ""}
          <div class="task-actions">
            <button class="task-action-btn edit-task-btn" data-id="${t._id}" title="Edit">✏️</button>
            <button class="task-action-btn delete delete-task-btn" data-id="${t._id}" title="Delete">🗑</button>
          </div>
        </li>`;
      })
      .join("");
  }

  // Bind events
  list.querySelectorAll(".task-check").forEach((check) => {
    check.addEventListener("click", () => toggleTaskComplete(check.dataset.id));
  });
  list.querySelectorAll(".edit-task-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const task = plannerState.tasks.find((t) => t._id === btn.dataset.id);
      if (task) openTaskModal(task);
    });
  });
  list.querySelectorAll(".delete-task-btn").forEach((btn) => {
    btn.addEventListener("click", () => deleteTask(btn.dataset.id));
  });

  // Keep overview in sync — always reflect latest task state
  if (overviewLoaded) syncOverviewTasks();
}

function openTaskModal(task) {
  document.getElementById("taskModal")?.classList.remove("hidden");
  document.getElementById("taskModalTitle").textContent = task
    ? "Edit Task"
    : "Add Task";
  document.getElementById("taskId").value = task?._id || "";
  document.getElementById("taskTitle").value = task?.title || "";
  document.getElementById("taskType").value = task?.type || "task";
  document.getElementById("taskDueDate").value = (
    task?.dueDate || formatDateStr(plannerState.selectedDate)
  ).split("T")[0];
  document.getElementById("taskNotes").value = task?.notes || "";
}

function closeTaskModal() {
  document.getElementById("taskModal")?.classList.add("hidden");
}

async function handleTaskSubmit(e) {
  e.preventDefault();
  const token = getAuthToken();
  if (!token) return;

  const id = document.getElementById("taskId").value;
  const body = {
    title: document.getElementById("taskTitle").value,
    type: document.getElementById("taskType").value,
    dueDate: document.getElementById("taskDueDate").value,
    notes: document.getElementById("taskNotes").value,
  };

  try {
    const url = id
      ? `${API_BASE_URL}/planner/${id}`
      : `${API_BASE_URL}/planner`;
    const method = id ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (res.ok) {
      if (id) {
        plannerState.tasks = plannerState.tasks.map((t) =>
          t._id === id ? data.task || data.data || t : t,
        );
      } else {
        plannerState.tasks.push(data.task || data.data);
      }
      closeTaskModal();
      renderTasks();
      renderMiniCal();
    }
  } catch (e) {
    console.error("[Progress] Task save error:", e.message);
  }
}

async function toggleTaskComplete(id) {
  const token = getAuthToken();
  if (!token) return;
  try {
    const res = await fetch(`${API_BASE_URL}/planner/${id}/complete`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      plannerState.tasks = plannerState.tasks.map((t) =>
        t._id === id ? { ...t, completed: !t.completed } : t,
      );
      renderTasks();
    }
  } catch (e) {
    console.error("[Progress] Toggle task error:", e.message);
  }
}

async function deleteTask(id) {
  const token = getAuthToken();
  if (!token) return;
  if (!confirm("Delete this task?")) return;
  try {
    const res = await fetch(`${API_BASE_URL}/planner/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      plannerState.tasks = plannerState.tasks.filter((t) => t._id !== id);
      renderTasks();
      renderMiniCal();
    }
  } catch (e) {
    console.error("[Progress] Delete task error:", e.message);
  }
}

// ── GOALS ─────────────────────────────────────────────────────
let goalsState = { goals: [], filter: "all" };

function initGoals() {
  fetchGoals();
  document
    .getElementById("addGoalBtn")
    ?.addEventListener("click", () => openGoalModal(null));
  document
    .getElementById("goalModalClose")
    ?.addEventListener("click", closeGoalModal);
  document
    .getElementById("goalModalCancel")
    ?.addEventListener("click", closeGoalModal);
  document
    .getElementById("goalForm")
    ?.addEventListener("submit", handleGoalSubmit);

  document.querySelectorAll(".filter-pill[data-gfilter]").forEach((pill) => {
    pill.addEventListener("click", () => {
      document
        .querySelectorAll(".filter-pill[data-gfilter]")
        .forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      goalsState.filter = pill.dataset.gfilter;
      renderGoals();
    });
  });
}

async function fetchGoals() {
  const token = getAuthToken();
  if (!token) return;
  try {
    const res = await fetch(`${API_BASE_URL}/goals`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok && data.success) {
      goalsState.goals = data.goals || data.data || [];
      renderGoals();
    }
  } catch (e) {
    console.warn("[Progress] Goals fetch error:", e.message);
  }
}

function renderGoals() {
  const grid = document.getElementById("goalsGrid");
  if (!grid) return;

  let display = goalsState.goals;
  if (goalsState.filter === "active")
    display = display.filter((g) => !g.completed);
  if (goalsState.filter === "completed")
    display = display.filter((g) => g.completed);

  const active = goalsState.goals.filter((g) => !g.completed).length;
  const completed = goalsState.goals.filter((g) => g.completed).length;
  const avgProgress = goalsState.goals.length
    ? Math.round(
        goalsState.goals.reduce((s, g) => s + (g.progress || 0), 0) /
          goalsState.goals.length,
      )
    : 0;

  const s = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };
  s("activeGoalsCount", active);
  s("completedGoalsCount", completed);
  s("overallGoalsPercent", `${avgProgress}%`);

  if (display.length === 0) {
    grid.innerHTML = '<p class="goals-empty">No goals here yet.</p>';
    return;
  }

  grid.innerHTML = display
    .map((g) => {
      const progress = g.progress || 0;
      const deadline = g.targetDate
        ? new Date(g.targetDate).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })
        : "No deadline";
      const priorityClass =
        g.priority === "high"
          ? "priority-high"
          : g.priority === "low"
            ? "priority-low"
            : "priority-medium";
      return `
      <div class="goal-card ${g.completed ? "completed" : ""}">
        <div class="goal-card-header">
          <div class="goal-title">${g.title}</div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
            <span class="goal-priority-badge ${priorityClass}">${g.priority || "medium"}</span>
            <span class="goal-category">${g.category || "general"}</span>
          </div>
        </div>
        <div class="goal-progress-label">
          <span>Progress</span><span>${progress}%</span>
        </div>
        <div class="goal-progress-bar-wrap">
          <div class="goal-progress-bar" style="width:${progress}%"></div>
        </div>
        <div class="goal-deadline">📅 Deadline: <span>${deadline}</span></div>
        <div class="goal-card-actions">
          ${!g.completed ? `<button class="goal-action-btn complete-btn" data-id="${g._id}">✓ Mark Done</button>` : ""}
          <button class="goal-action-btn edit-goal-btn" data-id="${g._id}">✏️ Edit</button>
          <button class="goal-action-btn delete-btn" data-id="${g._id}">🗑</button>
        </div>
      </div>`;
    })
    .join("");

  grid.querySelectorAll(".complete-btn").forEach((btn) => {
    btn.addEventListener("click", () =>
      updateGoalProgress(btn.dataset.id, 100, true),
    );
  });
  grid.querySelectorAll(".edit-goal-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const goal = goalsState.goals.find((g) => g._id === btn.dataset.id);
      if (goal) openGoalModal(goal);
    });
  });
  grid.querySelectorAll(".delete-btn").forEach((btn) => {
    btn.addEventListener("click", () => deleteGoal(btn.dataset.id));
  });
}

function openGoalModal(goal) {
  document.getElementById("goalModal")?.classList.remove("hidden");
  document.getElementById("goalModalTitle").textContent = goal
    ? "Edit Goal"
    : "New Goal";
  document.getElementById("goalId").value = goal?._id || "";
  document.getElementById("goalTitle").value = goal?.title || "";
  document.getElementById("goalCategory").value = goal?.category || "academic";
  document.getElementById("goalTargetDate").value = (
    goal?.targetDate || ""
  ).split("T")[0];
  document.getElementById("goalPriority").value = goal?.priority || "medium";
  document.getElementById("goalProgress").value = goal?.progress || 0;
}

function closeGoalModal() {
  document.getElementById("goalModal")?.classList.add("hidden");
}

async function handleGoalSubmit(e) {
  e.preventDefault();
  const token = getAuthToken();
  if (!token) return;

  const id = document.getElementById("goalId").value;
  const body = {
    title: document.getElementById("goalTitle").value,
    category: document.getElementById("goalCategory").value,
    targetDate: document.getElementById("goalTargetDate").value,
    priority: document.getElementById("goalPriority").value,
    progress: Number(document.getElementById("goalProgress").value),
  };

  try {
    const url = id ? `${API_BASE_URL}/goals/${id}` : `${API_BASE_URL}/goals`;
    const method = id ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (res.ok) {
      if (id) {
        goalsState.goals = goalsState.goals.map((g) =>
          g._id === id ? data.goal || data.data || g : g,
        );
      } else {
        goalsState.goals.push(data.goal || data.data);
      }
      closeGoalModal();
      renderGoals();
    }
  } catch (e) {
    console.error("[Progress] Goal save error:", e.message);
  }
}

async function updateGoalProgress(id, progress, completed) {
  const token = getAuthToken();
  if (!token) return;
  try {
    const res = await fetch(`${API_BASE_URL}/goals/${id}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ progress, completed }),
    });
    const data = await res.json();
    if (res.ok) {
      goalsState.goals = goalsState.goals.map((g) =>
        g._id === id ? data.goal || data.data || g : g,
      );
      renderGoals();
    }
  } catch (e) {
    console.error("[Progress] Update goal error:", e.message);
  }
}

async function deleteGoal(id) {
  const token = getAuthToken();
  if (!token) return;
  if (!confirm("Delete this goal?")) return;
  try {
    const res = await fetch(`${API_BASE_URL}/goals/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      goalsState.goals = goalsState.goals.filter((g) => g._id !== id);
      renderGoals();
    }
  } catch (e) {
    console.error("[Progress] Delete goal error:", e.message);
  }
}

// ── ANALYTICS ────────────────────────────────────────────────
let studyChart = null;
let pomodoroChart = null;

async function fetchAnalytics() {
  const token = getAuthToken();
  if (!token) return;
  try {
    const res = await fetch(`${API_BASE_URL}/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok && data.success) renderAnalytics(data.dashboard);
  } catch (e) {
    console.warn("[Progress] Analytics fetch error:", e.message);
  }
}

function renderAnalytics(d) {
  const a = d.analytics || {};
  const f = d.focus || {};
  const g = d.goals || {};

  const s = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };
  s("aWeekHours", `${f.weeklyHours || a.weeklyHours || 0}h`);
  s("aPomodoros", a.weeklyPomodoros || f.weeklyPomodoros || 0);
  s("aTasksDone", a.weeklyTasksCompleted || 0);
  s("aDaysActive", a.daysActive || 0);
  s("aProductivity", a.productivityScore || 0);
  s("analyticsTrend", a.weeklyTrend || "Keep studying to build your trend!");
  s("analyticsCompletion", `${a.completionRate || 0}%`);

  const chartData = a.chartData || [];
  const labels = chartData.map((d) => {
    const dt = new Date(d.date);
    return dt.toLocaleDateString("en-US", { weekday: "short" });
  });
  const studyHours = chartData.map((d) => d.studyHours || 0);
  const pomodoros = chartData.map((d) => d.pomodoros || 0);

  const chartOptions = (label, color) => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      x: {
        ticks: {
          color: "#A3A3A3",
          font: { family: "JetBrains Mono", size: 10 },
        },
        grid: { color: "rgba(255,255,255,0.04)" },
      },
      y: {
        ticks: {
          color: "#A3A3A3",
          font: { family: "JetBrains Mono", size: 10 },
        },
        grid: { color: "rgba(255,255,255,0.04)" },
        beginAtZero: true,
      },
    },
  });

  const studyCtx = document.getElementById("studyHoursChart");
  const pomCtx = document.getElementById("pomodoroChart");

  if (studyCtx) {
    if (studyChart) studyChart.destroy();
    studyChart = new Chart(studyCtx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Hours",
            data: studyHours,
            backgroundColor: "rgba(204, 85, 0, 0.5)",
            borderColor: "#cc5500",
            borderWidth: 2,
            borderRadius: 6,
          },
        ],
      },
      options: chartOptions("Hours", "#cc5500"),
    });
  }

  if (pomCtx) {
    if (pomodoroChart) pomodoroChart.destroy();
    pomodoroChart = new Chart(pomCtx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Pomodoros",
            data: pomodoros,
            backgroundColor: "rgba(204, 85, 0, 0.3)",
            borderColor: "#cc5500",
            borderWidth: 2,
            borderRadius: 6,
          },
        ],
      },
      options: chartOptions("Pomodoros", "#cc5500"),
    });
  }
}

// ── MAIN INIT ─────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  if (typeof redirectIfLoggedOut === "function") {
    redirectIfLoggedOut();
  }

  initTabs();
  fetchOverview();
  initPlanner();
  plannerInitialized = true; // Mark done so switchTab doesn't double-init
  initGoals();
  fetchAnalytics();
});
