/* ============================================
   WAVELENGTH — GLOBAL JS
   Loaded on every page. Page-specific logic
   lives in its own file (e.g. index.js).
============================================ */

// ============================
// FOOTER YEAR
// ============================
function setFooterYear() {
  const yearEl = document.querySelector('.footer-year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}

// ============================
// MOBILE NAV TOGGLE
// ============================
function initMobileNav() {
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  if (!toggle || !links) return;

  toggle.addEventListener('click', () => {
    links.classList.toggle('active');
    toggle.classList.toggle('active');
  });
}

// ============================
// SMOOTH SCROLL FOR ANCHOR LINKS
// ============================
function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      const targetId = link.getAttribute('href');
      if (targetId.length < 2) return;
      const target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });
}

// ============================
// SHARED UTILITIES
// (reused by page-specific JS files later)
// ============================
function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function toggleElement(selector) {
  const el = document.querySelector(selector);
  if (el) el.classList.toggle('active');
}

// ============================
// CUSTOM CURSOR
// (skipped on touch devices — no mouse to track)
// ============================
function initCustomCursor() {
  const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  if (isTouch) return;

  const cursor = document.createElement('div');
  cursor.classList.add('custom-cursor');
  document.body.appendChild(cursor);

  window.addEventListener('mousemove', e => {
    cursor.style.left = `${e.clientX}px`;
    cursor.style.top = `${e.clientY}px`;
  });

  const hoverables = 'a, button, .btn-primary, .btn-secondary, .card, [data-cursor-hover]';
  document.querySelectorAll(hoverables).forEach(el => {
    el.addEventListener('mouseenter', () => cursor.classList.add('hover'));
    el.addEventListener('mouseleave', () => cursor.classList.remove('hover'));
  });
}

// ============================
// INIT — runs on every page load
// ============================
document.addEventListener('DOMContentLoaded', () => {
  setFooterYear();
  initMobileNav();
  initSmoothScroll();
  initCustomCursor();
});