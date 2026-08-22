/* ============================================
   CHEM-UNIT.JS — Wavelength
   Chemistry unit page: shows all exercises
   within a given unit.
   URL: chem-unit.html?unit=<unitId>
============================================ */

redirectIfLoggedOut();

const CHEM_COLOR = getComputedStyle(document.documentElement)
  .getPropertyValue('--accent-subjects').trim() || '#00674F';

const params = new URLSearchParams(window.location.search);
const unitId = params.get('unit') || '';

async function loadUnit() {
  try {
    const res = await fetch('data/chemistry.json');
    if (!res.ok) throw new Error('Not found');
    const data = await res.json();

    const unit = (data.units || []).find(u => u.id === unitId);
    if (!unit) throw new Error('Unit not found');

    renderUnit(data, unit);
  } catch (err) {
    console.error('[Chem Unit] Failed:', err);
    document.getElementById('loadingState').style.display = 'none';
    document.getElementById('errorState').style.display = 'flex';
  }
}

function renderUnit(data, unit) {
  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('unitContent').style.display = 'block';

  document.title = `Unit ${unit.code} — Chemistry — Wavelength`;
  document.getElementById('pageTitle').textContent = `Unit ${unit.code}`;
  document.getElementById('pageSubtitle').textContent = unit.title;

  document.getElementById('breadcrumbUnit').textContent = `Unit ${unit.code}`;
  document.getElementById('unitCodeBadge').textContent = unit.code;
  document.getElementById('unitTitle').textContent = `Unit ${unit.code} — ${unit.title}`;
  document.getElementById('unitSubtitle').textContent = `${data.name} — ${data.qualification || 'Cambridge IGCSE'}`;

  const exercises = unit.exercises || [];
  document.getElementById('exerciseCount').textContent = `${exercises.length} exercise${exercises.length !== 1 ? 's' : ''}`;

  const list = document.getElementById('exercisesList');
  list.innerHTML = '';

  exercises.forEach(ex => {
    const subCount = (ex.subtopics || []).length;
    const card = document.createElement('a');
    card.className = 'chem-exercise-card';
    card.href = `chem-exercise.html?unit=${encodeURIComponent(unitId)}&exercise=${encodeURIComponent(ex.id)}`;
    card.innerHTML = `
      <div class="chem-exercise-card-left">
        <div class="chem-exercise-card-code">${ex.code}</div>
        <div class="chem-exercise-card-info">
          <div class="chem-exercise-card-title">${ex.title}</div>
          <div class="chem-exercise-card-meta">${subCount} subtopic${subCount !== 1 ? 's' : ''}</div>
        </div>
      </div>
      <span class="chem-exercise-card-arrow">Open →</span>
    `;
    list.appendChild(card);
  });
}

document.addEventListener('DOMContentLoaded', loadUnit);
