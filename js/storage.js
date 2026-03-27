/* ============================================================
   storage.js — Shared backend API helpers used by all pages
   ============================================================ */

const API_URL = 'http://localhost:5000/api';
const AUTH_KEY = 'srb_user';

// ── Auth helpers ─────────────────────────────────────────────
function getCurrentUser() {
  try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); }
  catch { return null; }
}

function setCurrentUser(user) {
  if (user) localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  else localStorage.removeItem(AUTH_KEY);
}

function logout() {
  setCurrentUser(null);
  window.location.href = 'login.html';
}

function requireAuth() {
  const user = getCurrentUser();
  if (!user) { window.location.href = 'login.html'; return null; }
  return user;
}

function redirectIfLoggedIn() {
  if (getCurrentUser()) window.location.href = 'dashboard.html';
}

// ── Auth actions (Async) ──────────────────────────────────────
async function register(name, email, password) {
  try {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    const data = await res.json();
    if (data.ok) {
      setCurrentUser(data.user);
    }
    return data;
  } catch (err) {
    return { ok: false, error: 'Network error. Make sure the backend server is running.' };
  }
}

async function login(email, password) {
  try {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (data.ok) {
      setCurrentUser(data.user);
    }
    return data;
  } catch (err) {
    return { ok: false, error: 'Network error. Make sure the backend server is running.' };
  }
}

// ── Resume API helpers (Async) ────────────────────────────────
async function getResumes(userId) {
  try {
    const res = await fetch(`${API_URL}/resumes/${userId}`);
    const data = await res.json();
    return data.ok ? data.resumes : [];
  } catch { return []; }
}

async function createResume(userId, title, template) {
  try {
    const res = await fetch(`${API_URL}/resumes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        title: title || 'Untitled Resume',
        template: template || 'classic',
        data: getEmptyResumeData()
      })
    });
    const data = await res.json();
    return data.ok ? data.resume : null;
  } catch { return null; }
}

async function updateResume(resumeId, title, template, resumeData) {
  try {
    const res = await fetch(`${API_URL}/resumes/${resumeId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, template, data: resumeData })
    });
    const data = await res.json();
    return data.ok;
  } catch { return false; }
}

async function deleteResume(userId, resumeId) {
  try {
    const res = await fetch(`${API_URL}/resumes/${resumeId}`, { method: 'DELETE' });
    const data = await res.json();
    return data.ok;
  } catch { return false; }
}

function getEmptyResumeData() {
  return {
    personal: { name: '', title: '', email: '', phone: '', location: '', linkedin: '', github: '', summary: '' },
    education: [],
    skills: [],
    projects: [],
    certificates: [],
  };
}

// ── Toast ─────────────────────────────────────────────────────
function showToast(msg, type = 'info', duration = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  container.appendChild(t);
  setTimeout(() => {
    t.classList.add('out');
    t.addEventListener('animationend', () => t.remove(), { once: true });
  }, duration);
}

// ── Utilities ─────────────────────────────────────────────────
function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
