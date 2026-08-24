// js/admin.js

const token = localStorage.getItem('wl_token');
const user = JSON.parse(localStorage.getItem('wl_user') || 'null');

if (!token || !user || user.role !== 'admin') {
  window.location.href = 'admin-login.html';
}

// Populate user email in UI
const userEmail = user?.email || 'admin@wavelength.com';
document.querySelectorAll('#sidebarUserEmail, #topbarUserEmail').forEach(el => { if (el) el.textContent = userEmail; });

document.getElementById('adminLogoutBtn').addEventListener('click', () => {
  localStorage.removeItem('wl_token');
  localStorage.removeItem('wl_user');
  window.location.href = 'admin-login.html';
});

// State
let currentView = 'dashboard';
let currentListResource = null;
let currentEditingId = null;

// Topic Workspace State
let activeTopicId = null;
let activeTopicData = null; // { subjectId, unitId, topicId, ... }
let activeTwTab = 'objectives';

// Elements
const viewTitle = document.getElementById('viewTitle');
const allViews = document.querySelectorAll('.view-panel');

// API Wrapper
const API_BASE_URL = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.protocol === 'file:')
  ? 'http://localhost:5000/api'
  : (window.WAVELENGTH_API_URL || 'https://wvl-try.onrender.com/api');

async function apiFetch(path, options = {}) {
  const headers = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  
  // Ensure path starts with /
  const endpoint = path.startsWith('/api/') ? path.substring(4) : path;
  
  const res = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
  if (res.status === 401 || res.status === 403) {
    window.location.href = 'admin-login.html';
  }
  return res.json();
}

// --- Navigation ---
window.navTo = (viewId) => {
  document.querySelectorAll('.sidebar-link').forEach(link => {
    link.classList.toggle('active', link.dataset.view === viewId);
  });
  
  allViews.forEach(v => v.style.display = 'none');
  
  if (viewId === 'dashboard') {
    viewTitle.textContent = 'Dashboard';
    document.getElementById('view-dashboard').style.display = 'block';
    loadDashboardStats();
  } else if (viewId === 'content') {
    viewTitle.textContent = 'Content Browser';
    document.getElementById('view-content').style.display = 'flex';
    loadContentTree();
  } else if (viewId === 'users' || viewId === 'analytics' || viewId === 'settings') {
    viewTitle.textContent = viewId.charAt(0).toUpperCase() + viewId.slice(1);
    document.getElementById('view-list').style.display = 'block';
    if (viewId === 'users') loadUsers();
  } else {
    // Subjects, Units, Topics lists
    viewTitle.textContent = viewId.charAt(0).toUpperCase() + viewId.slice(1);
    currentListResource = viewId;
    document.getElementById('view-list').style.display = 'block';
    loadList(viewId);
  }
};

document.querySelectorAll('.sidebar-link').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    navTo(link.dataset.view);
  });
});

// --- Dashboard ---
async function loadDashboardStats() {
  const res = await apiFetch('/api/admin/stats');
  if (res.success) {
    const s = res.data;
    const html = `
      <div class="stat-card"><h4>Students</h4><p>${s.users}</p></div>
      <div class="stat-card"><h4>Subjects</h4><p>${s.subjects}</p></div>
      <div class="stat-card"><h4>Units</h4><p>${s.units}</p></div>
      <div class="stat-card"><h4>Topics</h4><p>${s.topics}</p></div>
      <div class="stat-card"><h4>Objectives</h4><p>${s.objectives}</p></div>
      <div class="stat-card"><h4>Flashcards</h4><p>${s.flashcards}</p></div>
      <div class="stat-card"><h4>Exercises</h4><p>${s.exercises}</p></div>
    `;
    document.getElementById('dashboardStats').innerHTML = html;
  }
}

// --- List View (Subjects, Units, Topics) ---
async function loadList(resource) {
  const res = await apiFetch(`/api/admin/${resource}`);
  const tbody = document.getElementById('listTableBody');
  const thead = document.getElementById('listTableHeader');
  
  document.getElementById('listTitle').textContent = resource.charAt(0).toUpperCase() + resource.slice(1);
  
  if (!res.success) return;
  
  let headers = [];
  if (resource === 'subjects') headers = ['Code', 'Name', 'Status', 'Actions'];
  if (resource === 'units') headers = ['Unit #', 'Title', 'Status', 'Actions'];
  if (resource === 'topics') headers = ['Topic Code', 'Title', 'Status', 'Actions'];
  
  thead.innerHTML = headers.map(h => `<th>${h}</th>`).join('');
  
  tbody.innerHTML = res.data.map(item => {
    let cols = '';
    if (resource === 'subjects') cols = `<td>${item.code}</td><td>${item.name}</td><td>${item.status}</td>`;
    if (resource === 'units') cols = `<td>${item.unitNumber}</td><td>${item.title}</td><td>${item.status}</td>`;
    if (resource === 'topics') cols = `<td>${item.topicCode}</td><td>${item.title}</td><td>${item.status}</td>`;
    
    cols += `
      <td class="action-links">
        <a onclick="editListItem('${item._id}')">Edit</a>
        <a onclick="deleteListItem('${item._id}')" style="color:red;">Delete</a>
      </td>
    `;
    return `<tr>${cols}</tr>`;
  }).join('');
}

document.getElementById('btnNewItem').addEventListener('click', () => {
  currentEditingId = null;
  showGenericForm();
});

function showGenericForm(data = {}) {
  document.getElementById('view-list').style.display = 'none';
  document.getElementById('view-form').style.display = 'block';
  document.getElementById('bulkImportCard').style.display = 'none';
  
  const f = document.getElementById('formFields');
  const val = (k) => data[k] !== undefined ? data[k] : '';
  
  let html = '';
  if (currentListResource === 'subjects') {
    html = `
      <div class="form-group"><label>Name</label><input id="f_name" class="form-control" value="${val('name')}" required></div>
      <div class="form-group"><label>Code</label><input id="f_code" class="form-control" value="${val('code')}" required></div>
    `;
  } else if (currentListResource === 'units') {
    html = `
      <div class="form-group"><label>Subject ID</label><input id="f_subId" class="form-control" value="${val('subjectId')}" required></div>
      <div class="form-group"><label>Unit Number</label><input type="number" id="f_num" class="form-control" value="${val('unitNumber')}" required></div>
      <div class="form-group"><label>Title</label><input id="f_title" class="form-control" value="${val('title')}" required></div>
    `;
  } else if (currentListResource === 'topics') {
    html = `
      <div class="form-group"><label>Unit ID</label><input id="f_unitId" class="form-control" value="${val('unitId')}" required></div>
      <div class="form-group"><label>Topic Code</label><input id="f_code" class="form-control" value="${val('topicCode')}" required></div>
      <div class="form-group"><label>Title</label><input id="f_title" class="form-control" value="${val('title')}" required></div>
    `;
  }
  
  html += `
    <div class="form-group">
      <label>Status</label>
      <select id="f_status" class="form-control">
        <option value="draft" ${val('status')==='draft'?'selected':''}>Draft</option>
        <option value="published" ${val('status')==='published'?'selected':''}>Published</option>
      </select>
    </div>
  `;
  f.innerHTML = html;
}

document.getElementById('genericForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  let payload = { status: document.getElementById('f_status').value };
  
  if (currentListResource === 'subjects') {
    payload.name = document.getElementById('f_name').value;
    payload.code = document.getElementById('f_code').value;
  } else if (currentListResource === 'units') {
    payload.subjectId = document.getElementById('f_subId').value;
    payload.unitNumber = document.getElementById('f_num').value;
    payload.title = document.getElementById('f_title').value;
  } else if (currentListResource === 'topics') {
    payload.unitId = document.getElementById('f_unitId').value;
    payload.topicCode = document.getElementById('f_code').value;
    payload.title = document.getElementById('f_title').value;
  }

  const url = currentEditingId ? `/api/admin/${currentListResource}/${currentEditingId}` : `/api/admin/${currentListResource}`;
  const method = currentEditingId ? 'PUT' : 'POST';
  
  await apiFetch(url, { method, body: JSON.stringify(payload) });
  
  document.getElementById('view-form').style.display = 'none';
  document.getElementById('view-list').style.display = 'block';
  loadList(currentListResource);
});

document.getElementById('btnCancelForm').addEventListener('click', () => {
  document.getElementById('view-form').style.display = 'none';
  if (activeTopicId) {
    document.getElementById('view-content').style.display = 'flex';
    loadTopicContent();
  } else {
    document.getElementById('view-list').style.display = 'block';
  }
});

// --- Content Browser Tree ---
async function loadContentTree() {
  const res = await apiFetch('/api/admin/tree');
  if (!res.success) return;
  
  let html = '';
  res.data.forEach(sub => {
    html += `
      <div class="tree-item" onclick="toggleNode(this)">
        <span class="tree-toggle">▶</span>
        <span class="tree-icon">📚</span> ${sub.name}
      </div>
      <div class="tree-node" style="display:none;">
    `;
    sub.units.forEach(u => {
      html += `
        <div class="tree-item" onclick="toggleNode(this)">
          <span class="tree-toggle">▶</span>
          <span class="tree-icon">📁</span> Unit ${u.unitNumber}: ${u.title}
        </div>
        <div class="tree-node" style="display:none;">
      `;
      u.topics.forEach(t => {
        html += `
          <div class="tree-item" onclick="selectTopic('${sub._id}', '${u._id}', '${t._id}', '${sub.name}', 'Unit ${u.unitNumber}', '${t.topicCode}')">
            <span class="tree-icon">📄</span> ${t.topicCode} ${t.title}
          </div>
        `;
      });
      html += `</div>`;
    });
    html += `</div>`;
  });
  
  document.getElementById('contentTree').innerHTML = html;
}

window.toggleNode = (el) => {
  const next = el.nextElementSibling;
  if (next && next.classList.contains('tree-node')) {
    const isHidden = next.style.display === 'none';
    next.style.display = isHidden ? 'block' : 'none';
    el.querySelector('.tree-toggle').textContent = isHidden ? '▼' : '▶';
  }
};

window.selectTopic = (subId, uId, tId, subName, uName, tCode) => {
  document.querySelectorAll('#contentTree .tree-item').forEach(el => el.classList.remove('active'));
  event.currentTarget.classList.add('active');
  
  activeTopicId = tId;
  activeTopicData = { subjectId: subId, unitId: uId, topicId: tId };
  
  document.getElementById('topicWorkspaceEmpty').style.display = 'none';
  document.getElementById('topicWorkspace').style.display = 'block';
  
  document.getElementById('twTitle').textContent = tCode;
  document.getElementById('twPath').textContent = `${subName} / ${uName} / ${tCode}`;
  
  loadTopicContent();
};

// --- Topic Workspace Tabs ---
document.querySelectorAll('.admin-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    activeTwTab = tab.dataset.tab;
    loadTopicContent();
  });
});

async function loadTopicContent() {
  const { subjectId, unitId, topicId } = activeTopicData;
  const area = document.getElementById('twContentArea');
  area.innerHTML = 'Loading...';
  
  const res = await apiFetch(`/api/admin/${activeTwTab}?subjectId=${subjectId}&unitId=${unitId}&topicId=${topicId}`);
  if (!res.success) return;
  
  let html = `<button class="btn btn-primary" style="margin-bottom:15px;" onclick="showContentForm()">+ Add ${activeTwTab}</button>`;
  
  html += '<table class="data-table" style="width:100%;"><thead><tr>';
  if (activeTwTab === 'objectives') html += '<th>Sec</th><th>#</th><th>Text</th>';
  if (activeTwTab === 'notes' || activeTwTab === 'videos') html += '<th>Title</th><th>Status</th>';
  if (activeTwTab === 'flashcards') html += '<th>Question</th><th>Status</th>';
  if (activeTwTab === 'exercises') html += '<th>Type</th><th>Status</th>';
  html += '<th>Actions</th></tr></thead><tbody>';
  
  res.data.forEach(item => {
    html += '<tr>';
    if (activeTwTab === 'objectives') html += `<td>${item.section}</td><td>${item.objectiveNumber}</td><td>${item.objectiveText.substring(0,60)}</td>`;
    if (activeTwTab === 'notes' || activeTwTab === 'videos') html += `<td>${item.title}</td><td>${item.status}</td>`;
    if (activeTwTab === 'flashcards') html += `<td>${item.question.substring(0,40)}</td><td>${item.status}</td>`;
    if (activeTwTab === 'exercises') html += `<td>${item.questionType}</td><td>${item.status}</td>`;
    
    html += `
      <td class="action-links">
        <a onclick="editContentItem('${item._id}')">Edit</a>
        <a onclick="deleteContentItem('${item._id}')" style="color:red;">Delete</a>
      </td>
    </tr>`;
  });
  
  html += '</tbody></table>';
  area.innerHTML = html;
}

window.showContentForm = () => {
  currentEditingId = null;
  document.getElementById('view-content').style.display = 'none';
  document.getElementById('view-form').style.display = 'block';
  document.getElementById('bulkImportCard').style.display = activeTwTab === 'flashcards' ? 'block' : 'none';
  document.getElementById('formTitle').textContent = `Create ${activeTwTab}`;
  
  buildContentFormFields({});
};

window.editContentItem = async (id) => {
  currentEditingId = id;
  const res = await apiFetch(`/api/admin/${activeTwTab}?topicId=${activeTopicId}`);
  const item = res.data.find(i => i._id === id);
  
  document.getElementById('view-content').style.display = 'none';
  document.getElementById('view-form').style.display = 'block';
  document.getElementById('bulkImportCard').style.display = 'none';
  document.getElementById('formTitle').textContent = `Edit ${activeTwTab}`;
  
  buildContentFormFields(item);
};

window.deleteContentItem = async (id) => {
  if (!confirm('Delete?')) return;
  await apiFetch(`/api/admin/${activeTwTab}/${id}`, { method: 'DELETE' });
  loadTopicContent();
};

function buildContentFormFields(data) {
  const f = document.getElementById('formFields');
  const val = (k) => data[k] !== undefined ? data[k] : '';
  let html = '';
  
  if (activeTwTab === 'objectives') {
    html = `
      <div class="form-group"><label>Section</label><select id="fc_sec" class="form-control"><option value="Core" ${val('section')==='Core'?'selected':''}>Core</option><option value="Supplement" ${val('section')==='Supplement'?'selected':''}>Supplement</option></select></div>
      <div class="form-group"><label>Number</label><input type="number" id="fc_num" class="form-control" value="${val('objectiveNumber')}" required></div>
      <div class="form-group"><label>Text</label><textarea id="fc_text" class="form-control" required>${val('objectiveText')}</textarea></div>
    `;
  }
  if (activeTwTab === 'notes') {
    html = `
      <div class="form-group"><label>Title</label><input id="fc_title" class="form-control" value="${val('title')}" required></div>
      <div class="form-group"><label>Content (MD)</label><textarea id="fc_content" class="form-control" required>${val('content')}</textarea></div>
      <div class="form-group"><label>Status</label><select id="fc_status" class="form-control"><option value="draft" ${val('status')==='draft'?'selected':''}>Draft</option><option value="published" ${val('status')==='published'?'selected':''}>Published</option></select></div>
    `;
  }
  if (activeTwTab === 'videos') {
    html = `
      <div class="form-group"><label>Title</label><input id="fc_title" class="form-control" value="${val('title')}" required></div>
      <div class="form-group"><label>URL</label><input type="url" id="fc_url" class="form-control" value="${val('videoURL')}" required></div>
      <div class="form-group"><label>Status</label><select id="fc_status" class="form-control"><option value="draft" ${val('status')==='draft'?'selected':''}>Draft</option><option value="published" ${val('status')==='published'?'selected':''}>Published</option></select></div>
    `;
  }
  if (activeTwTab === 'flashcards') {
    html = `
      <div class="form-group"><label>Question</label><textarea id="fc_q" class="form-control" required>${val('question')}</textarea></div>
      <div class="form-group"><label>Answer</label><textarea id="fc_a" class="form-control" required>${val('answer')}</textarea></div>
      <div class="form-group"><label>Status</label><select id="fc_status" class="form-control"><option value="draft" ${val('status')==='draft'?'selected':''}>Draft</option><option value="published" ${val('status')==='published'?'selected':''}>Published</option></select></div>
    `;
  }
  if (activeTwTab === 'exercises') {
    html = `
      <div class="form-group"><label>Type</label><select id="fc_type" class="form-control"><option value="Short answer">Short answer</option><option value="Multiple choice">Multiple choice</option></select></div>
      <div class="form-group"><label>Question</label><textarea id="fc_q" class="form-control" required>${val('question')}</textarea></div>
      <div class="form-group"><label>Answer</label><textarea id="fc_a" class="form-control" required>${val('answer')}</textarea></div>
      <div class="form-group"><label>Status</label><select id="fc_status" class="form-control"><option value="draft" ${val('status')==='draft'?'selected':''}>Draft</option><option value="published" ${val('status')==='published'?'selected':''}>Published</option></select></div>
    `;
  }
  
  f.innerHTML = html;
  
  // Hijack the generic form submit for content
  const oldSubmit = document.getElementById('genericForm').onsubmit;
  document.getElementById('genericForm').onsubmit = async (e) => {
    e.preventDefault();
    let p = { ...activeTopicData };
    if (activeTwTab === 'objectives') { p.section = document.getElementById('fc_sec').value; p.objectiveNumber = document.getElementById('fc_num').value; p.objectiveText = document.getElementById('fc_text').value; }
    if (activeTwTab === 'notes') { p.title = document.getElementById('fc_title').value; p.content = document.getElementById('fc_content').value; p.status = document.getElementById('fc_status').value; }
    if (activeTwTab === 'videos') { p.title = document.getElementById('fc_title').value; p.videoURL = document.getElementById('fc_url').value; p.status = document.getElementById('fc_status').value; }
    if (activeTwTab === 'flashcards') { p.question = document.getElementById('fc_q').value; p.answer = document.getElementById('fc_a').value; p.status = document.getElementById('fc_status').value; }
    if (activeTwTab === 'exercises') { p.questionType = document.getElementById('fc_type').value; p.question = document.getElementById('fc_q').value; p.answer = document.getElementById('fc_a').value; p.status = document.getElementById('fc_status').value; }
    
    const url = currentEditingId ? `/api/admin/${activeTwTab}/${currentEditingId}` : `/api/admin/${activeTwTab}`;
    const method = currentEditingId ? 'PUT' : 'POST';
    await apiFetch(url, { method, body: JSON.stringify(p) });
    
    document.getElementById('view-form').style.display = 'none';
    document.getElementById('view-content').style.display = 'flex';
    loadTopicContent();
  };
}

document.getElementById('btnBulkImport').addEventListener('click', async () => {
  const text = document.getElementById('bulkFlashcardText').value;
  if (!text) return;
  
  await apiFetch('/api/admin/flashcards/bulk', {
    method: 'POST',
    body: JSON.stringify({ ...activeTopicData, rawText: text })
  });
  
  document.getElementById('view-form').style.display = 'none';
  document.getElementById('view-content').style.display = 'flex';
  loadTopicContent();
});

// Load default
navTo('dashboard');
