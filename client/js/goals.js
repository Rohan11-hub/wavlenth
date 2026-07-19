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

document.addEventListener('DOMContentLoaded', () => {
  new GoalsPage();
});
