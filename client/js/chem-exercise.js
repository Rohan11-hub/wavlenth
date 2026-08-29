/* ============================================
   CHEM-SUBTOPIC.JS — Wavelength
   Chemistry subtopic page: tabbed content view.
   URL: chem-subtopic.html?unit=<u>&exercise=<e>&subtopic=<s>
============================================ */

redirectIfLoggedOut();

const params = new URLSearchParams(window.location.search);
const unitId = params.get("unit") || "";
const exerciseId = params.get("exercise") || "";
const subtopicId = params.get("subtopic") || "";

let activeTab = "notes";

async function loadSubtopic() {
  try {
    const res = await fetch("data/chemistry.json");
    if (!res.ok) throw new Error("Not found");
    const data = await res.json();

    const unit = (data.topics || []).find((u) => u.id === unitId);
    if (!unit) throw new Error("Unit not found");

    const exercise = (unit.exercises || []).find((e) => e.id === exerciseId);
    if (!exercise) throw new Error("Exercise not found");

    const subtopic = (exercise.objectives || []).find(
      (s) => s.id === subtopicId,
    );
    if (!subtopic) throw new Error("Subtopic not found");

    renderSubtopic(data, unit, exercise, subtopic);
    loadSyllabusChecklist("chemistry", unitId, subtopicId);
  } catch (err) {
    console.error("[Chem Subtopic] Failed:", err);
    document.getElementById("loadingState").style.display = "none";
    document.getElementById("errorState").style.display = "flex";
  }
}

function renderSubtopic(data, unit, exercise, subtopic) {
  document.getElementById("loadingState").style.display = "none";
  document.getElementById("subtopicContent").style.display = "block";

  document.title = `${subtopic.code} — Chemistry — Wavelength`;
  document.getElementById("pageTitle").textContent = subtopic.code;
  document.getElementById("pageSubtitle").textContent = subtopic.title;

  // Breadcrumb
  const topicLink = document.getElementById("breadcrumbTopic");
  topicLink.textContent = `Topic ${unit.code}`;
  topicLink.href = `chem-topic.html?unit=${encodeURIComponent(unitId)}`;

  document.getElementById("breadcrumbExercise").textContent =
    `Exercise ${exercise.code}`;

  // Subtopic header
  document.getElementById("subtopicCodeLabel").textContent = exercise.code;
  document.getElementById("subtopicTitle").textContent = exercise.title;
  document.getElementById("subtopicDescription").textContent =
    `${data.name} — ${data.qualification || "Cambridge IGCSE"}`;

  if (data.color) {
    document.documentElement.style.setProperty("--chem", data.color);
    document.documentElement.style.setProperty(
      "--chem-dim",
      `color-mix(in srgb, ${data.color} 12%, transparent)`,
    );
    document.documentElement.style.setProperty(
      "--chem-supp",
      `color-mix(in srgb, ${data.color} 60%, #8B5CF6 40%)`,
    );
    document.documentElement.style.setProperty(
      "--chem-supp-dim",
      `color-mix(in srgb, ${data.color} 8%, transparent)`,
    );
  }

  // AI Tutor context
  document.getElementById("aiSubtopicName").textContent = subtopic.title;
  document.getElementById("aiWelcomeMsg").textContent =
    `Hi! I'm here to help you with "${subtopic.title}". Ask me anything about this subtopic!`;

  setupTabs();
  setupAITutor(subtopic, exercise, unit);
}

function setupTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
}

function switchTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tabName}`);
  });
  activeTab = tabName;
}

function setupAITutor(subtopic, exercise, unit) {
  const input = document.getElementById("aiChatInput");
  const sendBtn = document.getElementById("aiChatSend");
  const messages = document.getElementById("aiChatMessages");

  function sendMessage() {
    const text = input.value.trim();
    if (!text) return;

    // Append user message
    const userMsg = document.createElement("div");
    userMsg.className = "ai-message ai-message-user";
    userMsg.innerHTML = `
      <div class="ai-message-bubble"><p>${escapeHtml(text)}</p></div>
      <div class="ai-message-avatar">👤</div>
    `;
    messages.appendChild(userMsg);
    input.value = "";
    messages.scrollTop = messages.scrollHeight;

    // Placeholder bot response — replace with real AI call when ready
    setTimeout(() => {
      const botMsg = document.createElement("div");
      botMsg.className = "ai-message ai-message-bot";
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

  sendBtn.addEventListener("click", sendMessage);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") sendMessage();
  });
}

async function loadSyllabusChecklist(subject, unit, topic) {
  const token = localStorage.getItem("wavelength_token");
  if (!token) return;

  try {
    const res = await fetch(`/api/syllabus/${subject}/${unit}/${topic}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();

    if (data.success && data.objectives.length > 0) {
      document.getElementById("syllabusChecklist").style.display = "block";
      renderChecklist(data.objectives);
    }
  } catch (err) {
    console.error("Failed to load syllabus checklist:", err);
  }
}

function renderChecklist(objectives) {
  const coreList = document.getElementById("coreList");
  const suppList = document.getElementById("suppList");
  const coreContainer = document.getElementById("coreObjectives");
  const suppContainer = document.getElementById("suppObjectives");

  coreList.innerHTML = "";
  suppList.innerHTML = "";

  let coreCount = 0;
  let suppCount = 0;
  let completedCount = 0;

  objectives.forEach((obj) => {
    if (obj.completed) completedCount++;

    const div = document.createElement("div");
    div.style.display = "flex";
    div.style.alignItems = "flex-start";
    div.style.gap = "12px";
    div.style.cursor = "pointer";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = obj.completed;
    checkbox.style.marginTop = "4px";
    checkbox.style.cursor = "pointer";

    const label = document.createElement("label");
    label.style.cursor = "pointer";
    label.style.fontSize = "0.95rem";
    label.style.color = obj.completed ? "var(--text-dim)" : "var(--text)";
    label.style.textDecoration = obj.completed ? "line-through" : "none";
    label.innerHTML = `<strong>${obj.objectiveNumber}</strong> ${escapeHtml(obj.objectiveText)}`;

    // Add click handler
    const toggle = async () => {
      checkbox.checked = !checkbox.checked; // Optimistic UI
      obj.completed = checkbox.checked;
      label.style.color = obj.completed ? "var(--text-dim)" : "var(--text)";
      label.style.textDecoration = obj.completed ? "line-through" : "none";

      // Update progress
      completedCount = objectives.filter((o) => o.completed).length;
      document.getElementById("syllabusProgress").textContent =
        `${completedCount} / ${objectives.length} completed`;

      // API Call
      const token = localStorage.getItem("wavelength_token");
      await fetch("/api/syllabus/progress", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ objectiveId: obj._id }),
      });
    };

    div.addEventListener("click", (e) => {
      if (e.target !== checkbox) toggle();
    });
    checkbox.addEventListener("change", toggle);

    div.appendChild(checkbox);
    div.appendChild(label);

    if (obj.section === "Core") {
      coreList.appendChild(div);
      coreCount++;
    } else {
      suppList.appendChild(div);
      suppCount++;
    }
  });

  if (coreCount > 0) coreContainer.style.display = "block";
  if (suppCount > 0) suppContainer.style.display = "block";

  document.getElementById("syllabusProgress").textContent =
    `${completedCount} / ${objectives.length} completed`;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

document.addEventListener("DOMContentLoaded", loadSubtopic);
