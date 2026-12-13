const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'submissions.json');
<<<<<<< HEAD
const ADMIN_KEY = 'opinions2026'; // <-- CHANGE THIS to your own secret key

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ---------- Data ----------
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
}

function readSubmissions() {
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
}
function writeSubmissions(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}
function nextId(subs) {
  return subs.length > 0 ? Math.max(...subs.map(s => s.id || 0)) + 1 : 1;
}
function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
function getClientIp(req) {
  return req.ip || req.connection?.remoteAddress || 'unknown';
}
function sanitizeTags(input) {
  return input
    .split(/[,;，]+/)
    .map(t => t.trim().replace(/^#/, ''))
    .filter(t => t.length > 0)
    .slice(0, 5);
}

<<<<<<< HEAD
// ---------- Rate limit ----------
=======
// ---------- Rate limit (1 post per 60 seconds per IP) ----------
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
const rateLimitMap = new Map();
function isRateLimited(ip) {
  const now = Date.now();
  const record = rateLimitMap.get(ip);
  if (!record) return false;
  return now - record.lastPost < 60 * 1000;
}
function recordPost(ip) {
  rateLimitMap.set(ip, { lastPost: Date.now() });
}

// ---------- Vote tracking ----------
const voteMap = new Map();

// ---------- Shared CSS ----------
const css = `
* { box-sizing: border-box; margin: 0; padding: 0; }
:root {
  --primary: #2563eb;
  --primary-hover: #1d4ed8;
  --bg: #f8fafc;
  --card: #ffffff;
  --text: #1e293b;
  --muted: #64748b;
  --border: #e2e8f0;
  --success: #16a34a;
  --danger: #dc2626;
  --warning: #ca8a04;
  --radius: 12px;
  --shadow: 0 1px 3px rgba(0,0,0,0.08), 0 4px 6px rgba(0,0,0,0.04);
}
[data-theme="dark"] {
  --bg: #0f172a;
  --card: #1e293b;
  --text: #f1f5f9;
  --muted: #94a3b8;
  --border: #334155;
}
body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.5;
  transition: background 0.3s, color 0.3s;
}
.container { max-width: 900px; margin: 0 auto; padding: 32px 16px; }
header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; flex-wrap: wrap; gap: 12px; }
.logo { font-size: 28px; font-weight: 800; letter-spacing: -0.5px; color: var(--primary); }
.logo span { color: var(--text); }
.tagline { color: var(--muted); font-size: 15px; }
<<<<<<< HEAD
.nav-links { display: flex; gap: 10px; }
=======
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
  transition: all 0.2s;
}
.btn-primary { background: var(--primary); color: #fff; }
.btn-primary:hover { background: var(--primary-hover); transform: translateY(-1px); }
.btn-outline { background: var(--card); color: var(--primary); border: 1px solid var(--border); }
.btn-outline:hover { background: #f1f5f9; }
[data-theme="dark"] .btn-outline:hover { background: #334155; }
.btn-sm { padding: 6px 12px; font-size: 12px; }
.btn-danger { background: var(--danger); color: #fff; }
.btn-danger:hover { background: #b91c1c; }
.btn-success { background: var(--success); color: #fff; }
.btn-success:hover { background: #15803d; }
.btn-ghost { background: transparent; color: var(--muted); border: 1px solid var(--border); }
.btn-ghost:hover { background: #f1f5f9; }
[data-theme="dark"] .btn-ghost:hover { background: #334155; }

.theme-toggle {
  background: var(--card);
  border: 1px solid var(--border);
  color: var(--text);
  padding: 8px 14px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
}

/* ---------- Filters ---------- */
.filters {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 24px;
  background: var(--card);
  padding: 16px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  box-shadow: var(--shadow);
}
.filter-group { display: flex; align-items: center; gap: 8px; }
.filter-group label { font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }
select, input[type="text"] {
  padding: 8px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  background: var(--bg);
  color: var(--text);
}

<<<<<<< HEAD
/* ---------- Submission Form (dedicated page) ---------- */
=======
/* ---------- Submission Form ---------- */
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
form.card {
  background: var(--card);
  padding: 24px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  box-shadow: var(--shadow);
  margin-bottom: 30px;
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}
@media (min-width: 640px) {
  form.card { grid-template-columns: 1fr 1fr; }
}
label { font-size: 13px; font-weight: 600; color: var(--muted); margin-bottom: 4px; display: block; }
input, textarea, select {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  background: var(--bg);
  color: var(--text);
}
input:focus, textarea:focus, select:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}
textarea { resize: vertical; min-height: 100px; }
.anonymous-row { display: flex; align-items: center; gap: 10px; grid-column: 1 / -1; }
.anonymous-row input { width: auto; }
.rate-limit-msg { color: var(--danger); font-size: 13px; text-align: center; margin-bottom: 16px; }

/* ---------- Posts ---------- */
.section-title { font-size: 19px; font-weight: 700; margin-bottom: 16px; color: var(--text); }
.posts-list { display: flex; flex-direction: column; gap: 12px; }
.post {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 18px;
  box-shadow: var(--shadow);
  position: relative;
}
.post.pending { border-left: 4px solid var(--warning); }
.post.approved { border-left: 4px solid var(--success); }
.post.hidden { opacity: 0.6; border-left: 4px solid var(--danger); }
.post-header { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
.post-name { font-weight: 700; color: var(--primary); font-size: 14px; }
.post-anonymous { font-weight: 700; color: var(--muted); font-size: 14px; }
.post-category { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; padding: 2px 8px; border-radius: 6px; background: #e2e8f0; color: var(--muted); border: 1px solid var(--border); }
[data-theme="dark"] .post-category { background: #334155; color: #94a3b8; }
.post-category.urgent { background: #fef3c7; color: #92400e; border-color: #fcd34d; }
.post-category.teachers { background: #dbeafe; color: #1e3a8a; border-color: #93c5fd; }
.post-category.facilities { background: #dcfce7; color: #166534; border-color: #86efac; }
.post-category.cafeteria { background: #ffe4e6; color: #9f1239; border-color: #fda4af; }
.post-time { font-size: 12px; color: var(--muted); margin-left: auto; }
.post-text { font-size: 15px; color: var(--text); margin-bottom: 12px; white-space: pre-wrap; line-height: 1.6; }
.post-tags { margin-bottom: 12px; display: flex; gap: 6px; flex-wrap: wrap; }
.tag { font-size: 11px; padding: 2px 8px; border-radius: 6px; background: #e2e8f0; color: var(--muted); border: 1px solid var(--border); }
<<<<<<< HEAD
.post-meta { display: flex; gap: 10px; align-items: center; font-size: 13px; color: var(--muted); border-top: 1px solid var(--border); padding-top: 10px; flex-wrap: wrap; }
=======
.post-meta { display: flex; gap: 10px; align-items: center; font-size: 13px; color: var(--muted); border-top: 1px solid var(--border); padding-top: 10px; }
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
.vote-group { display: flex; align-items: center; gap: 6px; }
.vote-btn { background: none; border: 1px solid var(--border); color: var(--muted); width: 30px; height: 30px; border-radius: 6px; cursor: pointer; font-size: 16px; display: flex; align-items: center; justify-content: center; }
.vote-btn:hover { background: #f1f5f9; }
[data-theme="dark"] .vote-btn:hover { background: #334155; }
.vote-count { font-weight: 700; min-width: 20px; text-align: center; }

.admin-actions { display: flex; gap: 6px; margin-left: auto; }
.admin-actions .btn-sm { padding: 4px 10px; }

.replies { margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--border); }
.reply {
  background: #f8fafc;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 12px 14px;
  margin-top: 10px;
  font-size: 14px;
}
[data-theme="dark"] .reply { background: #334155; border-color: #475569; }
.reply-header { font-size: 12px; color: var(--muted); margin-bottom: 4px; display: flex; justify-content: space-between; }
.reply-text { color: var(--text); white-space: pre-wrap; }
.empty-state { text-align: center; padding: 40px 20px; color: var(--muted); }

/* ---------- Admin ---------- */
.admin-container { max-width: 1100px; }
.admin-table-wrap { background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; box-shadow: var(--shadow); margin-top: 16px; }
table { width: 100%; border-collapse: collapse; font-size: 14px; }
th, td { padding: 14px 16px; text-align: left; border-bottom: 1px solid var(--border); }
th { background: #f8fafc; font-weight: 700; color: var(--muted); text-transform: uppercase; font-size: 11px; letter-spacing: 0.05em; }
tbody tr:last-child td { border-bottom: none; }
tbody tr:hover { background: #f8fafc; }
[data-theme="dark"] tbody tr:hover { background: #334155; }
td.opinion { max-width: 320px; white-space: pre-wrap; }
td.replies { max-width: 200px; white-space: pre-wrap; }
.badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.badge-approved { background: #dcfce7; color: #166534; }
.badge-pending { background: #fef3c7; color: #92400e; }
.badge-hidden { background: #fee2e2; color: #991b1b; }
.badge-deleted { background: #e2e8f0; color: #64748b; text-decoration: line-through; }

.meta-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  flex-wrap: wrap;
  gap: 12px;
}
.stat-card { background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); padding: 16px 20px; min-width: 140px; text-align: center; box-shadow: var(--shadow); }
.stat-card .value { font-size: 24px; font-weight: 800; color: var(--text); display: block; }
.stat-card .label { font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }

/* ---------- Login ---------- */
.login-wrap { display: flex; align-items: center; justify-content: center; min-height: 60vh; background: var(--bg); }
.login-card { background: var(--card); padding: 40px; border-radius: var(--radius); border: 1px solid var(--border); width: 100%; max-width: 380px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }
.login-card h2 { margin-bottom: 8px; font-size: 22px; color: var(--text); }
.login-card p.warn { color: var(--danger); font-size: 13px; margin-bottom: 20px; }
.login-card input { width: 100%; margin-bottom: 16px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 8px; font-size: 14px; background: var(--bg); color: var(--text); }
.login-card button { width: 100%; padding: 12px; background: var(--primary); color: #fff; border: none; border-radius: 8px; font-weight: 600; font-size: 15px; cursor: pointer; }
.login-card button:hover { background: var(--primary-hover); }
.back-link { display: inline-block; margin-top: 12px; font-size: 13px; color: var(--primary); text-decoration: none; }
.back-link:hover { text-decoration: underline; }

/* ---------- Modal (Edit) ---------- */
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 50; padding: 20px; }
.modal { background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); padding: 24px; width: 100%; max-width: 500px; max-height: 90vh; overflow-y: auto; box-shadow: 0 20px 25px rgba(0,0,0,0.15); }
.modal h3 { margin-bottom: 16px; font-size: 18px; color: var(--text); }
.modal .form-group { margin-bottom: 14px; }
.modal label { display: block; font-size: 13px; font-weight: 600; color: var(--muted); margin-bottom: 6px; }
.modal textarea { width: 100%; min-height: 100px; }
.modal-actions { display: flex; gap: 10px; justify-content: flex-end; margin-top: 18px; }
.close-modal { position: absolute; top: 12px; right: 16px; font-size: 24px; color: var(--muted); cursor: pointer; text-decoration: none; }

.toast { position: fixed; bottom: 20px; right: 20px; padding: 12px 20px; border-radius: 8px; color: #fff; font-size: 14px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 100; display: none; }
.toast.success { background: var(--success); }
.toast.error { background: var(--danger); }
`;

<<<<<<< HEAD
// ---------- Render Post Card ----------
=======
// ---------- Student Page ----------
app.get('/', (req, res) => {
  let subs = readSubmissions().filter(s => !s.deleted);
  const category = req.query.category || '';
  const tag = req.query.tag || '';
  const q = (req.query.q || '').toLowerCase();

  if (category) subs = subs.filter(s => s.category === category && s.approved === true);
  else subs = subs.filter(s => s.approved === true);

  if (tag) subs = subs.filter(s => (s.tags || []).includes(tag));
  if (q) subs = subs.filter(s => s.opinion.toLowerCase().includes(q) || (s.name || '').toLowerCase().includes(q));

  subs.sort((a, b) => (b.votes || 0) - (a.votes || 0) || new Date(b.time) - new Date(a.time));

  const allCategories = [...new Set(readSubmissions().map(s => s.category).filter(Boolean))];
  const allTags = [...new Set(readSubmissions().flatMap(s => s.tags || []))];

  const categoryOptions = allCategories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  const tagOptions = allTags.map(t => `<option value="${escapeHtml(t)}">#${escapeHtml(t)}</option>`).join('');

  const postsHtml = subs.length
    ? subs.map(s => renderPostCard(s, false)).join('')
    : '<div class="empty-state">No opinions yet. Be the first to share!</div>';

  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Student Opinions</title>
  <style>${css}</style>
</head>
<body>
  <div class="container">
    <header>
      <div style="display:flex;align-items:center;gap:12px;">
        <div class="logo">Student<span style="color:var(--text)">Opinions</span></div>
        <button class="theme-toggle" id="themeToggle">&#127775; Dark Mode</button>
      </div>
    </header>
    <p class="tagline">Share your thoughts with the school community.</p>

    <div class="filters">
      <div class="filter-group">
        <label>Category</label>
        <select id="categoryFilter"><option value="">All</option>${categoryOptions}</select>
      </div>
      <div class="filter-group">
        <label>Tag</label>
        <select id="tagFilter"><option value="">All</option>${tagOptions}</select>
      </div>
      <div class="filter-group" style="flex:1;">
        <label>Search</label>
        <input type="text" id="searchFilter" placeholder="Search opinions...">
      </div>
      <button class="btn btn-primary btn-sm" onclick="applyFilters()">Filter</button>
    </div>

    <form class="card" id="submitForm" action="/submit" method="POST">
      <div>
        <label>Your name (optional)</label>
        <input type="text" name="name" placeholder="e.g. Alex" maxlength="50">
      </div>
      <div class="anonymous-row">
        <input type="checkbox" name="anonymous" id="anonymousToggle">
        <label for="anonymousToggle" style="margin:0; cursor:pointer;">Post anonymously (hide my name)</label>
      </div>
      <div>
        <label>Category</label>
        <select name="category" required>
          <option value="General">General</option>
          <option value="School Facilities">School Facilities</option>
          <option value="Teachers">Teachers</option>
          <option value="Cafeteria">Cafeteria</option>
          <option value="Other">Other</option>
        </select>
      </div>
      <div style="grid-column: 1 / -1;">
        <label>What's on your mind?</label>
        <textarea name="opinion" rows="4" required placeholder="Share your opinion..."></textarea>
      </div>
      <div style="grid-column: 1 / -1;">
        <label>Tags (comma-separated, e.g. urgent, suggestion)</label>
        <input type="text" name="tags" placeholder="urgent, suggestion, complaint">
      </div>
      <button class="btn btn-primary" type="submit">Post</button>
    </form>

    <h2 class="section-title">Community Opinions</h2>
    <div class="posts-list" id="postsList">${postsHtml}</div>
  </div>

  <script>
    document.getElementById('themeToggle').addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      document.documentElement.dataset.theme = dark ? 'light' : 'dark';
      localStorage.setItem('theme', dark ? 'light' : 'dark');
    });
    if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';

    function applyFilters() {
      const cat = document.getElementById('categoryFilter').value;
      const tag = document.getElementById('tagFilter').value;
      const q = document.getElementById('searchFilter').value;
      const url = new URL(window.location);
      if (cat) url.searchParams.set('category', cat); else url.searchParams.delete('category');
      if (tag) url.searchParams.set('tag', tag); else url.searchParams.delete('tag');
      if (q) url.searchParams.set('q', q); else url.searchParams.delete('q');
      window.location.href = url.toString();
    }
  </script>
</body>
</html>
  `);
});

>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
function renderPostCard(s, isAdmin = false) {
  const displayName = s.anonymous ? 'Anonymous' : (s.name || 'Anonymous');
  const categoryClass = (s.category || 'General').toLowerCase().replace(' ', '-');
  const statusBadge = s.approved === false ? '<span class="badge badge-pending">Pending</span>' : (s.deleted ? '<span class="badge badge-deleted">Deleted</span>' : '<span class="badge badge-approved">Approved</span>');
  const adminHtml = isAdmin
    ? `<div class="admin-actions">
         <button class="btn btn-sm btn-success" onclick="togglePost(${s.id})">${s.approved === true ? 'Hide' : 'Approve'}</button>
         <button class="btn btn-sm btn-danger" onclick="deletePost(${s.id})">Delete</button>
       </div>`
    : '';

  const votesHtml = `
    <div class="vote-group" style="margin-right:12px;">
      <button class="vote-btn" onclick="votePost(${s.id}, 'up')">&#9650;</button>
      <span class="vote-count">${s.votes || 0}</span>
      <button class="vote-btn" onclick="votePost(${s.id}, 'down')">&#9660;</button>
    </div>
  `;

  const repliesHtml = (s.replies || []).filter(r => !r.deleted).map(r => `
    <div class="reply">
      <div class="reply-header">
        <span>${r.anonymous ? 'Anonymous' : escapeHtml(r.name || 'Anonymous')}</span>
        <span>${escapeHtml(r.time)}</span>
      </div>
      <div class="reply-text">${escapeHtml(r.opinion)}</div>
    </div>
  `).join('');

  const replyFormHtml = isAdmin
    ? `
      <div class="replies">
        <form action="/reply/${s.id}?key=${ADMIN_KEY}" method="POST" style="margin-top:10px; display:flex; gap:8px;">
          <input type="text" name="reply" placeholder="Write a reply..." required style="flex:1; padding:8px; border:1px solid var(--border); border-radius:6px;">
          <button type="submit" class="btn btn-primary btn-sm">Reply</button>
        </form>
      </div>
    `
<<<<<<< HEAD
    : `
      <div class="replies">
        ${repliesHtml}
        <form action="/posts/${s.id}/reply" method="POST" style="margin-top:10px; display:flex; gap:8px; flex-wrap:wrap;">
          <input type="text" name="name" placeholder="Your name (optional)" style="padding:8px; border:1px solid var(--border); border-radius:6px; min-width:140px;">
          <label style="margin:0 0 0 6px; cursor:pointer; font-size:12px; display:flex;align-items:center;gap:4px;">
            <input type="checkbox" name="anonymous" style="margin:0;"> Anonymous
          </label>
          <input type="text" name="reply" placeholder="Write a reply..." required style="flex:1; padding:8px; border:1px solid var(--border); border-radius:6px; min-width:140px;">
          <button type="submit" class="btn btn-primary btn-sm">Reply</button>
        </form>
      </div>
    `;
=======
    : '';
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200

  return `
  <div class="post ${s.approved === false ? 'pending' : ''} ${s.deleted ? 'hidden' : ''}" id="post-${s.id}">
    <div class="post-header">
      <div style="display:flex;align-items:center;gap:8px;">
        ${s.anonymous ? `<span class="post-anonymous">&#128102; Anonymous</span>` : `<span class="post-name">${escapeHtml(displayName)}</span>`}
        <span class="post-category ${categoryClass}">${escapeHtml(s.category || 'General')}</span>
        ${statusBadge}
      </div>
      <span class="post-time">${escapeHtml(s.time)}</span>
    </div>
    <div class="post-text">${escapeHtml(s.opinion)}</div>
    ${s.tags && s.tags.length ? `<div class="post-tags">${s.tags.map(t => `<span class="tag">#${escapeHtml(t)}</span>`).join('')}</div>` : ''}
    <div class="post-meta">
      ${votesHtml}
<<<<<<< HEAD
      <span>Replies: ${(s.replies || []).filter(r => !r.deleted).length}</span>
      ${adminHtml}
    </div>
=======
      <span>Replies: ${(s.replies || []).length}</span>
      ${adminHtml}
    </div>
    ${repliesHtml}
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
    ${replyFormHtml}
  </div>
  `;
}

<<<<<<< HEAD
// ---------- PAGE 1: View Comments (Homepage, view-only) ----------
app.get('/', (req, res) => {
  let subs = readSubmissions().filter(s => !s.deleted && s.approved === true);
  const category = req.query.category || '';
  const tag = req.query.tag || '';
  const q = (req.query.q || '').toLowerCase();

  if (category) subs = subs.filter(s => s.category === category);
  if (tag) subs = subs.filter(s => (s.tags || []).includes(tag));
  if (q) subs = subs.filter(s => s.opinion.toLowerCase().includes(q) || (s.name || '').toLowerCase().includes(q));

  subs.sort((a, b) => (b.votes || 0) - (a.votes || 0) || new Date(b.time) - new Date(a.time));

  const allCategories = [...new Set(readSubmissions().map(s => s.category).filter(Boolean))];
  const allTags = [...new Set(readSubmissions().flatMap(s => s.tags || []))];

  const categoryOptions = allCategories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  const tagOptions = allTags.map(t => `<option value="${escapeHtml(t)}">#${escapeHtml(t)}</option>`).join('');

  const postsHtml = subs.length
    ? subs.map(s => renderPostCard(s, false)).join('')
    : '<div class="empty-state">No opinions yet. Be the first to share!</div>';

  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>View Opinions</title>
  <style>${css}</style>
</head>
<body>
  <div class="container">
    <header>
      <div style="display:flex;align-items:center;gap:12px;">
        <div class="logo">Student<span style="color:var(--text)">Opinions</span></div>
        <button class="theme-toggle" id="themeToggle">&#127775; Dark Mode</button>
      </div>
      <div class="nav-links">
        <a href="/submit" class="btn btn-primary">&#10010; Add Comment</a>
        <a class="btn btn-outline btn-sm" href="/admin?key=${ADMIN_KEY}">Admin Panel</a>
      </div>
    </header>
    <p class="tagline">Browse and read approved opinions from the school community.</p>

    <div class="filters">
      <div class="filter-group">
        <label>Category</label>
        <select id="categoryFilter"><option value="">All</option>${categoryOptions}</select>
      </div>
      <div class="filter-group">
        <label>Tag</label>
        <select id="tagFilter"><option value="">All</option>${tagOptions}</select>
      </div>
      <div class="filter-group" style="flex:1;">
        <label>Search</label>
        <input type="text" id="searchFilter" placeholder="Search opinions...">
      </div>
      <button class="btn btn-primary btn-sm" onclick="applyFilters()">Filter</button>
    </div>

    <h2 class="section-title">Community Opinions</h2>
    <div class="posts-list" id="postsList">${postsHtml}</div>
  </div>

  <script>
    document.getElementById('themeToggle').addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      document.documentElement.dataset.theme = dark ? 'light' : 'dark';
      localStorage.setItem('theme', dark ? 'light' : 'dark');
    });
    if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';

    function votePost(id, type) {
      fetch('/vote/' + id + '/' + type, { method: 'POST' }).then(() => location.reload());
    }

    function applyFilters() {
      const cat = document.getElementById('categoryFilter').value;
      const tag = document.getElementById('tagFilter').value;
      const q = document.getElementById('searchFilter').value;
      const url = new URL(window.location);
      if (cat) url.searchParams.set('category', cat); else url.searchParams.delete('category');
      if (tag) url.searchParams.set('tag', tag); else url.searchParams.delete('tag');
      if (q) url.searchParams.set('q', q); else url.searchParams.delete('q');
      window.location.href = url.toString();
    }
  </script>
</body>
</html>
  `);
});

// ---------- PAGE 2: Add Comment (dedicated submission page) ----------
app.get('/submit', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Add Comment</title>
  <style>${css}</style>
</head>
<body>
  <div class="container" style="max-width:600px;">
    <header>
      <div style="display:flex;align-items:center;gap:12px;">
        <div class="logo">Student<span style="color:var(--text)">Opinions</span></div>
        <button class="theme-toggle" id="themeToggle">&#127775; Dark Mode</button>
      </div>
      <a href="/" class="btn btn-outline btn-sm">&#8592; View Comments</a>
    </header>
    <p class="tagline">Share your opinion below.</p>

    <form class="card" id="submitForm" action="/submit" method="POST">
      <div>
        <label>Your name (optional)</label>
        <input type="text" name="name" placeholder="e.g. Alex" maxlength="50">
      </div>
      <div class="anonymous-row">
        <input type="checkbox" name="anonymous" id="anonymousToggle">
        <label for="anonymousToggle" style="margin:0; cursor:pointer;">Post anonymously (hide my name)</label>
      </div>
      <div>
        <label>Category</label>
        <select name="category" required>
          <option value="General">General</option>
          <option value="School Facilities">School Facilities</option>
          <option value="Teachers">Teachers</option>
          <option value="Cafeteria">Cafeteria</option>
          <option value="Other">Other</option>
        </select>
      </div>
      <div style="grid-column: 1 / -1;">
        <label>What's on your mind?</label>
        <textarea name="opinion" rows="4" required placeholder="Share your opinion..."></textarea>
      </div>
      <div style="grid-column: 1 / -1;">
        <label>Tags (comma-separated, e.g. urgent, suggestion)</label>
        <input type="text" name="tags" placeholder="urgent, suggestion, complaint">
      </div>
      <button class="btn btn-primary" type="submit">Post</button>
    </form>
  </div>

  <script>
    document.getElementById('themeToggle').addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      document.documentElement.dataset.theme = dark ? 'light' : 'dark';
      localStorage.setItem('theme', dark ? 'light' : 'dark');
    });
    if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
  </script>
</body>
</html>
  `);
});

// ---------- Submit (POST) ----------
=======
// ---------- Submit ----------
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
app.post('/submit', (req, res) => {
  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return res.send(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Rate Limited</title>
<style>${css}</style></head>
<body><div class="container" style="max-width:420px;"><div class="card" style="text-align:center;">
<h2>&#9200; Slow down</h2><p style="color:var(--muted);">You can post once every 60 seconds. Please wait and try again.</p>
<<<<<<< HEAD
<a href="/submit" class="btn btn-primary">Back</a></div></div></body></html>
=======
<a href="/" class="btn btn-primary">Back</a></div></div></body></html>
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
    `);
  }

  const subs = readSubmissions();
  const tags = sanitizeTags(req.body.tags || '');
  const newSub = {
    id: nextId(subs),
    name: (req.body.name || '').trim(),
    anonymous: req.body.anonymous === 'on',
    opinion: (req.body.opinion || '').trim(),
    category: req.body.category || 'General',
    tags: tags,
    time: new Date().toLocaleString(),
    approved: false,
    deleted: false,
    votes: 0,
    replies: []
  };
  subs.push(newSub);
  writeSubmissions(subs);
  recordPost(ip);

  res.send(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Submitted</title>
<style>${css}</style></head>
<body><div class="container" style="max-width:420px;"><div class="card" style="text-align:center;">
<div style="font-size:24px;margin-bottom:12px;">&#10004;</div>
<h2>Submitted!</h2><p style="color:var(--muted);font-size:14px;">Thanks! Your opinion is pending approval.</p>
<<<<<<< HEAD
<a href="/" class="btn btn-primary" style="margin-top:16px;">View Comments</a></div></div></body></html>
=======
<a href="/" class="btn btn-primary" style="margin-top:16px;">Submit another</a></div></div></body></html>
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
  `);
});

// ---------- Vote ----------
app.post('/vote/:id/:type', (req, res) => {
  const id = parseInt(req.params.id);
  const type = req.params.type;
  const ip = getClientIp(req);
  const subs = readSubmissions();
  const sub = subs.find(s => s.id === id);
  if (!sub) return res.status(404).send('Not found');

  if (!voteMap.has(id)) voteMap.set(id, new Set());
  const votedIps = voteMap.get(id);

  if (votedIps.has(ip)) {
<<<<<<< HEAD
    return res.redirect('/');
=======
    return res.redirect('/?voted=1');
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
  }
  votedIps.add(ip);
  sub.votes = (sub.votes || 0) + (type === 'up' ? 1 : -1);
  writeSubmissions(subs);
<<<<<<< HEAD
  res.redirect('/');
});

// ---------- Student Reply ----------
app.post('/posts/:id/reply', (req, res) => {
  const id = parseInt(req.params.id);
  const subs = readSubmissions();
  const sub = subs.find(s => s.id === id);
  if (!sub) return res.status(404).send('Not found');
  const replyText = (req.body.reply || '').trim();
  const name = (req.body.name || '').trim();
  const anonymous = req.body.anonymous === 'on';
  if (!replyText) return res.redirect('/');
  if (!sub.replies) sub.replies = [];
  sub.replies.push({
    id: Date.now(),
    name: name,
    anonymous: anonymous,
    opinion: replyText,
    time: new Date().toLocaleString(),
    approved: true,
    deleted: false
  });
  writeSubmissions(subs);
  res.redirect('/');
=======
  res.redirect('/?voted=1');
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
});

// ---------- Toggle Approve/Hide ----------
app.post('/toggle/:id', (req, res) => {
  if (req.query.key !== ADMIN_KEY) return res.status(403).send('Invalid admin key');
  const id = parseInt(req.params.id);
  const subs = readSubmissions();
  const sub = subs.find(s => s.id === id);
  if (sub) sub.approved = sub.approved !== true;
  writeSubmissions(subs);
  res.redirect(`/admin?key=${ADMIN_KEY}`);
});

// ---------- Delete ----------
app.post('/delete/:id', (req, res) => {
  if (req.query.key !== ADMIN_KEY) return res.status(403).send('Invalid admin key');
  const id = parseInt(req.params.id);
  const subs = readSubmissions();
  const sub = subs.find(s => s.id === id);
  if (sub) sub.deleted = true;
  writeSubmissions(subs);
  res.redirect(`/admin?key=${ADMIN_KEY}`);
});

<<<<<<< HEAD
// ---------- Admin Reply ----------
=======
// ---------- Reply ----------
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
app.post('/reply/:id', (req, res) => {
  if (req.query.key !== ADMIN_KEY) return res.status(403).send('Invalid admin key');
  const id = parseInt(req.params.id);
  const subs = readSubmissions();
  const sub = subs.find(s => s.id === id);
  if (!sub) return res.status(404).send('Not found');
  const replyText = (req.body.reply || '').trim();
  if (!replyText) return res.redirect(`/admin?key=${ADMIN_KEY}`);
  if (!sub.replies) sub.replies = [];
  sub.replies.push({
    id: Date.now(),
    name: 'Admin',
    anonymous: false,
    opinion: replyText,
    time: new Date().toLocaleString(),
    approved: true,
    deleted: false
  });
  writeSubmissions(subs);
  res.redirect(`/admin?key=${ADMIN_KEY}`);
});

// ---------- Edit ----------
app.post('/edit/:id', (req, res) => {
  if (req.query.key !== ADMIN_KEY) return res.status(403).send('Invalid admin key');
  const id = parseInt(req.params.id);
  const subs = readSubmissions();
  const sub = subs.find(s => s.id === id);
  if (sub) {
    sub.opinion = (req.body.opinion || '').trim();
    sub.category = req.body.category || 'General';
    writeSubmissions(subs);
  }
  res.redirect(`/admin?key=${ADMIN_KEY}`);
});

<<<<<<< HEAD
// ---------- Admin Panel ----------
=======
// ---------- Admin ----------
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
app.get('/admin', (req, res) => {
  if (req.query.key !== ADMIN_KEY) {
    return res.send(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Admin Login</title>
<style>${css}</style></head>
<body>
  <div class="login-wrap">
    <div class="login-card">
      <h2>Admin Access</h2>
      <p class="warn">Enter the admin key to manage submissions</p>
      <form method="GET" action="/admin">
        <input type="password" name="key" placeholder="Admin key" required autocomplete="off">
        <button type="submit">Enter</button>
      </form>
<<<<<<< HEAD
      <div style="margin-top:18px;"><a class="back-link" href="/">Back to view comments</a></div>
=======
      <div style="margin-top:18px;"><a class="back-link" href="/">Back to student page</a></div>
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
    </div>
  </div>
</body></html>
    `);
    return;
  }

  const subs = readSubmissions();
  const total = subs.length;
  const approvedCount = subs.filter(s => s.approved === true && !s.deleted).length;
  const pendingCount = subs.filter(s => s.approved === false && !s.deleted).length;
  const deletedCount = subs.filter(s => s.deleted).length;

  let list = subs.filter(s => !s.deleted);
  const category = req.query.category || '';
  const q = (req.query.q || '').toLowerCase();
  if (category) list = list.filter(s => s.category === category);
  if (q) list = list.filter(s => s.opinion.toLowerCase().includes(q) || (s.name || '').toLowerCase().includes(q));
  list.sort((a, b) => new Date(b.time) - new Date(a.time));

  const allCategories = [...new Set(subs.map(s => s.category).filter(Boolean))];
  const categoryOptions = allCategories.map(c => `<option value="${escapeHtml(c)}" ${category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');

  const rows = list.map(s => {
    const isApproved = s.approved === true;
    const statusBadge = isApproved ? '<span class="badge badge-approved">Approved</span>' : '<span class="badge badge-pending">Pending</span>';
    const delBadge = s.deleted ? '<span class="badge badge-deleted">Deleted</span>' : '';
    const votes = s.votes || 0;
    const repliesHtml = (s.replies || []).filter(r => !r.deleted).map(r => `<div style="font-size:12px;color:var(--muted);margin-top:4px;"><strong>${r.anonymous ? 'Anonymous' : escapeHtml(r.name)}:</strong> ${escapeHtml(r.opinion)}</div>`).join('');

    return `
    <tr id="post-data-${s.id}" data-opinion="${escapeHtml(s.opinion).replace(/"/g, '&quot;')}" data-category="${escapeHtml(s.category || 'General')}">
      <td>#${s.id}</td>
      <td>${s.anonymous ? '<strong style="color:var(--muted)">Anonymous</strong>' : `<strong>${escapeHtml(s.name || 'Anonymous')}</strong>`}</td>
      <td class="opinion">${escapeHtml(s.opinion)}</td>
      <td class="replies">${repliesHtml || '<em style="color:var(--muted)">No replies</em>'}</td>
      <td>${escapeHtml(s.category || 'General')}</td>
      <td>${escapeHtml(s.time)}</td>
      <td><span class="badge ${isApproved ? 'badge-approved' : 'badge-pending'}">${isApproved ? 'Approved' : 'Pending'}</span>${delBadge}</td>
      <td>
        <div class="admin-actions">
          <button class="btn btn-sm ${isApproved ? 'btn-danger' : 'btn-success'}" onclick="togglePost(${s.id})">${isApproved ? 'Hide' : 'Approve'}</button>
          <button class="btn btn-sm btn-danger" onclick="deletePost(${s.id})">Delete</button>
          <button class="btn btn-sm btn-ghost" onclick="openEditModal(${s.id})">Edit</button>
        </div>
      </td>
    </tr>
    `;
  }).join('') || '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:24px;">No submissions.</td></tr>';

  res.send(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Admin Panel</title>
<style>${css}</style></head>
<body>
  <div class="admin-container container">
    <header>
      <div style="display:flex;align-items:center;gap:12px;">
        <div class="logo">Admin<span style="color:var(--text)">Panel</span></div>
        <button class="theme-toggle" id="themeToggle">&#127775; Dark Mode</button>
      </div>
<<<<<<< HEAD
      <a class="btn btn-outline btn-sm" href="/">View Comments</a>
=======
      <a class="btn btn-outline btn-sm" href="/">View student page</a>
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
    </header>

    <div class="meta-row">
      <div class="stat-card"><span class="value">${total}</span><span class="label">Total</span></div>
      <div class="stat-card"><span class="value" style="color:var(--success)">${approvedCount}</span><span class="label">Approved</span></div>
      <div class="stat-card"><span class="value" style="color:var(--warning)">${pendingCount}</span><span class="label">Pending</span></div>
      <div class="stat-card"><span class="value" style="color:var(--danger)">${deletedCount}</span><span class="label">Deleted</span></div>
    </div>

    <div class="filters" style="margin-bottom:16px;">
      <div class="filter-group">
        <label>Category</label>
        <select id="categoryFilter"><option value="">All</option>${categoryOptions}</select>
      </div>
      <div class="filter-group" style="flex:1;">
        <label>Search</label>
        <input type="text" id="searchFilter" placeholder="Search...">
      </div>
      <button class="btn btn-primary btn-sm" onclick="applyFilters()">Filter</button>
    </div>

    <div class="admin-table-wrap">
      <table>
        <thead>
          <tr>
            <th style="width:60px;">ID</th>
            <th style="width:140px;">Name</th>
            <th>Opinion</th>
            <th style="width:220px;">Replies</th>
            <th style="width:130px;">Category</th>
            <th style="width:160px;">Time</th>
            <th style="width:130px;">Status</th>
            <th style="width:170px;">Action</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>

  <!-- Edit Modal -->
  <div class="modal-overlay" id="editModal" style="display:none;">
    <div class="modal">
      <a class="close-modal" onclick="closeEditModal()">&times;</a>
      <h3>Edit Opinion</h3>
      <form id="editForm" action="" method="POST">
        <input type="hidden" name="id" id="editId">
        <div class="form-group">
          <label>Opinion text</label>
          <textarea name="opinion" id="editOpinion" required></textarea>
        </div>
        <div class="form-group">
          <label>Category</label>
          <select name="category" id="editCategory">
            <option value="General">General</option>
            <option value="School Facilities">School Facilities</option>
            <option value="Teachers">Teachers</option>
            <option value="Cafeteria">Cafeteria</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-outline btn-sm" onclick="closeEditModal()">Cancel</button>
          <button type="submit" class="btn btn-primary btn-sm">Save</button>
        </div>
      </form>
    </div>
  </div>

  <script>
    document.getElementById('themeToggle').addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      document.documentElement.dataset.theme = dark ? 'light' : 'dark';
      localStorage.setItem('theme', dark ? 'light' : 'dark');
    });
    if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';

    function togglePost(id) {
      fetch('/toggle/' + id + '?key=${ADMIN_KEY}', { method: 'POST' }).then(() => location.reload());
    }
    function deletePost(id) {
      if (!confirm('Delete this post entirely?')) return;
      fetch('/delete/' + id + '?key=${ADMIN_KEY}', { method: 'POST' }).then(() => location.reload());
    }
    function openEditModal(id) {
      const row = document.getElementById('post-data-' + id);
      const opinion = row?.dataset.opinion || '';
      const category = row?.dataset.category || 'General';
      document.getElementById('editId').value = id;
      document.getElementById('editOpinion').value = decodeEntities(opinion);
      document.getElementById('editCategory').value = category;
      document.getElementById('editModal').style.display = 'flex';
      document.getElementById('editForm').action = '/edit/' + id + '?key=${ADMIN_KEY}';
    }
    function closeEditModal() {
      document.getElementById('editModal').style.display = 'none';
    }
    function decodeEntities(str) {
      const ta = document.createElement('textarea');
      ta.innerHTML = str;
      return ta.value;
    }
    function applyFilters() {
      const cat = document.getElementById('categoryFilter').value;
      const q = document.getElementById('searchFilter').value;
      const url = new URL(window.location);
      if (cat) url.searchParams.set('category', cat); else url.searchParams.delete('category');
      if (q) url.searchParams.set('q', q); else url.searchParams.delete('q');
      window.location.href = url.toString();
    }
    window.onclick = (e) => { if (e.target === document.getElementById('editModal')) closeEditModal(); };
  </script>
</body></html>
  `);
});

app.listen(PORT, () => {
  console.log(`Host running at http://localhost:${PORT}`);
<<<<<<< HEAD
  console.log(`View Comments:  http://localhost:${PORT}/`);
  console.log(`Add Comment:    http://localhost:${PORT}/submit`);
  console.log(`Admin panel:    http://localhost:${PORT}/admin?key=${ADMIN_KEY}`);
=======
  console.log(`Students:      http://localhost:${PORT}`);
  console.log(`Admin panel:   http://localhost:${PORT}/admin?key=${ADMIN_KEY}`);
>>>>>>> d877412273aa6c3015a43e0835b7abb5a7e66200
});
