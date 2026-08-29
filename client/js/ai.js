/* WAVELENGTH AI page client. Provider access stays on the Wavelength backend. */

// ============================
// ROUTE PROTECTION
// ============================
redirectIfLoggedOut();

/* ============================================================
CONSTANTS & CONFIG
============================================================ */

const STORAGE_KEYS = {
  chatHistory: "wavelength_ai_chat_history",
  selectedSubject: "wavelength_ai_subject",
  studyHistory: "wavelength_ai_study_history",
  recentPrompts: "wavelength_ai_recent_prompts",
};

const SUBJECTS = {
  mathematics: "Mathematics",
  physics: "Physics",
  chemistry: "Chemistry",
  biology: "Biology",
  english: "English",
  "business-studies": "Business Studies",
  economics: "Economics",
  "computer-science": "Computer Science",
};

const QUICK_ACTIONS = [
  {
    icon: "📖",
    label: "Explain a Topic",
    prompt: "Explain [topic] in simple terms for IGCSE.",
  },
  {
    icon: "📝",
    label: "Generate Questions",
    prompt: "Generate 5 practice questions on [topic] for IGCSE.",
  },
  {
    icon: "🧠",
    label: "Create Flashcards",
    prompt: "Create flashcards for [topic] with questions and answers.",
  },
  {
    icon: "📄",
    label: "Summarise Notes",
    prompt: "Summarise the key points about [topic] for IGCSE revision.",
  },
  {
    icon: "✅",
    label: "Check My Answer",
    prompt: "Check if this answer is correct for [topic]: [your answer]",
  },
  {
    icon: "🎯",
    label: "Quiz Me",
    prompt: "Quiz me on [topic] with multiple choice questions.",
  },
];

const SUGGESTED_PROMPTS = [
  "Explain Newton's Laws",
  "Give me 5 Physics questions",
  "Summarise Chemical Bonding",
  "Quiz me on Economics",
  "Explain Photosynthesis",
  "What is the Marketing Mix?",
  "Help me understand Pythagoras",
  "Explain demand and supply",
];

/* ============================================================
STATE
============================================================ */

let state = {
  messages: [],
  selectedSubject: "",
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
    console.warn("Storage save failed:", e);
  }
}

function loadState() {
  state.messages = loadFromStorage(STORAGE_KEYS.chatHistory, []);
  state.selectedSubject = loadFromStorage(STORAGE_KEYS.selectedSubject, "");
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
  return new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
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

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/* Send the current message through the authenticated backend. */
async function getAIResponse(prompt) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/ai/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getAuthToken()}`,
      },
      body: JSON.stringify({
        message: prompt,
        subject: SUBJECTS[state.selectedSubject] || undefined,
        topic: state.selectedTopic || undefined,
        mode: "tutor",
      }),
    });
  } catch {
    const error = new Error(
      `Cannot reach the Wavelength backend at ${API_BASE_URL}.`,
    );
    error.status = 0;
    throw error;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      data.message || "Wavelength AI could not process that request.",
    );
    error.status = response.status;
    throw error;
  }
  if (!data.reply) {
    const error = new Error("The Wavelength backend returned no AI reply.");
    error.status = 502;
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
  if (role === "user") {
    updateStudyHistory(message);
  }

  renderMessages();
  return message;
}

function updateStudyHistory(message) {
  const subjectName = state.selectedSubject
    ? SUBJECTS[state.selectedSubject] || "General"
    : "General";

  const existingIndex = state.studyHistory.findIndex(
    (h) => h.subject === subjectName,
  );

  const historyEntry = {
    subject: subjectName,
    preview:
      message.content.slice(0, 60) + (message.content.length > 60 ? "..." : ""),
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
  state.recentPrompts = state.recentPrompts.filter((p) => p !== prompt);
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
    role: message.role === "user" ? "user" : "ai",
    content: message.parts?.map((part) => part.text || "").join("") || "",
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
  const div = document.createElement("div");
  div.className = `ai-message ai-message-${message.role}`;
  div.dataset.messageId = message.id;

  const avatar = message.role === "user" ? "👤" : "🤖";
  const bubbleClass =
    message.role === "user" ? "ai-message-user" : "ai-message-ai";

  div.innerHTML = `
    <div class="ai-message-avatar">${avatar}</div>
    <div class="ai-message-content">
      <div class="ai-message-bubble">${formatMessageContent(message.content)}</div>
      <span class="ai-message-time">${message.time}</span>
    </div>
  `;

  const bubble = div.querySelector(".ai-message-bubble");
  if (
    bubble &&
    message.role !== "user" &&
    typeof renderMathInElement === "function"
  ) {
    renderMathInElement(bubble, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "\\[", right: "\\]", display: true },
        { left: "$", right: "$", display: false },
        { left: "\\(", right: "\\)", display: false },
      ],
      throwOnError: false,
    });
  }

  return div;
}

function createTypingIndicator() {
  const div = document.createElement("div");
  div.className = "ai-typing";
  div.id = "aiTypingIndicator";
  div.innerHTML = `
    <div class="ai-typing-dot"></div>
    <div class="ai-typing-dot"></div>
    <div class="ai-typing-dot"></div>
  `;
  return div;
}

function formatMessageContent(content) {
  // Step 1: Escape HTML to prevent XSS
  let html = content
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Step 2: Code blocks (```...```) — must come BEFORE other replacements
  html = html.replace(
    /```([\s\S]*?)```/g,
    (_, code) => `<pre class="ai-code-block"><code>${code.trim()}</code></pre>`,
  );

  // Step 3: Process line by line for headings and lists
  const lines = html.split("\n");
  const output = [];
  let inList = false;
  let listType = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Headings
    if (/^######\s/.test(line)) {
      closeList();
      output.push(`<h6 class="ai-h6">${line.slice(7)}</h6>`);
      continue;
    }
    if (/^#####\s/.test(line)) {
      closeList();
      output.push(`<h5 class="ai-h5">${line.slice(6)}</h5>`);
      continue;
    }
    if (/^####\s/.test(line)) {
      closeList();
      output.push(`<h4 class="ai-h4">${line.slice(5)}</h4>`);
      continue;
    }
    if (/^###\s/.test(line)) {
      closeList();
      output.push(`<h3 class="ai-h3">${line.slice(4)}</h3>`);
      continue;
    }
    if (/^##\s/.test(line)) {
      closeList();
      output.push(`<h2 class="ai-h2">${line.slice(3)}</h2>`);
      continue;
    }
    if (/^#\s/.test(line)) {
      closeList();
      output.push(`<h1 class="ai-h1">${line.slice(2)}</h1>`);
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      closeList();
      output.push('<hr class="ai-hr">');
      continue;
    }

    // Unordered list
    const ulMatch = line.match(/^[-*]\s+(.*)/);
    if (ulMatch) {
      if (!inList || listType !== "ul") {
        closeList();
        output.push('<ul class="ai-ul">');
        inList = true;
        listType = "ul";
      }
      output.push(`<li>${inlineFormat(ulMatch[1])}</li>`);
      continue;
    }

    // Ordered list
    const olMatch = line.match(/^\d+\.\s+(.*)/);
    if (olMatch) {
      if (!inList || listType !== "ol") {
        closeList();
        output.push('<ol class="ai-ol">');
        inList = true;
        listType = "ol";
      }
      output.push(`<li>${inlineFormat(olMatch[1])}</li>`);
      continue;
    }

    // Close list on non-list line
    closeList();

    // Blank line → paragraph break
    if (line.trim() === "") {
      output.push("<br>");
    } else {
      output.push(`<span class="ai-line">${inlineFormat(line)}</span><br>`);
    }
  }

  closeList();
  return output.join("");

  function closeList() {
    if (inList) {
      output.push(listType === "ul" ? "</ul>" : "</ol>");
      inList = false;
      listType = null;
    }
  }
}

// Inline markdown: bold, italic, inline code
function inlineFormat(text) {
  return text
    .replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/_(.+?)_/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, '<code class="ai-inline-code">$1</code>');
}

function renderAllMath() {
  if (typeof renderMathInElement !== "function") return;
  document.querySelectorAll(".ai-message-bubble").forEach((bubble) => {
    renderMathInElement(bubble, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "\\[", right: "\\]", display: true },
        { left: "$", right: "$", display: false },
        { left: "\\(", right: "\\)", display: false },
      ],
      throwOnError: false,
    });
  });
}

function waitForMathRenderer(attempt = 0) {
  renderAllMath();
  if (typeof renderMathInElement !== "function" && attempt < 20) {
    window.setTimeout(() => waitForMathRenderer(attempt + 1), 250);
  }
}

function renderMessages() {
  const container = document.getElementById("aiChatMessages");
  if (!container) return;

  container.innerHTML = "";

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

  state.messages.forEach((msg) => {
    container.appendChild(createMessageElement(msg));
  });

  renderAllMath();
  scrollToBottom();
}

function scrollToBottom() {
  const container = document.getElementById("aiChatMessages");
  if (container) {
    container.scrollTop = container.scrollHeight;
  }
}

function showTyping() {
  const container = document.getElementById("aiChatMessages");
  if (!container) return;

  // Remove empty state if present
  const emptyState = container.querySelector(".ai-empty-state");
  if (emptyState) emptyState.remove();

  container.appendChild(createTypingIndicator());
  scrollToBottom();
  state.isTyping = true;
}

function hideTyping() {
  const indicator = document.getElementById("aiTypingIndicator");
  if (indicator) indicator.remove();
  state.isTyping = false;
}

/* ============================================================
RENDER: QUICK ACTIONS
============================================================ */

function renderQuickActions() {
  const grid = document.getElementById("quickActionsGrid");
  if (!grid) return;

  grid.innerHTML = QUICK_ACTIONS.map(
    (action, index) => `
    <button class="quick-action-card" data-index="${index}">
      <span class="quick-action-icon">${action.icon}</span>
      <span class="quick-action-label">${action.label}</span>
      <span class="quick-action-desc">${action.prompt.replace(/\[topic\]/g, "...")}</span>
    </button>
  `,
  ).join("");

  grid.querySelectorAll(".quick-action-card").forEach((card) => {
    card.addEventListener("click", () => {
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
  const container = document.getElementById("aiSuggestedPrompts");
  if (!container) return;

  const prompts =
    state.recentPrompts.length > 0
      ? state.recentPrompts.slice(0, 4)
      : SUGGESTED_PROMPTS.slice(0, 5);

  container.innerHTML = prompts
    .map(
      (prompt) => `
    <button class="ai-prompt-chip" data-prompt="${escapeHtml(prompt)}">${escapeHtml(prompt)}</button>
  `,
    )
    .join("");

  container.querySelectorAll(".ai-prompt-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      setInputValue(chip.dataset.prompt);
      focusInput();
    });
  });
}

/* ============================================================
RENDER: STUDY HISTORY
============================================================ */

function renderStudyHistory() {
  const list = document.getElementById("aiHistoryList");
  if (!list) return;

  const history =
    state.studyHistory.length > 0
      ? state.studyHistory
      : getDefaultStudyHistory();

  list.innerHTML = history
    .map(
      (item) => `
    <div class="ai-history-item">
      <div class="ai-history-icon">📚</div>
      <div class="ai-history-info">
        <p class="ai-history-subject">${escapeHtml(item.subject)}</p>
        <p class="ai-history-preview">${escapeHtml(item.preview)}</p>
      </div>
      <span class="ai-history-time">${item.time}</span>
    </div>
  `,
    )
    .join("");
}

function getDefaultStudyHistory() {
  return [
    {
      subject: "Physics",
      preview: "Explain Newton's Laws of Motion",
      time: "Yesterday",
    },
    {
      subject: "Chemistry",
      preview: "Summarise Chemical Bonding",
      time: "Today",
    },
    {
      subject: "Economics",
      preview: "Quiz me on Market Structures",
      time: "2 days ago",
    },
    {
      subject: "Biology",
      preview: "Explain Photosynthesis process",
      time: "3 days ago",
    },
    {
      subject: "Mathematics",
      preview: "Help with quadratic equations",
      time: "4 days ago",
    },
  ];
}

/* ============================================================
INPUT HANDLERS
============================================================ */

function setInputValue(value) {
  const input = document.getElementById("aiChatInput");
  if (input) input.value = value;
}

function getInputValue() {
  const input = document.getElementById("aiChatInput");
  return input ? input.value.trim() : "";
}

function clearInput() {
  const input = document.getElementById("aiChatInput");
  if (input) input.value = "";
}

function focusInput() {
  const input = document.getElementById("aiChatInput");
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
  addMessage("user", content);

  // Show typing indicator
  showTyping();

  // Get AI response
  try {
    const response = await getAIResponse(content);
    hideTyping();
    addMessage("ai", response);
  } catch (error) {
    hideTyping();
    const messages = {
      400: "Please check your message and try again.",
      401: "Your session has expired. Please log in again.",
      403: "Wavelength AI is disabled in your settings.",
      429: "Wavelength AI is busy right now. Please wait a moment and try again.",
      502: "Wavelength AI is temporarily unavailable. Please try again shortly.",
      503: "Wavelength AI is not configured on the server yet.",
      0: error.message,
    };
    addMessage(
      "ai",
      messages[error.status] ||
        "Wavelength AI could not respond. Please try again.",
    );
    console.error("AI response error:", error);
  }
}

function handleKeyDown(e) {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    handleSend();
  }
}

/* ============================================================
SUBJECT SELECTOR
============================================================ */

function initSubjectSelector() {
  const select = document.getElementById("aiSubjectSelect");
  if (!select) return;

  // Restore saved subject
  if (state.selectedSubject && SUBJECTS[state.selectedSubject]) {
    select.value = state.selectedSubject;
  }

  select.addEventListener("change", () => {
    state.selectedSubject = select.value;
    saveSelectedSubject();
  });
}

/* ============================================================
CLEAR CHAT
============================================================ */

function initClearChat() {
  const btn = document.getElementById("aiClearBtn");
  if (!btn) return;

  btn.addEventListener("click", () => {
    if (state.messages.length === 0) return;
    if (confirm("Clear this conversation? This cannot be undone.")) {
      fetch(`${API_BASE_URL}/ai/history`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      })
        .then((response) => {
          if (!response.ok) throw new Error("Unable to clear conversation.");
          clearAllChat();
        })
        .catch(() => {
          alert(
            "Wavelength AI could not clear this conversation. Please try again.",
          );
        });
    }
  });
}

/* ============================================================
ESCAPE HTML UTILITY
============================================================ */

function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/* ============================================================
INIT
============================================================ */

function initEventListeners() {
  const sendBtn = document.getElementById("aiSendBtn");
  const input = document.getElementById("aiChatInput");

  sendBtn?.addEventListener("click", handleSend);
  input?.addEventListener("keydown", handleKeyDown);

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

document.addEventListener("DOMContentLoaded", () => {
  initAiTutor();
});

window.addEventListener("load", () => waitForMathRenderer());
