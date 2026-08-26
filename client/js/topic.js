/* ========================================
   TOPIC PAGE — Wavelength
   Dynamic topic loading from JSON
   ======================================== */

class TopicPage {
    constructor() {
        this.subjectData = null;
        this.topicData = null;
        this.subjectId = null;
        this.topicId = null;
        this.activeTab = 'overview';
        this.init();
    }

    init() {
        // Use the shared auth helper
        redirectIfLoggedOut();

        // Get params from URL
        const urlParams = new URLSearchParams(window.location.search);
        this.subjectId = urlParams.get('subject');
        this.topicId = urlParams.get('topic');

        if (!this.subjectId || !this.topicId) {
            this.showError();
            return;
        }

        this.loadData();
        this.setupEventListeners();
    }

    async loadData() {
        try {
            const response = await fetch(`data/${this.subjectId}.json`);
            if (!response.ok) {
                throw new Error('Subject not found');
            }
            this.subjectData = await response.json();

            // Find topic in subject data
            this.topicData = this.subjectData.topics.find(t => t.id === this.topicId);
            if (!this.topicData) {
                throw new Error('Topic not found');
            }

            this.render();
        } catch (error) {
            console.error('Error loading topic:', error);
            this.showError();
        }
    }

    render() {
        // Hide loading, show content
        document.getElementById('loadingState').style.display = 'none';
        document.getElementById('topicContent').style.display = 'block';

        const subject = this.subjectData;
        const topic = this.topicData;
        const themeAccent = getComputedStyle(document.documentElement)
            .getPropertyValue('--accent-subjects').trim();
        const color = themeAccent || subject.color || '#84A98C';

        // Update page title
        document.title = `${topic.name} — ${subject.name} — Wavelength`;

        // Update topbar
        document.getElementById('pageTitle').textContent = topic.name;
        document.getElementById('pageSubtitle').textContent = `${subject.name} — ${topic.description}`;

        // Breadcrumb
        const breadcrumbSubject = document.getElementById('breadcrumbSubject');
        breadcrumbSubject.textContent = subject.name;
        breadcrumbSubject.href = `subject.html?subject=${this.subjectId}`;
        document.getElementById('breadcrumbTopic').textContent = topic.name;

        // Topic header
        document.getElementById('topicIcon').textContent = subject.icon;
        document.getElementById('topicTitle').textContent = topic.name;
        document.getElementById('topicDescription').textContent = topic.description;

        // Progress ring
        const progress = topic.progress || 0;
        document.getElementById('progressRingValue').textContent = `${progress}%`;
        document.getElementById('progressRingValue').style.color = color;
        const ringFill = document.getElementById('progressRingFill');
        ringFill.style.stroke = color;
        const circumference = 2 * Math.PI * 42;
        const offset = circumference - (progress / 100) * circumference;
        ringFill.style.strokeDashoffset = offset;

        // Overview counts
        document.getElementById('overviewNotesCount').textContent = topic.notesCount || 0;
        document.getElementById('overviewNotesCount').style.color = color;
        document.getElementById('overviewFlashcardsCount').textContent = topic.flashcardsCount || 0;
        document.getElementById('overviewFlashcardsCount').style.color = color;
        document.getElementById('overviewQuestionsCount').textContent = topic.questionsCount || 0;
        document.getElementById('overviewQuestionsCount').style.color = color;
        document.getElementById('overviewPapersCount').textContent = '0';
        document.getElementById('overviewPapersCount').style.color = color;

        // AI topic name
        document.getElementById('aiTopicName').textContent = topic.name;

        // Theme colors
        this.themeColors(color);
    }

    themeColors(color) {
        // Update CSS variable for this page
        document.documentElement.style.setProperty('--accent-subjects', color);

        // Theme tab buttons
        const tabBtns = document.querySelectorAll('.tab-btn');
        tabBtns.forEach(btn => {
            btn.addEventListener('mouseenter', () => {
                if (!btn.classList.contains('active')) {
                    btn.style.background = `${color}20`;
                }
            });
            btn.addEventListener('mouseleave', () => {
                if (!btn.classList.contains('active')) {
                    btn.style.background = '';
                }
            });
        });

        // Theme overview cards
        const overviewCards = document.querySelectorAll('.overview-card');
        overviewCards.forEach(card => {
            card.addEventListener('mouseenter', () => {
                card.style.borderColor = color;
            });
            card.addEventListener('mouseleave', () => {
                card.style.borderColor = '';
            });
        });

        // Theme AI card
        const aiCard = document.querySelector('.overview-ai-card');
        if (aiCard) {
            aiCard.addEventListener('mouseenter', () => {
                aiCard.style.borderColor = color;
            });
            aiCard.addEventListener('mouseleave', () => {
                aiCard.style.borderColor = '';
            });
        }
    }

    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // Update tab panels
        document.querySelectorAll('.tab-panel').forEach(panel => {
            panel.classList.toggle('active', panel.id === `tab-${tabName}`);
        });

        this.activeTab = tabName;
    }

    showError() {
        document.getElementById('loadingState').style.display = 'none';
        document.getElementById('errorState').style.display = 'flex';
    }

    setupEventListeners() {
        // Tab navigation
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.switchTab(btn.dataset.tab);
            });
        });

        // Overview card buttons
        document.querySelectorAll('.overview-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.switchTab(btn.dataset.tab);
            });
        });

        // Logout handled by auth.js via data-logout
        // Mobile menu handled by global.js / app-shell.js
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    new TopicPage();
});
