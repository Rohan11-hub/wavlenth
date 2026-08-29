/* ============================================
   CHEM-UNIT.JS — Wavelength
   Chemistry unit page: lists all topics within
   a given unit. Clicking a topic goes directly
   to the topic content page — no intermediate
   exercise layer.
   URL: chem-unit.html?unit=<unitId>
============================================ */

redirectIfLoggedOut();

const params = new URLSearchParams(window.location.search);
const unitId = params.get("unit") || "";

async function loadUnit() {
  try {
    const res = await fetch("data/chemistry.json");
    if (!res.ok) throw new Error("Not found");
    const data = await res.json();

    const unit = (data.topics || []).find((u) => u.id === unitId);
    if (!unit) throw new Error("Unit not found");

    renderUnit(data, unit);
  } catch (err) {
    console.error("[Chem Unit] Failed:", err);
    document.getElementById("loadingState").style.display = "none";
    document.getElementById("errorState").style.display = "flex";
  }
}

function renderUnit(data, unit) {
  document.getElementById("loadingState").style.display = "none";
  document.getElementById("unitContent").style.display = "block";

  document.title = `Unit ${unit.code} — Chemistry — Wavelength`;
  document.getElementById("pageTitle").textContent = `Unit ${unit.code}`;
  document.getElementById("pageSubtitle").textContent = unit.title;

  document.getElementById("breadcrumbUnit").textContent = `Unit ${unit.code}`;
  document.getElementById("unitDescription").textContent =
    unit.description || "Core topics covered in this unit.";

  if (data.color) {
    document.documentElement.style.setProperty("--chem", data.color);
    document.documentElement.style.setProperty(
      "--chem-dim",
      `color-mix(in srgb, ${data.color} 12%, transparent)`,
    );
    document.documentElement.style.setProperty(
      "--chem-supp",
      `color-mix(in srgb, ${data.color} 60%, #8B5CF6 40%)`,
    );
    document.documentElement.style.setProperty(
      "--chem-supp-dim",
      `color-mix(in srgb, ${data.color} 8%, transparent)`,
    );
  }

  document.getElementById("unitCodeBadge").textContent = unit.code;
  document.getElementById("unitTitle").textContent =
    `Unit ${unit.code} — ${unit.title}`;
  document.getElementById("unitSubtitle").textContent =
    `${data.name} — ${data.qualification || "Cambridge IGCSE"}`;

  // "exercises" in the JSON are Topics in the Wavelength hierarchy.
  // We link directly to the topic (chem-subtopic) page, skipping the
  // intermediate exercise-list step that was the removed layer.
  const topics = unit.exercises || [];
  const countEl = document.getElementById("exerciseCount");
  if (countEl)
    countEl.textContent = `${topics.length} topic${topics.length !== 1 ? "s" : ""}`;

  const list = document.getElementById("exercisesList");
  list.innerHTML = "";

  topics.forEach((topic) => {
    const objectiveCount = (topic.subtopics || []).length;
    const card = document.createElement("a");
    card.className = "chem-exercise-card";
    // Link directly to the topic content page — the exercise (intermediate) page is no longer used.
    card.href = `chem-exercise.html?unit=${encodeURIComponent(unitId)}&exercise=${encodeURIComponent(topic.id)}&subtopic=${encodeURIComponent(topic.id)}`;
    card.innerHTML = `
      <div class="chem-exercise-card-left">
        <div class="chem-exercise-card-code">${topic.code}</div>
        <div class="chem-exercise-card-info">
          <div class="chem-exercise-card-title">${topic.title}</div>
          <div class="chem-exercise-card-meta">${objectiveCount} objective${objectiveCount !== 1 ? "s" : ""}</div>
        </div>
      </div>
      <span class="chem-exercise-card-arrow">Open →</span>
    `;
    list.appendChild(card);
  });
}

document.addEventListener("DOMContentLoaded", loadUnit);
