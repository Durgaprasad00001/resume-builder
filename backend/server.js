require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');
const fs      = require('fs');

const app = express();
app.use(cors());
app.use(express.json());

/* ── Simple file-based database (no MongoDB needed) ─────────────
   Data is stored in  backend/data/db.json  so it survives restarts.
   ─────────────────────────────────────────────────────────────── */
const DATA_DIR  = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'db.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify({ users: [], resumes: [] }, null, 2));

function readDB() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { return { users: [], resumes: [] }; }
}
function writeDB(db) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ── Auth routes ───────────────────────────────────────────────── */

// Register
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password)
    return res.json({ ok: false, error: 'All fields are required.' });

  const db = readDB();
  const exists = db.users.find(u => u.email === email.toLowerCase());
  if (exists)
    return res.json({ ok: false, error: 'An account with this email already exists.' });

  const user = { id: genId(), name, email: email.toLowerCase(), password };
  db.users.push(user);
  writeDB(db);
  const { password: _, ...safeUser } = user;
  res.json({ ok: true, user: safeUser });
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const db   = readDB();
  const user = db.users.find(u => u.email === email?.toLowerCase());

  if (!user || user.password !== password)
    return res.json({ ok: false, error: 'Invalid email or password.' });

  const { password: _, ...safeUser } = user;
  res.json({ ok: true, user: safeUser });
});

// Google OAuth (upsert)
app.post('/api/auth/google', (req, res) => {
  const { payload } = req.body;
  if (!payload) return res.json({ ok: false, error: 'Missing Google payload.' });

  const { name, email, sub: googleId, picture } = payload;
  const db = readDB();

  let user = db.users.find(u => u.email === email?.toLowerCase());
  if (!user) {
    user = { id: genId(), name, email: email.toLowerCase(), password: '', googleId, picture };
    db.users.push(user);
  } else {
    if (!user.googleId) user.googleId = googleId;
    if (picture)        user.picture  = picture;
  }
  writeDB(db);
  const { password: _, ...safeUser } = user;
  res.json({ ok: true, user: safeUser });
});

/* ── Resume routes ─────────────────────────────────────────────── */

// Get all resumes for user
app.get('/api/resumes/:userId', (req, res) => {
  const db      = readDB();
  const resumes = db.resumes
    .filter(r => r.userId === req.params.userId)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  res.json({ ok: true, resumes });
});

// Create resume
app.post('/api/resumes', (req, res) => {
  const { userId, title, template, data } = req.body;
  const db     = readDB();
  const resume = { _id: genId(), userId, title: title || 'Untitled Resume', template: template || 'classic', data: data || {}, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  db.resumes.push(resume);
  writeDB(db);
  res.json({ ok: true, resume });
});

// Update resume
app.put('/api/resumes/:id', (req, res) => {
  const { title, template, data } = req.body;
  const db = readDB();
  const idx = db.resumes.findIndex(r => r._id === req.params.id);
  if (idx === -1) return res.json({ ok: false, error: 'Resume not found.' });
  db.resumes[idx] = { ...db.resumes[idx], title, template, data, updatedAt: new Date().toISOString() };
  writeDB(db);
  res.json({ ok: true, resume: db.resumes[idx] });
});

// Delete resume
app.delete('/api/resumes/:id', (req, res) => {
  const db = readDB();
  db.resumes = db.resumes.filter(r => r._id !== req.params.id);
  writeDB(db);
  res.json({ ok: true });
});

/* ── Start ─────────────────────────────────────────────────────── */
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Backend running on http://localhost:${PORT}`);
  console.log(`📁 Data file: ${DATA_FILE}`);
});
