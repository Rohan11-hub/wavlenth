
/* ============================================
   WAVELENGTH — PROGRESS PAGE LOGIC
   (Combined Goals, Planner, Analytics)
============================================ */


// ── PROGRESS TABS LOGIC ──────────────────────────────────────
function initProgressTabs() {
  const tabs = document.querySelectorAll('.progress-tab');
  const contents = document.querySelectorAll('.progress-tab-content');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      // Remove active from all
      tabs.forEach(t => t.classList.remove('active'));
      contents.forEach(c => c.classList.remove('active'));
      contents.forEach(c => c.style.display = 'none');

      // Add active to clicked
      tab.classList.add('active');
      const target = document.getElementById('tab-' + tab.dataset.tab);
      if (target) {
        target.classList.add('active');
        target.style.display = 'block';
      }
    });
  });
}

// ── OVERVIEW TAB LOGIC ───────────────────────────────────────
async function fetchOverview() {
  const token = getAuthToken();
  if (!token) return;

  try {
    const res = await fetch(API_BASE_URL + '/dashboard', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (res.ok && data.success) {
      renderOverview(data.dashboard);
    }
  } catch(e) {
    console.error('Overview fetch failed', e);
  }
}

function renderOverview(dashboard) {
  const statsGrid = document.getElementById('overviewStatsGrid');
  const focusArea = document.getElementById('overviewFocusArea');
  
  if (statsGrid) {
    statsGrid.innerHTML = `
      <div class="stat-card">
        <span class="stat-icon">🎯</span>
        <span class="stat-value">${dashboard.goals?.activeCount || 0}</span>
        <span class="stat-label">Active Goals</span>
      </div>
      <div class="stat-card">
        <span class="stat-icon">✅</span>
        <span class="stat-value">${dashboard.planner?.todayTaskCount || 0}</span>
        <span class="stat-label">Tasks Today</span>
      </div>
      <div class="stat-card">
        <span class="stat-icon">⏱</span>
        <span class="stat-value">${dashboard.focus?.weeklyHours || 0}h</span>
        <span class="stat-label">Focus this week</span>
      </div>
      <div class="stat-card">
        <span class="stat-icon">🔥</span>
        <span class="stat-value">${dashboard.streak?.current || 0}</span>
        <span class="stat-label">Study Streak</span>
      </div>
    `;
  }
  
  if (focusArea) {
    const nextTask = dashboard.planner?.nextTask;
    if (nextTask) {
      focusArea.innerHTML = `
        <div style="background: var(--card); padding: 20px; border-radius: 14px; border-left: 3px solid var(--accent-progress);">
          <h3 style="color: var(--text); margin-bottom: 5px;">${nextTask.title}</h3>
          <p style="color: var(--muted); font-size: 14px;">Next up ${nextTask.subject?.name ? '(' + nextTask.subject.name + ')' : ''}</p>
        </div>
      `;
    } else {
      focusArea.innerHTML = `
        <div style="background: var(--card); padding: 20px; border-radius: 14px;">
          <p style="color: var(--muted);">No tasks scheduled for today. You're all caught up!</p>
        </div>
      `;
    }
  }
}


/* --- GOALS LOGIC --- */
/* ============================================
   WAVELENGTH — GOALS PAGE LOGIC
   Loads, updates, and templates goals.
============================================ */

redirectIfLoggedOut();

const GOALS_KEY = 'wavelength_goals';

class GoalsPage {
  constructor() {
    this.goals = this.loadGoals();
    this.initElements();
    this.initEventListeners();
    this.render();
  }

  loadGoals() {
    const raw = localStorage.getItem(GOALS_KEY);
    if (raw) return JSON.parse(raw);
    
    // Seed sample goals if empty
    const seed = [
      { id: '1', title: 'Complete Physics Forces exercise paper', category: 'Physics', completed: false },
      { id: '2', title: 'Score 90%+ on next Math checkup', category: 'Mathematics', completed: true },
      { id: '3', title: 'Summarize Economics trade notes', category: 'Economics', completed: false }
    ];
    localStorage.setItem(GOALS_KEY, JSON.stringify(seed));
    return seed;
  }

  saveGoals() {
    localStorage.setItem(GOALS_KEY, JSON.stringify(this.goals));
    this.render();
  }

  initElements() {
    this.addGoalForm = document.getElementById('addGoalForm');
    this.goalTitleInput = document.getElementById('goalTitleInput');
    this.goalCategorySelect = document.getElementById('goalCategorySelect');
    this.activeGoalsList = document.getElementById('activeGoalsList');
    
    this.overallRing = document.getElementById('overallGoalsRing');
    this.overallPercentText = document.getElementById('overallGoalsPercent');
    this.activeCountLabel = document.getElementById('activeGoalsCount');
    this.completedCountLabel = document.getElementById('completedGoalsCount');
  }

  initEventListeners() {
    this.addGoalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.addNewGoal();
    });
  }

  addNewGoal() {
    const title = this.goalTitleInput.value.trim();
    const category = this.goalCategorySelect.value;
    if (!title) return;

    const newGoal = {
      id: Date.now().toString(),
      title,
      category,
      completed: false
    };

    this.goals.push(newGoal);
    this.saveGoals();
    this.goalTitleInput.value = '';
  }

  toggleGoal(goalId) {
    this.goals = this.goals.map(g => {
      if (g.id === goalId) {
        g.completed = !g.completed;
      }
      return g;
    });
    this.saveGoals();
  }

  deleteGoal(goalId) {
    this.goals = this.goals.filter(g => g.id !== goalId);
    this.saveGoals();
  }

  render() {
    this.renderList();
    this.renderProgress();
  }

  renderList() {
    this.activeGoalsList.innerHTML = '';
    
    if (this.goals.length === 0) {
      this.activeGoalsList.innerHTML = '<p style="font-style: italic; color: var(--muted); font-size:13px; text-align: center; padding: 20px 0;">No active milestones. Set one above!</p>';
      return;
    }

    // Sort: uncompleted first
    const sorted = [...this.goals].sort((a, b) => a.completed - b.completed);

    sorted.forEach(g => {
      const card = document.createElement('div');
      card.className = `goal-card ${g.completed ? 'completed' : ''}`;
      
      card.innerHTML = `
        <div class="goal-left">
          <input type="checkbox" class="goal-chk" ${g.completed ? 'checked' : ''}>
          <div class="goal-info">
            <span class="goal-title">${g.title}</span>
            <span class="goal-meta">${g.category}</span>
          </div>
        </div>
        <span class="goal-del-btn" aria-label="Delete">DELETE</span>
      `;

      card.querySelector('.goal-chk').addEventListener('change', () => {
        this.toggleGoal(g.id);
      });

      card.querySelector('.goal-del-btn').addEventListener('click', () => {
        this.deleteGoal(g.id);
      });

      this.activeGoalsList.appendChild(card);
    });
  }

  renderProgress() {
    const total = this.goals.length;
    const completed = this.goals.filter(g => g.completed).length;
    const active = total - completed;

    this.activeCountLabel.textContent = active;
    this.completedCountLabel.textContent = completed;

    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    this.overallPercentText.textContent = `${percent}%`;

    // Circumference = 2 * pi * r = 2 * 3.14159 * 70 = 439.82
    const circumference = 439.82;
    const offset = circumference - (percent / 100) * circumference;
    if (this.overallRing) {
      this.overallRing.style.strokeDashoffset = offset;
    }
  }
}




/* --- PLANNER LOGIC --- */
/* ============================================
   WAVELENGTH — PLANNER PAGE LOGIC
   Loads tasks/notes from localStorage by date.
============================================ */

redirectIfLoggedOut();

class PlannerPage {
  constructor() {
    this.currentDate = new Date(2026, 6, 19); // Default to spec time (July 19, 2026)
    this.selectedDateStr = this.formatDateKey(this.currentDate);
    
    this.initElements();
    this.initEventListeners();
    this.render();
  }

  initElements() {
    this.monthLabel = document.getElementById('currentMonth');
    this.calendarDaysGrid = document.getElementById('calendarDays');
    this.notebookDateLabel = document.getElementById('notebookDateHeader');
    this.dailyNotesInput = document.getElementById('dailyNotesInput');
    this.notebookTaskList = document.getElementById('notebookTaskList');
    this.addTaskForm = document.getElementById('addPlannerTaskForm');
    this.taskInput = document.getElementById('plannerTaskInput');
    
    this.prevBtn = document.getElementById('prevMonthBtn');
    this.nextBtn = document.getElementById('nextMonthBtn');
  }

  initEventListeners() {
    this.prevBtn.addEventListener('click', () => this.changeMonth(-1));
    this.nextBtn.addEventListener('click', () => this.changeMonth(1));
    
    this.addTaskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.addScheduledTask();
    });

    this.dailyNotesInput.addEventListener('input', () => {
      this.saveDailyNotes();
    });
  }

  formatDateKey(date) {
    const y = date.getFullYear();
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const d = date.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  formatHumanDate(date) {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  changeMonth(direction) {
    this.currentDate.setMonth(this.currentDate.getMonth() + direction);
    this.render();
  }

  getPlannerData(dateStr) {
    const data = localStorage.getItem(`planner_${dateStr}`);
    if (data) return JSON.parse(data);
    return { notes: '', tasks: [] };
  }

  savePlannerData(dateStr, data) {
    localStorage.setItem(`planner_${dateStr}`, JSON.stringify(data));
  }

  addScheduledTask() {
    const text = this.taskInput.value.trim();
    if (!text) return;

    const data = this.getPlannerData(this.selectedDateStr);
    data.tasks.push({
      id: Date.now().toString(),
      text: text,
      completed: false
    });

    this.savePlannerData(this.selectedDateStr, data);
    this.taskInput.value = '';
    this.renderNotebook();
    this.renderCalendarDays(); // Refresh dot indicators
  }

  toggleTask(taskId) {
    const data = this.getPlannerData(this.selectedDateStr);
    data.tasks = data.tasks.map(t => {
      if (t.id === taskId) {
        t.completed = !t.completed;
      }
      return t;
    });
    this.savePlannerData(this.selectedDateStr, data);
    this.renderNotebook();
  }

  deleteTask(taskId) {
    const data = this.getPlannerData(this.selectedDateStr);
    data.tasks = data.tasks.filter(t => t.id !== taskId);
    this.savePlannerData(this.selectedDateStr, data);
    this.renderNotebook();
    this.renderCalendarDays(); // Refresh dot indicators
  }

  saveDailyNotes() {
    const data = this.getPlannerData(this.selectedDateStr);
    data.notes = this.dailyNotesInput.value;
    this.savePlannerData(this.selectedDateStr, data);
  }

  render() {
    // Render Month name
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    this.monthLabel.textContent = `${monthNames[this.currentDate.getMonth()]} ${this.currentDate.getFullYear()}`;
    
    this.renderCalendarDays();
    this.renderNotebook();
  }

  renderCalendarDays() {
    this.calendarDaysGrid.innerHTML = '';
    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();
    
    // First day of the month
    const firstDay = new Date(year, month, 1);
    // Day of the week (0 = Sun, 1 = Mon, ..., 6 = Sat)
    // Convert to 0 = Mon, ..., 6 = Sun
    let startDayOfWeek = firstDay.getDay() - 1;
    if (startDayOfWeek === -1) startDayOfWeek = 6;

    // Number of days in month
    const numDays = new Date(year, month + 1, 0).getDate();

    // Inject empty cells for offset
    for (let i = 0; i < startDayOfWeek; i++) {
      const cell = document.createElement('div');
      cell.className = 'calendar-day empty';
      this.calendarDaysGrid.appendChild(cell);
    }

    // Inject day cells
    for (let day = 1; day <= numDays; day++) {
      const cellDate = new Date(year, month, day);
      const cellDateStr = this.formatDateKey(cellDate);
      
      const cell = document.createElement('div');
      cell.className = 'calendar-day';
      if (cellDateStr === this.selectedDateStr) {
        cell.classList.add('selected');
      }
      
      // Is today (based on 2026-07-19)
      if (cellDateStr === '2026-07-19') {
        cell.classList.add('today');
      }

      cell.innerHTML = `<span class="day-number">${day}</span>`;
      
      // Add dot indicator if there are tasks for that day
      const dayData = this.getPlannerData(cellDateStr);
      if (dayData.tasks.length > 0) {
        const dotsWrap = document.createElement('div');
        dotsWrap.className = 'day-indicator-dots';
        dayData.tasks.slice(0, 3).forEach(() => {
          const dot = document.createElement('span');
          dot.className = 'day-dot';
          dotsWrap.appendChild(dot);
        });
        cell.appendChild(dotsWrap);
      }

      // Day click event
      cell.addEventListener('click', () => {
        this.selectedDateStr = cellDateStr;
        // Update layout active class
        document.querySelectorAll('.calendar-day').forEach(c => c.classList.remove('selected'));
        cell.classList.add('selected');
        
        this.renderNotebook();
      });

      this.calendarDaysGrid.appendChild(cell);
    }
  }

  renderNotebook() {
    const parts = this.selectedDateStr.split('-');
    const dateObj = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    
    // Set Header
    this.notebookDateLabel.textContent = this.formatHumanDate(dateObj);
    
    const data = this.getPlannerData(this.selectedDateStr);
    
    // Set Notes
    this.dailyNotesInput.value = data.notes;
    
    // Set Tasks
    this.notebookTaskList.innerHTML = '';
    
    if (data.tasks.length === 0) {
      this.notebookTaskList.innerHTML = '<p style="font-style: italic; color: #8C7E7A; font-size:12px;">No scheduled tasks for this day.</p>';
      return;
    }

    data.tasks.forEach(t => {
      const item = document.createElement('div');
      item.className = `notebook-task-item ${t.completed ? 'done' : ''}`;
      item.innerHTML = `
        <input type="checkbox" class="notebook-task-checkbox" ${t.completed ? 'checked' : ''}>
        <span>${t.text}</span>
        <button class="notebook-task-delete" aria-label="Delete">&times;</button>
      `;

      item.querySelector('.notebook-task-checkbox').addEventListener('change', () => {
        this.toggleTask(t.id);
      });

      item.querySelector('.notebook-task-delete').addEventListener('click', () => {
        this.deleteTask(t.id);
      });

      this.notebookTaskList.appendChild(item);
    });
  }
}




/* --- ANALYTICS LOGIC --- */
/* ============================================
   WAVELENGTH — ANALYTICS PAGE LOGIC
   Loads stats and triggers animations.
============================================ */

redirectIfLoggedOut();


});


// ── MAIN INIT ────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  if (typeof redirectIfLoggedOut === 'function') {
    redirectIfLoggedOut();
  }

  initProgressTabs();
  
  // Overview
  fetchOverview();
  
  // Goals
  initGoalsTabs();
  initGoalModals();
  fetchGoals();
  
  // Planner
  initPlannerTabs();
  initPlannerModals();
  initMiniCalendar();
  fetchTasks();
  
  // Analytics
  initAnalyticsTabs();
  fetchAnalytics();
});
