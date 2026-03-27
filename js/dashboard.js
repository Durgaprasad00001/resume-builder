/* ============================================================
   dashboard.js — Resume management UI (relies on storage.js)
   ============================================================ */

// ── Template mini previews ────────────────────────────────────
function getTemplateThumbnailHTML(template) {
  // Rather than rendering 'mock' UI, we render a clean representative badge
  const styles = {
    classic: 'background: #fdfdfd; border: 1px solid #ddd; color: #333;',
    modern: 'background: #1a1a2e; color: #fff;',
    minimal: 'background: #fff; color: #111; font-family: Georgia, serif;'
  };
  
  const icons = {
    classic: '📄',
    modern: '🎨',
    minimal: '✨'
  };

  return `
    <div style="width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; ${styles[template] || styles.classic}">
      <span style="font-size: 2rem; margin-bottom: 8px;">${icons[template] || '📄'}</span>
      <span style="font-size: 1rem; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;">${template}</span>
      <span style="font-size: 0.75rem; opacity: 0.7; margin-top: 4px;">Template</span>
    </div>
  `;
}

// ── Dashboard page init ───────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  if (!document.querySelector('.dashboard-layout')) return;

  const user = requireAuth();
  if (!user) return;

  // Fill sidebar user info
  const nameEl = document.getElementById('sidebar-user-name');
  const emailEl = document.getElementById('sidebar-user-email');
  const avatarEl = document.getElementById('sidebar-avatar');
  if (nameEl) nameEl.textContent = user.name;
  if (emailEl) emailEl.textContent = user.email;
  if (avatarEl) {
    if (user.picture) {
      // Google user — show their profile photo
      avatarEl.innerHTML = `<img src="${user.picture}" alt="${escHtml(user.name)}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`;
      avatarEl.style.background = 'none';
      avatarEl.style.padding = '0';
    } else {
      avatarEl.textContent = user.name.slice(0, 2).toUpperCase();
    }
  }

  getResumes(user.id).then(resumes => {
    const countEl = document.getElementById('resume-count');
    if (countEl) countEl.textContent = resumes.length;

    renderResumesGrid(user, resumes);
  });

  document.getElementById('logout-btn')?.addEventListener('click', () => logout());
});

// ── Render resume cards ───────────────────────────────────────
function renderResumesGrid(user, resumes) {
  const grid = document.getElementById('resumes-grid');
  if (!grid) return;

  // Clear all resume cards (not the "new" btn — we'll re-add it)
  grid.innerHTML = '';

  // Always add new resume card first
  const newCard = document.createElement('a');
  newCard.href = 'details.html';
  newCard.className = 'resume-card-new';
  newCard.id = 'open-new-modal-card';
  newCard.setAttribute('aria-label', 'Create new resume');
  newCard.style.textDecoration = 'none';
  newCard.innerHTML = `
    <div class="resume-card-new-icon">+</div>
    <div class="resume-card-new-text">Create New Resume</div>
  `;
  grid.appendChild(newCard);

  if (resumes.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = `
      <div class="empty-state-icon">📄</div>
      <div class="empty-state-title">No resumes yet</div>
      <p class="empty-state-desc">Click "Create New Resume" to build your first one.</p>
    `;
    grid.appendChild(empty);
    return;
  }

  resumes.forEach(resume => {
    const card = document.createElement('div');
    card.className = 'resume-card';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.innerHTML = `
      <div class="resume-card-preview">
        ${getTemplateThumbnailHTML(resume.template)}
      </div>
      <div class="resume-card-actions">
        <a href="editor.html?id=${resume._id || resume.id}" class="btn btn-primary btn-sm" id="edit-${resume._id || resume.id}">Edit</a>
        <button class="btn btn-danger btn-sm" data-delete="${resume._id || resume.id}" id="delete-${resume._id || resume.id}">Delete</button>
      </div>
      <div class="resume-card-footer">
        <div class="resume-card-name">${escHtml(resume.title)}</div>
        <div class="resume-card-meta">
          <span>${capitalize(resume.template)}</span>
          <span>${formatDate(resume.updatedAt)}</span>
        </div>
      </div>
    `;

    card.addEventListener('click', (e) => {
      if (!e.target.closest('.resume-card-actions')) {
        window.location.href = `editor.html?id=${resume._id || resume.id}`;
      }
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') window.location.href = `editor.html?id=${resume._id || resume.id}`;
    });

    card.querySelector('[data-delete]')?.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (confirm(`Delete "${resume.title}"?\nThis action cannot be undone.`)) {
        await deleteResume(user.id, resume._id || resume.id);
        showToast('Resume deleted', 'info');
        const updated = await getResumes(user.id);
        const countEl = document.getElementById('resume-count');
        if (countEl) countEl.textContent = updated.length;
        renderResumesGrid(user, updated);
      }
    });

    grid.appendChild(card);
  });
}


// ── Escape HTML for safety ────────────────────────────────────
function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
