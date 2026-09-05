/* ============================================
   WAVELENGTH — SUBJECTS.JS
   Loads subjects dynamically from /api/syllabus/tree.
============================================ */

redirectIfLoggedOut();

const RECENT_KEY = "wavelength_recent_subjects";
const MAX_RECENT = 3;

async function loadSubjects() {
  const loadingEl = document.getElementById("subjectsLoading");
  const gridEl = document.getElementById("subjectGrid");
  const noResults = document.getElementById("noResults");

  try {
    const res = await fetch(`${API_BASE_URL}/syllabus/tree`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (!data.success || !Array.isArray(data.data)) {
      throw new Error("Unexpected response from syllabus tree");
    }

    loadingEl.style.display = "none";
    gridEl.style.display = "";

    if (!data.data.length) {
      loadingEl.style.display = "block";
      loadingEl.textContent = "No published subjects yet.";
      return;
    }

    renderSubjects(data.data);
    initSearch();
    renderRecentSubjects();
  } catch (err) {
    console.error("[Subjects] Failed to load:", err);
    loadingEl.textContent = "Could not load subjects. Please try again.";
  }
}

function renderSubjects(subjects) {
  const grid = document.getElementById("subjectGrid");
  grid.innerHTML = "";

  subjects.forEach((subject) => {
    const colour = subject.color || "#E11D74";
    const icon = subjectIconMarkup(subject.icon);

    const card = document.createElement("a");
    card.className = "subject-card";
    card.dataset.subject = subject.name;
    card.dataset.color = colour;
    card.href = `subject.html?code=${encodeURIComponent(subject.code)}`;
    card.style.setProperty("--card-accent", colour);
    card.style.borderLeftColor = colour;

    card.innerHTML = `
      <span class="subject-icon">${icon}</span>
      <h3 class="subject-name">${escHtml(subject.name)}</h3>
      <p class="subject-desc">${escHtml(subject.description || "")}</p>
      <div class="subject-bar">
        <div class="subject-bar-fill" style="width:${subject.progress || 0}%;background:${colour}"></div>
      </div>
      <span class="subject-continue" style="color:${colour};border-color:${colour}">Continue</span>
    `;

    card.addEventListener("click", () => {
      saveRecentSubject(subject.name, colour, subject.code);
    });

    grid.appendChild(card);
  });
}

function initSearch() {
  const input = document.getElementById("subjectSearch");
  const noResult = document.getElementById("noResults");
  if (!input) return;

  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    const cards = document.querySelectorAll("#subjectGrid .subject-card");
    let visible = 0;

    cards.forEach((card) => {
      const matches = card.dataset.subject.toLowerCase().includes(q);
      card.classList.toggle("hidden", !matches);
      if (matches) visible++;
    });

    noResult?.classList.toggle("hidden", visible !== 0 || !q);
  });
}

function getRecentSubjects() {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveRecentSubject(name, color, code) {
  let recent = getRecentSubjects().filter((s) => s.name !== name);
  recent.unshift({ name, color, code });
  recent = recent.slice(0, MAX_RECENT);
  localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
}

function renderRecentSubjects() {
  const list = document.getElementById("recentList");
  const emptyMsg = document.getElementById("recentEmpty");
  if (!list) return;

  const recent = getRecentSubjects();
  if (!recent.length) {
    emptyMsg?.classList.remove("hidden");
    return;
  }
  emptyMsg?.classList.add("hidden");
  list.innerHTML = "";

  recent.forEach((subject) => {
    const chip = document.createElement("a");
    chip.className = "recent-chip";
    chip.href = `subject.html?code=${encodeURIComponent(subject.code || "")}`;
    chip.style.setProperty(
      "--chip-accent",
      subject.color || "var(--accent-subjects)",
    );
    chip.textContent = subject.name;
    list.appendChild(chip);
  });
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

document.addEventListener("DOMContentLoaded", loadSubjects);
