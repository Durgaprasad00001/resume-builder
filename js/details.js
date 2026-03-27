/* ============================================================
   details.js — Detail entry logic for Step 1 of the Wizard
   ============================================================ */

let currentUser = null;
let resumeId = null;
let saveTimeout = null;
let currentTemplate = 'classic';

// ── Boot ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  currentUser = requireAuth();
  if (!currentUser) return;

  const params = new URLSearchParams(window.location.search);
  resumeId = params.get('id');

  let resumeData = getEmptyResumeData();
  let title = 'Untitled Resume';

  if (!resumeId) {
    // We are creating a brand new resume directly simply by launching standard wizard flow
    const resume = await createResume(currentUser.id, 'Untitled Resume', 'classic');
    // Swap URL so reloads keep you here
    window.history.replaceState(null, '', `details.html?id=${resume._id || resume.id}`);
    resumeId = resume._id || resume.id;
  } else {
    // Load existing
    const resumes = await getResumes(currentUser.id);
    const resume = resumes.find(r => (r._id || r.id) === resumeId);
    if (!resume) {
      alert('Resume not found.');
      window.location.href = 'dashboard.html';
      return;
    }
    resumeData = resume.data || getEmptyResumeData();
    title = resume.title || 'Untitled Resume';
    currentTemplate = resume.template || 'classic';
  }

  document.getElementById('editor-resume-title').value = title;
  
  populateFormFromData(resumeData);
  bindFormEvents();
  bindEditorTitle();

  document.getElementById('btn-next-step').addEventListener('click', () => {
    // Force a save instantly
    forceSave();
    window.location.href = `template.html?id=${resumeId}`;
  });
});

// ── Form Save Helpers ──────────────────────────────────────
async function forceSave() {
  clearTimeout(saveTimeout);
  const data = collectFormData();
  const title = document.getElementById('editor-resume-title')?.value?.trim() || 'Untitled Resume';
  
  if (resumeId) {
    await updateResume(resumeId, title, currentTemplate, data);
  }
}

function autoSave() {
  setSaveDot('unsaved');
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    forceSave();
    setSaveDot('saved');
  }, 500);
}

function setSaveDot(state) {
  const dot = document.getElementById('save-dot');
  const label = document.getElementById('save-label');
  if (!dot || !label) return;
  dot.className = 'save-dot' + (state === 'unsaved' ? ' unsaved' : '');
  label.textContent = state === 'unsaved' ? 'Unsaved changes' : 'All changes saved';
}

function bindEditorTitle() {
  document.getElementById('editor-resume-title')?.addEventListener('input', autoSave);
}

// ── Collect Data ─────────────────────────────────────────────
function collectFormData() {
  return {
    personal: {
      name: getVal('p-name'),
      title: getVal('p-title'),
      email: getVal('p-email'),
      phone: getVal('p-phone'),
      location: getVal('p-location'),
      linkedin: getVal('p-linkedin'),
      github: getVal('p-github'),
      summary: getVal('p-summary'),
    },
    skills: [...document.querySelectorAll('.skill-tag')].map(t => t.dataset.skill),
    education: collectEntries('edu'),
    projects: collectEntries('proj'),
    certificates: collectEntries('cert'),
  };
}

function getVal(id) {
  return document.getElementById(id)?.value?.trim() || '';
}

function collectEntries(prefix) {
  const entries = [];
  document.querySelectorAll(`[data-entry-prefix="${prefix}"]`).forEach(el => {
    const obj = {};
    el.querySelectorAll('[data-field]').forEach(f => {
      obj[f.dataset.field] = f.value || '';
    });
    entries.push(obj);
  });
  return entries;
}

// ── Populate & Bind Form Inputs ────────────────────────────────
function populateFormFromData(data) {
  if (!data) return;

  // Personal
  const p = data.personal || {};
  setVal('p-name', p.name);
  setVal('p-title', p.title);
  setVal('p-email', p.email);
  setVal('p-phone', p.phone);
  setVal('p-location', p.location);
  setVal('p-linkedin', p.linkedin);
  setVal('p-github', p.github);
  setVal('p-summary', p.summary);

  // Skills
  if (data.skills?.length) {
    data.skills.forEach(skill => addSkillTag(skill));
  }

  // Education
  (data.education || []).forEach(entry => addEducationEntry(entry));

  // Projects
  (data.projects || []).forEach(entry => addProjectEntry(entry));

  // Certificates
  (data.certificates || []).forEach(entry => addCertEntry(entry));
}

function setVal(id, val) {
  const el = document.getElementById(id);
  if (el && val !== undefined) el.value = val || '';
}

function bindFormEvents() {
  // All basic static inputs
  document.querySelectorAll('.form-section input, .form-section textarea').forEach(el => {
    if (el.id !== 'skill-input') {
      el.addEventListener('input', autoSave);
    }
  });

  bindSkillsInput();
}

// ── Skills ────────────────────────────────────────────────────
function bindSkillsInput() {
  const input = document.getElementById('skill-input');
  const addBtn = document.getElementById('add-skill-btn');

  function addSkill() {
    const val = input.value.trim();
    if (!val) return;
    const existing = [...document.querySelectorAll('.skill-tag')].map(t => t.dataset.skill.toLowerCase());
    if (existing.includes(val.toLowerCase())) {
      input.value = ''; return;
    }
    addSkillTag(val);
    input.value = '';
    autoSave();
  }

  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addSkill();
    }
  });
  addBtn?.addEventListener('click', addSkill);
}

function addSkillTag(skill) {
  const container = document.getElementById('skills-tags');
  if (!container) return;
  const tag = document.createElement('span');
  tag.className = 'skill-tag';
  tag.dataset.skill = skill;
  tag.innerHTML = `${escapeHtml(skill)}<span class="skill-tag-remove" title="Remove">×</span>`;
  tag.querySelector('.skill-tag-remove').addEventListener('click', () => {
    tag.remove();
    autoSave();
  });
  container.appendChild(tag);
}

// ── Entries (Edu, Proj, Cert) ───────────────────────────────────
let eduCount = 0;
let projCount = 0;
let certCount = 0;

document.addEventListener('click', (e) => {
  if (e.target.id === 'add-edu-btn' || e.target.closest('#add-edu-btn')) addEducationEntry();
  if (e.target.id === 'add-proj-btn' || e.target.closest('#add-proj-btn')) addProjectEntry();
  if (e.target.id === 'add-cert-btn' || e.target.closest('#add-cert-btn')) addCertEntry();
});

function toggleEntry(card) { card.classList.toggle('open'); }

function removeEntry(btn) {
  btn.closest('.entry-card').remove();
  autoSave();
}

function updateEntryHeader(card) {
  const titleInput = card.querySelector('[data-field="college"], [data-field="title"], [data-field="name"]');
  const metaInput = card.querySelector('[data-field="degree"], [data-field="tech"], [data-field="issuer"]');
  const titleEl = card.querySelector('.entry-card-title');
  const metaEl = card.querySelector('.entry-card-meta');
  if (titleInput && titleEl) titleEl.textContent = titleInput.value || titleEl.dataset.defaultTitle;
  if (metaInput && metaEl) metaEl.textContent = metaInput.value;
}

// Base Factory for Entries
function createEntry(type, defaultTitle, htmlBody, data) {
  const list = document.getElementById(`${type}-list`);
  if (!list) return;
  
  const el = document.createElement('div');
  el.className = 'entry-card open';
  el.dataset.entryPrefix = type;
  
  // Set basic empty header structure
  el.innerHTML = `
    <div class="entry-card-header" onclick="toggleEntry(this.parentElement)">
      <div>
        <div class="entry-card-title" data-default-title="${defaultTitle}">...</div>
        <div class="entry-card-meta"></div>
      </div>
      <span class="entry-card-toggle"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg></span>
    </div>
    <div class="entry-card-body">${htmlBody}</div>
    <div class="entry-card-actions">
      <button class="btn btn-danger btn-sm" onclick="removeEntry(this)">Remove</button>
    </div>
  `;
  
  // Listeners
  el.querySelectorAll('input, textarea').forEach(f => f.addEventListener('input', () => {
    updateEntryHeader(el);
    autoSave();
  }));

  list.appendChild(el);
  
  // Initialize Header
  updateEntryHeader(el);
}

function addEducationEntry(data = {}) {
  const html = `
    <div class="form-group">
      <label class="form-label">College / University</label>
      <input class="form-input" data-field="college" value="${escapeHtml(data.college || '')}" placeholder="e.g. IIT Delhi">
    </div>
    <div class="form-row-2">
      <div class="form-group">
        <label class="form-label">Degree</label>
        <input class="form-input" data-field="degree" value="${escapeHtml(data.degree || '')}" placeholder="B.Tech CSE">
      </div>
      <div class="form-group">
        <label class="form-label">Year</label>
        <input class="form-input" data-field="year" value="${escapeHtml(data.year || '')}" placeholder="2020 – 2024">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">CGPA / Percentage</label>
      <input class="form-input" data-field="cgpa" value="${escapeHtml(data.cgpa || '')}" placeholder="9.2 CGPA">
    </div>`;
  createEntry('edu', 'New Education', html, data);
}

function addProjectEntry(data = {}) {
  const html = `
    <div class="form-group">
      <label class="form-label">Project Title</label>
      <input class="form-input" data-field="title" value="${escapeHtml(data.title || '')}" placeholder="e.g. Smart Resume Builder">
    </div>
    <div class="form-group">
      <label class="form-label">Technologies Used</label>
      <input class="form-input" data-field="tech" value="${escapeHtml(data.tech || '')}" placeholder="React, Spring Boot, MongoDB">
    </div>
    <div class="form-group">
      <label class="form-label">Description</label>
      <textarea class="form-textarea" data-field="description" placeholder="Brief description of the project and your contribution…" rows="3">${escapeHtml(data.description || '')}</textarea>
    </div>
    <div class="form-group">
      <label class="form-label">Project Link (optional)</label>
      <input class="form-input" data-field="link" value="${escapeHtml(data.link || '')}" placeholder="https://github.com/username/project">
    </div>`;
  createEntry('proj', 'New Project', html, data);
}

function addCertEntry(data = {}) {
  const html = `
    <div class="form-group">
      <label class="form-label">Certificate Name</label>
      <input class="form-input" data-field="name" value="${escapeHtml(data.name || '')}" placeholder="e.g. AWS Cloud Practitioner">
    </div>
    <div class="form-row-2">
      <div class="form-group">
        <label class="form-label">Issuing Organization</label>
        <input class="form-input" data-field="issuer" value="${escapeHtml(data.issuer || '')}" placeholder="Amazon / Coursera">
      </div>
      <div class="form-group">
        <label class="form-label">Year</label>
        <input class="form-input" data-field="year" value="${escapeHtml(data.year || '')}" placeholder="2024">
      </div>
    </div>`;
  createEntry('cert', 'New Certificate', html, data);
}

// Utils
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
