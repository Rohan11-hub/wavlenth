/* ========================================
   SUBJECT PAGE — Wavelength
   Loads subject + topics from CMS API
   ======================================== */

class SubjectPage {
  constructor() {
    this.subjectCode = null;
    this.subjectData = null;
    this.init();
  }

  init() {
    redirectIfLoggedOut();

    const urlParams = new URLSearchParams(window.location.search);
    this.subjectCode = urlParams.get('code') || urlParams.get('subject');

    if (!this.subjectCode) {
      this.showError();
      return;
    }

    this.loadSubject();
  }

  async loadSubject() {
    try {
      const res = await fetch(`${API_BASE_URL}/syllabus/subject/${encodeURIComponent(this.subjectCode)}`, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Subject not found');

      this.subjectData = data.data;
      applySubjectAccent(this.subjectData.color);
      this.render();
    } catch (error) {
      console.error('Error loading subject:', error);
      this.showError();
    }
  }

  render() {
    document.getElementById('loadingState').style.display = 'none';
    document.getElementById('subjectContent').style.display = 'block';

    const data = this.subjectData;
    const color = data.color || '#E11D74';
    const topics = data.topics || [];
    const totals = data.totals || {};

    document.title = `${data.name} — Wavelength`;
    document.getElementById('pageTitle').textContent = data.name;
    document.getElementById('pageSubtitle').textContent = data.description || '';

    const totalObjectives = totals.objectives || 0;
    const progress = 0;

    document.getElementById('statProgress').textContent = `${progress}%`;
    document.getElementById('statProgress').style.color = color;
    document.getElementById('statNotes').textContent = totals.notes || 0;
    document.getElementById('statNotes').style.color = color;
    document.getElementById('statFlashcards').textContent = totals.flashcards || 0;
    document.getElementById('statFlashcards').style.color = color;
    document.getElementById('statQuestions').textContent = totals.exercises || 0;
    document.getElementById('statQuestions').style.color = color;

    document.getElementById('progressPercent').textContent = `${progress}%`;
    document.getElementById('progressPercent').style.color = color;
    const progressBar = document.getElementById('progressBarFill');
    progressBar.style.width = `${progress}%`;
    progressBar.style.background = color;

    document.getElementById('topicCount').textContent = `${topics.length} topic${topics.length === 1 ? '' : 's'}`;
    this.renderTopics(topics, color);
    this.themeActions(color);
  }

  renderTopics(topics, color) {
    const grid = document.getElementById('topicsGrid');
    grid.innerHTML = '';

    if (!topics.length) {
      grid.innerHTML = '<p class="muted">No published topics yet.</p>';
      return;
    }

    topics.forEach(topic => {
      const card = document.createElement('a');
      card.className = 'topic-card';
      card.href = `topic.html?code=${encodeURIComponent(this.subjectCode)}&topic=${encodeURIComponent(topic.topicCode)}`;
      card.style.setProperty('--card-accent', color);
      card.innerHTML = `
        <span class="topic-card-icon">${subjectIconMarkup(this.subjectData.icon)}</span>
        <span class="topic-card-name">${escHtml(topic.title)}</span>
        <p class="topic-card-desc">${escHtml(topic.description || '')}</p>
        <div class="topic-card-bar">
          <div class="topic-card-bar-fill" style="width: 0%;"></div>
        </div>
        <span class="topic-card-continue">Continue</span>
        <div class="topic-card-meta">
          <span>📝 ${topic.notesCount || 0}</span>
          <span>🎴 ${topic.flashcardsCount || 0}</span>
          <span>✏ ${topic.exercisesCount || 0}</span>
        </div>
      `;

      const barFill = card.querySelector('.topic-card-bar-fill');
      if (barFill) barFill.style.background = color;

      grid.appendChild(card);
    });
  }

  themeActions(color) {
    document.querySelectorAll('.action-card').forEach(action => {
      action.addEventListener('mouseenter', () => { action.style.borderColor = color; });
      action.addEventListener('mouseleave', () => { action.style.borderColor = ''; });
    });

    document.getElementById('btnAIHelp')?.addEventListener('click', () => {
      window.location.href = `ai.html?subject=${encodeURIComponent(this.subjectCode)}`;
    });
  }

  showError() {
    document.getElementById('loadingState').style.display = 'none';
    document.getElementById('errorState').style.display = 'flex';
  }
}

function escHtml(str) {
  return String(str).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

document.addEventListener('DOMContentLoaded', () => {
  new SubjectPage();
});
