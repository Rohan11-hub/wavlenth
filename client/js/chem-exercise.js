/* ============================================
   CHEM-EXERCISE.JS — Wavelength
   Chemistry exercise page: shows all subtopics
   within a given exercise.
   URL: chem-exercise.html?unit=<unitId>&exercise=<exerciseId>
============================================ */

redirectIfLoggedOut();

const CHEM_COLOR = getComputedStyle(document.documentElement)
  .getPropertyValue('--accent-subjects').trim() || '#00674F';

const params = new URLSearchParams(window.location.search);
const unitId = params.get('unit') || '';
const exerciseId = params.get('exercise') || '';

async function loadExercise() {
  try {
    const res = await fetch('data/chemistry.json');
    if (!res.ok) throw new Error('Not found');
    const data = await res.json();

    const unit = (data.units || []).find(u => u.id === unitId);
    if (!unit) throw new Error('Unit not found');

    const exercise = (unit.exercises || []).find(e => e.id === exerciseId);
    if (!exercise) throw new Error('Exercise not found');

    renderExercise(data, unit, exercise);
  } catch (err) {
    console.error('[Chem Exercise] Failed:', err);
    document.getElementById('loadingState').style.display = 'none';
    document.getElementById('errorState').style.display = 'flex';
  }
}

function renderExercise(data, unit, exercise) {
  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('exerciseContent').style.display = 'block';

  document.title = `Exercise ${exercise.code} — Chemistry — Wavelength`;
  document.getElementById('pageTitle').textContent = `Exercise ${exercise.code}`;
  document.getElementById('pageSubtitle').textContent = exercise.title;

  // Breadcrumb
  const unitLink = document.getElementById('breadcrumbUnit');
  unitLink.textContent = `Unit ${unit.code}`;
  unitLink.href = `chem-unit.html?unit=${encodeURIComponent(unitId)}`;
  document.getElementById('breadcrumbExercise').textContent = `Exercise ${exercise.code}`;

  // Exercise header
  document.getElementById('exerciseCodeBadge').textContent = exercise.code;
  document.getElementById('exerciseTitle').textContent = exercise.title;
  document.getElementById('exerciseSubtitle').textContent = `${data.name} — ${data.qualification || 'Cambridge IGCSE'}`;

  // Subtopics
  const subtopics = exercise.subtopics || [];
  document.getElementById('subtopicCount').textContent = `${subtopics.length} subtopic${subtopics.length !== 1 ? 's' : ''}`;

  const list = document.getElementById('subtopicsList');
  list.innerHTML = '';

  subtopics.forEach(sub => {
    const card = document.createElement('a');
    card.className = 'chem-subtopic-card';
    card.href = `chem-subtopic.html?unit=${encodeURIComponent(unitId)}&exercise=${encodeURIComponent(exerciseId)}&subtopic=${encodeURIComponent(sub.id)}`;

    const isSupp = sub.code && sub.code.includes('S');
    card.innerHTML = `
      <div class="chem-subtopic-card-left">
        <div class="chem-subtopic-card-code ${isSupp ? 'chem-supp-badge' : ''}">${sub.code}</div>
        <div class="chem-subtopic-card-title">${sub.title}</div>
      </div>
      <span class="chem-subtopic-card-arrow">Open →</span>
    `;
    list.appendChild(card);
  });
}

document.addEventListener('DOMContentLoaded', loadExercise);
