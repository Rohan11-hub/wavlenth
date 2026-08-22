// js/admin.js

const token = localStorage.getItem('wl_token');
const user = JSON.parse(localStorage.getItem('wl_user') || 'null');

if (!token || !user || user.role !== 'admin') {
  window.location.href = 'admin-login.html';
}

document.getElementById('adminLogoutBtn').addEventListener('click', () => {
  localStorage.removeItem('wl_token');
  localStorage.removeItem('wl_user');
  window.location.href = 'admin-login.html';
});

let currentView = 'dashboard';
let currentEditingId = null;

const apiMap = {
  objectives: { path: '/api/admin/objectives', label: 'Syllabus Objectives' },
  notes: { path: '/api/admin/notes', label: 'Notes' },
  videos: { path: '/api/admin/videos', label: 'Videos' },
  flashcards: { path: '/api/admin/flashcards', label: 'Flashcards' },
  exercises: { path: '/api/admin/exercises', label: 'Exercises' },
};

// --- DOM Nodes ---
const viewTitle = document.getElementById('viewTitle');
const btnNew = document.getElementById('btnNew');
const listView = document.getElementById('listView');
const formView = document.getElementById('formView');
const tableHeader = document.getElementById('tableHeader');
const tableBody = document.getElementById('tableBody');
const dynamicFields = document.getElementById('dynamicFields');
const editorForm = document.getElementById('editorForm');

// --- Navigation ---
document.querySelectorAll('.sidebar-link').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelector('.sidebar-link.active').classList.remove('active');
    link.classList.add('active');
    currentView = link.dataset.view;
    
    if (currentView === 'dashboard') {
      viewTitle.textContent = 'Dashboard';
      btnNew.style.display = 'none';
      listView.style.display = 'block';
      formView.style.display = 'none';
      tableHeader.innerHTML = '';
      tableBody.innerHTML = '<tr><td>Welcome to Wavelength CMS. Select an item from the sidebar.</td></tr>';
    } else {
      viewTitle.textContent = apiMap[currentView].label;
      btnNew.style.display = 'block';
      showList();
    }
  });
});

btnNew.addEventListener('click', () => {
  currentEditingId = null;
  document.getElementById('formTitle').textContent = `Create New ${apiMap[currentView].label}`;
  editorForm.reset();
  buildFormFields(currentView);
  listView.style.display = 'none';
  formView.style.display = 'block';
});

document.getElementById('btnCancelForm').addEventListener('click', () => {
  showList();
});

// --- API Helpers ---
async function apiFetch(url, options = {}) {
  const headers = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401 || res.status === 403) {
    window.location.href = 'admin-login.html';
  }
  return res.json();
}

// --- List View ---
async function showList() {
  listView.style.display = 'block';
  formView.style.display = 'none';
  tableHeader.innerHTML = '<th>Loading...</th>';
  tableBody.innerHTML = '';

  try {
    const data = await apiFetch(apiMap[currentView].path);
    if (data.success) {
      renderTable(data.data);
    }
  } catch (err) {
    console.error(err);
  }
}

function renderTable(items) {
  tableHeader.innerHTML = '';
  tableBody.innerHTML = '';
  
  if (items.length === 0) {
    tableHeader.innerHTML = '<th>No items found</th>';
    return;
  }

  // Build headers based on view
  let headers = ['Subject', 'Topic'];
  if (currentView === 'objectives') headers.push('Section', 'Number', 'Objective');
  if (currentView === 'notes') headers.push('Title', 'Status');
  if (currentView === 'videos') headers.push('Title', 'Status');
  if (currentView === 'flashcards') headers.push('Question', 'Status');
  if (currentView === 'exercises') headers.push('Type', 'Status');
  headers.push('Actions');

  headers.forEach(h => {
    const th = document.createElement('th');
    th.textContent = h;
    tableHeader.appendChild(th);
  });

  items.forEach(item => {
    const tr = document.createElement('tr');
    
    let tds = `<td>${item.subject}</td><td>${item.topic}</td>`;
    
    if (currentView === 'objectives') tds += `<td>${item.section}</td><td>${item.objectiveNumber}</td><td>${item.objectiveText.substring(0, 50)}...</td>`;
    if (currentView === 'notes' || currentView === 'videos') tds += `<td>${item.title}</td><td>${item.status}</td>`;
    if (currentView === 'flashcards') tds += `<td>${item.question.substring(0, 50)}</td><td>${item.status}</td>`;
    if (currentView === 'exercises') tds += `<td>${item.questionType}</td><td>${item.status}</td>`;
    
    tds += `
      <td class="action-links">
        <a onclick="editItem('${item._id}')">Edit</a>
        <a onclick="deleteItem('${item._id}')" style="color:red;">Delete</a>
      </td>
    `;
    
    tr.innerHTML = tds;
    tableBody.appendChild(tr);
  });
}

// --- Form Building ---
function buildFormFields(view, data = {}) {
  let html = '';
  const val = (key) => data[key] !== undefined ? data[key] : '';

  if (view === 'objectives') {
    html += `
      <div class="form-group">
        <label>Section (Core / Supplement)</label>
        <select id="f_section" class="form-control">
          <option value="Core" ${val('section')==='Core'?'selected':''}>Core</option>
          <option value="Supplement" ${val('section')==='Supplement'?'selected':''}>Supplement</option>
        </select>
      </div>
      <div class="form-group">
        <label>Objective Number</label>
        <input type="number" id="f_num" class="form-control" value="${val('objectiveNumber')}" required>
      </div>
      <div class="form-group">
        <label>Objective Text</label>
        <input type="text" id="f_text" class="form-control" value="${val('objectiveText')}" required>
      </div>
      <div class="form-group">
        <label>Order</label>
        <input type="number" id="f_order" class="form-control" value="${val('order')||0}">
      </div>
    `;
  }
  
  if (view === 'notes' || view === 'videos') {
    html += `
      <div class="form-group">
        <label>Title</label>
        <input type="text" id="f_title" class="form-control" value="${val('title')}" required>
      </div>
    `;
    if (view === 'notes') {
      html += `
        <div class="form-group">
          <label>Content (Markdown)</label>
          <textarea id="f_content" class="form-control" required>${val('content')}</textarea>
        </div>
      `;
    }
    if (view === 'videos') {
      html += `
        <div class="form-group">
          <label>Video URL</label>
          <input type="url" id="f_url" class="form-control" value="${val('videoURL')}" required>
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea id="f_desc" class="form-control">${val('description')}</textarea>
        </div>
      `;
    }
  }

  if (view === 'flashcards') {
    html += `
      <div class="form-group">
        <label>Question</label>
        <textarea id="f_q" class="form-control" required>${val('question')}</textarea>
      </div>
      <div class="form-group">
        <label>Answer</label>
        <textarea id="f_a" class="form-control" required>${val('answer')}</textarea>
      </div>
    `;
  }

  if (view === 'exercises') {
    html += `
      <div class="form-group">
        <label>Question Type</label>
        <select id="f_type" class="form-control">
          <option value="Short answer" ${val('questionType')==='Short answer'?'selected':''}>Short answer</option>
          <option value="Multiple choice" ${val('questionType')==='Multiple choice'?'selected':''}>Multiple choice</option>
          <option value="True/false" ${val('questionType')==='True/false'?'selected':''}>True/false</option>
        </select>
      </div>
      <div class="form-group">
        <label>Question</label>
        <textarea id="f_q" class="form-control" required>${val('question')}</textarea>
      </div>
      <div class="form-group">
        <label>Answer</label>
        <textarea id="f_a" class="form-control" required>${val('answer')}</textarea>
      </div>
      <div class="form-group">
        <label>Marks</label>
        <input type="number" id="f_marks" class="form-control" value="${val('marks')||1}">
      </div>
    `;
  }

  if (view !== 'objectives') {
    html += `
      <div class="form-group">
        <label>Status</label>
        <select id="f_status" class="form-control">
          <option value="draft" ${val('status')==='draft'?'selected':''}>Draft</option>
          <option value="published" ${val('status')==='published'?'selected':''}>Published</option>
        </select>
      </div>
    `;
  }

  dynamicFields.innerHTML = html;
}

// --- CRUD Actions ---
window.editItem = async (id) => {
  currentEditingId = id;
  // Fetch specific item, but we don't have GET /:id, so fetch all and filter
  const data = await apiFetch(apiMap[currentView].path);
  const item = data.data.find(i => i._id === id);
  if (!item) return;

  document.getElementById('formTitle').textContent = `Edit ${apiMap[currentView].label}`;
  
  document.getElementById('f_subject').value = item.subject;
  document.getElementById('f_unit').value = item.unit;
  document.getElementById('f_topic').value = item.topic;

  buildFormFields(currentView, item);
  
  listView.style.display = 'none';
  formView.style.display = 'block';
};

window.deleteItem = async (id) => {
  if (!confirm('Are you sure you want to delete this item?')) return;
  await apiFetch(`${apiMap[currentView].path}/${id}`, { method: 'DELETE' });
  showList();
};

editorForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const payload = {
    subject: document.getElementById('f_subject').value,
    unit: document.getElementById('f_unit').value,
    topic: document.getElementById('f_topic').value,
  };

  if (currentView === 'objectives') {
    payload.section = document.getElementById('f_section').value;
    payload.objectiveNumber = document.getElementById('f_num').value;
    payload.objectiveText = document.getElementById('f_text').value;
    payload.order = document.getElementById('f_order').value;
  }
  if (currentView === 'notes') {
    payload.title = document.getElementById('f_title').value;
    payload.content = document.getElementById('f_content').value;
    payload.status = document.getElementById('f_status').value;
  }
  if (currentView === 'videos') {
    payload.title = document.getElementById('f_title').value;
    payload.videoURL = document.getElementById('f_url').value;
    payload.description = document.getElementById('f_desc').value;
    payload.status = document.getElementById('f_status').value;
  }
  if (currentView === 'flashcards') {
    payload.question = document.getElementById('f_q').value;
    payload.answer = document.getElementById('f_a').value;
    payload.status = document.getElementById('f_status').value;
  }
  if (currentView === 'exercises') {
    payload.questionType = document.getElementById('f_type').value;
    payload.question = document.getElementById('f_q').value;
    payload.answer = document.getElementById('f_a').value;
    payload.marks = document.getElementById('f_marks').value;
    payload.status = document.getElementById('f_status').value;
  }

  const url = currentEditingId ? `${apiMap[currentView].path}/${currentEditingId}` : apiMap[currentView].path;
  const method = currentEditingId ? 'PUT' : 'POST';

  await apiFetch(url, {
    method,
    body: JSON.stringify(payload)
  });

  showList();
});

// Run on load if dash isn't selected
if(currentView !== 'dashboard') showList();
