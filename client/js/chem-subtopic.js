/* ============================================
   CHEM-SUBTOPIC.JS — Wavelength
   Chemistry subtopic page: tabbed content view.
   URL: chem-subtopic.html?unit=<u>&exercise=<e>&subtopic=<s>
============================================ */

redirectIfLoggedOut();

const params = new URLSearchParams(window.location.search);
const unitId     = params.get('unit')     || '';
const exerciseId = params.get('exercise') || '';
const subtopicId = params.get('subtopic') || '';

let activeTab = 'notes';

async function loadSubtopic() {
  try {
    const res = await fetch('data/chemistry.json');
    if (!res.ok) throw new Error('Not found');
    const data = await res.json();

    const unit = (data.units || []).find(u => u.id === unitId);
    if (!unit) throw new Error('Unit not found');

    const exercise = (unit.exercises || []).find(e => e.id === exerciseId);
    if (!exercise) throw new Error('Exercise not found');

    const subtopic = (exercise.subtopics || []).find(s => s.id === subtopicId);
    if (!subtopic) throw new Error('Subtopic not found');

    renderSubtopic(data, unit, exercise, subtopic);
  } catch (err) {
    console.error('[Chem Subtopic] Failed:', err);
    document.getElementById('loadingState').style.display = 'none';
    document.getElementById('errorState').style.display = 'flex';
  }
}

function renderSubtopic(data, unit, exercise, subtopic) {
  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('subtopicContent').style.display = 'block';

  document.title = `${subtopic.code} — Chemistry — Wavelength`;
  document.getElementById('pageTitle').textContent = subtopic.code;
  document.getElementById('pageSubtitle').textContent = subtopic.title;

  // Breadcrumb
  const unitLink = document.getElementById('breadcrumbUnit');
  unitLink.textContent = `Unit ${unit.code}`;
  unitLink.href = `chem-unit.html?unit=${encodeURIComponent(unitId)}`;

  const exLink = document.getElementById('breadcrumbExercise');
  exLink.textContent = `Exercise ${exercise.code}`;
  exLink.href = `chem-exercise.html?unit=${encodeURIComponent(unitId)}&exercise=${encodeURIComponent(exerciseId)}`;

  document.getElementById('breadcrumbSubtopic').textContent = subtopic.code;

  // Subtopic header
  document.getElementById('subtopicCodeLabel').textContent = subtopic.code;
  document.getElementById('subtopicTitle').textContent = subtopic.title;
  document.getElementById('subtopicDescription').textContent = `${data.name} — ${data.qualification || 'Cambridge IGCSE'}`;

  // AI Tutor context
  document.getElementById('aiSubtopicName').textContent = subtopic.title;
  document.getElementById('aiWelcomeMsg').textContent =
    `Hi! I'm here to help you with "${subtopic.title}". Ask me anything about this subtopic!`;

  setupTabs();
  setupAITutor(subtopic, exercise, unit);
}

function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === `tab-${tabName}`);
  });
  activeTab = tabName;
}

function setupAITutor(subtopic, exercise, unit) {
  const input  = document.getElementById('aiChatInput');
  const sendBtn = document.getElementById('aiChatSend');
  const messages = document.getElementById('aiChatMessages');

  function sendMessage() {
    const text = input.value.trim();
    if (!text) return;

    // Append user message
    const userMsg = document.createElement('div');
    userMsg.className = 'ai-message ai-message-user';
    userMsg.innerHTML = `
      <div class="ai-message-bubble"><p>${escapeHtml(text)}</p></div>
      <div class="ai-message-avatar">👤</div>
    `;
    messages.appendChild(userMsg);
    input.value = '';
    messages.scrollTop = messages.scrollHeight;

    // Placeholder bot response — replace with real AI call when ready
    setTimeout(() => {
      const botMsg = document.createElement('div');
      botMsg.className = 'ai-message ai-message-bot';
      botMsg.innerHTML = `
        <div class="ai-message-avatar">🤖</div>
        <div class="ai-message-bubble">
          <p>AI Tutor integration coming soon! You asked about: <strong>${escapeHtml(subtopic.title)}</strong>.<br>
          Your question: <em>${escapeHtml(text)}</em></p>
        </div>
      `;
      messages.appendChild(botMsg);
      messages.scrollTop = messages.scrollHeight;
    }, 600);
  }

  sendBtn.addEventListener('click', sendMessage);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') sendMessage(); });
}

function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

document.addEventListener('DOMContentLoaded', loadSubtopic);
