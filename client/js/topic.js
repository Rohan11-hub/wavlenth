/* Topic page — lists exercises under a topic */

// ── Exercise state persistence (same key as exercise.js) ──────────────────
const WL_EXERCISE_STATE_KEY = "wavlenth_last_exercise";

function getPersistedExerciseState() {
  try {
    return JSON.parse(localStorage.getItem(WL_EXERCISE_STATE_KEY) || "null");
  } catch (_) { return null; }
}

redirectIfLoggedOut();

const params = new URLSearchParams(window.location.search);
const subjectCode = params.get("code") || params.get("subject");
const topicCode = params.get("topic");

async function loadTopic() {
  if (!subjectCode || !topicCode) return showError();

  try {
    const res = await fetch(
      `${API_BASE_URL}/syllabus/${encodeURIComponent(subjectCode)}/${encodeURIComponent(topicCode)}`,
      { headers: { Authorization: `Bearer ${getAuthToken()}` } },
    );
    const data = await res.json();
    if (!res.ok || !data.success)
      throw new Error(data.message || "Topic not found");

    applySubjectAccent(data.subject?.color);
    renderTopic(data);
  } catch (err) {
    console.error("[Topic]", err);
    showError();
  }
}

function renderTopic(data) {
  const { subject, topic, exercises } = data;

  document.getElementById("loadingState").style.display = "none";
  document.getElementById("topicContent").style.display = "block";

  document.title = `${topic.title} — ${subject.name} — Wavlenth`;
  document.getElementById("pageTitle").textContent = topic.title;
  document.getElementById("pageSubtitle").textContent = subject.name;

  const breadcrumbSubject = document.getElementById("breadcrumbSubject");
  breadcrumbSubject.textContent = subject.name;
  breadcrumbSubject.href = `subject.html?code=${encodeURIComponent(subjectCode)}`;
  document.getElementById("breadcrumbTopic").textContent = topic.title;

  document.getElementById("exerciseCount").textContent =
    `${exercises.length} exercise${exercises.length === 1 ? "" : "s"}`;

  const list = document.getElementById("exercisesGrid");
  list.innerHTML = "";

  if (!exercises.length) {
    list.innerHTML =
      '<p class="muted">No published exercises for this topic yet.</p>';
    return;
  }

  // Check for a persisted exercise to highlight
  const persisted = getPersistedExerciseState();
  const persistedExercise = (persisted &&
    persisted.subject === subjectCode &&
    persisted.topic === topicCode)
    ? persisted.exercise : null;

  exercises.forEach((exercise, index) => {
    const colour = subject.color || "#E11D74";
    const row = document.createElement("a");
    row.className = "topic-row";
    row.href = `exercise.html?code=${encodeURIComponent(subjectCode)}&topic=${encodeURIComponent(topicCode)}&exercise=${encodeURIComponent(exercise.exerciseCode)}`;
    const num = exercise.exerciseCode || String(index + 1);
    const isLastVisited = persistedExercise && exercise.exerciseCode === persistedExercise;
    row.innerHTML = `
      <div class="topic-row-top">
        <div class="topic-row-label">
          <span class="topic-row-num">${escHtml(num)}</span>
          <span class="topic-row-name">${escHtml(exercise.title)}</span>
        </div>
        ${isLastVisited ? '<span class="topic-row-resume" title="Resume">&#8634; Resume</span>' : ''}
      </div>
      <div class="topic-row-bar">
        <div class="topic-row-bar-fill" style="width: 0%; background: ${colour}"></div>
      </div>
    `;
    if (isLastVisited) {
      row.classList.add("is-last-visited");
      row.style.borderColor = colour;
    }
    row.addEventListener("mouseenter", () => (row.style.borderColor = colour));
    row.addEventListener("mouseleave", () => {
      // Keep the highlight border on the last-visited row
      if (!isLastVisited) row.style.borderColor = "";
    });
    list.appendChild(row);
  });
}

function showError() {
  document.getElementById("loadingState").style.display = "none";
  document.getElementById("errorState").style.display = "flex";
}

function escHtml(str) {
  return String(str).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}

document.addEventListener("DOMContentLoaded", loadTopic);
