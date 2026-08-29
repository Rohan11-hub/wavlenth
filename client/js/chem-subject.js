/* ============================================
   CHEM-SUBJECT.JS — Wavelength
   Chemistry subject page: loads chemistry.json,
   renders all units as cards.
   URL: chem-subject.html
============================================ */

redirectIfLoggedOut();

const CHEM_COLOR = getComputedStyle(document.documentElement)
  .getPropertyValue('--accent-subjects').trim() || '#00674F';

async function loadChemistry() {
  try {
    const res = await fetch('data/chemistry.json');
    if (!res.ok) throw new Error('Not found');
    const data = await res.json();
    renderChemSubject(data);
  } catch (err) {
    console.error('[Chem] Failed to load:', err);
    document.getElementById('loadingState').style.display = 'none';
    document.getElementById('errorState').style.display = 'flex';
  }
}

function renderChemSubject(data) {
  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('chemContent').style.display = 'block';

  document.title = `${data.name} — Wavelength`;
  document.getElementById('pageTitle').textContent = data.name;
  document.getElementById('pageSubtitle').textContent = data.qualification || 'Cambridge IGCSE';
  document.getElementById('chemName').textContent = data.name;
  document.getElementById('chemQualification').textContent = data.qualification || 'Cambridge IGCSE';
  document.getElementById('chemDescription').textContent = data.description;

  const progress = data.totalProgress || 0;
  document.getElementById('progressPercent').textContent = `${progress}%`;
  document.getElementById('progressBarFill').style.width = `${progress}%`;
  document.getElementById('progressBarFill').style.background = CHEM_COLOR;

  const units = data.units || [];
  document.getElementById('unitCount').textContent = `${units.length} unit${units.length !== 1 ? 's' : ''}`;

  const list = document.getElementById('unitsList');
  list.innerHTML = '';

  units.forEach(unit => {
    const totalSubtopics = (unit.exercises || []).reduce((sum, ex) => sum + (ex.subtopics || []).length, 0);
    const exCount = (unit.exercises || []).length;

    const card = document.createElement('a');
    card.className = 'chem-unit-card';
    card.href = `chem-unit.html?unit=${encodeURIComponent(unit.id)}`;
    card.innerHTML = `
      <div class="chem-unit-card-left">
        <div class="chem-unit-card-code">Unit ${unit.code}</div>
        <div class="chem-unit-card-info">
          <div class="chem-unit-card-title">${unit.title}</div>
          <div class="chem-unit-card-meta">${exCount} exercise${exCount !== 1 ? 's' : ''} · ${totalSubtopics} subtopic${totalSubtopics !== 1 ? 's' : ''}</div>
        </div>
      </div>
      <span class="chem-unit-card-arrow">View Unit →</span>
    `;
    list.appendChild(card);
  });
}

document.addEventListener('DOMContentLoaded', loadChemistry);
