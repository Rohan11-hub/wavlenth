/* ============================================
   WAVELENGTH — INDEX PAGE JS
   Landing page specific logic only.
   Shared logic lives in global.js.
============================================ */

// ============================
// NAVBAR SHADOW ON SCROLL
// ============================
function initNavbarScroll() {
  const navbar = document.querySelector(".navbar");
  if (!navbar) return;

  window.addEventListener(
    "scroll",
    debounce(() => {
      if (window.scrollY > 10) {
        navbar.style.borderBottomColor = "var(--accent-primary)";
      } else {
        navbar.style.borderBottomColor = "var(--border)";
      }
    }, 50),
  );
}

// ============================
// FEATURE CARDS — REVEAL ON SCROLL
// ============================
function initScrollReveal() {
  const cards = document.querySelectorAll(
    ".feature-card, .why-point, .band-tagline, .band-note",
  );
  if (!cards.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.style.opacity = "1";
          entry.target.style.transform = "translateY(0)";
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 },
  );

  cards.forEach((card) => {
    card.style.opacity = "0";
    card.style.transform = "translateY(20px)";
    card.style.transition = "opacity 0.5s ease, transform 0.5s ease";
    observer.observe(card);
  });
}

// ============================
// REDIRECT LOGGED-IN USERS FASTER (optional shortcut)
// If a session already exists, "Get Started" can skip
// straight to the dashboard instead of login.
// ============================
function initSmartCTA() {
  const isLoggedIn = !!localStorage.getItem("wavelength_user");
  if (!isLoggedIn) return;

  document.querySelectorAll('a[href="login.html"]').forEach((link) => {
    link.setAttribute("href", "dashboard.html");
    link.textContent = "Go to Dashboard";
  });
}

// ============================
// INIT
// ============================
document.addEventListener("DOMContentLoaded", () => {
  initNavbarScroll();
  initScrollReveal();
  initSmartCTA();
});
