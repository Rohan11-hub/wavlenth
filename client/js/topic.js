/* Topic page — lists exercises under a topic */

redirectIfLoggedOut();

const params = new URLSearchParams(window.location.search);
const subjectCode = params.get('code') || params.get('subject');
const topicCode = params.get('topic');

async function loadTopic() {
  if (!subjectCode || !topicCode) return showError();

  try {
    const res = await fetch(
      `${API_BASE_URL}/syllabus/${encodeURIComponent(subjectCode)}/${encodeURIComponent(topicCode)}`,
      { headers: { Authorization: `Bearer ${getAuthToken()}` } }
    );
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || 'Topic not found');

    applySubjectAccent(data.subject?.color);
    renderTopic(data);
  } catch (err) {
    console.error('[Topic]', err);
    showError();
  }
}

function renderTopic(data) {
  const { subject, topic, exercises } = data;
  const color = subject.color || '#E11D74';

  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('topicContent').style.display = 'block';

  document.title = `${topic.title} — ${subject.name} — Wavelength`;
  document.getElementById('pageTitle').textContent = topic.title;
  document.getElementById('pageSubtitle').textContent = subject.name;

  const breadcrumbSubject = document.getElementById('breadcrumbSubject');
  breadcrumbSubject.textContent = subject.name;
  breadcrumbSubject.href = `subject.html?code=${encodeURIComponent(subjectCode)}`;
  document.getElementById('breadcrumbTopic').textContent = topic.title;

  document.getElementById('exerciseCount').textContent = `${exercises.length} exercise${exercises.length === 1 ? '' : 's'}`;

  const grid = document.getElementById('exercisesGrid');
  grid.innerHTML = '';

  if (!exercises.length) {
    grid.innerHTML = '<p class="muted">No published exercises for this topic yet.</p>';
    return;
  }

  exercises.forEach(exercise => {
    const card = document.createElement('a');
    card.className = 'topic-card';
    card.href = `exercise.html?code=${encodeURIComponent(subjectCode)}&topic=${encodeURIComponent(topicCode)}&exercise=${encodeURIComponent(exercise.exerciseCode)}`;
    card.style.setProperty('--card-accent', color);
    card.innerHTML = `
      <span class="topic-card-icon">${escHtml(exercise.exerciseCode)}</span>
      <span class="topic-card-name">${escHtml(exercise.title)}</span>
      <p class="topic-card-desc">${escHtml(exercise.description || '')}</p>
      <div class="topic-card-meta">
        <span>📝 ${exercise.notesCount || 0}</span>
        <span>🎴 ${exercise.flashcardsCount || 0}</span>
        <span>✏ ${exercise.questionsCount || 0}</span>
        <span>✅ ${exercise.objectivesCount || 0}</span>
      </div>
      <span class="topic-card-continue">Open exercise</span>
    `;
    grid.appendChild(card);
  });
}

function showError() {
  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('errorState').style.display = 'flex';
}

function escHtml(str) {
  return String(str).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

document.addEventListener('DOMContentLoaded', loadTopic);
