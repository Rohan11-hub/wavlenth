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

document.addEventListener('DOMContentLoaded', () => {
  // Add some sample data if it's the first run
  const defaultKey = "2026-07-19";
  if (!localStorage.getItem(`planner_${defaultKey}`)) {
    localStorage.setItem(`planner_${defaultKey}`, JSON.stringify({
      notes: "Reviewing Physics Waves and completing the worksheet.",
      tasks: [
        { id: "1", text: "Physics waves revision checklist", completed: true },
        { id: "2", text: "Complete Cambridge 2024 Past Paper", completed: false },
        { id: "3", text: "Finish Mathematics exercises page 112", completed: false }
      ]
    }));
  }
  
  new PlannerPage();
});
