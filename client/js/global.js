/* ============================================
   WAVELENGTH — GLOBAL JS
   Loaded on every page. Page-specific logic
   lives in its own file (e.g. index.js).
============================================ */

// ============================
// FOOTER YEAR
// ============================
function setFooterYear() {
  const yearEl = document.querySelector(".footer-year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}

// ============================
// MOBILE NAV TOGGLE
// ============================
function initMobileNav() {
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (!toggle || !links) return;

  toggle.addEventListener("click", () => {
    links.classList.toggle("active");
    toggle.classList.toggle("active");
  });
}

// ============================
// SMOOTH SCROLL FOR ANCHOR LINKS
// ============================
function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const targetId = link.getAttribute("href");
      if (targetId.length < 2) return;
      const target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth" });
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
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function toggleElement(selector) {
  const el = document.querySelector(selector);
  if (el) el.classList.toggle("active");
}

function applySubjectAccent(color) {
  if (!/^#[0-9a-f]{6}$/i.test(color || "")) return;
  sessionStorage.setItem("wavelength_subject_accent", color);
  document.documentElement.style.setProperty("--subject-accent", color);

  const page = window.location.pathname.split("/").pop() || "";
  // Subject list + subject overview stay neutral; CMS colour applies on topic/exercise pages.
  if (page === "topic.html" || page === "exercise.html") {
    document.documentElement.style.setProperty("--accent-subjects", color);
    document.documentElement.style.setProperty("--accent-preferred", color);
    document.documentElement.style.setProperty("--accent-primary", color);
  }
}

function storeSubjectAccent(color) {
  if (!/^#[0-9a-f]{6}$/i.test(color || "")) return;
  sessionStorage.setItem("wavelength_subject_accent", color);
  document.documentElement.style.setProperty("--subject-accent", color);
}

function subjectIconMarkup(icon) {
  if (!icon || icon === "book") return "📖";
  if (icon.length <= 4 && /\p{Extended_Pictographic}/u.test(icon)) return icon;
  return "📖";
}

// ============================
// CUSTOM CURSOR
// (skipped on touch devices — no mouse to track)
// ============================
function initCustomCursor() {
  const isTouch = window.matchMedia("(hover: none), (pointer: coarse)").matches;
  if (isTouch) return;

  const cursor = document.createElement("div");
  cursor.classList.add("custom-cursor");
  document.body.appendChild(cursor);

  window.addEventListener("mousemove", (e) => {
    cursor.style.left = `${e.clientX}px`;
    cursor.style.top = `${e.clientY}px`;
  });

  const hoverables =
    "a, button, .btn-primary, .btn-secondary, .card, [data-cursor-hover]";
  document.querySelectorAll(hoverables).forEach((el) => {
    el.addEventListener("mouseenter", () => cursor.classList.add("hover"));
    el.addEventListener("mouseleave", () => cursor.classList.remove("hover"));
  });
}

// ============================
// INIT — runs on every page load
// ============================
document.addEventListener("DOMContentLoaded", () => {
  setFooterYear();
  initMobileNav();
  initSmoothScroll();
  initCustomCursor();
  initMiniPlayer();
});

// ============================
// ALARM / NOTIFICATION SOUND
// Global utility used by pomodoro & anywhere else
// ============================
function wlPlayAlarm(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime;

    const pattern =
      type === "focus"
        ? [
            { f: 880, d: 0 },
            { f: 987.77, d: 0.1 },
            { f: 1108.73, d: 0.2 },
            { f: 1318.51, d: 0.3 },
          ]
        : [
            { f: 660, d: 0 },
            { f: 740, d: 0.1 },
            { f: 830, d: 0.2 },
          ];

    for (let i = 0; i < 4; i++) {
      const offset = i * 1.2;
      pattern.forEach((note) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.value = note.f;
        const st = t + offset + note.d;
        gain.gain.setValueAtTime(0, st);
        gain.gain.linearRampToValueAtTime(0.3, st + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.01, st + 0.4);
        osc.start(st);
        osc.stop(st + 0.5);
      });
    }
  } catch (_) {
    /* ignore if audio not allowed */
  }
}

// ============================
// TOAST NOTIFICATION
// Global utility available on any page
// ============================
function wlShowToast(message) {
  let toast = document.getElementById("wlGlobalToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "wlGlobalToast";
    toast.style.cssText = `
      position:fixed; bottom:80px; right:24px; z-index:99999;
      background:var(--card,#252525); color:var(--text,#fff);
      border:1px solid var(--accent-focus,#C026D3); border-radius:12px;
      padding:12px 20px; font-size:0.9rem; font-family:var(--font-body,sans-serif);
      box-shadow:0 4px 20px rgba(0,0,0,0.4);
      transition:opacity .3s ease; opacity:0; pointer-events:none;
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = "1";
  setTimeout(() => {
    toast.style.opacity = "0";
  }, 3500);
}

// ============================
// FLOATING MUSIC WIDGET
// Persistent draggable portrait card across all app pages.
// Collapses to a circle (←), expands back (→).
// Real Spotify embed for continued playback.
// Position saved to localStorage: wl_miniplayer_pos
// UI state saved to localStorage: wl_miniplayer_ui
// ============================

const WL_MP_KEY = "wl_miniplayer";
const WL_MP_POS = "wl_miniplayer_pos";
const WL_MP_UI = "wl_miniplayer_ui"; // 'open' | 'collapsed'

function getMiniPlayerState() {
  try {
    return JSON.parse(localStorage.getItem(WL_MP_KEY) || "null");
  } catch {
    return null;
  }
}

function initMiniPlayer() {
  const appPages = [
    "dashboard",
    "music",
    "playlist",
    "subjects",
    "subject",
    "topic",
    "pomodoro",
    "progress",
    "leaderboard",
    "settings",
    "ai",
    "chem-subject",
    "chem-unit",
    "chem-exercise",
    "chem-subtopic",
  ];
  const page = window.location.pathname.split("/").pop().replace(".html", "");
  if (!appPages.includes(page)) return;
  const state = getMiniPlayerState();
  if (!state) return;
  renderMiniWidget(state);
}

function renderMiniWidget(state) {
  document.getElementById("wlFloatPlayer")?.remove();

  const savedPos = (() => {
    try {
      return JSON.parse(localStorage.getItem(WL_MP_POS) || "null");
    } catch {
      return null;
    }
  })();
  const uiState = localStorage.getItem(WL_MP_UI) || "open";
  const isPlaceholder = state.isPlaceholder;

  const widget = document.createElement("div");
  widget.id = "wlFloatPlayer";
  const R = savedPos ? savedPos.right : "24px";
  const B = savedPos ? savedPos.bottom : "24px";
  widget.style.cssText = `
    position:fixed; right:${R}; bottom:${B}; z-index:99990;
    font-family:var(--font-body,'DM Sans',sans-serif);
    user-select:none; touch-action:none;
    transition:width .3s ease,height .3s ease,border-radius .3s ease;
  `;

  /* ── Build collapsed circle ── */
  function buildCollapsed() {
    widget.style.cssText += `
      width:68px; height:68px; border-radius:50%; overflow:hidden;
      background:linear-gradient(135deg,#ff3333 0%,#8B5CF6 100%);
      box-shadow:0 8px 32px rgba(0,0,0,.55); cursor:grab;
    `;
    widget.innerHTML = `
      <div id="wlFpCircleInner" style="width:100%;height:100%;display:flex;
        align-items:center;justify-content:center;flex-direction:column;gap:2px;position:relative;">
        <span style="font-size:1.6rem;line-height:1;">🎵</span>
        <button id="wlFpExpand" title="Expand" style="
          position:absolute;bottom:3px;right:3px;
          width:20px;height:20px;border-radius:50%;
          background:rgba(0,0,0,.5);border:none;cursor:pointer;
          color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;
        ">→</button>
      </div>
    `;
  }

  /* ── Build open card ── */
  function buildOpen() {
    widget.style.width = "200px";
    widget.style.height = "auto";
    widget.style.borderRadius = "20px";
    widget.style.overflow = "hidden";
    widget.style.background = "rgba(18,18,18,.97)";
    widget.style.boxShadow = "0 12px 48px rgba(0,0,0,.65)";
    widget.style.border = "1px solid rgba(255,255,255,.08)";
    widget.style.cursor = "grab";
    widget.style.backdropFilter = "blur(24px)";
    widget.innerHTML = `
      <div id="wlFpHandle" style="
        background:linear-gradient(135deg,#ff3333 0%,#8B5CF6 100%);
        padding:10px 12px 8px;
        display:flex;align-items:center;justify-content:space-between;cursor:grab;
      ">
        <span style="font-size:1rem;">🎵</span>
        <div style="display:flex;gap:4px;align-items:center;">
          <button id="wlFpCollapse" title="Collapse" style="
            background:rgba(0,0,0,.35);border:none;cursor:pointer;
            color:#fff;width:22px;height:22px;border-radius:50%;
            font-size:11px;display:flex;align-items:center;justify-content:center;
          ">←</button>
          <button id="wlFpClose" title="Close" style="
            background:rgba(0,0,0,.35);border:none;cursor:pointer;
            color:#fff;width:22px;height:22px;border-radius:50%;
            font-size:13px;display:flex;align-items:center;justify-content:center;
          ">✕</button>
        </div>
      </div>
      <div style="padding:10px 12px 6px;">
        <div id="wlFpTitle" style="
          font-size:.8rem;font-weight:700;color:#fff;
          white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
        ">${state.trackTitle}</div>
        <div id="wlFpArtist" style="
          font-size:.68rem;color:#A3A3A3;margin-top:2px;
          white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:monospace;
        ">${state.trackArtist} · ${state.playlistName}</div>
      </div>
      ${
        !isPlaceholder
          ? `
      <div style="padding:0 10px 8px;">
        <iframe
          id="wlFpIframe"
          src="https://open.spotify.com/embed/track/${state.trackId}?utm_source=generator&theme=0"
          width="100%" height="80" frameborder="0"
          allow="autoplay;clipboard-write;encrypted-media;fullscreen;picture-in-picture"
          style="border-radius:10px;display:block;"
          loading="lazy"
        ></iframe>
      </div>`
          : `
      <div style="padding:4px 12px 10px;font-size:.68rem;color:#ff3333;font-family:monospace;text-align:center;">⚠ Placeholder track</div>`
      }
      <a href="${state.playlistUrl}" style="
        display:block;padding:8px 12px;
        border-top:1px solid rgba(255,255,255,.06);
        font-size:.68rem;color:#A3A3A3;font-family:monospace;
        text-align:center;text-decoration:none;letter-spacing:.04em;
        transition:color .2s;
      " onmouseover="this.style.color='#fff'" onmouseout="this.style.color='#A3A3A3'">Open playlist →</a>
    `;
  }

  /* ── Initial render ── */
  if (uiState === "collapsed") buildCollapsed();
  else buildOpen();
  document.body.appendChild(widget);

  /* ── Bind buttons ── */
  function bindBtns() {
    widget.querySelector("#wlFpCollapse")?.addEventListener("click", (e) => {
      e.stopPropagation();
      localStorage.setItem(WL_MP_UI, "collapsed");
      buildCollapsed();
      bindBtns();
    });
    widget.querySelector("#wlFpExpand")?.addEventListener("click", (e) => {
      e.stopPropagation();
      localStorage.setItem(WL_MP_UI, "open");
      buildOpen();
      bindBtns();
    });
    widget.querySelector("#wlFpClose")?.addEventListener("click", (e) => {
      e.stopPropagation();
      widget.remove();
      localStorage.removeItem(WL_MP_KEY);
    });
    widget.querySelector("#wlFpCircleInner")?.addEventListener("click", (e) => {
      if (e.target.closest("#wlFpExpand")) return;
      localStorage.setItem(WL_MP_UI, "open");
      buildOpen();
      bindBtns();
    });
  }
  bindBtns();

  /* ── Drag ── */
  let dragging = false,
    sx,
    sy,
    sr,
    sb;
  widget.addEventListener("mousedown", (e) => {
    if (
      e.target.tagName === "IFRAME" ||
      e.target.closest("a") ||
      e.target.closest("button")
    )
      return;
    dragging = true;
    sx = e.clientX;
    sy = e.clientY;
    sr = parseInt(widget.style.right) || 24;
    sb = parseInt(widget.style.bottom) || 24;
    widget.style.cursor = "grabbing";
    widget.style.transition = "none";
  });
  document.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    const nr = Math.max(
      0,
      Math.min(window.innerWidth - widget.offsetWidth, sr + (sx - e.clientX)),
    );
    const nb = Math.max(
      0,
      Math.min(window.innerHeight - widget.offsetHeight, sb + (sy - e.clientY)),
    );
    widget.style.right = nr + "px";
    widget.style.bottom = nb + "px";
  });
  document.addEventListener("mouseup", () => {
    if (!dragging) return;
    dragging = false;
    widget.style.cursor = "grab";
    widget.style.transition =
      "width .3s ease,height .3s ease,border-radius .3s ease";
    localStorage.setItem(
      WL_MP_POS,
      JSON.stringify({
        right: widget.style.right,
        bottom: widget.style.bottom,
      }),
    );
  });

  /* ── Refresh hook for playlist.js ── */
  window.wlMiniPlayerRefresh = () => {
    const s = getMiniPlayerState();
    if (s) renderMiniWidget(s);
  };
}

// ============================
// SIDEBAR TOGGLE
// ============================
function initSidebarToggle() {
  const sidebar = document.querySelector(".sidebar");
  if (!sidebar) return; // Only on app pages

  const toggleBtn = document.createElement("button");
  toggleBtn.className = "sidebar-toggle";
  toggleBtn.setAttribute("aria-label", "Toggle Sidebar");
  // Simple chevron SVG
  toggleBtn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6 1.41-1.41z"/></svg>`;

  // Create a wrapper or just append to sidebar
  sidebar.appendChild(toggleBtn);

  // Load saved state
  if (localStorage.getItem("wavelength_sidebar_collapsed") === "true") {
    document.body.classList.add("sidebar-collapsed");
  }

  toggleBtn.addEventListener("click", () => {
    document.body.classList.toggle("sidebar-collapsed");
    const isCollapsed = document.body.classList.contains("sidebar-collapsed");
    localStorage.setItem("wavelength_sidebar_collapsed", isCollapsed);
  });
}

// ============================
// PJAX ROUTER
// Intercepts navigation to keep the music player alive
// ============================
function initPjax() {
  if (!document.querySelector('.app-shell')) return; // Only run inside app

  document.addEventListener("click", async (e) => {
    const link = e.target.closest("a");
    if (!link) return;
    
    // Ignore external links, downloads, hash links, or explicitly excluded links
    if (
      link.origin !== location.origin ||
      link.target === "_blank" ||
      link.hasAttribute("download") ||
      link.getAttribute("href")?.startsWith("#") ||
      link.getAttribute("href")?.startsWith("mailto:") ||
      link.classList.contains("no-pjax")
    ) return;

    // Prevent default navigation
    e.preventDefault();
    const href = link.href;

    // Update URL
    window.history.pushState({}, "", href);
    await loadPage(href);
  });

  window.addEventListener("popstate", () => {
    loadPage(window.location.href);
  });

  async function loadPage(url) {
    try {
      const res = await fetch(url);
      const text = await res.text();
      const doc = new DOMParser().parseFromString(text, "text/html");

      // Replace main content
      const newAppShell = doc.querySelector(".app-shell");
      const currentAppShell = document.querySelector(".app-shell");
      
      if (newAppShell && currentAppShell) {
        currentAppShell.replaceWith(newAppShell);
        document.title = doc.title;
        
        // Re-run scripts (except global and theme) safely
        const scripts = Array.from(doc.querySelectorAll("script"));
        for (const oldScript of scripts) {
          const src = oldScript.getAttribute("src");
          if (src && (src.includes("global.js") || src.includes("theme.js") || src.includes("auth.js"))) continue;
          
          if (src) {
            try {
              const scriptRes = await fetch(src);
              const code = await scriptRes.text();
              const newScript = document.createElement("script");
              newScript.textContent = `
(() => {
  const _origAdd = document.addEventListener;
  document.addEventListener = function(type, listener, opts) {
    if (type === 'DOMContentLoaded') {
      setTimeout(listener, 0);
    } else {
      _origAdd.call(document, type, listener, opts);
    }
  };
  try {
    ${code}
  } finally {
    document.addEventListener = _origAdd;
  }
})();
              `;
              document.body.appendChild(newScript);
            } catch (e) {
              console.error("[PJAX] Failed to load script", src, e);
            }
          } else {
            const newScript = document.createElement("script");
            newScript.textContent = oldScript.textContent;
            document.body.appendChild(newScript);
          }
        }

        // Re-initialize sidebar
        initSidebarToggle();
      } else {
        window.location.href = url; // Fallback
      }
    } catch (err) {
      console.error("[PJAX] Failed to load page", err);
      window.location.href = url; // Fallback
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initSidebarToggle();
  initPjax();
});
