/* Exercise page — notes, videos, flashcards, checklist, practice under one exercise */

class ExercisePage {
  constructor() {
    this.subjectCode = null;
    this.topicCode = null;
    this.exerciseCode = null;
    this.payload = null;
    this.flashcards = [];
    this.flashcardIndex = 0;
    this.flashcardFlipped = false;
    this.init();
  }

  init() {
    redirectIfLoggedOut();
    const params = new URLSearchParams(window.location.search);
    this.subjectCode = params.get("code") || params.get("subject");
    this.topicCode = params.get("topic");
    this.exerciseCode = params.get("exercise");
    if (!this.subjectCode || !this.topicCode || !this.exerciseCode)
      return this.showError();
    this.loadData();
    this.setupEventListeners();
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
      this.payload = data;
      applySubjectAccent(data.subject?.color);
      this.render();
    } catch (err) {
      console.error("[Exercise]", err);
      this.showError();
    }
  }

  render() {
    document.getElementById("loadingState").style.display = "none";
    document.getElementById("exerciseContent").style.display = "block";

    const {
      subject,
      topic,
      exercise,
      objectives,
      notes,
      videos,
      flashcards,
      questions,
    } = this.payload;
    const color = subject.color || "#E11D74";
    const progress = exercise.progress || 0;

    document.title = `${exercise.title} — ${topic.title} — Wavelength`;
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

    document.getElementById("overviewNotesCount").textContent = notes.length;
    document.getElementById("overviewVideosCount").textContent = videos.length;
    document.getElementById("overviewFlashcardsCount").textContent =
      flashcards.length;
    document.getElementById("overviewQuestionsCount").textContent =
      questions.length;
    document.getElementById("overviewObjectivesCount").textContent =
      objectives.length;
    [
      "overviewNotesCount",
      "overviewVideosCount",
      "overviewFlashcardsCount",
      "overviewQuestionsCount",
      "overviewObjectivesCount",
    ].forEach((id) => {
      document.getElementById(id).style.color = color;
    });

    document.getElementById("aiExerciseName").textContent = exercise.title;

    this.renderChecklist(objectives, color);
    this.renderNotes(notes);
    this.renderVideos(videos);
    this.renderFlashcards(flashcards, color);
    this.renderQuestions(questions, color);
    this.themeColors(color);
  }

  renderChecklist(objectives, color) {
    const container = document.getElementById("checklistContainer");
    if (!objectives.length) {
      container.innerHTML =
        '<p class="muted">No published objectives for this exercise yet.</p>';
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

  renderNotes(notes) {
    const container = document.getElementById("notesContainer");
    container.innerHTML = notes.length
      ? notes
          .map(
            (note) =>
              `<article class="content-card"><h3>${escHtml(note.title)}</h3><div class="note-body">${escHtml(note.content).replace(/\n/g, "<br>")}</div></article>`,
          )
          .join("")
      : '<p class="muted">No notes published yet.</p>';
  }

  renderVideos(videos) {
    const container = document.getElementById("videosContainer");
    if (!videos.length) {
      container.innerHTML = '<p class="muted">No videos published yet.</p>';
      return;
    }
    container.innerHTML = videos
      .map((video) => {
        const embed = toEmbedUrl(video.videoURL);
        return `<article class="content-card"><h3>${escHtml(video.title)}</h3>${embed ? `<div class="video-embed"><iframe src="${escHtml(embed)}" title="${escHtml(video.title)}" allowfullscreen loading="lazy"></iframe></div>` : `<a href="${escHtml(video.videoURL)}" target="_blank" rel="noopener">Open video</a>`}</article>`;
      })
      .join("");
  }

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
        <button class="flashcard-card" id="flashcardCard" type="button"><span id="flashcardFront"></span><span id="flashcardBack" hidden></span></button>
        <div class="flashcard-actions">
          <button class="btn-secondary" id="flashcardPrev" type="button">Previous</button>
          <button class="btn-secondary" id="flashcardFlip" type="button">Flip</button>
          <button class="btn-primary" id="flashcardNext" type="button" style="background:${color}">Next</button>
        </div>
      </div>`;
    this.updateFlashcardView();
    document.getElementById("flashcardCard").onclick = () =>
      this.flipFlashcard();
    document.getElementById("flashcardFlip").onclick = () =>
      this.flipFlashcard();
    document.getElementById("flashcardPrev").onclick = () =>
      this.moveFlashcard(-1);
    document.getElementById("flashcardNext").onclick = () =>
      this.moveFlashcard(1);
  }

  updateFlashcardView() {
    const card = this.flashcards[this.flashcardIndex];
    document.getElementById("flashcardCounter").textContent = String(
      this.flashcardIndex + 1,
    );
    document.getElementById("flashcardFront").textContent = card.question;
    document.getElementById("flashcardBack").textContent = card.answer;
    document.getElementById("flashcardFront").hidden = this.flashcardFlipped;
    document.getElementById("flashcardBack").hidden = !this.flashcardFlipped;
  }

  flipFlashcard() {
    this.flashcardFlipped = !this.flashcardFlipped;
    this.updateFlashcardView();
  }
  moveFlashcard(delta) {
    this.flashcardIndex =
      (this.flashcardIndex + delta + this.flashcards.length) %
      this.flashcards.length;
    this.flashcardFlipped = false;
    this.updateFlashcardView();
  }

  renderQuestions(questions, color) {
    const container = document.getElementById("practiceContainer");
    if (!questions.length) {
      container.innerHTML =
        '<p class="muted">No practice questions published yet.</p>';
      return;
    }
    container.innerHTML = questions
      .map(
        (q, index) => `
      <article class="content-card exercise-card" data-question-id="${q._id}">
        <div class="exercise-meta">${escHtml(q.difficulty || "medium")} · ${q.marks || 1} mark${q.marks === 1 ? "" : "s"}</div>
        <h3>Question ${index + 1}</h3>
        <p>${escHtml(q.question)}</p>
        ${renderQuestionInput(q)}
        <button class="btn-primary exercise-submit" type="button" style="background:${color}">Check answer</button>
        <p class="exercise-feedback" hidden></p>
      </article>`,
      )
      .join("");
    container.querySelectorAll(".exercise-submit").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const card = btn.closest(".exercise-card");
        const exerciseId = card.dataset.questionId;
        const input = card.querySelector('[name="answer"]');
        const feedback = card.querySelector(".exercise-feedback");
        const answer =
          input?.type === "radio"
            ? card.querySelector('[name="answer"]:checked')?.value || ""
            : input?.value || "";
        try {
          const res = await fetch(`${API_BASE_URL}/xp/exercises/submit`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${getAuthToken()}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ exerciseId, answer }),
          });
          const data = await res.json();
          feedback.hidden = false;
          feedback.className = `exercise-feedback ${data.correct ? "correct" : "incorrect"}`;
          feedback.textContent = data.correct
            ? `Correct${data.xpAwarded ? ` · +${data.xpAwarded} XP` : ""}${data.explanation ? ` — ${data.explanation}` : ""}`
            : `Not quite.${data.explanation ? ` ${data.explanation}` : " Try again."}`;
        } catch {
          feedback.hidden = false;
          feedback.textContent = "Could not check your answer.";
        }
      });
    });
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
      btn.addEventListener("click", () => this.switchTab(btn.dataset.tab));
    });
    document
      .getElementById("aiChatSend")
      ?.addEventListener("click", () => this.sendAiMessage());
    document.getElementById("aiChatInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.sendAiMessage();
    });
  }

  async sendAiMessage() {
    const input = document.getElementById("aiChatInput");
    const messages = document.getElementById("aiChatMessages");
    const text = input.value.trim();
    if (!text) return;
    appendAiMessage(messages, "user", text);
    input.value = "";
    try {
      const res = await fetch(`${API_BASE_URL}/ai/chat`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: text,
          subject: this.payload.subject.name,
          topic: this.payload.topic.title,
        }),
      });
      const data = await res.json();
      appendAiMessage(
        messages,
        "bot",
        data.reply || data.message || "No response from AI.",
      );
    } catch {
      appendAiMessage(messages, "bot", "Could not reach Wavelength AI.");
    }
  }

  showError() {
    document.getElementById("loadingState").style.display = "none";
    document.getElementById("errorState").style.display = "flex";
  }
}

function renderQuestionInput(q) {
  if (q.questionType === "Multiple choice" && q.options?.length) {
    return q.options
      .map(
        (opt) =>
          `<label class="exercise-option"><input type="radio" name="answer" value="${escHtml(opt)}"> ${escHtml(opt)}</label>`,
      )
      .join("");
  }
  if (q.questionType === "True/false") {
    return `<label class="exercise-option"><input type="radio" name="answer" value="True"> True</label><label class="exercise-option"><input type="radio" name="answer" value="False"> False</label>`;
  }
  return `<input class="exercise-input" type="text" name="answer" placeholder="Your answer">`;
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

function appendAiMessage(container, role, text) {
  const msg = document.createElement("div");
  msg.className = `ai-message ai-message-${role === "user" ? "user" : "bot"}`;
  msg.innerHTML =
    role === "user"
      ? `<div class="ai-message-bubble"><p>${escHtml(text)}</p></div><div class="ai-message-avatar">👤</div>`
      : `<div class="ai-message-avatar">🤖</div><div class="ai-message-bubble"><p>${escHtml(text)}</p></div>`;
  container.appendChild(msg);
  container.scrollTop = container.scrollHeight;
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
