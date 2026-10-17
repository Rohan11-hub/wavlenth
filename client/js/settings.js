/* ============================================
   WAVLENTH — SETTINGS.JS
   Handles Account, Appearance, Notifications,
   Privacy, Security, Data export/import, and
   Progress sections with auto-saving.
============================================ */

// ── ROUTE PROTECTION ─────────────────────────────────────────
// Must run after DOMContentLoaded so auth.js is parsed first.

// ── STATE ───────────────────────────────────────────────────
let currentUser = null;
let saveTimer = null;

// ── SAVE STATUS INDICATOR ────────────────────────────────────
function showSaveStatus(state, text = "") {
  const badge = document.getElementById("saveStatus");
  if (!badge) return;

  badge.className = `save-status ${state}`;
  badge.style.opacity = "1";

  if (state === "saving") {
    badge.textContent = "Saving...";
  } else if (state === "saved") {
    badge.textContent = text || "Saved ✓";
    setTimeout(() => {
      if (badge.classList.contains("saved")) {
        badge.style.opacity = "0";
      }
    }, 2500);
  } else if (state === "error") {
    badge.textContent = text || "Error saving";
  }
}

// ── POPULATE UI FROM USER OBJECT ────────────────────────────
function populateSettingsUI(user) {
  if (!user) return;

  // Account & Profile
  const nameEl = document.getElementById("profileName");
  const usernameEl = document.getElementById("profileUsername");
  const joinedEl = document.getElementById("profileJoined");
  const emailEl = document.getElementById("accountEmail");
  const accountUserEl = document.getElementById("accountUsername");
  const avatarEl = document.getElementById("profileAvatar");

  const joinedDateFormatted =
    user.joinedDate || user.createdAt
      ? new Date(user.joinedDate || user.createdAt).toLocaleDateString(
          "en-US",
          { month: "long", year: "numeric" },
        )
      : "";

  // Trim so empty strings '' don't masquerade as truthy
  const displayName =
    (user.name || "").trim() || (user.username || "").trim() || "Unknown";
  const displayUsername = (user.username || "").trim() || "unknown";
  const displayEmail = (user.email || "").trim() || "—";

  if (nameEl) nameEl.textContent = displayName;
  if (usernameEl) usernameEl.textContent = `@${displayUsername}`;
  if (joinedEl)
    joinedEl.textContent = joinedDateFormatted
      ? `Joined ${joinedDateFormatted}`
      : "";
  if (emailEl) emailEl.textContent = displayEmail;
  if (accountUserEl) accountUserEl.textContent = displayUsername;

  // Avatar initials
  if (avatarEl) {
    const initials = displayName
      .split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
    avatarEl.textContent = initials || "?";
  }

  // Security Info
  const secLastLogin = document.getElementById("securityLastLogin");
  const secDevice = document.getElementById("securityCurrentDevice");
  const secCreated = document.getElementById("securityAccountCreated");

  if (secLastLogin) secLastLogin.textContent = "Today";
  if (secDevice) secDevice.textContent = "Web Browser";
  if (secCreated) secCreated.textContent = joinedDateFormatted;

  // Streak / XP / Level — update the progress overview if it has already been rendered
  if (user.streak !== undefined || user.xp !== undefined) {
    const streakEls = document.querySelectorAll(
      '.progress-overview-value[data-key="currentStreak"]',
    );
    streakEls.forEach((el) => {
      el.textContent = user.streak || 0;
    });
  }

  // Theme & Accent
  const themeSelect = document.getElementById("themeSelect");
  const themeSubLabel = document.getElementById("themeSubLabel");
  const currentTheme = user.theme || "dark";

  if (themeSelect) themeSelect.value = currentTheme;
  if (themeSubLabel)
    themeSubLabel.textContent = `${currentTheme.charAt(0).toUpperCase() + currentTheme.slice(1)} mode`;
  localStorage.setItem("wavlenth_theme", currentTheme);
  if (typeof applyTheme === "function") {
    applyTheme(currentTheme);
  }

  const userAccent = user.accent || "#E11D74";
  applyAccentColor(userAccent, false);

  // Notifications — read from nested settings.notifications
  const notifs = user.settings?.notifications || {};
  setSwitch("settingStudyReminders", notifs.studyReminders ?? true);
  setSwitch("settingGoalReminders", notifs.goalReminders ?? true);
  setSwitch("settingPlannerReminders", notifs.plannerReminders ?? true);
  setSwitch("settingFocusNotifications", notifs.focusNotifications ?? true);
  setSwitch("settingWeeklyAnalytics", notifs.weeklyAnalytics ?? true);
  setSwitch(
    "settingProductAnnouncements",
    notifs.productAnnouncements ?? false,
  );

  // Privacy
  const privacy = user.settings?.privacy || {};
  setSwitch("settingPrivateProfile", privacy.privateProfile ?? false);
  setSwitch("settingAnonymousAnalytics", privacy.anonymousAnalytics ?? true);
  setSwitch("settingAiAccess", privacy.aiAccess ?? true);
}

// ── INITIAL LOCAL PROFILE LOAD ──────────────────────────────
function loadLocalProfile() {
  const localProfile = getUserProfile();
  if (localProfile) {
    currentUser = localProfile;
    populateSettingsUI(localProfile);
  }
}

// ── FETCH INITIAL SETTINGS FROM BACKEND ─────────────────────
async function fetchUserSettings() {
  const token = getAuthToken();
  if (!token) {
    loadLocalProfile();
    return;
  }

  const headers = { Authorization: `Bearer ${token}` };

  // Try /api/settings first, fall back to /api/auth/me
  let user = null;

  try {
    const response = await fetch(`${API_BASE_URL}/settings`, { headers });
    const data = await response.json();

    if (response.status === 401) {
      console.warn("[Settings] Token rejected (401) — logging out.");
      logout();
      return;
    }

    if (response.ok && data.success && data.user) {
      user = data.user;
      console.log(
        "[Settings] Loaded from /api/settings:",
        user.username || user.email,
      );
    } else {
      console.warn("[Settings] /api/settings returned non-success:", data);
    }
  } catch (err) {
    console.warn("[Settings] /api/settings failed:", err.message);
  }

  // Secondary fallback: /api/auth/me
  if (!user) {
    try {
      const res2 = await fetch(`${API_BASE_URL}/auth/me`, { headers });
      const d2 = await res2.json();
      if (res2.ok && d2.success && d2.user) {
        user = d2.user;
        console.log(
          "[Settings] Loaded from /api/auth/me:",
          user.username || user.email,
        );
      } else {
        console.warn("[Settings] /api/auth/me returned non-success:", d2);
      }
    } catch (err2) {
      console.warn("[Settings] /api/auth/me also failed:", err2.message);
    }
  }

  if (user) {
    currentUser = user;
    localStorage.setItem("wavlenth_profile", JSON.stringify(user));
    localStorage.setItem("wavlenth_user", JSON.stringify(user));
    populateSettingsUI(user);
  } else {
    // Last resort: localStorage
    console.warn(
      "[Settings] Both API calls failed — using localStorage fallback.",
    );
    loadLocalProfile();
  }
}

function setSwitch(id, value) {
  const el = document.getElementById(id);
  if (el) el.checked = Boolean(value);
}

function getSwitch(id) {
  const el = document.getElementById(id);
  return el ? el.checked : false;
}

// ── ACCENT COLOR PICKER ──────────────────────────────────────
function getPageAccents() {
  try {
    return JSON.parse(localStorage.getItem("wavlenth_page_accents")) || {};
  } catch {
    return {};
  }
}

function applyAccentColor(hex, triggerAutoSave = true, page = "global") {
  if (page === "global") {
    document.documentElement.style.setProperty("--accent-primary", hex);
    localStorage.setItem("wavlenth_accent", hex);
    try {
      const profile = JSON.parse(
        localStorage.getItem("wavlenth_profile") ||
          localStorage.getItem("wavlenth_user") ||
          "{}",
      );
      profile.accent = hex;
      localStorage.setItem("wavlenth_profile", JSON.stringify(profile));
      localStorage.setItem("wavlenth_user", JSON.stringify(profile));
    } catch {}
  } else {
    const pageAccents = getPageAccents();
    pageAccents[page] = hex;
    localStorage.setItem(
      "wavlenth_page_accents",
      JSON.stringify(pageAccents),
    );
  }

  const grid = document.querySelector(
    `.accent-picker-grid[data-page="${page}"]`,
  );
  if (grid) {
    grid.querySelectorAll(".accent-chip").forEach((chip) => {
      if (chip.getAttribute("data-color").toLowerCase() === hex.toLowerCase()) {
        chip.classList.add("active");
      } else {
        chip.classList.remove("active");
      }
    });
  } else if (page === "global") {
    // Fallback if data-page="global" is missing (e.g. older html)
    document.querySelectorAll(".accent-chip").forEach((chip) => {
      if (chip.getAttribute("data-color").toLowerCase() === hex.toLowerCase()) {
        chip.classList.add("active");
      } else {
        chip.classList.remove("active");
      }
    });
  }

  if (triggerAutoSave) {
    saveSettingsToBackend();
  }
}

function initAccentPicker() {
  const globalAccent = localStorage.getItem("wavlenth_accent") || "#E11D74";

  // Set active chips for global
  applyAccentColor(globalAccent, false, "global");

  // Set active chips for each page
  const pageAccents = getPageAccents();
  ["ai", "music", "focus", "progress", "leaderboard", "subjects"].forEach((p) => {
    if (pageAccents[p]) {
      applyAccentColor(pageAccents[p], false, p);
    } else if (p === "subjects") {
      // No saved pref yet — mark the default orange chip as active
      applyAccentColor("#FF5722", false, "subjects");
    }
  });

  document.querySelectorAll(".accent-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const color = chip.getAttribute("data-color");
      const grid = chip.closest(".accent-picker-grid");
      const page = grid ? grid.getAttribute("data-page") || "global" : "global";
      applyAccentColor(color, true, page);

      // Live preview — apply immediately to the CSS variable
      if (page === "global") {
        if (typeof applyAccentTheme === "function") {
          applyAccentTheme(color);
        }
      } else if (page === "subjects") {
        document.documentElement.style.setProperty("--accent-subjects", color);
      }
    });
  });

  // ── RESET ALL ACCENTS TO DEFAULT ─────────────────────────────
  const PAGE_DEFAULTS = {
    global: "#D4AF37",
    subjects: "#FF5722",
    ai: "#ff3333",
    music: "#2F80ED",
    focus: "#7C3AED",
    progress: "#00674F",
    leaderboard: "#E11D74",
  };

  const resetBtn = document.getElementById("btnResetAccents");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      // Clear per-page accents from storage
      localStorage.removeItem("wavlenth_page_accents");
      // Reset global to Wavlenth Gold
      localStorage.setItem("wavlenth_accent", PAGE_DEFAULTS.global);

      // Re-apply each picker to show the default selection
      Object.entries(PAGE_DEFAULTS).forEach(([page, hex]) => {
        applyAccentColor(hex, false, page);
      });

      // Live-apply the global default
      if (typeof applyAccentTheme === "function") {
        applyAccentTheme(PAGE_DEFAULTS.global);
      }

      saveSettingsToBackend();

      // Visual feedback
      resetBtn.textContent = "✓ Defaults restored!";
      setTimeout(() => {
        resetBtn.textContent = "Set accents to default";
      }, 2000);
    });
  }
}

// ── AUTO-SAVE SETTINGS TO BACKEND ─────────────────────────────
async function saveSettingsToBackend() {
  const token = getAuthToken();
  if (!token) return;

  clearTimeout(saveTimer);
  showSaveStatus("saving");

  const themeSelect = document.getElementById("themeSelect");
  const activeChip = document.querySelector(
    '.accent-picker-grid[data-page="global"] .accent-chip.active',
  );
  const accent = activeChip ? activeChip.getAttribute("data-color") : "#E11D74";

  const payload = {
    theme: themeSelect ? themeSelect.value : "dark",
    accent,
    settings: {
      notifications: {
        studyReminders: getSwitch("settingStudyReminders"),
        goalReminders: getSwitch("settingGoalReminders"),
        plannerReminders: getSwitch("settingPlannerReminders"),
        focusNotifications: getSwitch("settingFocusNotifications"),
        weeklyAnalytics: getSwitch("settingWeeklyAnalytics"),
        productAnnouncements: getSwitch("settingProductAnnouncements"),
      },
      privacy: {
        privateProfile: getSwitch("settingPrivateProfile"),
        anonymousAnalytics: getSwitch("settingAnonymousAnalytics"),
        aiAccess: getSwitch("settingAiAccess"),
      },
    },
  };

  try {
    const response = await fetch(`${API_BASE_URL}/settings`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (response.ok && data.success) {
      currentUser = data.user;
      showSaveStatus("saved");
    } else {
      showSaveStatus("error", data.message || "Save failed");
    }
  } catch (err) {
    console.error("Save settings error:", err);
    showSaveStatus("error", "Network error");
  }
}

function bindAutoSaveTriggers() {
  const themeSelect = document.getElementById("themeSelect");
  if (themeSelect) {
    themeSelect.addEventListener("change", () => {
      const val = themeSelect.value;
      const subLabel = document.getElementById("themeSubLabel");
      if (subLabel)
        subLabel.textContent = `${val.charAt(0).toUpperCase() + val.slice(1)} mode`;
      if (typeof applyTheme === "function") applyTheme(val);
      localStorage.setItem("wavlenth_theme", val);
      saveSettingsToBackend();
    });
  }

  const switches = [
    "settingStudyReminders",
    "settingGoalReminders",
    "settingPlannerReminders",
    "settingFocusNotifications",
    "settingWeeklyAnalytics",
    "settingProductAnnouncements",
    "settingPrivateProfile",
    "settingAnonymousAnalytics",
    "settingAiAccess",
  ];

  switches.forEach((id) => {
    const input = document.getElementById(id);
    if (input) {
      input.addEventListener("change", () => {
        saveSettingsToBackend();
      });
    }
  });
}

// ── MODALS LOGIC ─────────────────────────────────────────────
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.add("active");
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove("active");
}

function initModals() {
  // Close on X button
  document.querySelectorAll(".modal-close").forEach((btn) => {
    btn.addEventListener("click", () => {
      const overlay = btn.closest(".modal-overlay");
      if (overlay) overlay.classList.remove("active");
    });
  });

  // Close on backdrop click
  document.querySelectorAll(".modal-overlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.classList.remove("active");
    });
  });

  // ── Edit Profile ───────────────────────────────────────────
  const editProfileBtn = document.getElementById("editProfileBtn");
  const editProfileForm = document.getElementById("editProfileForm");
  const editProfileError = document.getElementById("editProfileError");

  if (editProfileBtn) {
    editProfileBtn.addEventListener("click", () => {
      const user = currentUser || getUserProfile() || {};
      const nameInput = document.getElementById("inputEditName");
      const userInput = document.getElementById("inputEditUsername");
      const emailInput = document.getElementById("inputEditEmail");
      if (nameInput) nameInput.value = user.name || user.username || "";
      if (userInput) userInput.value = user.username || "";
      if (emailInput) emailInput.value = user.email || "";
      if (editProfileError) editProfileError.textContent = "";
      openModal("editProfileModal");
    });
  }

  if (editProfileForm) {
    editProfileForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (editProfileError) editProfileError.textContent = "";

      const name = document.getElementById("inputEditName").value.trim();
      const username = document
        .getElementById("inputEditUsername")
        .value.trim();
      const email = document.getElementById("inputEditEmail").value.trim();
      const token = getAuthToken();

      if (!token) {
        if (editProfileError)
          editProfileError.textContent = "Not logged in. Please sign in again.";
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/settings/account`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ name, username, email }),
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          if (editProfileError)
            editProfileError.textContent =
              data.message || "Failed to update profile.";
          return;
        }

        closeModal("editProfileModal");
        await fetchUserSettings();
        showSaveStatus("saved", "Profile updated ✓");
      } catch (err) {
        if (editProfileError)
          editProfileError.textContent = "Server connection error.";
      }
    });
  }

  // ── Change Password ─────────────────────────────────────────
  const changePasswordBtn = document.getElementById("changePasswordBtn");
  const changePasswordForm = document.getElementById("changePasswordForm");
  const changePasswordError = document.getElementById("changePasswordError");

  if (changePasswordBtn) {
    changePasswordBtn.addEventListener("click", () => {
      const cpInput = document.getElementById("inputCurrentPassword");
      const npInput = document.getElementById("inputNewPassword");
      const cnpInput = document.getElementById("inputConfirmNewPassword");
      if (cpInput) cpInput.value = "";
      if (npInput) npInput.value = "";
      if (cnpInput) cnpInput.value = "";
      if (changePasswordError) changePasswordError.textContent = "";
      openModal("changePasswordModal");
    });
  }

  if (changePasswordForm) {
    changePasswordForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (changePasswordError) changePasswordError.textContent = "";

      const currentPassword = document.getElementById(
        "inputCurrentPassword",
      ).value;
      const newPassword = document.getElementById("inputNewPassword").value;
      const confirmPassword = document.getElementById(
        "inputConfirmNewPassword",
      ).value;

      if (newPassword !== confirmPassword) {
        if (changePasswordError)
          changePasswordError.textContent = "New passwords do not match.";
        return;
      }

      const token = getAuthToken();
      if (!token) {
        if (changePasswordError)
          changePasswordError.textContent =
            "Not logged in. Please sign in again.";
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/settings/password`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            currentPassword,
            newPassword,
            confirmPassword,
          }),
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          if (changePasswordError)
            changePasswordError.textContent =
              data.message || "Failed to change password.";
          return;
        }

        closeModal("changePasswordModal");
        showSaveStatus("saved", "Password changed ✓");
      } catch (err) {
        if (changePasswordError)
          changePasswordError.textContent = "Server connection error.";
      }
    });
  }

  // ── Log Out Buttons ─────────────────────────────────────────
  const logoutAllBtn = document.getElementById("logoutAllDevicesBtn");
  if (logoutAllBtn) {
    logoutAllBtn.addEventListener("click", logout);
  }

  // ── Reset Data Modal ────────────────────────────────────────
  const resetDataBtn = document.getElementById("resetDataBtn");
  const confirmResetDataBtn = document.getElementById("confirmResetDataBtn");
  const resetDataError = document.getElementById("resetDataError");

  if (resetDataBtn) {
    resetDataBtn.addEventListener("click", () => {
      if (resetDataError) resetDataError.textContent = "";
      openModal("resetDataModal");
    });
  }

  if (confirmResetDataBtn) {
    confirmResetDataBtn.addEventListener("click", async () => {
      const token = getAuthToken();
      if (!token) {
        if (resetDataError) resetDataError.textContent = "Not logged in.";
        return;
      }
      try {
        const response = await fetch(`${API_BASE_URL}/settings/reset`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();

        if (!response.ok || !data.success) {
          if (resetDataError)
            resetDataError.textContent = data.message || "Reset failed.";
          return;
        }

        closeModal("resetDataModal");
        showSaveStatus("saved", "Data reset ✓");
        initProgressSection();
      } catch (err) {
        if (resetDataError)
          resetDataError.textContent = "Server connection error.";
      }
    });
  }

  // ── Delete Account Modal ────────────────────────────────────
  const deleteAccountBtn = document.getElementById("deleteAccountBtn");
  const confirmDeleteAccountBtn = document.getElementById(
    "confirmDeleteAccountBtn",
  );
  const deleteAccountError = document.getElementById("deleteAccountError");

  if (deleteAccountBtn) {
    deleteAccountBtn.addEventListener("click", () => {
      if (deleteAccountError) deleteAccountError.textContent = "";
      openModal("deleteAccountModal");
    });
  }

  if (confirmDeleteAccountBtn) {
    confirmDeleteAccountBtn.addEventListener("click", async () => {
      const token = getAuthToken();
      if (!token) {
        if (deleteAccountError)
          deleteAccountError.textContent = "Not logged in.";
        return;
      }
      try {
        const response = await fetch(`${API_BASE_URL}/settings/account`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          if (deleteAccountError)
            deleteAccountError.textContent =
              data.message || "Delete account failed.";
          return;
        }

        logout();
      } catch (err) {
        if (deleteAccountError)
          deleteAccountError.textContent = "Server connection error.";
      }
    });
  }
}

// ── DATA EXPORT & IMPORT ─────────────────────────────────────
function initDataExportImport() {
  const exportBtn = document.getElementById("exportDataBtn");
  const importBtn = document.getElementById("importDataBtn");
  const importFileInput = document.getElementById("importFileInput");

  if (exportBtn) {
    exportBtn.addEventListener("click", async () => {
      const token = getAuthToken();
      if (!token) {
        showSaveStatus("error", "Please log in to export");
        return;
      }
      try {
        const response = await fetch(`${API_BASE_URL}/settings/export`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });

        const data = await response.json();

        if (response.ok && data.success) {
          const jsonStr = JSON.stringify(data.data, null, 2);
          const blob = new Blob([jsonStr], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `wavlenth-backup-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
          showSaveStatus("saved", "Exported JSON ✓");
        } else {
          showSaveStatus("error", "Export failed");
        }
      } catch (err) {
        console.error("Export error:", err);
        showSaveStatus("error", "Export failed");
      }
    });
  }

  if (importBtn && importFileInput) {
    importBtn.addEventListener("click", () => importFileInput.click());

    importFileInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const importedObj = JSON.parse(event.target.result);
          const token = getAuthToken();
          if (!token) {
            showSaveStatus("error", "Please log in to import");
            return;
          }

          const response = await fetch(`${API_BASE_URL}/settings/import`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(importedObj),
          });

          const data = await response.json();

          if (response.ok && data.success) {
            showSaveStatus("saved", "Imported ✓");
            fetchUserSettings();
          } else {
            showSaveStatus("error", data.message || "Import failed");
          }
        } catch (err) {
          showSaveStatus("error", "Invalid JSON file");
        }
      };
      reader.readAsText(file);
    });
  }
}

// ── PROGRESS SECTION DATA & RENDERING ─────────────────────────
const PROGRESS_DATA = {
  stats: {
    subjectsStarted: 0,
    topicsCompleted: 0,
    practicePapersCompleted: 0,
    flashcardsCompleted: 0,
    totalStudyTime: "0h",
    currentStreak: 0,
  },
  subjects: [],
  activities: [],
  achievements: [],
  insights: {
    mostStudied: {
      label: "Most Studied",
      value: "No data yet",
      sub: "Start a study session",
    },
    leastStudied: {
      label: "Least Studied",
      value: "No data yet",
      sub: "Add more subjects",
    },
    favourite: {
      label: "Favourite Subject",
      value: "No data yet",
      sub: "Study activity will appear here",
    },
    pomodoroTotal: {
      label: "Pomodoro Sessions",
      value: "0",
      sub: "Focus sessions",
    },
    averageTime: {
      label: "Average Study Time",
      value: "0h",
      sub: "per active day",
    },
    strongest: {
      label: "Strongest Subject",
      value: "No data yet",
      sub: "Complete more topics",
    },
  },
  quotes: [
    {
      text: "Success is the sum of small efforts, repeated day in and day out.",
      attr: "Robert Collier",
    },
    {
      text: "The future depends on what you do today.",
      attr: "Mahatma Gandhi",
    },
    { text: "Small steps every day lead to big results.", attr: "Unknown" },
    {
      text: "Discipline is choosing between what you want now and what you want most.",
      attr: "Abraham Lincoln",
    },
    { text: "Focus on being productive instead of busy.", attr: "Tim Ferriss" },
    {
      text: "The secret of getting ahead is getting started.",
      attr: "Mark Twain",
    },
    {
      text: "Don't watch the clock; do what it does. Keep going.",
      attr: "Sam Levenson",
    },
    { text: "Education is the passport to the future.", attr: "Malcolm X" },
    {
      text: "It always seems impossible until it's done.",
      attr: "Nelson Mandela",
    },
    {
      text: "The only way to do great work is to love what you do.",
      attr: "Steve Jobs",
    },
  ],
};

const PROGRESS_STAT_CONFIG = [
  {
    key: "subjectsStarted",
    icon: "📚",
    label: "Subjects Started",
    desc: "active subjects",
  },
  {
    key: "topicsCompleted",
    icon: "✅",
    label: "Topics Completed",
    desc: "across all subjects",
  },
  {
    key: "practicePapersCompleted",
    icon: "📝",
    label: "Practice Papers",
    desc: "completed",
  },
  {
    key: "flashcardsCompleted",
    icon: "🎴",
    label: "Flashcards",
    desc: "reviewed",
  },
  {
    key: "totalStudyTime",
    icon: "⏱",
    label: "Total Study Time",
    desc: "lifetime hours",
  },
  {
    key: "currentStreak",
    icon: "🔥",
    label: "Current Streak",
    desc: "consecutive days",
  },
];

function renderProgressOverview(stats) {
  const grid = document.getElementById("progressOverviewGrid");
  if (!grid) return;

  grid.innerHTML = PROGRESS_STAT_CONFIG.map((config) => {
    const value = stats[config.key];
    const isNumeric =
      !isNaN(parseFloat(value)) &&
      isFinite(value) &&
      !String(value).includes("h");
    return `
      <div class="progress-overview-card">
        <span class="progress-overview-icon">${config.icon}</span>
        <span class="progress-overview-value" data-key="${config.key}" data-target="${value}" data-is-numeric="${isNumeric}">0</span>
        <span class="progress-overview-label">${config.label}</span>
        <span class="progress-overview-desc">${config.desc}</span>
      </div>
    `;
  }).join("");

  animateProgressOverview();
}

function animateProgressOverview() {
  const values = document.querySelectorAll(".progress-overview-value");

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !entry.target.dataset.animated) {
          entry.target.dataset.animated = "true";
          const target = entry.target.dataset.target;
          const isNumeric = entry.target.dataset.isNumeric === "true";

          if (isNumeric) {
            animateNumber(entry.target, parseInt(target, 10), 1000);
          } else {
            entry.target.textContent = target;
          }
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.3 },
  );

  values.forEach((el) => observer.observe(el));
}

function animateNumber(element, target, duration) {
  const start = performance.now();

  function update(currentTime) {
    const elapsed = currentTime - start;
    const progress = Math.min(elapsed / duration, 1);
    const easeOut = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(target * easeOut);
    element.textContent = current;

    if (progress < 1) {
      requestAnimationFrame(update);
    } else {
      element.textContent = target;
    }
  }

  requestAnimationFrame(update);
}

function renderOverallProgress(subjects) {
  const totalTopics = subjects.reduce(
    (sum, s) => sum + (s.totalTopics || 0),
    0,
  );
  const completedTopics = subjects.reduce(
    (sum, s) => sum + (s.completedTopics || 0),
    0,
  );
  const percentage =
    totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const percentEl = document.getElementById("overallPercent");
  const barFill = document.getElementById("overallBarFill");
  const completedEl = document.getElementById("overallCompleted");
  const remainingEl = document.getElementById("overallRemaining");

  if (percentEl) {
    percentEl.textContent = "0%";
    setTimeout(() => {
      animateNumber(percentEl, percentage, 1200);
      setTimeout(() => {
        percentEl.textContent = percentage + "%";
      }, 1200);
    }, 300);
  }

  if (barFill) {
    setTimeout(() => {
      barFill.style.width = percentage + "%";
    }, 500);
  }

  if (completedEl)
    completedEl.textContent = `${completedTopics} topics completed`;
  if (remainingEl)
    remainingEl.textContent = `${totalTopics - completedTopics} topics remaining`;
}

function renderProgressSubjects(subjects) {
  const grid = document.getElementById("progressSubjectsGrid");
  const countEl = document.getElementById("subjectsCount");

  if (countEl) countEl.textContent = `${subjects.length} subjects`;
  if (!grid) return;

  grid.innerHTML = subjects
    .map(
      (subject) => `
    <div class="progress-subject-card">
      <div class="progress-subject-header">
        <div class="progress-subject-icon" style="background: ${subject.color}20; color: ${subject.color};">
          ${subject.icon}
        </div>
        <div class="progress-subject-info">
          <span class="progress-subject-name">${subject.name}</span>
        </div>
        <span class="progress-subject-percent">${subject.progress}%</span>
      </div>
      <div class="progress-subject-bar">
        <div class="progress-subject-fill" style="width: 0%; background: ${subject.color};" data-target="${subject.progress}"></div>
      </div>
    </div>
  `,
    )
    .join("");

  setTimeout(() => {
    document.querySelectorAll(".progress-subject-fill").forEach((bar) => {
      bar.style.width = bar.dataset.target + "%";
    });
  }, 600);
}

function renderProgressAchievements(achievements) {
  const grid = document.getElementById("progressAchievementsGrid");
  if (!grid) return;

  grid.innerHTML = achievements
    .map(
      (ach) => `
    <div class="progress-achievement-card ${ach.unlocked ? "unlocked" : "locked"}">
      <span class="progress-achievement-icon">${ach.icon}</span>
      <span class="progress-achievement-name">${ach.name}</span>
      <span class="progress-achievement-desc">${ach.desc}</span>
    </div>
  `,
    )
    .join("");
}

function renderProgressActivities(activities) {
  const list = document.getElementById("progressActivityList");
  if (!list) return;

  list.innerHTML = activities
    .map(
      (act) => `
    <div class="progress-activity-item">
      <div class="progress-activity-icon">${act.icon}</div>
      <div class="progress-activity-content">
        <p class="progress-activity-text">${act.text}</p>
        <p class="progress-activity-time">${act.time}</p>
      </div>
    </div>
  `,
    )
    .join("");
}

function renderProgressInsights(insights) {
  const grid = document.getElementById("progressInsightsGrid");
  if (!grid) return;

  const items = Object.values(insights);

  grid.innerHTML = items
    .map(
      (item) => `
    <div class="progress-insight-card">
      <span class="progress-insight-label">${item.label}</span>
      <span class="progress-insight-value">${item.value}</span>
      <span class="progress-insight-sub">${item.sub}</span>
    </div>
  `,
    )
    .join("");
}

function renderProgressQuote() {
  const quoteEl = document.getElementById("progressMotivationQuote");
  const attrEl = document.getElementById("progressMotivationAttr");

  const quotes = PROGRESS_DATA.quotes;
  const quote = quotes[Math.floor(Math.random() * quotes.length)];

  if (quoteEl) quoteEl.textContent = `"${quote.text}"`;
  if (attrEl) attrEl.textContent = `— ${quote.attr}`;
}

function initProgressSection() {
  const subjects = PROGRESS_DATA.subjects;
  const stats = PROGRESS_DATA.stats;
  const activities = PROGRESS_DATA.activities;
  const achievements = PROGRESS_DATA.achievements;
  const insights = PROGRESS_DATA.insights;

  renderProgressOverview(stats);
  renderOverallProgress(subjects);
  renderProgressSubjects(subjects);
  renderProgressAchievements(achievements);
  renderProgressActivities(activities);
  renderProgressInsights(insights);
  renderProgressQuote();
}

function renderProgressFromDashboard(dashboard = {}) {
  const subjects = (dashboard.subjects?.items || []).map((subject) => ({
    id: subject.id || subject.name,
    name: subject.name || "Subject",
    icon: subject.icon || "📚",
    color: subject.color || "#00674F",
    progress: subject.progress || 0,
    completedTopics: subject.completedTopics || 0,
    totalTopics: subject.totalTopics || 0,
  }));

  // Try to get streak from settings user data (most accurate)
  const settingsUser = currentUser || {};
  const stats = {
    subjectsStarted: dashboard.subjects?.count || subjects.length || 0,
    topicsCompleted: dashboard.subjects?.completedTopics || 0,
    practicePapersCompleted: dashboard.analytics?.weeklyTasksCompleted || 0,
    flashcardsCompleted: dashboard.analytics?.weeklyPomodoros || 0,
    totalStudyTime: `${dashboard.focus?.weeklyHours || 0}h`,
    currentStreak:
      settingsUser.streak ??
      dashboard.streak?.current ??
      dashboard.user?.streak ??
      0,
  };

  const activities = [];
  if (dashboard.planner?.upcomingRevision) {
    activities.push({
      icon: "📝",
      text: `Upcoming revision: ${dashboard.planner.upcomingRevision.title}`,
      time: "Next on your planner",
    });
  }
  if (dashboard.goals?.nearestDeadline) {
    activities.push({
      icon: "🎯",
      text: `Goal deadline: ${dashboard.goals.nearestDeadline.title}`,
      time: "Nearest goal",
    });
  }
  if (dashboard.music?.lastPlaylistPlayed) {
    activities.push({
      icon: "🎵",
      text: `Last playlist: ${dashboard.music.lastPlaylistPlayed.title}`,
      time: "Recently played",
    });
  }
  if (activities.length === 0) {
    activities.push({
      icon: "✨",
      text: "Your recent study activity will appear here as you progress.",
      time: "Ready to begin",
    });
  }

  const achievements = [
    {
      icon: "🔥",
      name: "Current Streak",
      desc: `${stats.currentStreak} day streak`,
      unlocked: stats.currentStreak > 0,
    },
    {
      icon: "📚",
      name: "Subjects Started",
      desc: `${stats.subjectsStarted} active subjects`,
      unlocked: stats.subjectsStarted > 0,
    },
    {
      icon: "✅",
      name: "Topics Completed",
      desc: `${stats.topicsCompleted} completed topics`,
      unlocked: stats.topicsCompleted > 0,
    },
    {
      icon: "⏱",
      name: "Focus Time",
      desc: `${dashboard.focus?.weeklyHours || 0}h this week`,
      unlocked: (dashboard.focus?.weeklyHours || 0) > 0,
    },
  ];

  const insights = {
    mostStudied: {
      label: "Most Studied",
      value: dashboard.subjects?.mostStudied?.name || "No data yet",
      sub: dashboard.subjects?.mostStudied?.minutes
        ? `${dashboard.subjects.mostStudied.minutes} mins this week`
        : "Start a study session",
    },
    leastStudied: {
      label: "Least Studied",
      value:
        subjects.length > 1
          ? subjects.slice().sort((a, b) => a.progress - b.progress)[0]?.name ||
            "No data yet"
          : "No data yet",
      sub: subjects.length > 1 ? "Lower recent progress" : "Add more subjects",
    },
    favourite: {
      label: "Favourite Subject",
      value: dashboard.subjects?.mostStudied?.name || "No data yet",
      sub: "Based on your recent activity",
    },
    pomodoroTotal: {
      label: "Pomodoro Sessions",
      value: dashboard.focus?.weeklyPomodoros || 0,
      sub: "this week",
    },
    averageTime: {
      label: "Average Study Time",
      value: `${(dashboard.focus?.weeklyHours || 0) > 0 && (dashboard.analytics?.daysActive || 0) > 0 ? ((dashboard.focus.weeklyHours || 0) / (dashboard.analytics.daysActive || 1)).toFixed(1) : 0}h`,
      sub: "per active day",
    },
    strongest: {
      label: "Strongest Subject",
      value: dashboard.subjects?.mostStudied?.name || "No data yet",
      sub: `${dashboard.subjects?.progress || 0}% overall progress`,
    },
  };

  renderProgressOverview(stats);
  renderOverallProgress(subjects);
  renderProgressSubjects(subjects);
  renderProgressAchievements(achievements);
  renderProgressActivities(activities);
  renderProgressInsights(insights);
  renderProgressQuote();
}

async function fetchDashboardProgress() {
  const token = getAuthToken();
  if (!token) return;

  try {
    const response = await fetch(`${API_BASE_URL}/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) return;

    const data = await response.json();
    if (data.success && data.dashboard) {
      renderProgressFromDashboard(data.dashboard);
    }
  } catch (err) {
    console.warn("Could not load dashboard progress data.", err.message);
  }
}

// ── MAIN INIT ────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  // Route protection
  if (typeof redirectIfLoggedOut === "function") {
    redirectIfLoggedOut();
  }

  // 1. IMMEDIATELY show whatever is in localStorage (no flicker / blank state)
  loadLocalProfile();

  // 2. Wire up all interactive elements
  initAccentPicker();
  bindAutoSaveTriggers();
  initModals();
  initDataExportImport();
  initProgressSection();

  // 3. Fetch fresh data from backend silently in the background
  fetchUserSettings();
  fetchDashboardProgress();
});
