/* ============================================
   WAVELENGTH — AUTH.JS
   Connected to Node/Express/MongoDB API
============================================ */

const LOGIN_KEY = "loggedIn";
const PROFILE_KEY = "wavelength_profile";
const TOKEN_KEY = "wavelength_token";
const USER_KEY = "wavelength_user";

// Determine backend API base URL (Localhost vs Render deployment)
const API_BASE_URL =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.protocol === "file:"
    ? "http://localhost:5000/api"
    : window.WAVELENGTH_API_URL || "https://wvl-try.onrender.com/api";

// Expose resolved API base URL for debugging in the browser console
try {
  window.__WAVELENGTH_API_BASE_URL = API_BASE_URL;
  console.log("[DEBUG] Wavelength API base URL ->", API_BASE_URL);
} catch (e) {
  // ignore in non-browser contexts
}

/* ============================================================
   CORE AUTH HELPERS
   ============================================================ */

/** Returns true if a valid session exists. */
function isLoggedIn() {
  return (
    localStorage.getItem(LOGIN_KEY) === "true" ||
    !!localStorage.getItem(TOKEN_KEY)
  );
}

/** Returns saved JWT token or null. */
function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

/**
 * Saves session data to localStorage.
 * @param {string} token - JWT token from backend
 * @param {Object} profile - user profile object from backend
 */
function saveSession(token, profile = {}) {
  localStorage.setItem(LOGIN_KEY, "true");
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (profile && Object.keys(profile).length) {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    localStorage.setItem(USER_KEY, JSON.stringify(profile));
  }
}

/** Logs user in with profile & token, then navigates to dashboard. */
function login(profile = {}, token = "") {
  saveSession(token, profile);
  window.location.href = "dashboard.html";
}

/** Logs the user out and returns them to the login page. */
function logout() {
  localStorage.removeItem(LOGIN_KEY);
  localStorage.removeItem(PROFILE_KEY);
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  window.location.href = "login.html";
}

/** Returns the saved profile object, or null if none exists. */
function getUserProfile() {
  const raw =
    localStorage.getItem(PROFILE_KEY) || localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Call at top of protected pages. Redirects logged-out visitors to login.html. */
function redirectIfLoggedOut() {
  if (!isLoggedIn()) {
    window.location.href = "login.html";
  }
}

/** Call on login/signup pages. Sends logged-in visitors straight to dashboard. */
function redirectIfLoggedIn() {
  if (isLoggedIn()) {
    window.location.href = "dashboard.html";
  }
}

/* ============================================================
   PASSWORD VISIBILITY TOGGLE
   ============================================================ */

function initPasswordToggles() {
  document.querySelectorAll("[data-password-toggle]").forEach((btn) => {
    const targetId = btn.getAttribute("data-password-target");
    const input = document.getElementById(targetId);
    if (!input) return;

    btn.addEventListener("click", () => {
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      btn.textContent = isHidden ? "HIDE" : "SHOW";
      btn.setAttribute(
        "aria-label",
        isHidden ? "Hide password" : "Show password",
      );
    });
  });
}

/* ============================================================
   VALIDATION & UI HELPERS
   ============================================================ */

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Shows an inline error message under a field wrapper div. */
function showFieldError(field, message) {
  clearFieldError(field);
  const input = field.querySelector("input");
  if (input) input.classList.add("input-error");

  const err = document.createElement("p");
  err.className = "form-error";
  err.textContent = message;
  field.appendChild(err);
}

function clearFieldError(field) {
  const input = field.querySelector("input");
  if (input) input.classList.remove("input-error");

  const existing = field.querySelector(".form-error");
  if (existing) existing.remove();
}

function clearAllErrors(form) {
  form.querySelectorAll(".form-field").forEach(clearFieldError);
  const banner = form.querySelector(".form-error-banner");
  if (banner) banner.remove();
}

/** Displays a global form error message above the submit button. */
function showFormBanner(form, message, type = "error") {
  clearAllErrors(form);
  const banner = document.createElement("div");
  banner.className = type === "error" ? "form-error-banner" : "form-success";
  banner.style.cssText =
    type === "error"
      ? "background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.4); color: #f87171; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; font-size: 0.9rem; text-align: center;"
      : "background: rgba(34, 197, 94, 0.15); border: 1px solid rgba(34, 197, 94, 0.4); color: #4ade80; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; font-size: 0.9rem; text-align: center;";
  banner.textContent = message;

  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) {
    form.insertBefore(banner, submitBtn);
  } else {
    form.appendChild(banner);
  }
}

/** Sets button state while loading */
function setButtonLoading(button, isLoading, text = "") {
  if (!button) return;
  if (isLoading) {
    button.disabled = true;
    button.dataset.originalText = button.textContent;
    button.textContent = text || "Please wait...";
  } else {
    button.disabled = false;
    button.textContent = button.dataset.originalText || button.textContent;
  }
}

/* ============================================================
   LOGIN FORM — Connected to backend /api/auth/login
   ============================================================ */

function bindLoginForm() {
  const form = document.getElementById("loginForm");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAllErrors(form);

    const emailField = form.querySelector('[data-field="email"]');
    const passwordField = form.querySelector('[data-field="password"]');
    const submitBtn = form.querySelector('button[type="submit"]');

    const email = emailField ? emailField.querySelector("input").value : "";
    const password = passwordField
      ? passwordField.querySelector("input").value
      : "";

    let valid = true;

    if (!email.trim()) {
      showFieldError(emailField, "Email is required.");
      valid = false;
    } else if (!isValidEmail(email)) {
      showFieldError(emailField, "Enter a valid email address.");
      valid = false;
    }

    if (!password.trim()) {
      showFieldError(passwordField, "Password is required.");
      valid = false;
    }

    if (!valid) return;

    setButtonLoading(submitBtn, true, "Logging in...");

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        showFormBanner(
          form,
          data.message || "Login failed. Please check your credentials.",
        );
        setButtonLoading(submitBtn, false);
        return;
      }

      login(data.user, data.token);
    } catch (err) {
      console.error("Login error:", err);
      showFormBanner(
        form,
        "Cannot connect to server. Please check your connection or server status.",
      );
      setButtonLoading(submitBtn, false);
    }
  });
}

/* ============================================================
   SIGNUP FORM — Connected to backend /api/auth/register
   ============================================================ */

function bindSignupForm() {
  const form = document.getElementById("signupForm");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAllErrors(form);

    const nameField = form.querySelector('[data-field="name"]');
    const usernameField = form.querySelector('[data-field="username"]');
    const emailField = form.querySelector('[data-field="email"]');
    const passwordField = form.querySelector('[data-field="password"]');
    const confirmField = form.querySelector('[data-field="confirmPassword"]');
    const submitBtn = form.querySelector('button[type="submit"]');

    const name = nameField ? nameField.querySelector("input").value : "";
    const username = usernameField
      ? usernameField.querySelector("input").value
      : "";
    const email = emailField ? emailField.querySelector("input").value : "";
    const password = passwordField
      ? passwordField.querySelector("input").value
      : "";
    const confirmPassword = confirmField
      ? confirmField.querySelector("input").value
      : "";

    let valid = true;

    if (!name.trim()) {
      showFieldError(nameField, "Full name is required.");
      valid = false;
    }

    if (!username.trim()) {
      showFieldError(usernameField, "Username is required.");
      valid = false;
    }

    if (!email.trim()) {
      showFieldError(emailField, "Email is required.");
      valid = false;
    } else if (!isValidEmail(email)) {
      showFieldError(emailField, "Enter a valid email address.");
      valid = false;
    }

    if (!password.trim()) {
      showFieldError(passwordField, "Password is required.");
      valid = false;
    } else if (password.length < 8) {
      showFieldError(
        passwordField,
        "Password must be at least 8 characters long.",
      );
      valid = false;
    }

    if (!confirmPassword.trim()) {
      showFieldError(confirmField, "Please confirm your password.");
      valid = false;
    } else if (password !== confirmPassword) {
      showFieldError(confirmField, "Passwords do not match.");
      valid = false;
    }

    if (!valid) return;

    setButtonLoading(submitBtn, true, "Creating Account...");

    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          username: username.trim(),
          email: email.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        showFormBanner(
          form,
          data.message || "Registration failed. Please try again.",
        );
        setButtonLoading(submitBtn, false);
        return;
      }

      login(data.user, data.token);
    } catch (err) {
      console.error("Signup error:", err);
      showFormBanner(
        form,
        "Cannot connect to server. Please check your connection or server status.",
      );
      setButtonLoading(submitBtn, false);
    }
  });
}

/* ============================================================
   INIT
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {
  initPasswordToggles();
  bindLoginForm();
  bindSignupForm();

  if (
    document.getElementById("loginForm") ||
    document.getElementById("signupForm")
  ) {
    redirectIfLoggedIn();
  }

  document.querySelectorAll("[data-logout]").forEach((btn) => {
    btn.addEventListener("click", logout);
  });
});
