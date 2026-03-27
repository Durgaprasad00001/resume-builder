/* ============================================================
   preview.js — Final Step 3 Rendering and PDF Export
   ============================================================ */

let currentUser = null;
let resumeId = null;
let resumeData = null;
let currentTemplate = 'classic';
let zoomLevel = 0.8;

document.addEventListener('DOMContentLoaded', async () => {
  currentUser = requireAuth();
  if (!currentUser) return;

  const params = new URLSearchParams(window.location.search);
  resumeId = params.get('id');

  if (!resumeId) {
    window.location.href = 'dashboard.html';
    return;
  }

  const resumes = await getResumes(currentUser.id);
  const resume = resumes.find(r => (r._id || r.id) === resumeId);
  if (!resume) {
    alert('Resume not found.');
    window.location.href = 'dashboard.html';
    return;
  }

  resumeData = resume.data || getEmptyResumeData();
  currentTemplate = resume.template || 'classic';

  renderPreview();
  bindZoomControls();
  bindPdfExport();

  // Wizard Nav
  document.getElementById('btn-edit-details')?.addEventListener('click', () => {
    window.location.href = `details.html?id=${resumeId}`;
  });
  document.getElementById('btn-change-template')?.addEventListener('click', () => {
    window.location.href = `template.html?id=${resumeId}`;
  });
});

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

// ── ─────────────── RESUME PREVIEW RENDERERS ───────────────── ──
function renderPreview() {
  const data = resumeData;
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
    <div style="font-family:'DM Sans',Arial,sans-serif;padding:40px 48px;color:#111;min-height:1123px;font-size:9.5pt;line-height:1.5;background:#fff;">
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
    <div style="font-family:'DM Sans',Arial,sans-serif;display:flex;min-height:1123px;font-size:9.5pt;color:#111;background:#fff;">
      <div style="width:220px;background:${sidebarColor};color:#fff;padding:32px 20px;flex-shrink:0;">
        <div style="width:70px;height:70px;border-radius:50%;background:linear-gradient(135deg,${accentColor},#7B6EAF);display:flex;align-items:center;justify-content:center;font-family:Georgia,serif;font-size:24pt;font-weight:700;color:#fff;margin:0 auto 16px;">
          ${(p.name||'?').charAt(0).toUpperCase()}
        </div>
        <div style="text-align:center;margin-bottom:24px;">
          <div style="font-family:'Playfair Display',Georgia,serif;font-size:13pt;font-weight:700;line-height:1.2;margin-bottom:4px;">${esc(p.name)||'Your Name'}</div>
          ${p.title ? `<div style="font-size:8pt;opacity:0.75;font-style:italic;">${esc(p.title)}</div>` : ''}
        </div>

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
    <div style="font-family:'Playfair Display',Georgia,serif;padding:52px 56px;color:#111;min-height:1123px;font-size:9.5pt;line-height:1.6;background:#fff;">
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
