/* ============================================
WAVELENGTH — SETTINGS.JS
Settings page logic: profile display, theme
toggle sync, placeholder buttons, and
integrated Progress section with statistics,
subject cards, achievements, activity timeline,
insights, and motivational quotes.
Auth and logout binding handled by auth.js.
============================================ */

// ============================
// ROUTE PROTECTION
// ============================
redirectIfLoggedOut();

/* ============================================================
PLACEHOLDER DATA — PROGRESS
Replace these with backend/localStorage calls later.
============================================================ */

const PROGRESS_DATA = {
  stats: {
    subjectsStarted: 6,
    topicsCompleted: 23,
    practicePapersCompleted: 14,
    flashcardsCompleted: 187,
    totalStudyTime: '42.5h',
    currentStreak: 6,
  },
  subjects: [
    { id: 'mathematics', name: 'Mathematics', icon: '📐', color: '#84A98C', progress: 65, completedTopics: 13, totalTopics: 20 },
    { id: 'physics', name: 'Physics', icon: '⚡', color: '#D4AF37', progress: 42, completedTopics: 8, totalTopics: 19 },
    { id: 'chemistry', name: 'Chemistry', icon: '🧪', color: '#5B7CFA', progress: 30, completedTopics: 6, totalTopics: 20 },
    { id: 'biology', name: 'Biology', icon: '🧬', color: '#84A98C', progress: 55, completedTopics: 11, totalTopics: 20 },
    { id: 'business-studies', name: 'Business Studies', icon: '💼', color: '#D4AF37', progress: 25, completedTopics: 5, totalTopics: 20 },
    { id: 'economics', name: 'Economics', icon: '📈', color: '#5B7CFA', progress: 38, completedTopics: 7, totalTopics: 18 },
    { id: 'computer-science', name: 'Computer Science', icon: '💻', color: '#EF4444', progress: 70, completedTopics: 14, totalTopics: 20 },
    { id: 'english', name: 'English', icon: '📚', color: '#C026D3', progress: 50, completedTopics: 10, totalTopics: 20 },
  ],
  activities: [
    { icon: '✅', text: 'Completed Forces & Motion in Physics', time: '2 hours ago' },
    { icon: '🍅', text: 'Finished a 25-minute Focus Session', time: '4 hours ago' },
    { icon: '📝', text: 'Practised Economics — Market Structures', time: 'Yesterday' },
    { icon: '🤖', text: 'Used AI Assistant for Chemistry revision', time: 'Yesterday' },
    { icon: '🎴', text: 'Completed 24 Flashcards in Mathematics', time: '2 days ago' },
    { icon: '📄', text: 'Completed a Practice Paper in English', time: '3 days ago' },
  ],
  achievements: [
    { icon: '🚀', name: 'First Study Session', desc: 'Complete your first study session', unlocked: true },
    { icon: '📝', name: 'First Practice Paper', desc: 'Complete your first practice paper', unlocked: true },
    { icon: '🔥', name: '7 Day Streak', desc: 'Study for 7 consecutive days', unlocked: true },
    { icon: '📚', name: '25 Topics Completed', desc: 'Complete 25 topics across all subjects', unlocked: true },
    { icon: '🍅', name: '100 Pomodoro Sessions', desc: 'Complete 100 focus sessions', unlocked: false },
    { icon: '🎴', name: '500 Flashcards', desc: 'Review 500 flashcards total', unlocked: false },
    { icon: '🏆', name: 'Subject Master', desc: 'Reach 100% in any subject', unlocked: false },
    { icon: '⭐', name: '30 Day Streak', desc: 'Study for 30 consecutive days', unlocked: false },
  ],
  insights: {
    mostStudied: { label: 'Most Studied', value: 'Computer Science', sub: '8.5 hours this week' },
    leastStudied: { label: 'Least Studied', value: 'Business Studies', sub: '2.1 hours this week' },
    favourite: { label: 'Favourite Subject', value: 'Physics', sub: 'Opened 24 times' },
    pomodoroTotal: { label: 'Total Pomodoro Sessions', value: '47', sub: '19.6 hours focused' },
    averageTime: { label: 'Average Study Time', value: '1.8h', sub: 'per day this week' },
    strongest: { label: 'Strongest Subject', value: 'Mathematics', sub: '65% completion' },
  },
  quotes: [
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
  ],
};

/* ============================================================
DATA LOADERS (easy to swap for backend calls)
============================================================ */

async function loadProgressSubjects() {
  try {
    const response = await fetch('data/subjects.json');
    if (!response.ok) throw new Error('Failed to load subjects.json');
    const data = await response.json();
    return data.map((subject, index) => ({
      ...subject,
      ...PROGRESS_DATA.subjects[index],
    }));
  } catch {
    return [...PROGRESS_DATA.subjects];
  }
}

function loadProgressStats() {
  return { ...PROGRESS_DATA.stats };
}

function loadProgressActivities() {
  return [...PROGRESS_DATA.activities];
}

function loadProgressAchievements() {
  return [...PROGRESS_DATA.achievements];
}

function loadProgressInsights() {
  return { ...PROGRESS_DATA.insights };
}

/* ============================================================
PROFILE
============================================================ */

function loadProfile() {
  const profile = getUserProfile();
  const nameEl = document.getElementById('profileName');
  const usernameEl = document.getElementById('profileUsername');
  const emailEl = document.getElementById('accountEmail');
  const accountUsernameEl = document.getElementById('accountUsername');

  const name = profile?.name || 'Rohan Gupta';
  const username = profile?.username || 'rohan';
  const email = profile?.email || 'rohan@example.com';

  if (nameEl) nameEl.textContent = name;
  if (usernameEl) usernameEl.textContent = `@${username}`;
  if (emailEl) emailEl.textContent = email;
  if (accountUsernameEl) accountUsernameEl.textContent = username;
}

/* ============================================================
THEME TOGGLE
============================================================ */

function initThemeSwitch() {
  const switchInput = document.getElementById('themeSwitch');
  const subLabel = document.getElementById('themeSubLabel');
  if (!switchInput) return;

  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  switchInput.checked = isLight;
  if (subLabel) subLabel.textContent = isLight ? 'Light mode' : 'Dark mode';

  switchInput.addEventListener('change', () => {
    toggleTheme();
    const nowLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (subLabel) subLabel.textContent = nowLight ? 'Light mode' : 'Dark mode';
  });
}

/* ============================================================
PLACEHOLDER BUTTONS
============================================================ */

function initPlaceholderButtons() {
  const editProfileBtn = document.getElementById('editProfileBtn');
  const changePasswordBtn = document.getElementById('changePasswordBtn');

  editProfileBtn?.addEventListener('click', () => {
    alert("Profile editing isn't connected yet — coming once the backend is live.");
  });

  changePasswordBtn?.addEventListener('click', () => {
    alert("Password changes aren't connected yet — coming once the backend is live.");
  });
}

/* ============================================================
PROGRESS — OVERVIEW CARDS
============================================================ */

const PROGRESS_STAT_CONFIG = [
  { key: 'subjectsStarted', icon: '📚', label: 'Subjects Started', desc: 'active subjects' },
  { key: 'topicsCompleted', icon: '✅', label: 'Topics Completed', desc: 'across all subjects' },
  { key: 'practicePapersCompleted', icon: '📝', label: 'Practice Papers', desc: 'completed' },
  { key: 'flashcardsCompleted', icon: '🎴', label: 'Flashcards', desc: 'reviewed' },
  { key: 'totalStudyTime', icon: '⏱', label: 'Total Study Time', desc: 'lifetime hours' },
  { key: 'currentStreak', icon: '🔥', label: 'Current Streak', desc: 'consecutive days' },
];

function renderProgressOverview(stats) {
  const grid = document.getElementById('progressOverviewGrid');
  if (!grid) return;

  grid.innerHTML = PROGRESS_STAT_CONFIG.map(config => {
    const value = stats[config.key];
    const isNumeric = !isNaN(parseFloat(value)) && isFinite(value) && !String(value).includes('h');
    return `
      <div class="progress-overview-card">
        <span class="progress-overview-icon">${config.icon}</span>
        <span class="progress-overview-value" data-target="${value}" data-is-numeric="${isNumeric}">0</span>
        <span class="progress-overview-label">${config.label}</span>
        <span class="progress-overview-desc">${config.desc}</span>
      </div>
    `;
  }).join('');

  animateProgressOverview();
}

function animateProgressOverview() {
  const values = document.querySelectorAll('.progress-overview-value');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && !entry.target.dataset.animated) {
        entry.target.dataset.animated = 'true';
        const target = entry.target.dataset.target;
        const isNumeric = entry.target.dataset.isNumeric === 'true';

        if (isNumeric) {
          animateNumber(entry.target, parseInt(target, 10), 1000);
        } else {
          entry.target.textContent = target;
        }
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.3 });

  values.forEach(el => observer.observe(el));
}

function animateNumber(element, target, duration) {
  const start = performance.now();

  function update(currentTime) {
    const elapsed = currentTime - start;
    const progress = Math.min(elapsed / duration, 1);
    const easeOut = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(target * easeOut);
    element.textContent = current;

    if (progress < 1) {
      requestAnimationFrame(update);
    } else {
      element.textContent = target;
    }
  }

  requestAnimationFrame(update);
}

/* ============================================================
PROGRESS — OVERALL PROGRESS BAR
============================================================ */

function renderOverallProgress(subjects) {
  const totalTopics = subjects.reduce((sum, s) => sum + (s.totalTopics || 0), 0);
  const completedTopics = subjects.reduce((sum, s) => sum + (s.completedTopics || 0), 0);
  const percentage = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const percentEl = document.getElementById('overallPercent');
  const barFill = document.getElementById('overallBarFill');
  const completedEl = document.getElementById('overallCompleted');
  const remainingEl = document.getElementById('overallRemaining');

  if (percentEl) {
    percentEl.textContent = '0%';
    setTimeout(() => {
      animateNumber(percentEl, percentage, 1200);
      setTimeout(() => { percentEl.textContent = percentage + '%'; }, 1200);
    }, 300);
  }

  if (barFill) {
    setTimeout(() => {
      barFill.style.width = percentage + '%';
    }, 500);
  }

  if (completedEl) completedEl.textContent = `${completedTopics} topics completed`;
  if (remainingEl) remainingEl.textContent = `${totalTopics - completedTopics} topics remaining`;
}

/* ============================================================
PROGRESS — SUBJECT CARDS
============================================================ */

function renderProgressSubjects(subjects) {
  const grid = document.getElementById('progressSubjectsGrid');
  const countEl = document.getElementById('subjectsCount');

  if (countEl) countEl.textContent = `${subjects.length} subjects`;
  if (!grid) return;

  grid.innerHTML = subjects.map(subject => `
    <div class="progress-subject-card">
      <div class="progress-subject-header">
        <div class="progress-subject-icon" style="background: ${subject.color}20; color: ${subject.color};">
          ${subject.icon}
        </div>
        <div class="progress-subject-info">
          <span class="progress-subject-name">${subject.name}</span>
        </div>
        <span class="progress-subject-percent">${subject.progress}%</span>
      </div>
      <div class="progress-subject-bar">
        <div class="progress-subject-fill" style="width: 0%; background: ${subject.color};" data-target="${subject.progress}"></div>
      </div>
    </div>
  `).join('');

  setTimeout(() => {
    document.querySelectorAll('.progress-subject-fill').forEach(bar => {
      bar.style.width = bar.dataset.target + '%';
    });
  }, 600);
}

/* ============================================================
PROGRESS — ACHIEVEMENTS
============================================================ */

function renderProgressAchievements(achievements) {
  const grid = document.getElementById('progressAchievementsGrid');
  if (!grid) return;

  grid.innerHTML = achievements.map(ach => `
    <div class="progress-achievement-card ${ach.unlocked ? 'unlocked' : 'locked'}">
      <span class="progress-achievement-icon">${ach.icon}</span>
      <span class="progress-achievement-name">${ach.name}</span>
      <span class="progress-achievement-desc">${ach.desc}</span>
    </div>
  `).join('');
}

/* ============================================================
PROGRESS — RECENT ACTIVITY
============================================================ */

function renderProgressActivities(activities) {
  const list = document.getElementById('progressActivityList');
  if (!list) return;

  list.innerHTML = activities.map(act => `
    <div class="progress-activity-item">
      <div class="progress-activity-icon">${act.icon}</div>
      <div class="progress-activity-content">
        <p class="progress-activity-text">${act.text}</p>
        <p class="progress-activity-time">${act.time}</p>
      </div>
    </div>
  `).join('');
}

/* ============================================================
PROGRESS — STUDY INSIGHTS
============================================================ */

function renderProgressInsights(insights) {
  const grid = document.getElementById('progressInsightsGrid');
  if (!grid) return;

  const items = Object.values(insights);

  grid.innerHTML = items.map(item => `
    <div class="progress-insight-card">
      <span class="progress-insight-label">${item.label}</span>
      <span class="progress-insight-value">${item.value}</span>
      <span class="progress-insight-sub">${item.sub}</span>
    </div>
  `).join('');
}

/* ============================================================
PROGRESS — MOTIVATIONAL QUOTE
============================================================ */

function renderProgressQuote() {
  const quoteEl = document.getElementById('progressMotivationQuote');
  const attrEl = document.getElementById('progressMotivationAttr');

  const quotes = PROGRESS_DATA.quotes;
  const quote = quotes[Math.floor(Math.random() * quotes.length)];

  if (quoteEl) quoteEl.textContent = `"${quote.text}"`;
  if (attrEl) attrEl.textContent = `— ${quote.attr}`;
}

/* ============================================================
PROGRESS — INIT
============================================================ */

async function initProgressSection() {
  const subjects = await loadProgressSubjects();
  const stats = loadProgressStats();
  const activities = loadProgressActivities();
  const achievements = loadProgressAchievements();
  const insights = loadProgressInsights();

  renderProgressOverview(stats);
  renderOverallProgress(subjects);
  renderProgressSubjects(subjects);
  renderProgressAchievements(achievements);
  renderProgressActivities(activities);
  renderProgressInsights(insights);
  renderProgressQuote();
}

/* ============================================================
MAIN INIT
============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  loadProfile();
  initThemeSwitch();
  initPlaceholderButtons();
  initProgressSection();
});
