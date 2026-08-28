/* ========================================
   TOPIC PAGE — Wavelength
   Loads topic content from CMS API
   ======================================== */

class TopicPage {
  constructor() {
    this.subjectCode = null;
    this.topicCode = null;
    this.payload = null;
    this.flashcardIndex = 0;
    this.flashcardFlipped = false;
    this.init();
  }

  init() {
    redirectIfLoggedOut();

    const params = new URLSearchParams(window.location.search);
    this.subjectCode = params.get('code') || params.get('subject');
    this.topicCode = params.get('topic');

    if (!this.subjectCode || !this.topicCode) {
      this.showError();
      return;
    }

    this.loadData();
    this.setupEventListeners();
  }

  async loadData() {
    try {
      const res = await fetch(
        `${API_BASE_URL}/syllabus/${encodeURIComponent(this.subjectCode)}/${encodeURIComponent(this.topicCode)}`,
        { headers: { Authorization: `Bearer ${getAuthToken()}` } }
      );
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Topic not found');

      this.payload = data;
      applySubjectAccent(data.subject?.color);
      this.render();
    } catch (error) {
      console.error('Error loading topic:', error);
      this.showError();
    }
  }

  render() {
    document.getElementById('loadingState').style.display = 'none';
    document.getElementById('topicContent').style.display = 'block';

    const { subject, topic, objectives, notes, videos, flashcards, exercises } = this.payload;
    const color = subject.color || '#E11D74';
    const progress = topic.progress || 0;

    document.title = `${topic.title} — ${subject.name} — Wavelength`;
    document.getElementById('pageTitle').textContent = topic.title;
    document.getElementById('pageSubtitle').textContent = `${subject.name} — ${topic.description || ''}`;

    const breadcrumbSubject = document.getElementById('breadcrumbSubject');
    breadcrumbSubject.textContent = subject.name;
    breadcrumbSubject.href = `subject.html?code=${encodeURIComponent(this.subjectCode)}`;
    document.getElementById('breadcrumbTopic').textContent = topic.title;

    document.getElementById('topicIcon').textContent = subjectIconMarkup(subject.icon);
    document.getElementById('topicTitle').textContent = topic.title;
    document.getElementById('topicDescription').textContent = topic.description || '';

    document.getElementById('progressRingValue').textContent = `${progress}%`;
    document.getElementById('progressRingValue').style.color = color;
    const ringFill = document.getElementById('progressRingFill');
    ringFill.style.stroke = color;
    const circumference = 2 * Math.PI * 42;
    ringFill.style.strokeDashoffset = circumference - (progress / 100) * circumference;

    document.getElementById('overviewNotesCount').textContent = notes.length;
    document.getElementById('overviewVideosCount').textContent = videos.length;
    document.getElementById('overviewFlashcardsCount').textContent = flashcards.length;
    document.getElementById('overviewQuestionsCount').textContent = exercises.length;
    document.getElementById('overviewObjectivesCount').textContent = objectives.length;
    ['overviewNotesCount', 'overviewVideosCount', 'overviewFlashcardsCount', 'overviewQuestionsCount', 'overviewObjectivesCount'].forEach(id => {
      document.getElementById(id).style.color = color;
    });

    document.getElementById('aiTopicName').textContent = topic.title;

    this.renderChecklist(objectives, color);
    this.renderNotes(notes);
    this.renderVideos(videos);
    this.renderFlashcards(flashcards, color);
    this.renderExercises(exercises, color);
    this.themeColors(color);
  }

  renderChecklist(objectives, color) {
    const container = document.getElementById('checklistContainer');
    if (!objectives.length) {
      container.innerHTML = '<p class="muted">No published objectives for this topic yet.</p>';
      return;
    }

    const core = objectives.filter(o => o.section === 'Core');
    const supplement = objectives.filter(o => o.section !== 'Core');
    const completed = objectives.filter(o => o.completed).length;

    container.innerHTML = `
      <p class="checklist-progress" id="checklistProgress">${completed} / ${objectives.length} completed</p>
      ${core.length ? `<section class="checklist-section"><h3>Core</h3><div id="coreList"></div></section>` : ''}
      ${supplement.length ? `<section class="checklist-section"><h3>Supplement</h3><div id="suppList"></div></section>` : ''}
    `;

    const renderItem = (obj, listEl) => {
      const row = document.createElement('label');
      row.className = 'checklist-item';
      row.innerHTML = `
        <input type="checkbox" ${obj.completed ? 'checked' : ''} data-id="${obj._id}">
        <span class="${obj.completed ? 'completed' : ''}"><strong>${obj.objectiveNumber}.</strong> ${escHtml(obj.objectiveText)}</span>
      `;
      const checkbox = row.querySelector('input');
      checkbox.addEventListener('change', async () => {
        obj.completed = checkbox.checked;
        row.querySelector('span').classList.toggle('completed', obj.completed);
        const done = objectives.filter(o => o.completed).length;
        document.getElementById('checklistProgress').textContent = `${done} / ${objectives.length} completed`;
        const pct = objectives.length ? Math.round((done / objectives.length) * 100) : 0;
        document.getElementById('progressRingValue').textContent = `${pct}%`;
        const circumference = 2 * Math.PI * 42;
        document.getElementById('progressRingFill').style.strokeDashoffset = circumference - (pct / 100) * circumference;
        await fetch(`${API_BASE_URL}/syllabus/progress`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${getAuthToken()}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ objectiveId: obj._id }),
        });
      });
      listEl.appendChild(row);
    };

    if (core.length) core.forEach(obj => renderItem(obj, document.getElementById('coreList')));
    if (supplement.length) supplement.forEach(obj => renderItem(obj, document.getElementById('suppList')));
    container.style.setProperty('--checklist-accent', color);
  }

  renderNotes(notes) {
    const container = document.getElementById('notesContainer');
    if (!notes.length) {
      container.innerHTML = '<p class="muted">No notes published for this topic yet.</p>';
      return;
    }
    container.innerHTML = notes.map(note => `
      <article class="content-card">
        <h3>${escHtml(note.title)}</h3>
        <div class="note-body">${formatNoteContent(note.content)}</div>
      </article>
    `).join('');
  }

  renderVideos(videos) {
    const container = document.getElementById('videosContainer');
    if (!videos.length) {
      container.innerHTML = '<p class="muted">No videos published for this topic yet.</p>';
      return;
    }
    container.innerHTML = videos.map(video => {
      const embed = toEmbedUrl(video.videoURL);
      return `
        <article class="content-card">
          <h3>${escHtml(video.title)}</h3>
          ${video.description ? `<p>${escHtml(video.description)}</p>` : ''}
          ${embed ? `<div class="video-embed"><iframe src="${escHtml(embed)}" title="${escHtml(video.title)}" allowfullscreen loading="lazy"></iframe></div>` : `<a href="${escHtml(video.videoURL)}" target="_blank" rel="noopener">Open video</a>`}
        </article>
      `;
    }).join('');
  }

  renderFlashcards(flashcards, color) {
    const container = document.getElementById('flashcardsContainer');
    if (!flashcards.length) {
      container.innerHTML = '<p class="muted">No flashcards published for this topic yet.</p>';
      return;
    }

    this.flashcards = flashcards;
    this.flashcardIndex = 0;
    this.flashcardFlipped = false;
    container.innerHTML = `
      <div class="flashcard-ui">
        <div class="flashcard-counter"><span id="flashcardCounter">1</span> / ${flashcards.length}</div>
        <button class="flashcard-card" id="flashcardCard" type="button">
          <span id="flashcardFront"></span>
          <span id="flashcardBack" hidden></span>
        </button>
        <div class="flashcard-actions">
          <button class="btn-secondary" id="flashcardPrev" type="button">Previous</button>
          <button class="btn-secondary" id="flashcardFlip" type="button">Flip</button>
          <button class="btn-primary" id="flashcardNext" type="button" style="background:${color}">Next</button>
        </div>
      </div>
    `;

    this.updateFlashcardView();
    document.getElementById('flashcardCard').onclick = () => this.flipFlashcard();
    document.getElementById('flashcardFlip').onclick = () => this.flipFlashcard();
    document.getElementById('flashcardPrev').onclick = () => this.moveFlashcard(-1);
    document.getElementById('flashcardNext').onclick = () => this.moveFlashcard(1);
  }

  updateFlashcardView() {
    const card = this.flashcards[this.flashcardIndex];
    document.getElementById('flashcardCounter').textContent = String(this.flashcardIndex + 1);
    document.getElementById('flashcardFront').textContent = card.question;
    document.getElementById('flashcardBack').textContent = card.answer;
    document.getElementById('flashcardFront').hidden = this.flashcardFlipped;
    document.getElementById('flashcardBack').hidden = !this.flashcardFlipped;
  }

  flipFlashcard() {
    this.flashcardFlipped = !this.flashcardFlipped;
    this.updateFlashcardView();
  }

  moveFlashcard(delta) {
    this.flashcardIndex = (this.flashcardIndex + delta + this.flashcards.length) % this.flashcards.length;
    this.flashcardFlipped = false;
    this.updateFlashcardView();
  }

  renderExercises(exercises, color) {
    const container = document.getElementById('practiceContainer');
    if (!exercises.length) {
      container.innerHTML = '<p class="muted">No exercises published for this topic yet.</p>';
      return;
    }

    container.innerHTML = exercises.map((exercise, index) => `
      <article class="content-card exercise-card" data-exercise-id="${exercise._id}">
        <div class="exercise-meta">${escHtml(exercise.difficulty || 'medium')} · ${exercise.marks || 1} mark${exercise.marks === 1 ? '' : 's'}</div>
        <h3>Question ${index + 1}</h3>
        <p>${escHtml(exercise.question)}</p>
        ${renderExerciseInput(exercise)}
        <button class="btn-primary exercise-submit" type="button" style="background:${color}">Check answer</button>
        <p class="exercise-feedback" hidden></p>
      </article>
    `).join('');

    container.querySelectorAll('.exercise-submit').forEach(btn => {
      btn.addEventListener('click', async () => {
        const card = btn.closest('.exercise-card');
        const exerciseId = card.dataset.exerciseId;
        const input = card.querySelector('[name="answer"]');
        const feedback = card.querySelector('.exercise-feedback');
        const answer = input?.type === 'radio'
          ? card.querySelector('[name="answer"]:checked')?.value || ''
          : input?.value || '';

        try {
          const res = await fetch(`${API_BASE_URL}/xp/exercises/submit`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${getAuthToken()}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ exerciseId, answer }),
          });
          const data = await res.json();
          feedback.hidden = false;
          feedback.className = `exercise-feedback ${data.correct ? 'correct' : 'incorrect'}`;
          feedback.textContent = data.correct
            ? `Correct${data.xpAwarded ? ` · +${data.xpAwarded} XP` : ''}${data.explanation ? ` — ${data.explanation}` : ''}`
            : `Not quite.${data.explanation ? ` ${data.explanation}` : ' Try again.'}`;
        } catch (err) {
          feedback.hidden = false;
          feedback.textContent = 'Could not check your answer.';
        }
      });
    });
  }

  themeColors(color) {
    document.documentElement.style.setProperty('--accent-subjects', color);

    document.querySelectorAll('.overview-card, .overview-ai-card').forEach(card => {
      card.addEventListener('mouseenter', () => { card.style.borderColor = color; });
      card.addEventListener('mouseleave', () => { card.style.borderColor = ''; });
    });
  }

  switchTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
  }

  setupEventListeners() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });
    document.querySelectorAll('.overview-btn').forEach(btn => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });

    document.getElementById('aiChatSend')?.addEventListener('click', () => this.sendAiMessage());
    document.getElementById('aiChatInput')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') this.sendAiMessage();
    });
  }

  async sendAiMessage() {
    const input = document.getElementById('aiChatInput');
    const messages = document.getElementById('aiChatMessages');
    const text = input.value.trim();
    if (!text) return;

    appendAiMessage(messages, 'user', text);
    input.value = '';

    try {
      const res = await fetch(`${API_BASE_URL}/ai/chat`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getAuthToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          subject: this.payload.subject.name,
          topic: this.payload.topic.title,
        }),
      });
      const data = await res.json();
      appendAiMessage(messages, 'bot', data.reply || data.message || 'No response from AI.');
    } catch {
      appendAiMessage(messages, 'bot', 'Could not reach Wavelength AI.');
    }
  }

  showError() {
    document.getElementById('loadingState').style.display = 'none';
    document.getElementById('errorState').style.display = 'flex';
  }
}

function renderExerciseInput(exercise) {
  if (exercise.questionType === 'Multiple choice' && exercise.options?.length) {
    return exercise.options.map((opt, i) => `
      <label class="exercise-option"><input type="radio" name="answer" value="${escHtml(opt)}"> ${escHtml(opt)}</label>
    `).join('');
  }
  if (exercise.questionType === 'True/false') {
    return `
      <label class="exercise-option"><input type="radio" name="answer" value="True"> True</label>
      <label class="exercise-option"><input type="radio" name="answer" value="False"> False</label>
    `;
  }
  return `<input class="exercise-input" type="text" name="answer" placeholder="Your answer">`;
}

function formatNoteContent(content) {
  return escHtml(content).replace(/\n/g, '<br>');
}

function toEmbedUrl(url) {
  if (!url) return '';
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtube.com') && u.searchParams.get('v')) {
      return `https://www.youtube.com/embed/${u.searchParams.get('v')}`;
    }
    if (u.hostname === 'youtu.be') {
      return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
    }
  } catch {}
  return '';
}

function appendAiMessage(container, role, text) {
  const msg = document.createElement('div');
  msg.className = `ai-message ai-message-${role === 'user' ? 'user' : 'bot'}`;
  msg.innerHTML = role === 'user'
    ? `<div class="ai-message-bubble"><p>${escHtml(text)}</p></div><div class="ai-message-avatar">👤</div>`
    : `<div class="ai-message-avatar">🤖</div><div class="ai-message-bubble"><p>${escHtml(text)}</p></div>`;
  container.appendChild(msg);
  container.scrollTop = container.scrollHeight;
}

function escHtml(str) {
  return String(str).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

document.addEventListener('DOMContentLoaded', () => {
  new TopicPage();
});
