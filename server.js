const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'submissions.json');
const ADMIN_KEY = 'pakistanbombaclat2026'; // <-- CHANGE THIS to your own secret key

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
function sanitizeTags(input) {
  return input
    .split(/[,;，]+/)
    .map(t => t.trim().replace(/^#/, ''))
    .filter(t => t.length > 0)
    .slice(0, 5);
}

// ---------- Vote tracking (memory only, no IP storage) ----------
const voteMap = new Map(); // postId -> { up: count, down: count }

function getVoteMapForPost(postId) {
  if (!voteMap.has(postId)) voteMap.set(postId, { up: 0, down: 0 });
  return voteMap.get(postId);
}

// ---------- Shared CSS ----------
const css = `
* { box-sizing: border-box; margin: 0; padding: 0; }

:root {
  --bg: #ffffff;
  --surface: #f7f7f7;
  --card: #ffffff;
  --text: #000000;
  --muted: #666666;
  --border: #cccccc;
  --primary: #000000;
  --accent: #cccccc;
  --upvote: #dc2626;
  --downvote: #b91c1c;
  --success: #dc2626;
  --warning: #f59e0b;
  --radius: 12px;
  --shadow: 0 2px 8px rgba(0,0,0,0.08);
  --shadow-hover: 0 4px 16px rgba(0,0,0,0.12);
  --font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
}

[data-theme="dark"] {
  --bg: #000000;
  --surface: #111111;
  --card: #0a0a0a;
  --text: #ffffff;
  --muted: #888888;
  --border: #333333;
  --primary: #ffffff;
  --accent: #444444;
}

html {
  scroll-behavior: smooth;
}

body {
  font-family: var(--font);
  background: var(--bg);
  color: var(--text);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}

.container {
  max-width: 720px;
  margin: 0 auto;
  padding: 40px 20px;
}

/* ---------- Header ---------- */
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 32px;
  flex-wrap: wrap;
  gap: 12px;
  border-bottom: 1px solid var(--border);
  padding-bottom: 20px;
}

.logo {
  font-size: 28px;
  font-weight: 900;
  letter-spacing: -0.03em;
  color: var(--primary);
  text-decoration: none;
}

.logo span {
  color: var(--muted);
}

.tagline {
  color: var(--muted);
  font-size: 14px;
  margin-bottom: 8px;
}

.nav-links {
  display: flex;
  gap: 10px;
}

/* ---------- Buttons ---------- */
.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 18px;
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
  color: var(--text);
  background: var(--card);
  transition: all 0.15s ease;
}

.btn:hover {
  border-color: var(--primary);
  background: var(--primary);
  color: #fff;
  transform: translateY(-1px);
  box-shadow: var(--shadow-hover);
}

.btn-outline {
  background: var(--card);
  color: var(--primary);
}

.btn-outline:hover {
  background: var(--primary);
  color: #fff;
}

.btn-sm {
  padding: 6px 12px;
  font-size: 12px;
}

.btn-danger {
  background: var(--downvote);
  color: #fff;
  border-color: var(--downvote);
}

.btn-danger:hover {
  background: #7f1d1d;
}

.btn-success {
  background: var(--upvote);
  color: #fff;
  border-color: var(--upvote);
}

.btn-success:hover {
  background: #b91c1c;
}

.btn-ghost {
  background: transparent;
  border-color: transparent;
  color: var(--muted);
}

.btn-ghost:hover {
  background: rgba(0,0,0,0.05);
  color: var(--text);
}

[data-theme="dark"] .btn-ghost:hover {
  background: rgba(255,255,255,0.05);
}

.theme-toggle {
  background: var(--card);
  border: 1px solid var(--border);
  color: var(--text);
  padding: 8px 14px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 8px;
}

/* ---------- Filters ---------- */
.filters {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 32px;
  background: var(--surface);
  padding: 18px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  box-shadow: var(--shadow);
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-group label {
  font-size: 11px;
  font-weight: 800;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

select, input[type="text"] {
  padding: 9px 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 13px;
  background: var(--bg);
  color: var(--text);
}

select:focus, input[type="text"]:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(0,0,0,0.1);
}

/* ---------- Submission Form ---------- */
form.card {
  background: var(--card);
  padding: 28px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  box-shadow: var(--shadow);
  margin-bottom: 40px;
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

@media (min-width: 640px) {
  form.card {
    grid-template-columns: 1fr 1fr;
  }
}

form.card > div:nth-child(3),
form.card > div:nth-child(4) {
  grid-column: 1 / -1;
}

label {
  font-size: 12px;
  font-weight: 800;
  color: var(--muted);
  margin-bottom: 6px;
  display: block;
  letter-spacing: 0.08em;
}

input, textarea, select {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 14px;
  background: var(--bg);
  color: var(--text);
}

input:focus, textarea:focus, select:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(0,0,0,0.1);
}

textarea {
  resize: vertical;
  min-height: 120px;
}

/* ---------- Posts ---------- */
.section-title {
  font-size: 20px;
  font-weight: 900;
  margin-bottom: 20px;
  color: var(--text);
  letter-spacing: -0.01em;
  text-transform: uppercase;
  font-size: 16px;
}

.posts-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.post {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 22px;
  box-shadow: var(--shadow);
  position: relative;
  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
}

.post:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-hover);
  border-color: var(--accent);
}

.post.pinned {
  border-left: 4px solid var(--warning);
  background: linear-gradient(135deg, #fdfdfd 0%, #f0f0f0 100%);
}

[data-theme="dark"] .post.pinned {
  background: linear-gradient(135deg, #141414 0%, #0a0a0a 100%);
}

.post.pending {
  border-left: 4px solid var(--warning);
}

.post.approved {
  border-left: 4px solid var(--upvote);
}

.post.hidden {
  opacity: 0.65;
  border-left: 4px solid #999999;
}

.post-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.post-category {
  font-size: 10px;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  padding: 3px 8px;
  border-radius: 8px;
  background: rgba(0,0,0,0.05);
  color: var(--muted);
  border: 1px solid var(--border);
}

[data-theme="dark"] .post-category {
  background: rgba(255,255,255,0.05);
  color: #888888;
}

.post-category.urgent { background: #fef3c7; color: #92400e; border-color: #fcd34d; }
.post-category.teachers { background: #dbeafe; color: #1e3a8a; border-color: #93c5fd; }
.post-category.facilities { background: #dcfce7; color: #166534; border-color: #86efac; }
.post-category.cafeteria { background: #ffe4e6; color: #9f1239; border-color: #fda4af; }

.pin-badge {
  font-size: 10px;
  font-weight: 900;
  background: var(--warning);
  color: #000;
  padding: 3px 8px;
  border-radius: 8px;
  margin-left: 8px;
  letter-spacing: 0.08em;
}

[data-theme="dark"] .pin-badge {
  color: #000;
}

.post-time {
  font-size: 11px;
  color: var(--muted);
  margin-left: auto;
}

.post-text {
  font-size: 16px;
  color: var(--text);
  margin-bottom: 16px;
  white-space: pre-wrap;
  line-height: 1.7;
}

.post-tags {
  margin-bottom: 18px;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.tag {
  font-size: 10px;
  padding: 3px 8px;
  border-radius: 8px;
  background: #f1f1f1;
  color: var(--muted);
  border: 1px solid var(--border);
}

[data-theme="dark"] .tag {
  background: #1a1a1a;
  color: #888888;
}

.post-meta {
  display: flex;
  gap: 10px;
  align-items: center;
  font-size: 12px;
  color: var(--muted);
  border-top: 1px solid var(--border);
  padding-top: 14px;
  flex-wrap: wrap;
}

/* ---------- Voting (Black White Red) ---------- */
.vote-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.vote-btn {
  background: none;
  border: 2px solid var(--border);
  color: var(--muted);
  width: 36px;
  height: 36px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
  font-weight: 900;
}

.vote-btn:hover {
  border-color: var(--primary);
  color: var(--primary);
  background: rgba(0,0,0,0.05);
}

[data-theme="dark"] .vote-btn:hover {
  background: rgba(255,255,255,0.05);
}

/* Upvote active = bright red */
.vote-btn.up-active {
  background: var(--upvote);
  color: #fff;
  border-color: var(--upvote);
}

.vote-btn.up-active:hover {
  background: #b91c1c;
}

/* Downvote active = dark red */
.vote-btn.down-active {
  background: var(--downvote);
  color: #fff;
  border-color: var(--downvote);
}

.vote-btn.down-active:hover {
  background: #7f1d1d;
}

.vote-count {
  font-weight: 900;
  min-width: 26px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
  font-size: 14px;
}

.admin-actions {
  display: flex;
  gap: 6px;
  margin-left: auto;
}

/* ---------- Replies (Nested) ---------- */
.replies {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
}

.reply {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px 16px;
  margin-top: 10px;
  font-size: 14px;
  position: relative;
}

[data-theme="dark"] .reply {
  background: #0d0d0d;
  border-color: #333333;
}

.reply.nested {
  margin-left: 24px;
  border-left: 3px solid var(--border);
}

.reply-header {
  font-size: 11px;
  color: var(--muted);
  margin-bottom: 6px;
  display: flex;
  justify-content: space-between;
}

.reply-text {
  color: var(--text);
  white-space: pre-wrap;
}

.empty-state {
  text-align: center;
  padding: 80px 24px;
  color: var(--muted);
}

.empty-state p {
  font-size: 18px;
  font-weight: 700;
  margin-bottom: 8px;
  color: var(--text);
}

/* ---------- Admin ---------- */
.admin-container {
  max-width: 1100px;
}

.admin-table-wrap {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  box-shadow: var(--shadow);
  margin-top: 24px;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

th, td {
  padding: 14px 16px;
  text-align: left;
  border-bottom: 1px solid var(--border);
}

th {
  background: var(--surface);
  font-weight: 900;
  color: var(--muted);
  text-transform: uppercase;
  font-size: 10px;
  letter-spacing: 0.12em;
}

[data-theme="dark"] th {
  background: #111111;
  color: #888888;
}

tbody tr:last-child td {
  border-bottom: none;
}

tbody tr:hover {
  background: var(--surface);
}

[data-theme="dark"] tbody tr:hover {
  background: #0d0d0d;
}

td.opinion {
  max-width: 320px;
  white-space: pre-wrap;
}

td.replies {
  max-width: 260px;
  white-space: pre-wrap;
}

.badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 20px;
  font-size: 10px;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.badge-approved { background: #dcfce7; color: #166534; }
.badge-pending { background: #fef3c7; color: #92400e; }
.badge-hidden { background: #fee2e2; color: #991b1b; }
.badge-deleted { background: #e2e8f0; color: #666666; text-decoration: line-through; }
.badge-pinned { background: var(--warning); color: #000; }

[data-theme="dark"] .badge-pinned {
  color: #000;
}

.meta-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  flex-wrap: wrap;
  gap: 16px;
}

.stat-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 18px 20px;
  min-width: 130px;
  text-align: center;
  box-shadow: var(--shadow);
}

.stat-card .value {
  font-size: 26px;
  font-weight: 900;
  color: var(--text);
  display: block;
  line-height: 1;
}

.stat-card .label {
  font-size: 11px;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-top: 4px;
}

/* ---------- Login ---------- */
.login-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 70vh;
  background: var(--bg);
}

.login-card {
  background: var(--card);
  padding: 40px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  width: 100%;
  max-width: 380px;
  box-shadow: var(--shadow);
}

.login-card h2 {
  margin-bottom: 12px;
  font-size: 22px;
  color: var(--text);
  font-weight: 900;
  letter-spacing: -0.02em;
}

.login-card p.warn {
  color: var(--danger);
  font-size: 13px;
  margin-bottom: 24px;
}

.login-card input {
  width: 100%;
  margin-bottom: 16px;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 14px;
  background: var(--bg);
  color: var(--text);
}

.login-card button {
  width: 100%;
  padding: 12px;
  background: var(--primary);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-weight: 900;
  font-size: 15px;
  cursor: pointer;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.login-card button:hover {
  opacity: 0.9;
}

.back-link {
  display: inline-block;
  margin-top: 16px;
  font-size: 13px;
  color: var(--primary);
  text-decoration: none;
  font-weight: 700;
}

.back-link:hover {
  text-decoration: underline;
}

/* ---------- Modal ---------- */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
  padding: 24px;
}

.modal {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 28px;
  width: 100%;
  max-width: 520px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: var(--shadow-hover);
}

.modal h3 {
  margin-bottom: 16px;
  font-size: 18px;
  color: var(--text);
  font-weight: 900;
  letter-spacing: -0.01em;
}

.modal .form-group {
  margin-bottom: 16px;
}

.modal label {
  display: block;
  font-size: 12px;
  font-weight: 900;
  color: var(--muted);
  margin-bottom: 6px;
  letter-spacing: 0.08em;
}

.modal textarea, .modal input[type="text"] {
  width: 100%;
  min-height: 110px;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 14px;
  background: var(--bg);
  color: var(--text);
}

.modal-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 20px;
}

.close-modal {
  position: absolute;
  top: 14px;
  right: 18px;
  font-size: 24px;
  color: var(--muted);
  cursor: pointer;
  text-decoration: none;
}

.toast {
  position: fixed;
  bottom: 24px;
  right: 24px;
  padding: 12px 20px;
  border-radius: 10px;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  box-shadow: var(--shadow);
  z-index: 100;
  display: none;
}

.toast.success { background: var(--upvote); }
.toast.error { background: var(--downvote); }
`;

// ---------- Render Nested Reply ----------
function renderReply(r, depth = 0) {
  const nestedClass = depth > 0 ? 'nested' : '';
  return `
  <div class="reply ${nestedClass}" style="--depth: ${depth};">
    <div class="reply-header">
      <span>Anonymous</span>
      <span>${escapeHtml(r.time)}</span>
    </div>
    <div class="reply-text">${escapeHtml(r.opinion)}</div>
    ${(r.replies || []).filter(child => !child.deleted).map(child => renderReply(child, depth + 1)).join('')}
  </div>
  `;
}

// ---------- Render Post Card ----------
function renderPostCard(s, isAdmin = false) {
  const categoryClass = (s.category || 'General').toLowerCase().replace(' ', '-');
  const statusBadge = s.approved === false ? '<span class="badge badge-pending">Pending</span>' : (s.deleted ? '<span class="badge badge-deleted">Deleted</span>' : '<span class="badge badge-approved">Approved</span>');
  const pinBadge = s.pinned ? '<span class="pin-badge">Pinned</span>' : '';
  const adminHtml = isAdmin
    ? `<div class="admin-actions">
         <button class="btn btn-sm btn-success" onclick="togglePost(${s.id})">${s.approved === true ? 'Hide' : 'Approve'}</button>
         <button class="btn btn-sm ${s.pinned ? 'btn-danger' : 'btn-warning'}" onclick="togglePin(${s.id})">${s.pinned ? 'Unpin' : 'Pin'}</button>
         <button class="btn btn-sm btn-danger" onclick="deletePost(${s.id})">Delete</button>
         <button class="btn btn-sm btn-ghost" onclick="openEditModal(${s.id})">Edit</button>
       </div>`
    : '';

  const votesHtml = `
    <div class="vote-group" id="vote-group-${s.id}">
      <button class="vote-btn" id="up-${s.id}" onclick="votePost(${s.id}, 'up')">&#9650;</button>
      <span class="vote-count" id="vote-count-${s.id}">${s.votes || 0}</span>
      <button class="vote-btn" id="down-${s.id}" onclick="votePost(${s.id}, 'down')">&#9660;</button>
    </div>
  `;

  const repliesHtml = (s.replies || []).filter(r => !r.deleted).map(r => renderReply(r)).join('');

  const replyFormHtml = isAdmin
    ? `
      <div class="replies">
        <form action="/reply/${s.id}?key=${ADMIN_KEY}" method="POST" style="margin-top:12px; display:flex; gap:8px;">
          <input type="text" name="reply" placeholder="Write a reply..." required style="flex:1; padding:10px 12px; border:1px solid var(--border); border-radius:10px;">
          <button type="submit" class="btn btn-primary btn-sm">Reply</button>
        </form>
      </div>
    `
    : `
      <div class="replies">
        ${repliesHtml}
        <form action="/posts/${s.id}/reply" method="POST" style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap;">
          <input type="text" name="reply" placeholder="Write a reply..." required style="flex:1; padding:10px 12px; border:1px solid var(--border); border-radius:10px; min-width:150px;">
          <button type="submit" class="btn btn-primary btn-sm">Reply</button>
        </form>
      </div>
    `;

  return `
  <div class="post ${s.pinned ? 'pinned' : ''} ${s.approved === false ? 'pending' : ''} ${s.deleted ? 'hidden' : ''}" id="post-${s.id}">
    <div class="post-header">
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="post-anonymous" style="font-weight:900;color:var(--muted);font-size:12px;">&#128102; Anonymous</span>
        <span class="post-category ${categoryClass}">${escapeHtml(s.category || 'General')}</span>
        ${pinBadge}
        ${statusBadge}
      </div>
      <span class="post-time">${escapeHtml(s.time)}</span>
    </div>
    <div class="post-text">${escapeHtml(s.opinion)}</div>
    ${s.tags && s.tags.length ? `<div class="post-tags">${s.tags.map(t => `<span class="tag">#${escapeHtml(t)}</span>`).join('')}</div>` : ''}
    <div class="post-meta">
      ${votesHtml}
      <span>Replies: ${(s.replies || []).filter(r => !r.deleted).length}</span>
      ${adminHtml}
    </div>
    ${replyFormHtml}
  </div>
  `;
}

// ---------- Helpers ----------
function sortByVotesThenTime(a, b) {
  return (b.votes || 0) - (a.votes || 0) || new Date(b.time) - new Date(a.time);
}

// ---------- PAGE 1: View Comments ----------
app.get('/', (req, res) => {
  let subs = readSubmissions().filter(s => !s.deleted && s.approved === true);
  const category = req.query.category || '';
  const tag = req.query.tag || '';
  const q = (req.query.q || '').toLowerCase();

  if (category) subs = subs.filter(s => s.category === category);
  if (tag) subs = subs.filter(s => (s.tags || []).includes(tag));
  if (q) subs = subs.filter(s => s.opinion.toLowerCase().includes(q));

  const pinned = subs.filter(s => s.pinned === true);
  const unpinned = subs.filter(s => s.pinned !== true).sort(sortByVotesThenTime);
  subs = [...pinned, ...unpinned];

  const allCategories = [...new Set(readSubmissions().map(s => s.category).filter(Boolean))];
  const allTags = [...new Set(readSubmissions().flatMap(s => s.tags || []))];

  const categoryOptions = allCategories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  const tagOptions = allTags.map(t => `<option value="${escapeHtml(t)}">#${escapeHtml(t)}</option>`).join('');

  const postsHtml = subs.length
    ? subs.map(s => renderPostCard(s, false)).join('')
    : '<div class="empty-state"><p>No secrets yet.</p><p style="font-size:14px;font-weight:400;">Be the first to share.</p></div>';

  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>校草討伐區</title>
  <style>${css}</style>
</head>
<body>
  <div class="container">
    <header>
      <div style="display:flex;align-items:center;gap:12px;">
        <a class="logo" href="/">校草討伐區</a>
        <button class="theme-toggle" id="themeToggle">🌓 Dark</button>
      </div>
      <div class="nav-links">
        <a href="/submit" class="btn btn-primary">✨ Share a Secret</a>
      </div>
    </header>
    <p class="tagline">Share your secrets anonymously.</p>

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
        <input type="text" id="searchFilter" placeholder="Search secrets...">
      </div>
      <button class="btn btn-primary btn-sm" onclick="applyFilters()">Filter</button>
    </div>

    <h2 class="section-title">所有秘密</h2>
    <div class="posts-list" id="postsList">${postsHtml}</div>
  </div>

  <script>
    document.getElementById('themeToggle').addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      document.documentElement.dataset.theme = dark ? 'light' : 'dark';
      localStorage.setItem('theme', dark ? 'light' : 'dark');
    });
    if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';

    function getUserVote(postId) {
      return localStorage.getItem('vote-' + postId) || null;
    }
    function setUserVote(postId, type) {
      if (type === null) localStorage.removeItem('vote-' + postId);
      else localStorage.setItem('vote-' + postId, type);
    }
    function updateVoteUI(postId, newCount, userVote) {
      const countEl = document.getElementById('vote-count-' + postId);
      const upBtn = document.getElementById('up-' + postId);
      const downBtn = document.getElementById('down-' + postId);
      if (countEl) countEl.textContent = newCount;
      [upBtn, downBtn].forEach(btn => { if (!btn) return; btn.classList.remove('up-active', 'down-active'); });
      if (userVote === 'up' && upBtn) upBtn.classList.add('up-active');
      if (userVote === 'down' && downBtn) downBtn.classList.add('down-active');
    }
    async function votePost(postId, type) {
      const currentVote = getUserVote(postId);
      let nextVote = null;
      if (currentVote === null) nextVote = type;
      else if (currentVote === type) nextVote = null;
      else nextVote = type;
      setUserVote(postId, nextVote);

      try {
        const res = await fetch('/vote/' + postId + '/' + type, { method: 'POST' });
        if (!res.ok) { setUserVote(postId, currentVote); return; }
        const data = await res.json().catch(() => ({}));
        updateVoteUI(postId, data.votes ?? 0, nextVote);
      } catch (e) { setUserVote(postId, currentVote); }
    }

    document.querySelectorAll('[id^="vote-count-"]').forEach(el => {
      const postId = el.id.replace('vote-count-', '');
      const saved = getUserVote(postId);
      updateVoteUI(postId, el.textContent, saved);
    });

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

// ---------- PAGE 2: Add Comment ----------
app.get('/submit', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Add Secret</title>
  <style>${css}</style>
</head>
<body>
  <div class="container" style="max-width:600px;">
    <header>
      <div style="display:flex;align-items:center;gap:12px;">
        <a class="logo" href="/">校草討伐區</a>
        <button class="theme-toggle" id="themeToggle">🌓 Dark</button>
      </div>
      <a href="/" class="btn btn-outline">← Back</a>
    </header>
    <p class="tagline">Post your secret anonymously.</p>

    <form class="card" id="submitForm" action="/submit" method="POST">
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
        <textarea name="opinion" rows="4" required placeholder="Share your secret..."></textarea>
      </div>
      <div style="grid-column: 1 / -1;">
        <label>Tags (comma-separated)</label>
        <input type="text" name="tags" placeholder="urgent, suggestion, complaint">
      </div>
      <button class="btn btn-primary" type="submit">Post Secret</button>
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
app.post('/submit', (req, res) => {
  const subs = readSubmissions();
  const tags = sanitizeTags(req.body.tags || '');
  const newSub = {
    id: nextId(subs),
    anonymous: true,
    opinion: (req.body.opinion || '').trim(),
    category: req.body.category || 'General',
    tags: tags,
    time: new Date().toLocaleString(),
    approved: false,
    deleted: false,
    pinned: false,
    votes: 0,
    replies: []
  };
  subs.push(newSub);
  writeSubmissions(subs);

  res.send(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Secret Submitted</title>
<style>${css}</style></head>
<body><div class="container" style="max-width:420px;"><div class="card" style="text-align:center;">
<div style="font-size:28px;margin-bottom:14px;">✨</div>
<h2 style="margin-bottom:8px;">Submitted!</h2><p style="color:var(--muted);font-size:14px;">Thanks! Your secret is pending approval.</p>
<a href="/" class="btn btn-primary" style="margin-top:16px;">返回首頁</a></div></div></body></html>
  `);
});

// ---------- Vote ----------
app.post('/vote/:id/:type', (req, res) => {
  const id = parseInt(req.params.id);
  const type = req.params.type;
  const subs = readSubmissions();
  const sub = subs.find(s => s.id === id);
  if (!sub) return res.status(404).send('Not found');

  const vm = getVoteMapForPost(id);
  if (type === 'up') vm.up += 1;
  else vm.down += 1;
  sub.votes = (sub.votes || 0) + (type === 'up' ? 1 : -1);
  writeSubmissions(subs);
  res.json({ votes: sub.votes });
});

// ---------- Student Reply ----------
app.post('/posts/:id/reply', (req, res) => {
  const id = parseInt(req.params.id);
  const subs = readSubmissions();
  const sub = subs.find(s => s.id === id);
  if (!sub) return res.status(404).send('Not found');
  const replyText = (req.body.reply || '').trim();
  if (!replyText) return res.redirect('/');
  if (!sub.replies) sub.replies = [];
  sub.replies.push({
    id: Date.now(),
    name: 'Anonymous',
    anonymous: true,
    opinion: replyText,
    time: new Date().toLocaleString(),
    approved: true,
    deleted: false,
    replies: []
  });
  writeSubmissions(subs);
  res.redirect('/');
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

// ---------- Toggle Pin ----------
app.post('/pin/:id', (req, res) => {
  if (req.query.key !== ADMIN_KEY) return res.status(403).send('Invalid admin key');
  const id = parseInt(req.params.id);
  const subs = readSubmissions();
  const sub = subs.find(s => s.id === id);
  if (sub) sub.pinned = sub.pinned !== true;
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

// ---------- Admin Reply ----------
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
    deleted: false,
    replies: []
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

// ---------- Admin Panel ----------
app.get('/admin', (req, res) => {
  if (req.query.key !== ADMIN_KEY) {
    return res.send(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>校草討伐區 Admin</title>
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
      <div style="margin-top:24px;"><a class="back-link" href="/">Back to secrets</a></div>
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
  if (q) list = list.filter(s => s.opinion.toLowerCase().includes(q));
  list.sort((a, b) => new Date(b.time) - new Date(a.time));

  const allCategories = [...new Set(subs.map(s => s.category).filter(Boolean))];
  const categoryOptions = allCategories.map(c => `<option value="${escapeHtml(c)}" ${category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');

  const rows = list.map(s => {
    const isApproved = s.approved === true;
    const statusBadge = isApproved ? '<span class="badge badge-approved">Approved</span>' : '<span class="badge badge-pending">Pending</span>';
    const delBadge = s.deleted ? '<span class="badge badge-deleted">Deleted</span>' : '';
    const pinBadge = s.pinned ? '<span class="badge badge-pinned">Pinned</span>' : '';
    const votes = s.votes || 0;
    const repliesHtml = (s.replies || []).filter(r => !r.deleted).map(r => `<div style="font-size:12px;color:var(--muted);margin-top:4px;"><strong>Anonymous:</strong> ${escapeHtml(r.opinion)}</div>`).join('');

    return `
    <tr id="post-data-${s.id}" data-opinion="${escapeHtml(s.opinion).replace(/"/g, '&quot;')}" data-category="${escapeHtml(s.category || 'General')}">
      <td>#${s.id}</td>
      <td><strong style="color:var(--muted)">Anonymous</strong></td>
      <td class="opinion">${escapeHtml(s.opinion)}</td>
      <td class="replies">${repliesHtml || '<em style="color:var(--muted)">No replies</em>'}</td>
      <td>${escapeHtml(s.category || 'General')}</td>
      <td>${escapeHtml(s.time)}</td>
      <td>${statusBadge}${pinBadge}${delBadge}</td>
      <td>
        <div class="admin-actions">
          <button class="btn btn-sm ${isApproved ? 'btn-danger' : 'btn-success'}" onclick="togglePost(${s.id})">${isApproved ? 'Hide' : 'Approve'}</button>
          <button class="btn btn-sm ${s.pinned ? 'btn-danger' : 'btn-warning'}" onclick="togglePin(${s.id})">${s.pinned ? 'Unpin' : 'Pin'}</button>
          <button class="btn btn-sm btn-danger" onclick="deletePost(${s.id})">Delete</button>
          <button class="btn btn-sm btn-ghost" onclick="openEditModal(${s.id})">Edit</button>
        </div>
      </td>
    </tr>
    `;
  }).join('') || '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:40px;">No secrets yet.</td></tr>';

  res.send(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>校草討伐區 Admin</title>
<style>${css}</style></head>
<body>
  <div class="admin-container container">
    <header>
      <div style="display:flex;align-items:center;gap:12px;">
        <div class="logo">校草討伐區</div>
        <button class="theme-toggle" id="themeToggle">🌓 Dark</button>
      </div>
      <a class="btn btn-outline" href="/">View 校草討伐區</a>
    </header>

    <div class="meta-row">
      <div class="stat-card"><span class="value">${total}</span><span class="label">Total</span></div>
      <div class="stat-card"><span class="value" style="color:var(--success)">${approvedCount}</span><span class="label">Approved</span></div>
      <div class="stat-card"><span class="value" style="color:var(--warning)">${pendingCount}</span><span class="label">Pending</span></div>
      <div class="stat-card"><span class="value" style="color:var(--downvote)">${deletedCount}</span><span class="label">Deleted</span></div>
    </div>

    <div class="filters" style="margin-bottom:24px;">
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
            <th style="width:130px;">Name</th>
            <th>Secret</th>
            <th style="width:260px;">Replies</th>
            <th style="width:130px;">Category</th>
            <th style="width:160px;">Time</th>
            <th style="width:140px;">Status</th>
            <th style="width:190px;">Action</th>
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
      <h3>Edit Secret</h3>
      <form id="editForm" action="" method="POST">
        <input type="hidden" name="id" id="editId">
        <div class="form-group">
          <label>Secret text</label>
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
    function togglePin(id) {
      fetch('/pin/' + id + '?key=${ADMIN_KEY}', { method: 'POST' }).then(() => location.reload());
    }
    function deletePost(id) {
      if (!confirm('Delete this secret entirely?')) return;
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
  console.log(`View 校草討伐區:  http://localhost:${PORT}/`);
  console.log(`Add Secret:    http://localhost:${PORT}/submit`);
  console.log(`Admin panel:   http://localhost:${PORT}/admin?key=${ADMIN_KEY}`);
});
