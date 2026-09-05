const token = localStorage.getItem("wavelength_token");
const user = JSON.parse(localStorage.getItem("wavelength_user") || "null");
if (!token || !user || user.role !== "admin")
  location.href = "admin-login.html";

// ── CMS Theme Toggle ─────────────────────────────────────
(function initCmsTheme() {
  const saved = localStorage.getItem("cms_theme") || "dark";
  document.body.dataset.theme = saved === "light" ? "light" : "";
  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("cmsThemeToggle");
    if (!btn) return;
    const update = () => {
      const isLight = document.body.dataset.theme === "light";
      btn.textContent = isLight ? "🌙 DARK" : "☀ LIGHT";
    };
    update();
    btn.addEventListener("click", () => {
      const isLight = document.body.dataset.theme === "light";
      document.body.dataset.theme = isLight ? "" : "light";
      localStorage.setItem("cms_theme", isLight ? "dark" : "light");
      update();
    });
  });
})();
const API =
  location.hostname === "localhost" ||
  location.hostname === "127.0.0.1" ||
  location.protocol === "file:"
    ? "http://localhost:5000/api"
    : window.WAVELENGTH_API_URL || "https://wvl-try.onrender.com/api";
const app = document.getElementById("app"),
  title = document.getElementById("viewTitle");
const state = {
  view: "dashboard",
  subjects: [],
  topics: [],
  exercises: [],
  objectives: [],
};
const esc = (v = "") =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const plural = (k) =>
  k === "exercise" ? "exercises" : `${k}s`.replace("ys", "ies");
const notice = (msg, error = false) => {
  const el = document.getElementById("notice");
  el.textContent = msg;
  el.className = error ? "notice error" : "notice";
  setTimeout(() => (el.textContent = ""), 3500);
};
async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await response
    .json()
    .catch(() => ({ success: false, message: "Unexpected server response." }));
  if (response.status === 401 || response.status === 403) {
    location.href = "admin-login.html";
    throw Error("Not authorised");
  }
  if (!response.ok || !data.success)
    throw Error(data.message || "Request failed");
  return data;
}
async function context() {
  [state.subjects, state.topics, state.exercises, state.objectives] =
    await Promise.all(
      ["subjects", "topics", "exercises", "objectives"].map(
        async (p) => (await api(`/admin/${p}`)).data,
      ),
    );
}
async function contentContext() {
  await context();
}
const tag = (v) =>
  `<span class="status ${v === "published" ? "published" : ""}">${esc(v || "draft")}</span>`;
const table = (heads, rows) =>
  `<div class="table-wrap"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows || `<tr><td colspan="${heads.length}" class="muted">Nothing here yet.</td></tr>`}</tbody></table></div>`;
const select = (name, items, label, value, required = true) =>
  `<select name="${name}" ${required ? "required" : ""}><option value="">Select ${name.replace(/Id$/, "")}</option>${items.map((x) => `<option value="${x._id}" ${String(x._id) === String(value) ? "selected" : ""}>${esc(label(x))}</option>`).join("")}</select>`;
const field = (label, name, value = "", type = "text", attrs = "") =>
  `<label>${label}${type === "textarea" ? `<textarea name="${name}" ${attrs}>${esc(value)}</textarea>` : `<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}>`}</label>`;
function form(heading, fields) {
  return `<section class="form-card"><h2>${heading}</h2><form id="editorForm" class="editor-form">${fields}<div class="form-actions"><button class="btn btn-primary">Save</button><button class="btn btn-quiet" type="button" onclick="navigate(state.view)">Cancel</button></div></form></section>`;
}
const subjectName = (id) =>
  state.subjects.find((s) => String(s._id) === String(id))?.name || "—";
const topicLabel = (id) => {
  const t = state.topics.find((x) => String(x._id) === String(id));
  return t ? `${t.topicCode} · ${t.title}` : "—";
};
const exerciseLabel = (id) => {
  const e = state.exercises.find((x) => String(x._id) === String(id));
  return e ? `${e.exerciseCode} · ${e.title}` : "—";
};
document.getElementById("adminIdentity").textContent =
  user?.email || "Administrator";
document.getElementById("adminLogoutBtn").onclick = () => {
  [
    "wavelength_token",
    "wavelength_user",
    "wavelength_profile",
    "loggedIn",
  ].forEach((k) => localStorage.removeItem(k));
  location.href = "admin-login.html";
};
document.querySelectorAll(".sidebar-link").forEach(
  (a) =>
    (a.onclick = (e) => {
      e.preventDefault();
      navigate(a.dataset.view);
    }),
);
async function navigate(view) {
  state.view = view;
  document
    .querySelectorAll(".sidebar-link")
    .forEach((a) => a.classList.toggle("active", a.dataset.view === view));
  title.textContent = {
    dashboard: "Dashboard",
    subjects: "Subjects",
    topics: "Topics",
    exercises: "Exercises",

    content: "Content",
    papers: "Papers",
    students: "Students",
    leaderboard: "XP & leaderboard",
    activity: "Activity log",
    settings: "Settings",
  }[view];
  try {
    if (
      ["subjects", "topics", "exercises", "content", "papers"].includes(view)
    )
      await context();
    await render();
  } catch (e) {
    notice(e.message, true);
  }
}
async function render() {
  if (state.view === "dashboard") return dashboard();
  if (state.view === "subjects") return subjects();
  if (state.view === "topics") return topics();
  if (state.view === "exercises") return exercises();
  if (state.view === "content") return content("notes");
  if (state.view === "papers") return content("papers");
  if (state.view === "students") return students();
  if (state.view === "leaderboard") return leaderboard();
  if (state.view === "settings") return settings();
  return activity();
}
async function dashboard() {
  const d = (await api("/admin/stats")).data;
  app.innerHTML = `<div class="stats-grid">${[
    ["Subjects", d.subjects],
    ["Topics", d.topics],
    ["Exercises", d.exercises],
    ["Objectives", d.objectives],
    ["Published content", d.publishedContent],
    ["Questions", d.papers],
    ["Students", d.students],
  ]
    .map(
      (x) =>
        `<article class="stat-card"><span>${x[0]}</span><strong>${x[1]}</strong></article>`,
    )
    .join(
      "",
    )}</div><div class="split"><section class="panel"><h2>Hierarchy</h2><p>Subject → Topic → Exercise → notes, videos, flashcards, objectives and practice papers.</p><div class="form-actions"><button class="btn btn-primary" onclick="newItem('subject')">Add subject</button><button class="btn" onclick="navigate('exercises')">Manage exercises</button></div></section><section class="panel"><h2>Recent activity</h2>${d.recentActivity.length ? d.recentActivity.map((x) => `<p class="activity-line"><b>${esc(x.admin?.name || x.admin?.email || "Admin")}</b> ${esc(x.action)} ${esc(x.entityType)}<small>${new Date(x.createdAt).toLocaleString()}</small></p>`).join("") : '<p class="muted">Admin changes will appear here.</p>'}</section></div>`;
}
function subjects() {
  app.innerHTML = `<div class="list-bar"><p class="muted">Subject accent colours apply automatically on student pages.</p><button class="btn btn-primary" onclick="newItem('subject')">Add subject</button></div>${table(["Subject", "Accent", "Status", ""], state.subjects.map((s) => `<tr><td><b>${esc(s.name)}</b><small>${esc(s.code)}</small></td><td><i class="color-dot" style="background:${esc(s.color)}"></i>${esc(s.color)}</td><td>${tag(s.status)}</td><td><button class="link-btn" onclick="editItem('subject','${s._id}')">Edit</button></td></tr>`).join(""))}`;
}
function topics() {
  app.innerHTML = `<div class="list-bar"><p class="muted">Topics belong directly to a subject.</p><button class="btn btn-primary" onclick="newItem('topic')">Add topic</button></div>${table(["Topic", "Subject", "Order", "Status", ""], state.topics.map((t) => `<tr><td><b>${esc(t.topicCode)} · ${esc(t.title)}</b></td><td>${esc(subjectName(t.subjectId))}</td><td>${t.order ?? 0}</td><td>${tag(t.status)}</td><td><button class="link-btn" onclick="editItem('topic','${t._id}')">Edit</button></td></tr>`).join(""))}`;
}
function exercises() {
  app.innerHTML = `<div class="list-bar"><p class="muted">Exercises sit under topics. All learning content belongs to an exercise.</p><button class="btn btn-primary" onclick="newItem('exercise')">Add exercise</button></div>${table(["Exercise", "Topic", "Order", "Status", ""], state.exercises.map((e) => `<tr><td><b>${esc(e.exerciseCode)} · ${esc(e.title)}</b></td><td>${esc(topicLabel(e.topicId))}</td><td>${e.order ?? 0}</td><td>${tag(e.status)}</td><td><button class="link-btn" onclick="editItem('exercise','${e._id}')">Edit</button></td></tr>`).join(""))}`;
}
function objectives() {
  app.innerHTML = `<div class="list-bar"><p class="muted">Checklist objectives belong to an exercise.</p><button class="btn btn-primary" onclick="newItem('objective')">Add objective</button></div>${table(["Objective", "Exercise", "Status", ""], state.objectives.map((o) => `<tr><td><b>${o.objectiveNumber}. ${esc(o.objectiveText)}</b><small>${esc(o.section)}</small></td><td>${esc(exerciseLabel(o.exerciseId))}</td><td>${tag(o.status)}</td><td><button class="link-btn" onclick="editItem('objective','${o._id}')">Edit</button></td></tr>`).join(""))}`;
}
async function content(kind) {
  const tabs = ["notes", "videos", "flashcards", "objectives", "papers"];
  const isObjectives = kind === "objectives";
  let data;
  if (isObjectives) {
    data = state.objectives;
  } else {
    data = (await api(`/admin/${kind}`)).data;
  }
  const singularMap = { notes: "note", videos: "video", flashcards: "flashcard", objectives: "objective", papers: "paper" };
  const singular = singularMap[kind] || kind.slice(0, -1);
  app.innerHTML =
    `<div class="tabs">${tabs.map((t) => `<button class="${t === kind ? "active" : ""}" onclick="content('${t}')">${t}</button>`).join("")}</div>` +
    `<div class="list-bar"><p class="muted">All content must belong to an exercise.</p><button class="btn btn-primary" onclick="newItem('${singular}')">Add ${singular}</button></div>` +
    (isObjectives
      ? table(["Objective", "Exercise", "Status", ""], data.map((o) => `<tr><td><b>${o.objectiveNumber}. ${esc(o.objectiveText)}</b><small>${esc(o.section)}</small></td><td>${esc(exerciseLabel(o.exerciseId))}</td><td>${tag(o.status)}</td><td><button class="link-btn" onclick="editItem('objective','${o._id}')">Edit</button></td></tr>`).join(""))
      : kind === "papers"
        ? table(["Paper", "Subject", "Order", "Status", ""], data.map((i) => `<tr><td><b>${esc(i.paperName)}</b></td><td>${esc(subjectName(i.subjectId))}</td><td>${i.order ?? 0}</td><td>${tag(i.status)}</td><td><button class="link-btn" onclick="editItem('${singular}','${i._id}')">Edit</button></td></tr>`).join(""))
        : table(["Item", "Exercise", "Order", "Status", ""], data.map((i) => `<tr><td><b>${esc(i.title || i.paper)}</b></td><td>${esc(exerciseLabel(i.exerciseId))}</td><td>${i.order ?? 0}</td><td>${tag(i.status)}</td><td><button class="link-btn" onclick="editItem('${singular}','${i._id}')">Edit</button></td></tr>`).join("")));
}
async function students() {
  const d = (await api("/admin/users")).data;
  app.innerHTML = table(
    ["Student", "XP", "Level", "Objectives", "Streak"],
    d
      .map(
        (u) =>
          `<tr><td><b>${esc(u.name || u.username)}</b><small>${esc(u.email)}</small></td><td>${u.xp || 0}</td><td>${u.level || 1}</td><td>${u.completedObjectiveCount}</td><td>${u.streak || 0} days</td></tr>`,
      )
      .join(""),
  );
}
async function leaderboard() {
  const d = (await api("/admin/leaderboard")).data;
  app.innerHTML = table(
    ["#", "Student", "XP", "Level", "Streak"],
    d
      .map(
        (u, i) =>
          `<tr><td>${i + 1}</td><td><b>${esc(u.name || u.username)}</b></td><td>${u.xp || 0}</td><td>${u.level || 1}</td><td>${u.streak || 0}</td></tr>`,
      )
      .join(""),
  );
}
async function activity() {
  const d = (await api("/admin/audit-logs")).data;
  app.innerHTML = table(
    ["When", "Admin", "Action", "Item"],
    d
      .map(
        (x) =>
          `<tr><td>${new Date(x.createdAt).toLocaleString()}</td><td>${esc(x.admin?.name || x.admin?.email || "—")}</td><td>${esc(x.action)} ${esc(x.entityType)}</td><td>${esc(x.summary)}</td></tr>`,
      )
      .join(""),
  );
}
function settings() {
  app.innerHTML = `<section class="panel"><h2>Admin account</h2><p>Signed in as <b>${esc(user?.email || "Administrator")}</b>.</p></section>`;
}
window.navigate = navigate;
window.content = content;
window.newItem = (k) => editor(k);
window.editItem = async (k, id) => {
  const route = k === "paper" ? "papers" : plural(k);
  const d = (await api(`/admin/${route}`)).data;
  editor(
    k,
    d.find((x) => String(x._id) === id),
  );
};
window.removeItem = async (k, id) => {
  if (!confirm("Delete this item?")) return;
  const route = k === "paper" ? "papers" : plural(k);
  try {
    await api(`/admin/${route}/${id}`, { method: "DELETE" });
    notice(`${k} deleted.`);
    navigate(
      ["note", "video", "flashcard", "paper"].includes(k)
        ? k === "paper"
          ? "papers"
          : "content"
        : k === "exercise"
          ? "exercises"
          : k === "topic"
            ? "topics"
            : plural(k),
    );
  } catch (e) {
    notice(e.message, true);
  }
};
function hierarchyFields(item) {
  return `<label>Subject${select("subjectId", state.subjects, (s) => s.name, item.subjectId)}</label><label>Topic${select(
    "topicId",
    state.topics.filter(
      (t) => !item.subjectId || String(t.subjectId) === String(item.subjectId),
    ),
    (t) => `${t.topicCode} · ${t.title}`,
    item.topicId,
  )}</label><label>Exercise${select(
    "exerciseId",
    state.exercises.filter(
      (e) => !item.topicId || String(e.topicId) === String(item.topicId),
    ),
    (e) => `${e.exerciseCode} · ${e.title}`,
    item.exerciseId,
  )}</label>`;
}
function emojiPickerField(current = "📚") {
  const EMOJIS = [
    "📚","📖","📝","✏️","🖊️","📓","📒","📔","📃","📄","📑","📊","📈","📉",
    "🔬","🔭","⚗️","🧪","🧫","🧬","💡","🔋","🔌","💻","🖥️","🖨️","⌨️",
    "🧮","📐","📏","🗂️","🗃️","📂","📁","🗄️","📌","📍","🖇️","📎","✂️",
    "🎓","🏫","🏛️","🎒","🏆","🥇","⭐","🌟","💫","✨","🔥","💎","🧠",
    "⚛️","🔑","🗝️","🎯","🎲","♟️","🧩","🌐","🗺️","🧭","⏱️","⏰","🕐",
  ];
  const val = EMOJIS.includes(current) ? current : (current || "📚");
  const rows = [];
  for (let i = 0; i < EMOJIS.length; i += 8) {
    rows.push(`<div class="emoji-row">${EMOJIS.slice(i, i + 8).map(e =>
      `<button type="button" class="emoji-opt${e === val ? " selected" : ""}" onclick="pickEmoji(this,'${e}')">${e}</button>`
    ).join("")}</div>`);
  }
  return `<label>Icon (emoji)
    <div class="emoji-picker-wrap">
      <button type="button" class="emoji-preview-btn" id="emojiToggleBtn" onclick="toggleEmojiPicker()">${val}</button>
      <input type="hidden" name="icon" id="emojiHiddenInput" value="${esc(val)}">
      <div class="emoji-dropdown" id="emojiDropdown" style="display:none;">
        <div class="emoji-grid">${rows.join("")}</div>
      </div>
    </div>
  </label>`;
}
window.toggleEmojiPicker = () => {
  const d = document.getElementById("emojiDropdown");
  if (d) d.style.display = d.style.display === "none" ? "block" : "none";
};
window.pickEmoji = (btn, emoji) => {
  document.getElementById("emojiHiddenInput").value = emoji;
  document.getElementById("emojiToggleBtn").textContent = emoji;
  document.querySelectorAll(".emoji-opt").forEach(b => b.classList.remove("selected"));
  btn.classList.add("selected");
  document.getElementById("emojiDropdown").style.display = "none";
};
function editor(kind, item = {}) {
  const edit = !!item._id;
  const status = `<label>Status<select name="status"><option value="draft" ${item.status !== "published" ? "selected" : ""}>Draft</option><option value="published" ${item.status === "published" ? "selected" : ""}>Published</option></select></label>`;
  let fields = "";
  if (kind === "subject")
    fields =
      field("Name", "name", item.name, "text", "required") +
      field("Code", "code", item.code, "text", "required") +
      field("Description", "description", item.description, "textarea") +
      field("Accent colour", "color", item.color || "#E11D74", "color") +
      emojiPickerField(item.icon) +
      field("Display order", "order", item.order || 0, "number") +
      status;
  if (kind === "topic")
    fields =
      `<label>Subject${select("subjectId", state.subjects, (s) => s.name, item.subjectId)}</label>` +
      field("Topic code", "topicCode", item.topicCode, "text", "required") +
      field("Title", "title", item.title, "text", "required") +
      field("Description", "description", item.description, "textarea") +
      field("Display order", "order", item.order || 0, "number") +
      status;
  if (kind === "exercise")
    fields =
      `<label>Subject${select("subjectId", state.subjects, (s) => s.name, item.subjectId)}</label><label>Topic${select(
        "topicId",
        state.topics.filter(
          (t) =>
            !item.subjectId || String(t.subjectId) === String(item.subjectId),
        ),
        (t) => `${t.topicCode} · ${t.title}`,
        item.topicId,
      )}</label>` +
      field(
        "Exercise code",
        "exerciseCode",
        item.exerciseCode,
        "text",
        "required",
      ) +
      field("Title", "title", item.title, "text", "required") +
      field("Description", "description", item.description, "textarea") +
      field("Display order", "order", item.order || 0, "number") +
      status;
  if (kind === "objective")
    fields =
      hierarchyFields(item) +
      `<label>Designation<select name="section"><option ${item.section === "Core" ? "selected" : ""}>Core</option><option ${item.section === "Supplement" ? "selected" : ""}>Supplement</option></select></label>` +
      field(
        "Objective number",
        "objectiveNumber",
        item.objectiveNumber,
        "number",
        "required",
      ) +
      field(
        "Exact syllabus wording",
        "objectiveText",
        item.objectiveText,
        "textarea",
        "required",
      ) +
      field(
        "AI tutor instructions",
        "aiInstructions",
        item.aiInstructions,
        "textarea",
      ) +
      field("Display order", "order", item.order || 0, "number") +
      status;
  if (["note", "video", "flashcard", "paper"].includes(kind)) {
    if (kind === "paper") {
      fields = `<label>Subject${select("subjectId", state.subjects, (s) => s.name, item.subjectId)}</label>`;
    } else {
      fields = hierarchyFields(item);
    }
    if (kind === "note")
      fields +=
        field("Title", "title", item.title, "text", "required") +
        field(
          "Notes (Markdown)",
          "content",
          item.content,
          "textarea",
          "required",
        );
    if (kind === "video")
      fields +=
        field("Title", "title", item.title, "text", "required") +
        field("Video URL", "videoURL", item.videoURL, "url", "required") +
        field("Description", "description", item.description, "textarea");
    if (kind === "flashcard")
      fields +=
        field("Question", "question", item.question, "textarea", "required") +
        field("Answer", "answer", item.answer, "textarea", "required");
    if (kind === "paper")
      fields +=
        field("Paper Name", "paperName", item.paperName, "text", "required") +
        field(
          "Question Paper PDF",
          "questionPaperLink",
          "",
          "file",
          `accept="application/pdf" ${item.questionPaperLink ? "" : "required"}`,
        ) + (item.questionPaperLink ? `<p class="muted" style="margin-top:-10px;margin-bottom:15px">Current: <a href="${esc(item.questionPaperLink)}" target="_blank">View File</a></p>` : "") +
        field(
          "Marking Scheme PDF",
          "markingSchemeLink",
          "",
          "file",
          `accept="application/pdf" ${item.markingSchemeLink ? "" : "required"}`,
        ) + (item.markingSchemeLink ? `<p class="muted" style="margin-top:-10px;margin-bottom:15px">Current: <a href="${esc(item.markingSchemeLink)}" target="_blank">View File</a></p>` : "") +
        field("Display order", "order", item.order || 0, "number") +
        status;
    else
      fields +=
        field("Display order", "order", item.order || 0, "number") + status;
  }
  title.textContent = `${edit ? "Edit" : "Add"} ${kind}`;
  app.innerHTML = form(title.textContent, fields);
  if (edit)
    document
      .getElementById("editorForm")
      .insertAdjacentHTML(
        "beforeend",
        `<button class="link-btn" type="button" onclick="removeItem('${kind}','${item._id}')">Delete</button>`,
      );
  document.getElementById("editorForm").onsubmit = async (e) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const payload = Object.fromEntries(new FormData(formEl));
    
    try {
      // Handle file uploads for papers
      if (kind === "paper") {
        const qpFile = formEl.questionPaperLink?.files?.[0];
        if (qpFile) {
          const formData = new FormData();
          formData.append("pdf", qpFile);
          const res = await fetch(`${API}/admin/upload`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: formData
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.message || "Failed to upload question paper");
          payload.questionPaperLink = data.url;
        } else if (item.questionPaperLink) {
          payload.questionPaperLink = item.questionPaperLink;
        }

        const msFile = formEl.markingSchemeLink?.files?.[0];
        if (msFile) {
          const formData = new FormData();
          formData.append("pdf", msFile);
          const res = await fetch(`${API}/admin/upload`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: formData
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.message || "Failed to upload marking scheme");
          payload.markingSchemeLink = data.url;
        } else if (item.markingSchemeLink) {
          payload.markingSchemeLink = item.markingSchemeLink;
        }
      }

      ["order", "objectiveNumber", "marks", "xpReward"].forEach((k) => {
        if (payload[k] !== undefined && payload[k] !== "")
          payload[k] = Number(payload[k]);
      });
      const route = kind === "paper" ? "papers" : plural(kind);
      
      await api(`/admin/${route}${edit ? `/${item._id}` : ""}`, {
        method: edit ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      notice(`${kind} saved.`);
      navigate(
        ["note", "video", "flashcard", "paper"].includes(kind)
          ? kind === "paper"
            ? "papers"
            : "content"
          : kind === "exercise"
            ? "exercises"
            : kind === "topic"
              ? "topics"
              : plural(kind),
      );
    } catch (err) {
      notice(err.message, true);
    }
  };
}
navigate("dashboard");
