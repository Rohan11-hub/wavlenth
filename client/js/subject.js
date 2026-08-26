/* ========================================
   SUBJECT PAGE — Wavelength
   Dynamic subject loading from JSON
   ======================================== */

class SubjectPage {
    constructor() {
        this.subjectData = null;
        this.subjectId = null;
        this.init();
    }

    init() {
        // Use the shared auth helper
        redirectIfLoggedOut();

        // Get subject from URL
        const urlParams = new URLSearchParams(window.location.search);
        this.subjectId = urlParams.get('subject');

        if (!this.subjectId) {
            this.showError();
            return;
        }

        this.loadSubject();
        this.setupEventListeners();
    }

    async loadSubject() {
        try {
            const response = await fetch(`data/${this.subjectId}.json`);
            if (!response.ok) {
                throw new Error('Subject not found');
            }
            this.subjectData = await response.json();
            this.render();
        } catch (error) {
            console.error('Error loading subject:', error);
            this.showError();
        }
    }

    render() {
        // Hide loading, show content
        document.getElementById('loadingState').style.display = 'none';
        document.getElementById('subjectContent').style.display = 'block';

        const data = this.subjectData;
        const themeAccent = getComputedStyle(document.documentElement)
            .getPropertyValue('--accent-subjects').trim();
        const color = themeAccent || data.color || '#00674F'; // deep teal is subjects default

        // Update page title
        document.title = `${data.name} — Wavelength`;

        // Update topbar title and subtitle
        document.getElementById('pageTitle').textContent = data.name;
        document.getElementById('pageSubtitle').textContent = data.description;

        // Stats
        document.getElementById('statProgress').textContent = `${data.totalProgress || 0}%`;
        document.getElementById('statProgress').style.color = color;
        document.getElementById('statNotes').textContent = data.totalNotes || 0;
        document.getElementById('statNotes').style.color = color;
        document.getElementById('statFlashcards').textContent = data.totalFlashcards || 0;
        document.getElementById('statFlashcards').style.color = color;
        document.getElementById('statQuestions').textContent = data.totalQuestions || 0;
        document.getElementById('statQuestions').style.color = color;

        // Progress bar
        document.getElementById('progressPercent').textContent = `${data.totalProgress || 0}%`;
        document.getElementById('progressPercent').style.color = color;
        const progressBar = document.getElementById('progressBarFill');
        progressBar.style.width = `${data.totalProgress || 0}%`;
        progressBar.style.background = color;

        // Topics
        document.getElementById('topicCount').textContent = `${data.topics.length} topics`;
        this.renderTopics(data.topics, color);

        // Quick actions color theming
        this.themeActions(color);
    }

    renderTopics(topics, color) {
        const grid = document.getElementById('topicsGrid');
        grid.innerHTML = '';

        topics.forEach(topic => {
            const card = document.createElement('a');
            card.className = 'topic-card';
            card.href = `topic.html?subject=${this.subjectId}&topic=${topic.id}`;
            card.style.setProperty('--card-accent', color);
            card.innerHTML = `
                <span class="topic-card-icon">📖</span>
                <span class="topic-card-name">${topic.name}</span>
                <p class="topic-card-desc">${topic.description}</p>
                <div class="topic-card-bar">
                    <div class="topic-card-bar-fill" style="width: ${topic.progress || 0}%;"></div>
                </div>
                <span class="topic-card-continue">Continue</span>
                <div class="topic-card-meta">
                    <span>📝 ${topic.notesCount}</span>
                    <span>🎴 ${topic.flashcardsCount}</span>
                    <span>✏ ${topic.questionsCount}</span>
                </div>
            `;

            // Set the bar fill color
            const barFill = card.querySelector('.topic-card-bar-fill');
            if (barFill) barFill.style.background = color;

            grid.appendChild(card);
        });
    }

    themeActions(color) {
        const actions = document.querySelectorAll('.action-card');
        actions.forEach(action => {
            action.addEventListener('mouseenter', () => {
                action.style.borderColor = color;
            });
            action.addEventListener('mouseleave', () => {
                action.style.borderColor = '';
            });
        });

        // Button handlers
        document.getElementById('btnFlashcards').addEventListener('click', () => {
            alert('Flashcards coming in Phase 3!');
        });

        document.getElementById('btnPractice').addEventListener('click', () => {
            alert('Practice questions coming in Phase 3!');
        });

        document.getElementById('btnAIHelp').addEventListener('click', () => {
            window.location.href = 'ai.html';
        });
    }

    showError() {
        document.getElementById('loadingState').style.display = 'none';
        document.getElementById('errorState').style.display = 'flex';
    }

    setupEventListeners() {
        // Logout handled by auth.js via data-logout
        // Mobile menu handled by global.js / app-shell.js
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    new SubjectPage();
});
