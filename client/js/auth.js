/* ============================================
   WAVELENGTH — AUTH.JS
   Shared by login.html and signup.html.
   Frontend-only auth (localStorage). Built to
   be swapped for real JWT/session calls later
   without changing the public function names.
============================================ */

const LOGIN_KEY = 'loggedIn';
const PROFILE_KEY = 'wavelength_profile';

/* ============================================================
   CORE AUTH HELPERS
   Reusable across the whole app — dashboard.js
   and future protected pages call these directly.
   ============================================================ */

/** Returns true if a session currently exists. */
function isLoggedIn() {
  return localStorage.getItem(LOGIN_KEY) === 'true';
}

/**
 * Logs the user in (frontend-only stub).
 * @param {Object} profile - user data to remember (name, email, etc.)
 */
function login(profile = {}) {
  localStorage.setItem(LOGIN_KEY, 'true');
  if (Object.keys(profile).length) {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  }
  window.location.href = 'dashboard.html';
}

/** Logs the user out and returns them to the landing page. */
function logout() {
  localStorage.removeItem(LOGIN_KEY);
  localStorage.removeItem(PROFILE_KEY);
  window.location.href = 'index.html';
}

/** Returns the saved profile object, or null if none exists. */
function getUserProfile() {
  const raw = localStorage.getItem(PROFILE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Call at the top of any PROTECTED page (dashboard, ai, music, etc).
 * Sends logged-out visitors to login.html.
 */
function redirectIfLoggedOut() {
  if (!isLoggedIn()) {
    window.location.href = 'login.html';
  }
}

/**
 * Call on login.html / signup.html.
 * Sends already-logged-in visitors straight to the dashboard
 * so they never see the auth forms again.
 */
function redirectIfLoggedIn() {
  if (isLoggedIn()) {
    window.location.href = 'dashboard.html';
  }
}

/* ============================================================
   PASSWORD VISIBILITY TOGGLE
   Works on any [data-password-toggle] button placed next
   to a password input via [data-password-target].
   ============================================================ */

function initPasswordToggles() {
  document.querySelectorAll('[data-password-toggle]').forEach(btn => {
    const targetId = btn.getAttribute('data-password-target');
    const input = document.getElementById(targetId);
    if (!input) return;

    btn.addEventListener('click', () => {
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      btn.textContent = isHidden ? 'HIDE' : 'SHOW';
      btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
    });
  });
}

/* ============================================================
   VALIDATION HELPERS
   ============================================================ */

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Shows an inline error message under a field. Field = the wrapper div. */
function showFieldError(field, message) {
  clearFieldError(field);
  const input = field.querySelector('input');
  if (input) input.classList.add('input-error');

  const err = document.createElement('p');
  err.className = 'form-error';
  err.textContent = message;
  field.appendChild(err);
}

function clearFieldError(field) {
  const input = field.querySelector('input');
  if (input) input.classList.remove('input-error');

  const existing = field.querySelector('.form-error');
  if (existing) existing.remove();
}

function clearAllErrors(form) {
  form.querySelectorAll('.form-field').forEach(clearFieldError);
  const banner = form.querySelector('.form-success');
  if (banner) banner.remove();
}

/* ============================================================
   LOGIN FORM
   ============================================================ */

function bindLoginForm() {
  const form = document.getElementById('loginForm');
  if (!form) return;

  form.addEventListener('submit', e => {
    e.preventDefault();
    clearAllErrors(form);

    const emailField = form.querySelector('[data-field="email"]');
    const passwordField = form.querySelector('[data-field="password"]');
    const email = emailField.querySelector('input').value;
    const password = passwordField.querySelector('input').value;

    let valid = true;

    if (!email.trim()) {
      showFieldError(emailField, 'Email is required.');
      valid = false;
    } else if (!isValidEmail(email)) {
      showFieldError(emailField, 'Enter a valid email address.');
      valid = false;
    }

    if (!password.trim()) {
      showFieldError(passwordField, 'Password is required.');
      valid = false;
    }

    if (!valid) return;

    // Frontend-only: no real credential check yet.
    login({ email });
  });
}

/* ============================================================
   SIGNUP FORM
   ============================================================ */

function bindSignupForm() {
  const form = document.getElementById('signupForm');
  if (!form) return;

  form.addEventListener('submit', e => {
    e.preventDefault();
    clearAllErrors(form);

    const nameField = form.querySelector('[data-field="name"]');
    const usernameField = form.querySelector('[data-field="username"]');
    const emailField = form.querySelector('[data-field="email"]');
    const passwordField = form.querySelector('[data-field="password"]');
    const confirmField = form.querySelector('[data-field="confirmPassword"]');

    const name = nameField.querySelector('input').value;
    const username = usernameField.querySelector('input').value;
    const email = emailField.querySelector('input').value;
    const password = passwordField.querySelector('input').value;
    const confirmPassword = confirmField.querySelector('input').value;

    let valid = true;

    if (!name.trim()) {
      showFieldError(nameField, 'Full name is required.');
      valid = false;
    }

    if (!username.trim()) {
      showFieldError(usernameField, 'Username is required.');
      valid = false;
    }

    if (!email.trim()) {
      showFieldError(emailField, 'Email is required.');
      valid = false;
    } else if (!isValidEmail(email)) {
      showFieldError(emailField, 'Enter a valid email address.');
      valid = false;
    }

    if (!password.trim()) {
      showFieldError(passwordField, 'Password is required.');
      valid = false;
    }

    if (!confirmPassword.trim()) {
      showFieldError(confirmField, 'Please confirm your password.');
      valid = false;
    } else if (password !== confirmPassword) {
      showFieldError(confirmField, 'Passwords do not match.');
      valid = false;
    }

    if (!valid) return;

    login({ name, username, email });
  });
}

/* ============================================================
   INIT
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  initPasswordToggles();
  bindLoginForm();
  bindSignupForm();

  // If this page has an auth form and the user is already
  // logged in, skip straight to the dashboard.
  if (document.getElementById('loginForm') || document.getElementById('signupForm')) {
    redirectIfLoggedIn();
  }

  // Any element marked [data-logout] anywhere in the app logs out.
  document.querySelectorAll('[data-logout]').forEach(btn => {
    btn.addEventListener('click', logout);
  });
});