/* ============================================
   CHEM-SUBJECT.JS — Wavelength
   Chemistry subject page: loads chemistry.json,
   renders all units as cards.
   URL: chem-subject.html
============================================ */

redirectIfLoggedOut();

const CHEM_COLOR =
  getComputedStyle(document.documentElement)
    .getPropertyValue("--accent-subjects")
    .trim() || "#00674F";

async function loadChemistry() {
  try {
    const res = await fetch("data/chemistry.json");
    if (!res.ok) throw new Error("Not found");
    const data = await res.json();
    renderChemSubject(data);
  } catch (err) {
    console.error("[Chem] Failed to load:", err);
    document.getElementById("loadingState").style.display = "none";
    document.getElementById("errorState").style.display = "flex";
  }
}

function renderChemSubject(data) {
  document.getElementById("loadingState").style.display = "none";
  document.getElementById("chemContent").style.display = "block";

  document.title = `${data.name} — Wavelength`;
  document.getElementById("pageTitle").textContent = data.name;
  document.getElementById("pageSubtitle").textContent =
    data.qualification || "Cambridge IGCSE";
  document.getElementById("chemName").textContent = data.name;
  document.getElementById("chemQualification").textContent =
    data.qualification || "Cambridge IGCSE";
  document.getElementById("chemDescription").textContent = data.description;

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

  const progress = data.totalProgress || 0;
  document.getElementById("progressPercent").textContent = `${progress}%`;
  document.getElementById("progressBarFill").style.width = `${progress}%`;
  document.getElementById("progressBarFill").style.background =
    data.color || CHEM_COLOR;

  const topics = data.topics || [];
  document.getElementById("unitCount").textContent =
    `${topics.length} topic${topics.length !== 1 ? "s" : ""}`;

  const list = document.getElementById("unitsList");
  list.innerHTML = "";

  topics.forEach((topic) => {
    const totalSubtopics = (topic.exercises || []).reduce(
      (sum, ex) => sum + (ex.objectives || []).length,
      0,
    );
    const exCount = (topic.exercises || []).length;

    const card = document.createElement("a");
    card.className = "chem-unit-card";
    card.href = `chem-topic.html?unit=${encodeURIComponent(topic.id)}`;
    card.innerHTML = `
      <div class="chem-unit-card-left">
        <div class="chem-unit-card-code">Topic ${topic.code}</div>
        <div class="chem-unit-card-info">
          <div class="chem-unit-card-title">${topic.title}</div>
          <div class="chem-unit-card-meta">${exCount} exercise${exCount !== 1 ? "s" : ""} · ${totalSubtopics} objective${totalSubtopics !== 1 ? "s" : ""}</div>
        </div>
      </div>
      <span class="chem-unit-card-arrow">View Unit →</span>
    `;
    list.appendChild(card);
  });
}

document.addEventListener("DOMContentLoaded", loadChemistry);
