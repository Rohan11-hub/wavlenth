/* Exercise page — notes, videos, flashcards, checklist, practice under one exercise */

// ── Exercise state persistence key (global, localStorage) ──────────────────
const WL_EXERCISE_STATE_KEY = "wavlenth_last_exercise";

class ExercisePage {
  constructor() {
    this.subjectCode = null;
    this.topicCode = null;
    this.exerciseCode = null;
    this.payload = null;
    this.flashcards = [];
    this.flashcardIndex = 0;
    this.flashcardFlipped = false;
    this.accentColor = "#E11D74";
    this.init();
  }

  init() {
    redirectIfLoggedOut();
    const params = new URLSearchParams(window.location.search);
    this.subjectCode = params.get("code") || params.get("subject");
    this.topicCode = params.get("topic");
    this.exerciseCode = params.get("exercise");

    // If URL is missing params, try to restore from persisted state
    if (!this.subjectCode || !this.topicCode || !this.exerciseCode) {
      const saved = ExercisePage.loadSavedState();
      if (saved && saved.subject && saved.topic && saved.exercise) {
        const restoredUrl = `exercise.html?code=${encodeURIComponent(saved.subject)}&topic=${encodeURIComponent(saved.topic)}&exercise=${encodeURIComponent(saved.exercise)}`;
        window.history.replaceState({}, "", restoredUrl);
        // Re-parse from the new URL
        const rp = new URLSearchParams(window.location.search);
        this.subjectCode = rp.get("code") || rp.get("subject");
        this.topicCode = rp.get("topic");
        this.exerciseCode = rp.get("exercise");
      }
      if (!this.subjectCode || !this.topicCode || !this.exerciseCode) {
        return this.showError();
      }
    }

    this.loadData();
    this.setupEventListeners();
  }

  // ── Static helpers for persisted state ─────────────────────────────────
  static saveState(subject, topic, exercise, tab) {
    try {
      localStorage.setItem(WL_EXERCISE_STATE_KEY, JSON.stringify({ subject, topic, exercise, tab: tab || "overview" }));
    } catch (_) {}
  }

  static loadSavedState() {
    try {
      return JSON.parse(localStorage.getItem(WL_EXERCISE_STATE_KEY) || "null");
    } catch (_) {
      return null;
    }
  }

  static clearSavedState() {
    try {
      localStorage.removeItem(WL_EXERCISE_STATE_KEY);
    } catch (_) {}
  }

  static updateSavedTab(tab) {
    try {
      const saved = ExercisePage.loadSavedState();
      if (saved) {
        saved.tab = tab;
        localStorage.setItem(WL_EXERCISE_STATE_KEY, JSON.stringify(saved));
      }
    } catch (_) {}
  }

  async loadData() {
    try {
      const url = `${API_BASE_URL}/syllabus/${encodeURIComponent(this.subjectCode)}/${encodeURIComponent(this.topicCode)}/${encodeURIComponent(this.exerciseCode)}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success)
        throw new Error(data.message || "Exercise not found");
      
      // Persist valid exercise state globally.
      // Preserve the previously saved tab if the same exercise is being re-opened.
      const _existingState = ExercisePage.loadSavedState();
      const _preservedTab = (_existingState &&
        _existingState.subject === this.subjectCode &&
        _existingState.topic === this.topicCode &&
        _existingState.exercise === this.exerciseCode)
        ? (_existingState.tab || "overview") : "overview";
      ExercisePage.saveState(this.subjectCode, this.topicCode, this.exerciseCode, _preservedTab);

      this.payload = data;
      this.accentColor = data.subject?.color || "#E11D74";
      applySubjectAccent(this.accentColor);
      this.render();
    } catch (err) {
      console.error("[Exercise]", err);
      // Clear persisted state so a broken exercise isn't permanently stuck
      ExercisePage.clearSavedState();
      this.showError(err.message);
    }
  }

  render() {
    document.getElementById("loadingState").style.display = "none";
    document.getElementById("exerciseContent").style.display = "block";

    // Restore last active tab (default: overview)
    const savedState = ExercisePage.loadSavedState();
    const savedTab = (savedState && savedState.subject === this.subjectCode &&
      savedState.topic === this.topicCode && savedState.exercise === this.exerciseCode)
      ? (savedState.tab || "overview") : "overview";

    const {
      subject,
      topic,
      exercise,
      objectives,
      notes,
      videos,
      flashcards,
      papers,
    } = this.payload;
    const color = this.accentColor;
    const progress = exercise.progress || 0;

    document.title = `${exercise.title} — ${topic.title} — Wavlenth`;
    document.getElementById("pageTitle").textContent = exercise.title;
    document.getElementById("pageSubtitle").textContent =
      `${subject.name} · ${topic.title}`;

    document.getElementById("breadcrumbSubject").textContent = subject.name;
    document.getElementById("breadcrumbSubject").href =
      `subject.html?code=${encodeURIComponent(this.subjectCode)}`;
    document.getElementById("breadcrumbTopic").textContent = topic.title;
    document.getElementById("breadcrumbTopic").href =
      `topic.html?code=${encodeURIComponent(this.subjectCode)}&topic=${encodeURIComponent(this.topicCode)}`;
    document.getElementById("breadcrumbExercise").textContent =
      exercise.exerciseCode;

    document.getElementById("exerciseCodeBadge").textContent =
      exercise.exerciseCode;
    document.getElementById("exerciseTitle").textContent = exercise.title;
    document.getElementById("exerciseDescription").textContent =
      exercise.description || "";

    document.getElementById("progressRingValue").textContent = `${progress}%`;
    document.getElementById("progressRingValue").style.color = color;
    const ringFill = document.getElementById("progressRingFill");
    ringFill.style.stroke = color;
    const circumference = 2 * Math.PI * 42;
    ringFill.style.strokeDashoffset =
      circumference - (progress / 100) * circumference;

    document.getElementById("overviewNotesCount").textContent = notes?.length || 0;
    document.getElementById("overviewVideosCount").textContent =
      videos?.length || 0;
    document.getElementById("overviewFlashcardsCount").textContent =
      flashcards?.length || 0;
    const papersCountEl = document.getElementById("overviewPapersCount");
    if (papersCountEl) papersCountEl.textContent = papers?.length || 0;
    [
      "overviewNotesCount",
      "overviewVideosCount",
      "overviewFlashcardsCount",
      "overviewPapersCount",
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.color = color;
    });


    this.renderChecklist(objectives, color);
    this.renderNotes(notes, color);
    this.renderVideos(videos, color);
    this.renderFlashcards(flashcards, color);
    this.renderPapers(papers, color);
    this.themeColors(color);

    // Switch to the last saved tab after all content is rendered
    if (savedTab && savedTab !== "overview") {
      this.switchTab(savedTab);
    }
  }

  // ── Done-circle button ──────────────────────────────────────────────────
  makeDoneBtn(item, itemType, color) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `content-done-btn${item.done ? " is-done" : ""}`;
    btn.title = item.done ? "Mark as not done" : "Mark as done";
    btn.style.setProperty("--done-color", color);
    const checkSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="8 12 11 15 16 9"/></svg>`;
    const circleSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/></svg>`;
    btn.innerHTML = item.done ? checkSvg : circleSvg;
    btn.addEventListener("click", async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/syllabus/content-done`, {
          method: "POST",
          headers: { Authorization: `Bearer ${getAuthToken()}`, "Content-Type": "application/json" },
          body: JSON.stringify({ itemId: item._id, itemType }),
        });
        const data = await res.json();
        if (!data.success) return;
        item.done = data.done;
        btn.className = `content-done-btn${item.done ? " is-done" : ""}`;
        btn.title = item.done ? "Mark as not done" : "Mark as done";
        btn.innerHTML = item.done ? checkSvg : circleSvg;
      } catch (err) {
        console.error("[Done toggle]", err);
      }
    });
    return btn;
  }

  // ── Notes ───────────────────────────────────────────────────────────────
  renderNotes(notes, color) {
    const container = document.getElementById("notesContainer");
    if (!notes.length) { container.innerHTML = '<p class="muted">No notes published yet.</p>'; return; }
    container.innerHTML = "";
    notes.forEach((note, i) => {
      const article = document.createElement("article");
      article.className = "content-card";
      const header = document.createElement("div");
      header.className = "content-card-header";
      const num = document.createElement("span");
      num.className = "content-number";
      num.style.color = color;
      num.textContent = String(i + 1).padStart(2, "0");
      const title = document.createElement("h3");
      title.textContent = note.title;
      header.appendChild(num);
      header.appendChild(title);
      header.appendChild(this.makeDoneBtn(note, "note", color));
      const body = document.createElement("div");
      body.className = "note-body";
      body.innerHTML = escHtml(note.content).replace(/\n/g, "<br>");
      article.appendChild(header);
      article.appendChild(body);
      container.appendChild(article);
    });
  }

  // ── Videos ──────────────────────────────────────────────────────────────
  renderVideos(videos, color) {
    const container = document.getElementById("videosContainer");
    if (!videos.length) { container.innerHTML = '<p class="muted">No videos published yet.</p>'; return; }
    container.innerHTML = "";
    videos.forEach((video, i) => {
      const article = document.createElement("article");
      article.className = "content-card";
      const header = document.createElement("div");
      header.className = "content-card-header";
      const num = document.createElement("span");
      num.className = "content-number";
      num.style.color = color;
      num.textContent = String(i + 1).padStart(2, "0");
      const title = document.createElement("h3");
      title.textContent = video.title;
      header.appendChild(num);
      header.appendChild(title);
      header.appendChild(this.makeDoneBtn(video, "video", color));
      article.appendChild(header);
      const embed = toEmbedUrl(video.videoURL);
      if (embed) {
        const wrap = document.createElement("div");
        wrap.className = "video-embed";
        wrap.innerHTML = `<iframe src="${escHtml(embed)}" title="${escHtml(video.title)}" allowfullscreen loading="lazy"></iframe>`;
        article.appendChild(wrap);
      } else {
        const link = document.createElement("a");
        link.href = video.videoURL; link.target = "_blank"; link.rel = "noopener"; link.textContent = "Open video";
        article.appendChild(link);
      }
      container.appendChild(article);
    });
  }

  // ── Past Papers ─────────────────────────────────────────────────────────
  renderPapers(papers, color) {
    const container = document.getElementById("papersContainer");
    if (!container) return;
    if (!papers || !papers.length) { container.innerHTML = '<p class="muted">No papers published yet.</p>'; return; }
    container.innerHTML = "";
    papers.forEach((p, i) => {
      const article = document.createElement("article");
      article.className = "content-card";
      const header = document.createElement("div");
      header.className = "content-card-header";
      const num = document.createElement("span");
      num.className = "content-number";
      num.style.color = color;
      num.textContent = String(i + 1).padStart(2, "0");
      const title = document.createElement("h3");
      title.textContent = p.paperName || p.title;
      header.appendChild(num);
      header.appendChild(title);
      header.appendChild(this.makeDoneBtn(p, "paper", color));
      const links = document.createElement("div");
      links.style.cssText = "margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;";
      links.innerHTML = `<a href="${escHtml(p.questionPaperLink)}" target="_blank" class="btn-primary" style="background:${color};text-decoration:none;">Question Paper</a><a href="${escHtml(p.markingSchemeLink)}" target="_blank" class="btn-secondary" style="text-decoration:none;">Marking Scheme</a>`;
      article.appendChild(header);
      article.appendChild(links);
      container.appendChild(article);
    });
  }

  // ── Checklist (objectives) ──────────────────────────────────────────────
  renderChecklist(objectives, color) {
    const container = document.getElementById("checklistContainer");
    if (!objectives.length) {
      container.innerHTML = '<p class="muted">No published objectives for this exercise yet.</p>';
      return;
    }
    const core = objectives.filter((o) => o.section === "Core");
    const supplement = objectives.filter((o) => o.section !== "Core");
    const completed = objectives.filter((o) => o.completed).length;
    container.innerHTML = `
      <p class="checklist-progress" id="checklistProgress">${completed} / ${objectives.length} completed</p>
      ${core.length ? `<section class="checklist-section"><h3>Core</h3><div id="coreList"></div></section>` : ""}
      ${supplement.length ? `<section class="checklist-section"><h3>Supplement</h3><div id="suppList"></div></section>` : ""}
    `;
    const renderItem = (obj, listEl) => {
      const row = document.createElement("label");
      row.className = "checklist-item";
      row.innerHTML = `<input type="checkbox" ${obj.completed ? "checked" : ""}><span class="${obj.completed ? "completed" : ""}"><strong>${obj.objectiveNumber}.</strong> ${escHtml(obj.objectiveText)}</span>`;
      row.querySelector("input").addEventListener("change", async (e) => {
        obj.completed = e.target.checked;
        row.querySelector("span").classList.toggle("completed", obj.completed);
        const done = objectives.filter((o) => o.completed).length;
        document.getElementById("checklistProgress").textContent =
          `${done} / ${objectives.length} completed`;
        const pct = objectives.length
          ? Math.round((done / objectives.length) * 100)
          : 0;
        document.getElementById("progressRingValue").textContent = `${pct}%`;
        document.getElementById("progressRingFill").style.strokeDashoffset =
          2 * Math.PI * 42 - (pct / 100) * (2 * Math.PI * 42);
        await fetch(`${API_BASE_URL}/syllabus/progress`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${getAuthToken()}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ objectiveId: obj._id }),
        });
      });
      listEl.appendChild(row);
    };
    if (core.length)
      core.forEach((obj) =>
        renderItem(obj, document.getElementById("coreList")),
      );
    if (supplement.length)
      supplement.forEach((obj) =>
        renderItem(obj, document.getElementById("suppList")),
      );
    container.style.setProperty("--checklist-accent", color);
  }

  // ── Flashcards ──────────────────────────────────────────────────────────
  renderFlashcards(flashcards, color) {
    const container = document.getElementById("flashcardsContainer");
    if (!flashcards.length) {
      container.innerHTML = '<p class="muted">No flashcards published yet.</p>';
      return;
    }
    this.flashcards = flashcards;
    this.flashcardIndex = 0;
    this.flashcardFlipped = false;
    container.innerHTML = `
      <div class="flashcard-ui">
        <div class="flashcard-counter"><span id="flashcardCounter">1</span> / ${flashcards.length}</div>
        <div id="flashcardDoneWrap" style="display:flex;justify-content:center;margin-bottom:8px;"></div>
        <button class="flashcard-card" id="flashcardCard" type="button"><span id="flashcardFront"></span><span id="flashcardBack" hidden></span></button>
        <div class="flashcard-actions">
          <button class="btn-secondary" id="flashcardPrev" type="button">Previous</button>
          <button class="btn-secondary" id="flashcardFlip" type="button">Flip</button>
          <button class="btn-primary" id="flashcardNext" type="button" style="background:${color}">Next</button>
        </div>
      </div>`;
    this.updateFlashcardView(color);
    document.getElementById("flashcardCard").onclick = () =>
      this.flipFlashcard();
    document.getElementById("flashcardFlip").onclick = () =>
      this.flipFlashcard();
    document.getElementById("flashcardPrev").onclick = () =>
      this.moveFlashcard(-1, color);
    document.getElementById("flashcardNext").onclick = () =>
      this.moveFlashcard(1, color);
  }

  updateFlashcardView(color) {
    const card = this.flashcards[this.flashcardIndex];
    document.getElementById("flashcardCounter").textContent = String(
      this.flashcardIndex + 1,
    );
    document.getElementById("flashcardFront").textContent = card.question || card.paper || "";
    document.getElementById("flashcardBack").textContent = card.answer || "";
    document.getElementById("flashcardFront").hidden = this.flashcardFlipped;
    document.getElementById("flashcardBack").hidden = !this.flashcardFlipped;
    const wrap = document.getElementById("flashcardDoneWrap");
    if (wrap) {
      wrap.innerHTML = "";
      wrap.appendChild(this.makeDoneBtn(card, "flashcard", color || this.accentColor));
    }
  }

  flipFlashcard() {
    this.flashcardFlipped = !this.flashcardFlipped;
    this.updateFlashcardView(this.accentColor);
  }
  moveFlashcard(delta, color) {
    this.flashcardIndex =
      (this.flashcardIndex + delta + this.flashcards.length) %
      this.flashcards.length;
    this.flashcardFlipped = false;
    this.updateFlashcardView(color || this.accentColor);
  }

  themeColors(color) {
    document.documentElement.style.setProperty("--accent-subjects", color);
  }

  switchTab(tabName) {
    document
      .querySelectorAll(".tab-btn")
      .forEach((btn) =>
        btn.classList.toggle("active", btn.dataset.tab === tabName),
      );
    document
      .querySelectorAll(".tab-panel")
      .forEach((panel) =>
        panel.classList.toggle("active", panel.id === `tab-${tabName}`),
      );
  }

  setupEventListeners() {
    document.querySelectorAll(".tab-btn, .overview-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.switchTab(btn.dataset.tab);
        // Keep persisted tab in sync whenever the student switches tabs
        ExercisePage.updateSavedTab(btn.dataset.tab);
      });
    });
  }

  showError(msg = "Exercise Not Found") {
    document.getElementById("loadingState").style.display = "none";
    document.getElementById("errorState").style.display = "flex";
    const errorTitle = document.querySelector("#errorState h2");
    if (errorTitle) errorTitle.textContent = msg;
  }
}

function toEmbedUrl(url) {
  if (!url) return "";
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtube.com") && u.searchParams.get("v"))
      return `https://www.youtube.com/embed/${u.searchParams.get("v")}`;
    if (u.hostname === "youtu.be")
      return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
  } catch {}
  return "";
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

document.addEventListener("DOMContentLoaded", () => new ExercisePage());
