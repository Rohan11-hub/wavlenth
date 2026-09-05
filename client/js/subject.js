/* ========================================
   SUBJECT PAGE — Wavelength
   Loads subject + topics from CMS API
   ======================================== */

class SubjectPage {
  constructor() {
    this.subjectCode = null;
    this.subjectData = null;
    this.init();
    this.setupListeners();
  }

  setupListeners() {
    const cardBtn = document.getElementById("pastPapersCardBtn");
    if (cardBtn) {
      cardBtn.addEventListener("click", () => this.toggleView("papers"));
    }
    const breadcrumbBack = document.getElementById("breadcrumbSubjectPapers");
    if (breadcrumbBack) {
      breadcrumbBack.addEventListener("click", (e) => {
        e.preventDefault();
        this.toggleView("subject");
      });
    }
  }

  init() {
    redirectIfLoggedOut();

    const urlParams = new URLSearchParams(window.location.search);
    this.subjectCode = urlParams.get("code") || urlParams.get("subject");

    if (!this.subjectCode) {
      this.showError();
      return;
    }

    this.loadSubject();
  }

  async loadSubject() {
    try {
      const res = await fetch(
        `${API_BASE_URL}/syllabus/subject/${encodeURIComponent(this.subjectCode)}`,
        {
          headers: { Authorization: `Bearer ${getAuthToken()}` },
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success)
        throw new Error(data.message || "Subject not found");

      this.subjectData = data.data;
      const colour = this.subjectData.color || "#E11D74";
      // Apply subject accent globally so ALL CSS on this page inherits it
      document.documentElement.style.setProperty("--subject-accent", colour);
      document.documentElement.style.setProperty("--accent-subjects", colour);
      storeSubjectAccent(colour);
      applyAccentTheme(getStoredAccent());
      this.render();
    } catch (error) {
      console.error("Error loading subject:", error);
      this.showError(error.message);
    }
  }

  render() {
    document.getElementById("loadingState").style.display = "none";
    document.getElementById("subjectContent").style.display = "block";

    const data = this.subjectData;
    const topics = data.topics || [];
    const papers = data.papers || [];
    const progress = data.progress || 0;
    const colour = data.color || "#E11D74";

    document.title = `${data.name} — Wavelength`;
    document.getElementById("pageTitle").textContent = data.name;
    document.getElementById("pageSubtitle").textContent =
      data.description || "";

    const barFill = document.getElementById("progressBarFill");
    document.getElementById("progressPercent").textContent = `${progress}%`;
    barFill.style.width = `${progress}%`;
    barFill.style.background = colour;

    const topicCountEl = document.getElementById("topicCount");
    if (topicCountEl) {
      topicCountEl.textContent = `${topics.length} topic${topics.length === 1 ? "" : "s"}`;
    }
      
    const pastPapersCountEl = document.getElementById("pastPapersCount");
    if (pastPapersCountEl) {
      pastPapersCountEl.textContent = `${papers.length} paper${papers.length === 1 ? "" : "s"} available`;
    }

    const breadcrumbSubjectEl = document.getElementById("breadcrumbSubject");
    if (breadcrumbSubjectEl) breadcrumbSubjectEl.textContent = data.name;
    
    const breadcrumbSubjectPapersEl = document.getElementById("breadcrumbSubjectPapers");
    if (breadcrumbSubjectPapersEl) breadcrumbSubjectPapersEl.textContent = data.name;

    this.renderTopics(topics);
    this.renderPapers(papers);
  }

  toggleView(view) {
    if (view === "papers") {
      document.getElementById("subjectContent").style.display = "none";
      document.getElementById("pastPapersView").style.display = "block";
    } else {
      document.getElementById("pastPapersView").style.display = "none";
      document.getElementById("subjectContent").style.display = "block";
    }
  }

  renderTopics(topics) {
    const list = document.getElementById("topicsGrid");
    list.innerHTML = "";

    if (!topics.length) {
      list.innerHTML = '<p class="muted">No published topics yet.</p>';
      return;
    }

    topics.forEach((topic, index) => {
      const row = document.createElement("a");
      row.className = "topic-row";
      row.href = `topic.html?code=${encodeURIComponent(this.subjectCode)}&topic=${encodeURIComponent(topic.topicCode)}`;
      const progress = topic.progress || 0;
      const num = topic.order > 0 ? topic.order : index + 1;
      const colour = this.subjectData.color || "#E11D74";
      row.innerHTML = `
        <div class="topic-row-top">
          <div class="topic-row-label">
            <span class="topic-row-num">${String(num).padStart(2, "0")}</span>
            <span class="topic-row-name">${escHtml(topic.title)}</span>
          </div>
          <span class="topic-row-meta">${topic.exerciseCount || 0} exercises</span>
        </div>
        <div class="topic-row-bar">
          <div class="topic-row-bar-fill" style="width: ${progress}%; background: ${colour}"></div>
        </div>
      `;
      // Hover border color
      row.addEventListener("mouseenter", () => row.style.borderColor = colour);
      row.addEventListener("mouseleave", () => row.style.borderColor = "");
      list.appendChild(row);
    });
  }

  renderPapers(papers) {
    const list = document.getElementById("papersGrid");
    list.innerHTML = "";

    if (!papers.length) {
      list.innerHTML = '<p class="muted">No past papers available yet.</p>';
      return;
    }

    papers.forEach((paper) => {
      const card = document.createElement("div");
      card.className = "paper-card";
      const colour = this.subjectData.color || "#E11D74";
      
      card.innerHTML = `
        <h3 class="paper-name">${escHtml(paper.paperName)}</h3>
        <div class="paper-links">
          <div class="paper-link-item">
            <span class="paper-link-label">Question Paper</span>
            <a href="${escHtml(paper.questionPaperLink)}" target="_blank" rel="noopener noreferrer" class="paper-link">${escHtml(paper.paperName)}</a>
          </div>
          <div class="paper-link-item">
            <span class="paper-link-label">Marking Scheme</span>
            <a href="${escHtml(paper.markingSchemeLink)}" target="_blank" rel="noopener noreferrer" class="paper-link">${escHtml(paper.paperName)}</a>
          </div>
        </div>
      `;
      // Hover border color
      card.addEventListener("mouseenter", () => card.style.borderColor = colour);
      card.addEventListener("mouseleave", () => card.style.borderColor = "");
      list.appendChild(card);
    });
  }

  showError(msg) {
    document.getElementById("loadingState").style.display = "none";
    document.getElementById("errorState").style.display = "flex";
    // Show diagnostic message if available
    const h2 = document.querySelector("#errorState h2");
    const p = document.querySelector("#errorState p");
    if (h2 && msg) h2.textContent = msg;
    if (p && msg) p.textContent = "";
  }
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

document.addEventListener("DOMContentLoaded", () => {
  new SubjectPage();
});
