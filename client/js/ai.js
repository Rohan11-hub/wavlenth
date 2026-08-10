/* WAVELENGTH AI page client. Provider access stays on the Wavelength backend. */

// ============================
// ROUTE PROTECTION
// ============================
redirectIfLoggedOut();

/* ============================================================
CONSTANTS & CONFIG
============================================================ */

const STORAGE_KEYS = {
  chatHistory: 'wavelength_ai_chat_history',
  selectedSubject: 'wavelength_ai_subject',
  studyHistory: 'wavelength_ai_study_history',
  recentPrompts: 'wavelength_ai_recent_prompts',
};

const SUBJECTS = {
  mathematics: 'Mathematics',
  physics: 'Physics',
  chemistry: 'Chemistry',
  biology: 'Biology',
  english: 'English',
  'business-studies': 'Business Studies',
  economics: 'Economics',
  'computer-science': 'Computer Science',
};

const QUICK_ACTIONS = [
  { icon: '📖', label: 'Explain a Topic', prompt: 'Explain [topic] in simple terms for IGCSE.' },
  { icon: '📝', label: 'Generate Questions', prompt: 'Generate 5 practice questions on [topic] for IGCSE.' },
  { icon: '🧠', label: 'Create Flashcards', prompt: 'Create flashcards for [topic] with questions and answers.' },
  { icon: '📄', label: 'Summarise Notes', prompt: 'Summarise the key points about [topic] for IGCSE revision.' },
  { icon: '✅', label: 'Check My Answer', prompt: 'Check if this answer is correct for [topic]: [your answer]' },
  { icon: '🎯', label: 'Quiz Me', prompt: 'Quiz me on [topic] with multiple choice questions.' },
];

const SUGGESTED_PROMPTS = [
  "Explain Newton's Laws",
  'Give me 5 Physics questions',
  'Summarise Chemical Bonding',
  'Quiz me on Economics',
  'Explain Photosynthesis',
  'What is the Marketing Mix?',
  'Help me understand Pythagoras',
  'Explain demand and supply',
];

/* ============================================================
STUDY PROMPT CONTENT
============================================================ */

const STUDY_PROMPT_CONTENT = {
  newton: `Newton's Three Laws of Motion are fundamental to Physics:

**First Law (Inertia):** An object remains at rest or in uniform motion unless acted upon by an external force.

**Second Law:** Force equals mass times acceleration (F = ma).

**Third Law:** For every action, there is an equal and opposite reaction.

These laws form the foundation of classical mechanics and are essential for your IGCSE Physics exam.`,

  photosynthesis: `Photosynthesis is the process by which plants convert light energy into chemical energy.

**Key equation:**
6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂

**Key points for IGCSE:**
- Takes place in chloroplasts
- Requires chlorophyll, light, and water
- Produces glucose and oxygen
- Occurs in two stages: light-dependent and light-independent (Calvin cycle)

Make sure you can draw and label a chloroplast for your exam.`,

  bonding: `Chemical Bonding involves three main types:

**Ionic Bonding:**
- Transfer of electrons between metals and non-metals
- Forms giant ionic lattices
- High melting points, conduct electricity when molten or dissolved

**Covalent Bonding:**
- Sharing of electrons between non-metals
- Can form simple molecules or giant structures
- Diamond and graphite are examples of giant covalent structures

**Metallic Bonding:**
- Delocalised electrons in a lattice of positive ions
- Good conductors of heat and electricity
- Malleable and ductile

Focus on explaining the differences between these bonding types.`,

  pythagoras: `Pythagoras' Theorem states that in a right-angled triangle:

**a² + b² = c²**

Where c is the hypotenuse (the longest side, opposite the right angle).

**For IGCSE, you need to know:**
- How to find the hypotenuse
- How to find a shorter side
- How to identify if a triangle is right-angled
- Applications in 3D problems

**Common mistake:** Forgetting to square root your answer at the end!`,

  marketing: `The Marketing Mix (4 Ps) is a core Business Studies concept:

**Product:** What you sell — features, quality, branding, packaging

**Price:** How much you charge — penetration, skimming, competitive, psychological

**Place:** Where you sell it — distribution channels, online vs physical

**Promotion:** How you tell people — advertising, sales promotion, PR, personal selling

For IGCSE, you must be able to apply the 4 Ps to any business scenario.`,

  demand: `Demand and Supply is fundamental to Economics:

**The Law of Demand:** As price increases, quantity demanded decreases (inverse relationship).

**The Law of Supply:** As price increases, quantity supplied increases (direct relationship).

**Equilibrium:** Where demand equals supply — this determines the market price.

**Shifts vs Movements:**
- Movement along the curve = price change
- Shift of the curve = non-price factor change (income, tastes, technology, etc.)

Practice drawing and shifting supply and demand curves for your exam.`,

  default: `Wavelength AI can help you with:

**As Wavelength AI, I can:**
- Explain complex IGCSE concepts in simple terms
- Generate practice questions for any subject
- Create flashcards for revision
- Summarise your notes
- Check your answers and explain mistakes
- Quiz you to test your knowledge

Try asking about Newton's Laws, Photosynthesis, Chemical Bonding, Pythagoras, the Marketing Mix, or Demand and Supply.`,
};

/* ============================================================
STATE
============================================================ */

let state = {
  messages: [],
  selectedSubject: '',
  studyHistory: [],
  recentPrompts: [],
  isTyping: false,
};

/* ============================================================
STORAGE HELPERS
============================================================ */

function loadFromStorage(key, fallback = null) {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : fallback;
  } catch {
    return fallback;
  }
}

function saveToStorage(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn('Storage save failed:', e);
  }
}

function loadState() {
  state.messages = loadFromStorage(STORAGE_KEYS.chatHistory, []);
  state.selectedSubject = loadFromStorage(STORAGE_KEYS.selectedSubject, '');
  state.studyHistory = loadFromStorage(STORAGE_KEYS.studyHistory, []);
  state.recentPrompts = loadFromStorage(STORAGE_KEYS.recentPrompts, []);
}

function saveChatHistory() {
  saveToStorage(STORAGE_KEYS.chatHistory, state.messages);
}

function saveSelectedSubject() {
  saveToStorage(STORAGE_KEYS.selectedSubject, state.selectedSubject);
}

function saveStudyHistory() {
  saveToStorage(STORAGE_KEYS.studyHistory, state.studyHistory);
}

function saveRecentPrompts() {
  saveToStorage(STORAGE_KEYS.recentPrompts, state.recentPrompts.slice(0, 10));
}

/* ============================================================
TIME UTILITIES
============================================================ */

function getCurrentTime() {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function getRelativeTime(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/* ============================================================
async function getAIResponse(prompt) {
  const response = await fetch(`${API_BASE_URL}/ai/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getAuthToken()}`,
    },
    body: JSON.stringify({
      message: prompt,
      subject: SUBJECTS[state.selectedSubject] || undefined,
      topic: state.selectedTopic || undefined,
      mode: 'tutor',
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'Wavelength AI could not process that request.');
    error.status = response.status;
    throw error;
  }
  return data.reply;
}

/* ============================================================
CHAT MESSAGE MANAGEMENT
============================================================ */

function addMessage(role, content) {
  const message = {
    id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
    role,
    content,
    timestamp: new Date().toISOString(),
    time: getCurrentTime(),
    subject: state.selectedSubject,
  };

  state.messages.push(message);
  saveChatHistory();

  // Update study history
  if (role === 'user') {
    updateStudyHistory(message);
  }

  renderMessages();
  return message;
}

function updateStudyHistory(message) {
  const subjectName = state.selectedSubject
    ? SUBJECTS[state.selectedSubject] || 'General'
    : 'General';

  const existingIndex = state.studyHistory.findIndex(
    h => h.subject === subjectName
  );

  const historyEntry = {
    subject: subjectName,
    preview: message.content.slice(0, 60) + (message.content.length > 60 ? '...' : ''),
    timestamp: message.timestamp,
    time: getRelativeTime(message.timestamp),
  };

  if (existingIndex >= 0) {
    state.studyHistory.splice(existingIndex, 1);
  }

  state.studyHistory.unshift(historyEntry);
  state.studyHistory = state.studyHistory.slice(0, 10);
  saveStudyHistory();
  renderStudyHistory();
}

function addRecentPrompt(prompt) {
  state.recentPrompts = state.recentPrompts.filter(p => p !== prompt);
  state.recentPrompts.unshift(prompt);
  state.recentPrompts = state.recentPrompts.slice(0, 10);
  saveRecentPrompts();
}

function clearAllChat() {
  state.messages = [];
  saveChatHistory();
  renderMessages();
}

async function loadServerHistory() {
  const response = await fetch(`${API_BASE_URL}/ai/history`, {
    headers: { Authorization: `Bearer ${getAuthToken()}` },
  });
  if (!response.ok) return;

  const data = await response.json();
  state.messages = (data.history || []).map((message, index) => ({
    id: `server-${index}-${message.timestamp || Date.now()}`,
    role: message.role === 'user' ? 'user' : 'ai',
    content: message.parts?.map(part => part.text || '').join('') || '',
    timestamp: message.timestamp || new Date().toISOString(),
    time: getCurrentTime(),
    subject: state.selectedSubject,
  }));
  saveChatHistory();
  renderMessages();
}

/* ============================================================
RENDER: CHAT MESSAGES
============================================================ */

function createMessageElement(message) {
  const div = document.createElement('div');
  div.className = `ai-message ai-message-${message.role}`;
  div.dataset.messageId = message.id;

  const avatar = message.role === 'user' ? '👤' : '🤖';
  const bubbleClass = message.role === 'user' ? 'ai-message-user' : 'ai-message-ai';

  div.innerHTML = `
    <div class="ai-message-avatar">${avatar}</div>
    <div class="ai-message-content">
      <div class="ai-message-bubble">${formatMessageContent(message.content)}</div>
      <span class="ai-message-time">${message.time}</span>
    </div>
  `;

  return div;
}

function createTypingIndicator() {
  const div = document.createElement('div');
  div.className = 'ai-typing';
  div.id = 'aiTypingIndicator';
  div.innerHTML = `
    <div class="ai-typing-dot"></div>
    <div class="ai-typing-dot"></div>
    <div class="ai-typing-dot"></div>
  `;
  return div;
}

function formatMessageContent(content) {
  // Escape HTML, then format markdown-style bold and newlines
  const escaped = content
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

function renderMessages() {
  const container = document.getElementById('aiChatMessages');
  if (!container) return;

  container.innerHTML = '';

  if (state.messages.length === 0) {
    container.innerHTML = `
      <div class="ai-empty-state">
        <span class="ai-empty-icon">🤖</span>
        <p class="ai-empty-text">Start a conversation with Wavelength AI</p>
        <p class="ai-empty-sub">Ask about any IGCSE topic or try a quick action above</p>
      </div>
    `;
    return;
  }

  state.messages.forEach(msg => {
    container.appendChild(createMessageElement(msg));
  });

  scrollToBottom();
}

function scrollToBottom() {
  const container = document.getElementById('aiChatMessages');
  if (container) {
    container.scrollTop = container.scrollHeight;
  }
}

function showTyping() {
  const container = document.getElementById('aiChatMessages');
  if (!container) return;

  // Remove empty state if present
  const emptyState = container.querySelector('.ai-empty-state');
  if (emptyState) emptyState.remove();

  container.appendChild(createTypingIndicator());
  scrollToBottom();
  state.isTyping = true;
}

function hideTyping() {
  const indicator = document.getElementById('aiTypingIndicator');
  if (indicator) indicator.remove();
  state.isTyping = false;
}

/* ============================================================
RENDER: QUICK ACTIONS
============================================================ */

function renderQuickActions() {
  const grid = document.getElementById('quickActionsGrid');
  if (!grid) return;

  grid.innerHTML = QUICK_ACTIONS.map((action, index) => `
    <button class="quick-action-card" data-index="${index}">
      <span class="quick-action-icon">${action.icon}</span>
      <span class="quick-action-label">${action.label}</span>
      <span class="quick-action-desc">${action.prompt.replace(/\[topic\]/g, '...')}</span>
    </button>
  `).join('');

  grid.querySelectorAll('.quick-action-card').forEach(card => {
    card.addEventListener('click', () => {
      const index = parseInt(card.dataset.index, 10);
      const action = QUICK_ACTIONS[index];
      setInputValue(action.prompt);
      focusInput();
    });
  });
}

/* ============================================================
RENDER: SUGGESTED PROMPTS
============================================================ */

function renderSuggestedPrompts() {
  const container = document.getElementById('aiSuggestedPrompts');
  if (!container) return;

  const prompts = state.recentPrompts.length > 0
    ? state.recentPrompts.slice(0, 4)
    : SUGGESTED_PROMPTS.slice(0, 5);

  container.innerHTML = prompts.map(prompt => `
    <button class="ai-prompt-chip" data-prompt="${escapeHtml(prompt)}">${escapeHtml(prompt)}</button>
  `).join('');

  container.querySelectorAll('.ai-prompt-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      setInputValue(chip.dataset.prompt);
      focusInput();
    });
  });
}

/* ============================================================
RENDER: STUDY HISTORY
============================================================ */

function renderStudyHistory() {
  const list = document.getElementById('aiHistoryList');
  if (!list) return;

  const history = state.studyHistory.length > 0
    ? state.studyHistory
    : getDefaultStudyHistory();

  list.innerHTML = history.map(item => `
    <div class="ai-history-item">
      <div class="ai-history-icon">📚</div>
      <div class="ai-history-info">
        <p class="ai-history-subject">${escapeHtml(item.subject)}</p>
        <p class="ai-history-preview">${escapeHtml(item.preview)}</p>
      </div>
      <span class="ai-history-time">${item.time}</span>
    </div>
  `).join('');
}

function getDefaultStudyHistory() {
  return [
    { subject: 'Physics', preview: "Explain Newton's Laws of Motion", time: 'Yesterday' },
    { subject: 'Chemistry', preview: 'Summarise Chemical Bonding', time: 'Today' },
    { subject: 'Economics', preview: 'Quiz me on Market Structures', time: '2 days ago' },
    { subject: 'Biology', preview: 'Explain Photosynthesis process', time: '3 days ago' },
    { subject: 'Mathematics', preview: 'Help with quadratic equations', time: '4 days ago' },
  ];
}

/* ============================================================
INPUT HANDLERS
============================================================ */

function setInputValue(value) {
  const input = document.getElementById('aiChatInput');
  if (input) input.value = value;
}

function getInputValue() {
  const input = document.getElementById('aiChatInput');
  return input ? input.value.trim() : '';
}

function clearInput() {
  const input = document.getElementById('aiChatInput');
  if (input) input.value = '';
}

function focusInput() {
  const input = document.getElementById('aiChatInput');
  if (input) input.focus();
}

/* ============================================================
SEND MESSAGE FLOW
============================================================ */

async function handleSend() {
  if (state.isTyping) return;

  const content = getInputValue();
  if (!content) return;

  clearInput();
  addRecentPrompt(content);
  renderSuggestedPrompts();

  // Add user message
  addMessage('user', content);

  // Show typing indicator
  showTyping();

  // Get AI response
  try {
    const response = await getAIResponse(content);
    hideTyping();
    addMessage('ai', response);
  } catch (error) {
    hideTyping();
    const messages = {
      400: 'Please check your message and try again.',
      401: 'Your session has expired. Please log in again.',
      403: 'Wavelength AI is disabled in your settings.',
      429: 'Wavelength AI is busy right now. Please wait a moment and try again.',
      502: 'Wavelength AI is temporarily unavailable. Please try again shortly.',
      503: 'Wavelength AI is not configured on the server yet.',
    };
    addMessage('ai', messages[error.status] || 'Wavelength AI could not respond. Please try again.');
    console.error('AI response error:', error);
  }
}

function handleKeyDown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    handleSend();
  }
}

/* ============================================================
SUBJECT SELECTOR
============================================================ */

function initSubjectSelector() {
  const select = document.getElementById('aiSubjectSelect');
  if (!select) return;

  // Restore saved subject
  if (state.selectedSubject && SUBJECTS[state.selectedSubject]) {
    select.value = state.selectedSubject;
  }

  select.addEventListener('change', () => {
    state.selectedSubject = select.value;
    saveSelectedSubject();
  });
}

/* ============================================================
CLEAR CHAT
============================================================ */

function initClearChat() {
  const btn = document.getElementById('aiClearBtn');
  if (!btn) return;

  btn.addEventListener('click', () => {
    if (state.messages.length === 0) return;
    if (confirm('Clear this conversation? This cannot be undone.')) {
      fetch(`${API_BASE_URL}/ai/history`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      }).then(response => {
        if (!response.ok) throw new Error('Unable to clear conversation.');
        clearAllChat();
      }).catch(() => {
        alert('Wavelength AI could not clear this conversation. Please try again.');
      });
    }
  });
}

/* ============================================================
ESCAPE HTML UTILITY
============================================================ */

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/* ============================================================
INIT
============================================================ */

function initEventListeners() {
  const sendBtn = document.getElementById('aiSendBtn');
  const input = document.getElementById('aiChatInput');

  sendBtn?.addEventListener('click', handleSend);
  input?.addEventListener('keydown', handleKeyDown);

  initSubjectSelector();
  initClearChat();
}

async function initAiTutor() {
  loadState();
  renderQuickActions();
  renderSuggestedPrompts();
  renderStudyHistory();
  renderMessages();
  initEventListeners();
  await loadServerHistory();
}

document.addEventListener('DOMContentLoaded', () => {
  initAiTutor();
});
