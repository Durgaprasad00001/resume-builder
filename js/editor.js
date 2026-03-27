/* ============================================================
   editor.js — Live resume editor with real-time preview
   (Relies on storage.js for getResumes, saveResumes, etc.)
   ============================================================ */

// ── Global state ─────────────────────────────────────────────
let currentUser = null;
let resumeId = null;
let resumeData = null;
let currentTemplate = 'classic';
let saveTimeout = null;
let zoomLevel = 0.8;

// ── Boot ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  if (!document.querySelector('.editor-layout')) return;

  currentUser = requireAuth();
  if (!currentUser) return;

  // Get resume ID from URL
  const params = new URLSearchParams(window.location.search);
  resumeId = params.get('id');

  if (!resumeId) {
    window.location.href = 'dashboard.html';
    return;
  }

  // Load resume
  const resumes = await getResumes(currentUser.id);
  const resume = resumes.find(r => (r._id || r.id) === resumeId);
  if (!resume) {
    alert('Resume not found.');
    window.location.href = 'dashboard.html';
    return;
  }

  resumeData = resume.data || getEmptyResumeData();
  currentTemplate = resume.template || 'classic';

  // Init UI
  document.getElementById('editor-resume-title').value = resume.title;
  setActiveTemplate(currentTemplate);
  populateFormFromData(resumeData);
  renderPreview();

  // Bind events
  bindFormEvents();
  bindSectionTabs();
  bindTemplateSwitch();
  bindZoomControls();
  bindEditorTitle();
  bindPdfExport();

  // Populate sidebar avatar
  const avatarEl = document.getElementById('editor-avatar');
  if (avatarEl) avatarEl.textContent = currentUser.name.slice(0, 2).toUpperCase();
});

// ── Tab switching ─────────────────────────────────────────────
function bindSectionTabs() {
  const tabs = document.querySelectorAll('.form-section-tab');
  const sections = document.querySelectorAll('.form-section');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      sections.forEach(s => s.classList.remove('active'));
      tab.classList.add('active');
      const target = document.getElementById('section-' + tab.dataset.section);
      if (target) target.classList.add('active');
    });
  });
}

// ── Template switch ───────────────────────────────────────────
function bindTemplateSwitch() {
  document.querySelectorAll('.tpl-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTemplate = btn.dataset.tpl;
      setActiveTemplate(currentTemplate);
      autoSave();
      renderPreview();
    });
  });
}

function setActiveTemplate(tpl) {
  document.querySelectorAll('.tpl-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tpl === tpl);
  });
}

// ── Zoom controls ─────────────────────────────────────────────
function bindZoomControls() {
  const paper = document.getElementById('resume-paper');
  const label = document.getElementById('zoom-label');

  function applyZoom() {
    paper.style.transform = `scale(${zoomLevel})`;
    paper.style.marginBottom = `${(1123 * zoomLevel) - 1123}px`;
    label.textContent = Math.round(zoomLevel * 100) + '%';
  }

  document.getElementById('zoom-in')?.addEventListener('click', () => {
    zoomLevel = Math.min(1.2, zoomLevel + 0.1);
    applyZoom();
  });
  document.getElementById('zoom-out')?.addEventListener('click', () => {
    zoomLevel = Math.max(0.4, zoomLevel - 0.1);
    applyZoom();
  });
  document.getElementById('zoom-reset')?.addEventListener('click', () => {
    zoomLevel = 0.8;
    applyZoom();
  });

  applyZoom();
}

// ── Editor title ──────────────────────────────────────────────
function bindEditorTitle() {
  const input = document.getElementById('editor-resume-title');
  input?.addEventListener('input', () => autoSave());
}

// ── PDF export ────────────────────────────────────────────────
function bindPdfExport() {
  document.getElementById('export-pdf')?.addEventListener('click', () => {
    // Reset zoom for print
    const paper = document.getElementById('resume-paper');
    const savedZoom = zoomLevel;
    paper.style.transform = 'scale(1)';
    paper.style.marginBottom = '';

    window.print();

    // Restore zoom after print dialog
    setTimeout(() => {
      paper.style.transform = `scale(${savedZoom})`;
      paper.style.marginBottom = `${(1123 * savedZoom) - 1123}px`;
    }, 500);
  });
}

// ── Populate form from saved data ─────────────────────────────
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

// ── Collect data from form ────────────────────────────────────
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

// ── Auto-save ─────────────────────────────────────────────────
function autoSave() {
  setSaveDot('unsaved');
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
    resumeData = collectFormData();
    const title = document.getElementById('editor-resume-title')?.value?.trim() || 'Untitled Resume';
    
    if (resumeId) {
      await updateResume(resumeId, title, currentTemplate, resumeData);
    }
    
    setSaveDot('saved');
    renderPreview();
  }, 600);
}

function setSaveDot(state) {
  const dot = document.getElementById('save-dot');
  const label = document.getElementById('save-label');
  if (!dot || !label) return;
  dot.className = 'save-dot' + (state === 'unsaved' ? ' unsaved' : '');
  label.textContent = state === 'unsaved' ? 'Unsaved changes' : 'All changes saved';
}

// ── Bind all form inputs ──────────────────────────────────────
function bindFormEvents() {
  // All basic inputs
  document.querySelectorAll('#section-personal input, #section-personal textarea').forEach(el => {
    el.addEventListener('input', autoSave);
  });

  // Skills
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
      input.value = '';
      return;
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

// ── Education entries ─────────────────────────────────────────
let eduCount = 0;
document.addEventListener('click', (e) => {
  if (e.target.id === 'add-edu-btn' || e.target.closest('#add-edu-btn')) addEducationEntry();
});

function addEducationEntry(data = {}) {
  const id = ++eduCount;
  const list = document.getElementById('edu-list');
  if (!list) return;
  const el = document.createElement('div');
  el.className = 'entry-card open';
  el.dataset.entryPrefix = 'edu';
  el.innerHTML = `
    <div class="entry-card-header" onclick="toggleEntry(this.parentElement)">
      <div>
        <div class="entry-card-title">${escapeHtml(data.college || 'New Education')}</div>
        <div class="entry-card-meta">${escapeHtml(data.degree || '')}</div>
      </div>
      <span class="entry-card-toggle">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
      </span>
    </div>
    <div class="entry-card-body">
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
      </div>
    </div>
    <div class="entry-card-actions">
      <button class="btn btn-danger btn-sm" onclick="removeEntry(this)">Remove</button>
    </div>
  `;
  el.querySelectorAll('input, textarea').forEach(f => f.addEventListener('input', () => {
    updateEntryHeader(el);
    autoSave();
  }));
  list.appendChild(el);
}

// ── Projects ─────────────────────────────────────────────────
let projCount = 0;
document.addEventListener('click', (e) => {
  if (e.target.id === 'add-proj-btn' || e.target.closest('#add-proj-btn')) addProjectEntry();
});

function addProjectEntry(data = {}) {
  const id = ++projCount;
  const list = document.getElementById('proj-list');
  if (!list) return;
  const el = document.createElement('div');
  el.className = 'entry-card open';
  el.dataset.entryPrefix = 'proj';
  el.innerHTML = `
    <div class="entry-card-header" onclick="toggleEntry(this.parentElement)">
      <div>
        <div class="entry-card-title">${escapeHtml(data.title || 'New Project')}</div>
        <div class="entry-card-meta">${escapeHtml(data.tech || '')}</div>
      </div>
      <span class="entry-card-toggle">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
      </span>
    </div>
    <div class="entry-card-body">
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
      </div>
    </div>
    <div class="entry-card-actions">
      <button class="btn btn-danger btn-sm" onclick="removeEntry(this)">Remove</button>
    </div>
  `;
  el.querySelectorAll('input, textarea').forEach(f => f.addEventListener('input', () => {
    updateEntryHeader(el);
    autoSave();
  }));
  list.appendChild(el);
}

// ── Certificates ──────────────────────────────────────────────
let certCount = 0;
document.addEventListener('click', (e) => {
  if (e.target.id === 'add-cert-btn' || e.target.closest('#add-cert-btn')) addCertEntry();
});

function addCertEntry(data = {}) {
  const id = ++certCount;
  const list = document.getElementById('cert-list');
  if (!list) return;
  const el = document.createElement('div');
  el.className = 'entry-card open';
  el.dataset.entryPrefix = 'cert';
  el.innerHTML = `
    <div class="entry-card-header" onclick="toggleEntry(this.parentElement)">
      <div>
        <div class="entry-card-title">${escapeHtml(data.name || 'New Certificate')}</div>
        <div class="entry-card-meta">${escapeHtml(data.issuer || '')}</div>
      </div>
      <span class="entry-card-toggle">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
      </span>
    </div>
    <div class="entry-card-body">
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
      </div>
    </div>
    <div class="entry-card-actions">
      <button class="btn btn-danger btn-sm" onclick="removeEntry(this)">Remove</button>
    </div>
  `;
  el.querySelectorAll('input, textarea').forEach(f => f.addEventListener('input', () => {
    updateEntryHeader(el);
    autoSave();
  }));
  list.appendChild(el);
}

// ── Entry helpers ─────────────────────────────────────────────
function toggleEntry(card) {
  card.classList.toggle('open');
}

function removeEntry(btn) {
  btn.closest('.entry-card').remove();
  autoSave();
}

function updateEntryHeader(card) {
  const titleInput = card.querySelector('[data-field="college"], [data-field="title"], [data-field="name"]');
  const metaInput = card.querySelector('[data-field="degree"], [data-field="tech"], [data-field="issuer"]');
  const titleEl = card.querySelector('.entry-card-title');
  const metaEl = card.querySelector('.entry-card-meta');
  if (titleInput && titleEl) titleEl.textContent = titleInput.value || titleEl.textContent;
  if (metaInput && metaEl) metaEl.textContent = metaInput.value;
}

// ── ─────────────── RESUME PREVIEW RENDERERS ───────────────── ──
function renderPreview() {
  const data = resumeData ? { ...resumeData, ...collectFormData() } : collectFormData();
  const paper = document.getElementById('resume-paper');
  if (!paper) return;

  let html = '';
  if (currentTemplate === 'classic') html = renderClassic(data);
  else if (currentTemplate === 'modern') html = renderModern(data);
  else if (currentTemplate === 'minimal') html = renderMinimal(data);

  paper.innerHTML = html;
}

// ──── Classic Template ────
function renderClassic(d) {
  const p = d.personal || {};
  const contactLine = [p.email, p.phone, p.location, p.linkedin ? `linkedin.com/in/${p.linkedin.replace(/.*linkedin\.com\/in\//, '')}` : '', p.github ? `github.com/${p.github.replace(/.*github\.com\//, '')}` : ''].filter(Boolean).join(' · ');

  return `
    <div style="font-family:'DM Sans',Arial,sans-serif;padding:40px 48px;color:#111;min-height:1123px;font-size:9.5pt;line-height:1.5;">
      <!-- Header -->
      <div style="text-align:center;margin-bottom:20px;padding-bottom:14px;border-bottom:2px solid #111;">
        <div style="font-family:'Playfair Display',Georgia,serif;font-size:26pt;font-weight:700;letter-spacing:-0.5px;margin-bottom:4px;">${esc(p.name) || 'Your Name'}</div>
        ${p.title ? `<div style="font-size:10.5pt;color:#555;margin-bottom:6px;font-weight:500;">${esc(p.title)}</div>` : ''}
        ${contactLine ? `<div style="font-size:8.5pt;color:#666;">${contactLine}</div>` : ''}
      </div>

      ${p.summary ? `
      <div style="margin-bottom:18px;">
        <div style="font-size:9pt;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#111;border-bottom:1px solid #ddd;padding-bottom:4px;margin-bottom:8px;">Professional Summary</div>
        <p style="font-size:9pt;color:#333;line-height:1.65;">${esc(p.summary)}</p>
      </div>` : ''}

      ${d.education?.length ? `
      <div style="margin-bottom:18px;">
        <div style="font-size:9pt;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#111;border-bottom:1px solid #ddd;padding-bottom:4px;margin-bottom:8px;">Education</div>
        ${d.education.map(e => `
          <div style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:flex-start;">
            <div>
              <div style="font-size:10pt;font-weight:600;">${esc(e.college)}</div>
              <div style="font-size:9pt;color:#444;">${esc(e.degree)}${e.cgpa ? ` · <span style="color:#333;">${esc(e.cgpa)}</span>` : ''}</div>
            </div>
            <div style="font-size:8.5pt;color:#777;white-space:nowrap;margin-left:12px;">${esc(e.year)}</div>
          </div>
        `).join('')}
      </div>` : ''}

      ${d.skills?.length ? `
      <div style="margin-bottom:18px;">
        <div style="font-size:9pt;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#111;border-bottom:1px solid #ddd;padding-bottom:4px;margin-bottom:8px;">Skills</div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;">
          ${d.skills.map(s => `<span style="background:#f0f0f0;border-radius:3px;padding:2px 8px;font-size:8.5pt;color:#333;">${esc(s)}</span>`).join('')}
        </div>
      </div>` : ''}

      ${d.projects?.length ? `
      <div style="margin-bottom:18px;">
        <div style="font-size:9pt;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#111;border-bottom:1px solid #ddd;padding-bottom:4px;margin-bottom:8px;">Projects</div>
        ${d.projects.map(pr => `
          <div style="margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;align-items:baseline;">
              <div style="font-size:10pt;font-weight:600;">${esc(pr.title)}</div>
              ${pr.tech ? `<div style="font-size:8pt;color:#777;font-style:italic;">${esc(pr.tech)}</div>` : ''}
            </div>
            ${pr.description ? `<p style="font-size:9pt;color:#444;margin-top:2px;line-height:1.55;">${esc(pr.description)}</p>` : ''}
            ${pr.link ? `<a style="font-size:8.5pt;color:#0066cc;" href="${esc(pr.link)}">${esc(pr.link)}</a>` : ''}
          </div>
        `).join('')}
      </div>` : ''}

      ${d.certificates?.length ? `
      <div style="margin-bottom:18px;">
        <div style="font-size:9pt;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#111;border-bottom:1px solid #ddd;padding-bottom:4px;margin-bottom:8px;">Certifications</div>
        ${d.certificates.map(c => `
          <div style="display:flex;justify-content:space-between;margin-bottom:5px;">
            <div>
              <span style="font-size:9.5pt;font-weight:600;">${esc(c.name)}</span>
              ${c.issuer ? ` <span style="font-size:8.5pt;color:#666;">· ${esc(c.issuer)}</span>` : ''}
            </div>
            ${c.year ? `<span style="font-size:8.5pt;color:#777;">${esc(c.year)}</span>` : ''}
          </div>
        `).join('')}
      </div>` : ''}
    </div>`;
}

// ──── Modern Template (sidebar) ────
function renderModern(d) {
  const p = d.personal || {};
  const sidebarColor = '#1a1a2e';
  const accentColor = '#C8A96E';

  return `
    <div style="font-family:'DM Sans',Arial,sans-serif;display:flex;min-height:1123px;font-size:9.5pt;color:#111;">
      <!-- Sidebar -->
      <div style="width:220px;background:${sidebarColor};color:#fff;padding:32px 20px;flex-shrink:0;">
        <!-- Avatar -->
        <div style="width:70px;height:70px;border-radius:50%;background:linear-gradient(135deg,${accentColor},#7B6EAF);display:flex;align-items:center;justify-content:center;font-family:Georgia,serif;font-size:24pt;font-weight:700;color:#fff;margin:0 auto 16px;">
          ${(p.name||'?').charAt(0).toUpperCase()}
        </div>
        <div style="text-align:center;margin-bottom:24px;">
          <div style="font-family:'Playfair Display',Georgia,serif;font-size:13pt;font-weight:700;line-height:1.2;margin-bottom:4px;">${esc(p.name)||'Your Name'}</div>
          ${p.title ? `<div style="font-size:8pt;opacity:0.75;font-style:italic;">${esc(p.title)}</div>` : ''}
        </div>

        <!-- Contact -->
        <div style="font-size:7.5pt;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:${accentColor};margin-bottom:8px;">Contact</div>
        ${p.email ? `<div style="font-size:8pt;opacity:0.85;margin-bottom:4px;word-break:break-all;">✉ ${esc(p.email)}</div>` : ''}
        ${p.phone ? `<div style="font-size:8pt;opacity:0.85;margin-bottom:4px;">📱 ${esc(p.phone)}</div>` : ''}
        ${p.location ? `<div style="font-size:8pt;opacity:0.85;margin-bottom:4px;">📍 ${esc(p.location)}</div>` : ''}
        ${p.linkedin ? `<div style="font-size:8pt;opacity:0.85;margin-bottom:4px;word-break:break-all;">🔗 ${esc(p.linkedin)}</div>` : ''}
        ${p.github ? `<div style="font-size:8pt;opacity:0.85;margin-bottom:16px;word-break:break-all;">💻 ${esc(p.github)}</div>` : '<div style="margin-bottom:16px;"></div>'}

        ${d.skills?.length ? `
        <div style="font-size:7.5pt;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:${accentColor};margin-bottom:8px;">Skills</div>
        ${d.skills.map(s => `<div style="background:rgba(255,255,255,0.08);border-radius:3px;padding:3px 8px;font-size:8pt;margin-bottom:4px;">${esc(s)}</div>`).join('')}` : ''}

        ${d.certificates?.length ? `
        <div style="margin-top:16px;font-size:7.5pt;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:${accentColor};margin-bottom:8px;">Certifications</div>
        ${d.certificates.map(c => `
          <div style="margin-bottom:6px;">
            <div style="font-size:8pt;font-weight:600;">${esc(c.name)}</div>
            ${c.issuer ? `<div style="font-size:7.5pt;opacity:0.7;">${esc(c.issuer)}${c.year ? ` · ${esc(c.year)}` : ''}</div>` : ''}
          </div>`).join('')}` : ''}
      </div>

      <!-- Main -->
      <div style="flex:1;padding:32px 32px;background:#fff;">
        ${p.summary ? `
        <div style="margin-bottom:20px;">
          <div style="font-size:9pt;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:${sidebarColor};margin-bottom:6px;display:flex;align-items:center;gap:6px;">
            <span style="display:inline-block;width:16px;height:2px;background:${accentColor};"></span>
            Profile
          </div>
          <p style="font-size:9pt;color:#555;line-height:1.65;">${esc(p.summary)}</p>
        </div>` : ''}

        ${d.education?.length ? `
        <div style="margin-bottom:20px;">
          <div style="font-size:9pt;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:${sidebarColor};margin-bottom:10px;display:flex;align-items:center;gap:6px;">
            <span style="display:inline-block;width:16px;height:2px;background:${accentColor};"></span>
            Education
          </div>
          ${d.education.map(e => `
            <div style="margin-bottom:10px;padding-left:10px;border-left:2px solid ${accentColor}33;">
              <div style="display:flex;justify-content:space-between;align-items:baseline;">
                <div style="font-size:10pt;font-weight:600;color:#111;">${esc(e.college)}</div>
                <div style="font-size:8.5pt;color:#888;">${esc(e.year)}</div>
              </div>
              <div style="font-size:9pt;color:#555;">${esc(e.degree)}${e.cgpa ? ` · ${esc(e.cgpa)}` : ''}</div>
            </div>`).join('')}
        </div>` : ''}

        ${d.projects?.length ? `
        <div style="margin-bottom:20px;">
          <div style="font-size:9pt;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:${sidebarColor};margin-bottom:10px;display:flex;align-items:center;gap:6px;">
            <span style="display:inline-block;width:16px;height:2px;background:${accentColor};"></span>
            Projects
          </div>
          ${d.projects.map(pr => `
            <div style="margin-bottom:12px;padding-left:10px;border-left:2px solid ${accentColor}33;">
              <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
                <div style="font-size:10pt;font-weight:600;color:#111;">${esc(pr.title)}</div>
                ${pr.tech ? `<div style="font-size:8pt;color:#888;font-style:italic;white-space:nowrap;">${esc(pr.tech)}</div>` : ''}
              </div>
              ${pr.description ? `<p style="font-size:8.5pt;color:#555;margin-top:3px;line-height:1.55;">${esc(pr.description)}</p>` : ''}
            </div>`).join('')}
        </div>` : ''}
      </div>
    </div>`;
}

// ──── Minimal Template ────
function renderMinimal(d) {
  const p = d.personal || {};
  const contactLine = [p.email, p.phone, p.location, p.linkedin, p.github].filter(Boolean).join('  ·  ');

  return `
    <div style="font-family:'Playfair Display',Georgia,serif;padding:52px 56px;color:#111;min-height:1123px;font-size:9.5pt;line-height:1.6;">
      <!-- Header -->
      <div style="margin-bottom:28px;">
        <div style="font-size:30pt;font-weight:700;letter-spacing:-1px;color:#111;margin-bottom:3px;">${esc(p.name)||'Your Name'}</div>
        ${p.title ? `<div style="font-family:'DM Sans',Arial,sans-serif;font-size:10.5pt;color:#888;font-weight:400;margin-bottom:6px;letter-spacing:0.3px;">${esc(p.title)}</div>` : ''}
        ${contactLine ? `<div style="font-family:'DM Sans',Arial,sans-serif;font-size:8pt;color:#aaa;letter-spacing:0.2px;">${contactLine}</div>` : ''}
      </div>
      <div style="height:1px;background:#ddd;margin-bottom:24px;"></div>

      ${p.summary ? `
      <div style="margin-bottom:24px;">
        <div style="font-family:'DM Sans',Arial,sans-serif;font-size:7.5pt;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#aaa;margin-bottom:8px;">About</div>
        <p style="font-size:9.5pt;color:#444;line-height:1.7;font-style:italic;">${esc(p.summary)}</p>
      </div>
      <div style="height:1px;background:#eee;margin-bottom:24px;"></div>` : ''}

      ${d.education?.length ? `
      <div style="margin-bottom:24px;">
        <div style="font-family:'DM Sans',Arial,sans-serif;font-size:7.5pt;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#aaa;margin-bottom:8px;">Education</div>
        ${d.education.map(e => `
          <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
            <div>
              <div style="font-size:10.5pt;font-weight:600;">${esc(e.college)}</div>
              <div style="font-family:'DM Sans',Arial,sans-serif;font-size:8.5pt;color:#777;font-style:normal;">${esc(e.degree)}${e.cgpa ? ` · ${esc(e.cgpa)}` : ''}</div>
            </div>
            <div style="font-family:'DM Sans',Arial,sans-serif;font-size:8.5pt;color:#bbb;white-space:nowrap;margin-left:16px;">${esc(e.year)}</div>
          </div>`).join('')}
      </div>
      <div style="height:1px;background:#eee;margin-bottom:24px;"></div>` : ''}

      ${d.skills?.length ? `
      <div style="margin-bottom:24px;">
        <div style="font-family:'DM Sans',Arial,sans-serif;font-size:7.5pt;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#aaa;margin-bottom:8px;">Skills</div>
        <p style="font-family:'DM Sans',Arial,sans-serif;font-size:9pt;color:#555;">${d.skills.map(s=>esc(s)).join('  ·  ')}</p>
      </div>
      <div style="height:1px;background:#eee;margin-bottom:24px;"></div>` : ''}

      ${d.projects?.length ? `
      <div style="margin-bottom:24px;">
        <div style="font-family:'DM Sans',Arial,sans-serif;font-size:7.5pt;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#aaa;margin-bottom:8px;">Projects</div>
        ${d.projects.map(pr => `
          <div style="margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;align-items:baseline;">
              <div style="font-size:10.5pt;font-weight:600;">${esc(pr.title)}</div>
              ${pr.tech ? `<div style="font-family:'DM Sans',Arial,sans-serif;font-size:8pt;color:#bbb;font-style:normal;">${esc(pr.tech)}</div>` : ''}
            </div>
            ${pr.description ? `<p style="font-family:'DM Sans',Arial,sans-serif;font-size:8.5pt;color:#666;margin-top:3px;line-height:1.6;">${esc(pr.description)}</p>` : ''}
          </div>`).join('')}
      </div>` : ''}

      ${d.certificates?.length ? `
      <div style="height:1px;background:#eee;margin-bottom:24px;"></div>
      <div style="margin-bottom:24px;">
        <div style="font-family:'DM Sans',Arial,sans-serif;font-size:7.5pt;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#aaa;margin-bottom:8px;">Certifications</div>
        ${d.certificates.map(c => `
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
            <div>
              <span style="font-size:9.5pt;font-weight:600;">${esc(c.name)}</span>
              ${c.issuer ? `<span style="font-family:'DM Sans',Arial,sans-serif;font-size:8.5pt;color:#999;"> · ${esc(c.issuer)}</span>` : ''}
            </div>
            ${c.year ? `<span style="font-family:'DM Sans',Arial,sans-serif;font-size:8.5pt;color:#bbb;">${esc(c.year)}</span>` : ''}
          </div>`).join('')}
      </div>` : ''}
    </div>`;
}

// ── Utils ─────────────────────────────────────────────────────
function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeHtml(str) { return esc(str); }
