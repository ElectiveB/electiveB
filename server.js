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
  --surface: #f5f5f5;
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
  --radius: 16px;
  --shadow: 0 2px 8px rgba(0,0,0,0.08);
  --shadow-hover: 0 4px 16px rgba(0,0,0,0.12);
  --font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --sidebar-width: 260px;
  --sidebar-min-width: 72px;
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
  overflow-x: hidden;
}

/* ---------- Left Sidebar (auto expand on hover) ---------- */
.sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: var(--sidebar-min-width);
  background: var(--surface);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  z-index: 50;
  transition: width 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  overflow-x: hidden;
}

.sidebar:hover {
  width: var(--sidebar-width);
  overflow-y: auto;
}

.sidebar-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
  height: 56px;
  border-bottom: 1px solid var(--border);
}

.sidebar-header .logo {
  font-size: 18px;
  font-weight: 900;
  letter-spacing: -0.02em;
  color: var(--primary);
  text-decoration: none;
  white-space: nowrap;
  opacity: 1;
  transition: opacity 0.2s ease;
}

.sidebar:hover .sidebar-header .logo {
  opacity: 1;
}

/* Hide labels when sidebar is NOT hovered */
.sidebar:not(:hover) .sidebar-item .label {
  display: none;
}

.sidebar:not(:hover) .sidebar-item {
  justify-content: center;
  padding: 12px;
}

.sidebar-nav {
  flex: 1;
  padding: 12px 8px;
  overflow-y: auto;
}

.sidebar-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  color: var(--muted);
  text-decoration: none;
  font-size: 14px;
  font-weight: 700;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.sidebar-item:hover {
  background: rgba(0,0,0,0.04);
  color: var(--primary);
}

[data-theme="dark"] .sidebar-item:hover {
  background: rgba(255,255,255,0.05);
}

.sidebar-item.active {
  background: var(--primary);
  color: #fff;
  box-shadow: var(--shadow);
}

.sidebar-item .icon {
  font-size: 20px;
  width: 24px;
  text-align: center;
  flex-shrink: 0;
}

.sidebar-item .label {
  font-size: 13px;
  letter-spacing: 0.02em;
}

.sidebar-footer {
  padding: 12px 8px;
  border-top: 1px solid var(--border);
}

.sidebar-toggle {
  width: 100%;
  padding: 12px;
  border: none;
  background: transparent;
  color: var(--muted);
  font-size: 16px;
  cursor: pointer;
  border-radius: 10px;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
}

.sidebar-toggle:hover {
  background: rgba(0,0,0,0.04);
}

[data-theme="dark"] .sidebar-toggle:hover {
  background: rgba(255,255,255,0.05);
}

/* ---------- Main Content ---------- */
.main-content {
  margin-left: var(--sidebar-min-width);
  transition: margin-left 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  min-height: 100vh;
  padding-bottom: 40px;
}

.sidebar:hover ~ .main-content {
  margin-left: var(--sidebar-width);
}

.container {
  max-width: 720px;
  margin: 0 auto;
  padding: 32px 20px;
}

/* ---------- Header ---------- */
.content-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding: 16px 0;
  border-bottom: 1px solid var(--border);
}

.logo {
  font-size: 24px;
  font-weight: 900;
  letter-spacing: -0.03em;
  color: var(--primary);
  text-decoration: none;
}

.tagline {
  color: var(--muted);
  font-size: 13px;
}

/* ---------- Filters ---------- */
.filters {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 24px;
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

/* ---------- Submission Form (Bottom Sheet) ---------- */
.compose-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.4);
  display: none;
  align-items: flex-end;
  justify-content: center;
  z-index: 200;
  padding-bottom: 0;
}

.compose-overlay.open {
  display: flex;
}

.compose-sheet {
  background: var(--card);
  border-top-left-radius: 20px;
  border-top-right-radius: 20px;
  width: 100%;
  max-width: 500px;
  padding: 24px;
  box-shadow: 0 -10px 30px rgba(0,0,0,0.15);
  border: 1px solid var(--border);
}

.compose-handle {
  width: 32px;
  height: 4px;
  background: var(--accent);
  border-radius: 2px;
  margin: 0 auto 16px auto;
}

.compose-sheet h2 {
  font-size: 18px;
  font-weight: 900;
  margin-bottom: 6px;
  color: var(--text);
  letter-spacing: -0.01em;
}

.compose-tagline {
  color: var(--muted);
  font-size: 13px;
  margin-bottom: 20px;
}

.compose-sheet form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.compose-sheet label {
  font-size: 12px;
  font-weight: 800;
  color: var(--muted);
  margin-bottom: 6px;
  display: block;
  letter-spacing: 0.08em;
}

.compose-sheet input, .compose-sheet textarea, .compose-sheet select {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 14px;
  background: var(--bg);
  color: var(--text);
}

.compose-sheet input:focus, .compose-sheet textarea:focus, .compose-sheet select:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(0,0,0,0.1);
}

.compose-sheet textarea {
  resize: vertical;
  min-height: 120px;
}

.compose-actions {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
}

.compose-cancel {
  background: transparent;
  border: none;
  color: var(--muted);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

.compose-cancel:hover {
  color: var(--text);
}

/* ---------- Posts ---------- */
.section-title {
  font-size: 18px;
  font-weight: 900;
  margin-bottom: 20px;
  color: var(--text);
  letter-spacing: -0.01em;
  text-transform: uppercase;
  font-size: 15px;
}

.posts-list {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.post {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 24px;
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
  margin-bottom: 12px;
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
  font-size: 17px;
  color: var(--text);
  margin-bottom: 18px;
  white-space: pre-wrap;
  line-height: 1.8;
}

.post-tags {
  margin-bottom: 20px;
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
  padding-top: 16px;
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

.vote-btn.up-active {
  background: var(--upvote);
  color: #fff;
  border-color: var(--upvote);
}

.vote-btn.up-active:hover {
  background: #b91c1c;
}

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
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
}

.reply {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px 18px;
  margin-top: 12px;
  font-size: 14px;
  position: relative;
}

[data-theme="dark"] .reply {
  background: #0d0d0d;
  border-color: #333333;
}

.reply.nested {
  margin-left: 28px;
  border-left: 3px solid var(--border);
}

.reply-header {
  font-size: 11px;
  color: var(--muted);
  margin-bottom: 8px;
  display: flex;
  justify-content: space-between;
}

.reply-text {
  color: var(--text);
  white-space: pre-wrap;
  line-height: 1.6;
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

/* ---------- Categories Tab ---------- */
.category-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
}

.category-item {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--card);
  text-decoration: none;
  color: var(--text);
  font-weight: 700;
  font-size: 14px;
  transition: all 0.15s ease;
}

.category-item:hover {
  border-color: var(--primary);
  background: rgba(0,0,0,0.03);
}

[data-theme="dark"] .category-item:hover {
  background: rgba(255,255,255,0.03);
}

.category-item.active {
  background: var(--primary);
  color: #fff;
  border-color: var(--primary);
}

/* ---------- Settings Tab ---------- */
.settings-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.settings-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 0;
  border-bottom: 1px solid var(--border);
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
}

.settings-item:last-child {
  border-bottom: none;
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
  const pinBadge = s.pinned ? '<span class="pin-badge">置頂</span>' : '';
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

// ---------- Layout Wrapper ----------
function layout(pageTitle, bodyContent, extraJs = '') {
  return `<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>${escapeHtml(pageTitle)} - 校草討伐區</title>
  <style>${css}</style>
</head>
<body>
  <!-- Sidebar -->
  <aside class="sidebar" id="sidebar">
    <div class="sidebar-header">
      <a class="logo" href="/">校草討伐區</a>
    </div>
    <nav class="sidebar-nav">
      <a class="sidebar-item ${locationPath() === '/' ? 'active' : ''}" href="/">
        <span class="icon">🏠</span><span class="label">首頁</span>
      </a>
      <a class="sidebar-item ${locationPath() === '/categories' ? 'active' : ''}" href="/categories">
        <span class="icon">📂</span><span class="label">分類</span>
      </a>
      <a class="sidebar-item ${locationPath() === '/post' ? 'active' : ''}" href="/post">
        <span class="icon">✏️</span><span class="label">發秘密</span>
      </a>
      <a class="sidebar-item ${locationPath() === '/search' ? 'active' : ''}" href="/search">
        <span class="icon">🔍</span><span class="label">搜尋</span>
      </a>
      <a class="sidebar-item ${locationPath() === '/settings' ? 'active' : ''}" href="/settings">
        <span class="icon">⚙️</span><span class="label">設定</span>
      </a>
    </nav>
    <div class="sidebar-footer">
      <button class="sidebar-toggle" id="sidebarToggle">
        <span class="icon">↔</span><span class="label">縮放</span>
      </button>
    </div>
  </aside>

  <!-- Main Content -->
  <div class="main-content" id="mainContent">
    ${bodyContent}
  </div>

  <!-- Compose Sheet (only on home/post) -->
  <div class="compose-overlay" id="composeOverlay">
    <div class="compose-sheet">
      <div class="compose-handle"></div>
      <h2>發表秘密</h2>
      <p class="compose-tagline">匿名發布</p>
      <form id="composeForm" action="/submit" method="POST">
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
        <div>
          <label>What's on your mind?</label>
          <textarea name="opinion" rows="4" required placeholder="Share your secret..."></textarea>
        </div>
        <div>
          <label>Tags (comma-separated)</label>
          <input type="text" name="tags" placeholder="urgent, suggestion, complaint">
        </div>
        <div class="compose-actions">
          <button type="button" class="compose-cancel" onclick="closeCompose()">取消</button>
          <button type="submit" class="btn btn-primary">發表</button>
        </div>
      </form>
    </div>
  </div>

  <script>
    // Theme - DEFAULT LIGHT MODE
    document.getElementById('themeToggle').addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      document.documentElement.dataset.theme = dark ? 'light' : 'dark';
      localStorage.setItem('theme', dark ? 'light' : 'dark');
    });
    if (localStorage.getItem('theme') === 'dark') {
      document.documentElement.dataset.theme = 'dark';
    }

    // Sidebar toggle button (manual expand/collapse)
    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle');
    let isMinimized = false;
    function toggleSidebar() {
      isMinimized = !isMinimized;
      if (isMinimized) {
        sidebar.style.width = 'var(--sidebar-min-width)';
        sidebarToggle.innerHTML = '<span class="icon">›</span><span class="label">展開</span>';
      } else {
        sidebar.style.width = 'var(--sidebar-width)';
        sidebarToggle.innerHTML = '<span class="icon">↔</span><span class="label">縮放</span>';
      }
    }

    // Compose sheet
    const composeOverlay = document.getElementById('composeOverlay');
    function openCompose() {
      composeOverlay.classList.add('open');
    }
    function closeCompose() {
      composeOverlay.classList.remove('open');
    }
    composeOverlay.addEventListener('click', (e) => {
      if (e.target === composeOverlay) closeCompose();
    });

    // Voting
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

    ${extraJs}
  </script>
</body>
</html>`;
}

function locationPath() {
  return '/'; // placeholder, set per-route
}

// ---------- Home Page (student submissions only) ----------
app.get('/', (req, res) => {
  const subs = readSubmissions();
  const allCategories = [...new Set(subs.map(s => s.category).filter(Boolean))];
  const allTags = [...new Set(subs.flatMap(s => s.tags || []))];

  const categoryOptions = allCategories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  const tagOptions = allTags.map(t => `<option value="${escapeHtml(t)}">#${escapeHtml(t)}</option>`).join('');

  const approvedSubs = subs.filter(s => !s.deleted && s.approved === true);
  const pinned = approvedSubs.filter(s => s.pinned === true);
  const unpinned = approvedSubs.filter(s => s.pinned !== true).sort(sortByVotesThenTime);
  const feedSubs = [...pinned, ...unpinned];

  const postsHtml = feedSubs.length
    ? feedSubs.map(s => renderPostCard(s, false)).join('')
    : '<div class="empty-state"><p>沒有秘密</p><p style="font-size:14px;font-weight:400;">第一個發表秘密的人是你。</p></div>';

  const body = `
    <div class="container">
      <div class="content-header">
        <a class="logo" href="/">校草討伐區</a>
        <button class="theme-toggle" id="themeToggle">🌓</button>
      </div>
      <p class="tagline">匿名發表你的秘密。</p>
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
  `;

  res.send(layout('校草討伐區', body));
});

// ---------- Categories Page ----------
app.get('/categories', (req, res) => {
  const subs = readSubmissions();
  const categoryItems = ['全部', '綜合', '校園設施', '師生關係', '食堂', '其他']
    .map(c => `<a href="/?category=${encodeURIComponent(c)}" class="category-item"><span class="icon">#</span>${escapeHtml(c)}</a>`).join('');

  const body = `
    <div class="container">
      <div class="content-header">
        <a class="logo" href="/">校草討伐區</a>
        <button class="theme-toggle" id="themeToggle">🌓</button>
      </div>
      <p class="tagline">選擇分類瀏覽</p>
      <div class="category-grid">${categoryItems}</div>
    </div>

    <script>
      document.getElementById('themeToggle').addEventListener('click', () => {
        const dark = document.documentElement.dataset.theme === 'dark';
        document.documentElement.dataset.theme = dark ? 'light' : 'dark';
        localStorage.setItem('theme', dark ? 'light' : 'dark');
      });
      if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
    </script>
  `;

  res.send(layout('分類', body));
});

// ---------- Post Page ----------
app.get('/post', (req, res) => {
  const body = `
    <div class="container" style="max-width:600px;">
      <div class="content-header">
        <a class="logo" href="/">校草討伐區</a>
        <button class="theme-toggle" id="themeToggle">🌓</button>
      </div>
      <p class="tagline">點擊下方發布按鈕</p>
      <div style="display:flex;justify-content:center;padding:40px 0;">
        <button class="btn btn-primary" onclick="openCompose()">✨ 發表秘密</button>
      </div>
    </div>

    <script>
      document.getElementById('themeToggle').addEventListener('click', () => {
        const dark = document.documentElement.dataset.theme === 'dark';
        document.documentElement.dataset.theme = dark ? 'light' : 'dark';
        localStorage.setItem('theme', dark ? 'light' : 'dark');
      });
      if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';

      function openCompose() {
        document.getElementById('composeOverlay').classList.add('open');
      }
      function closeCompose() {
        document.getElementById('composeOverlay').classList.remove('open');
      }
      document.getElementById('composeOverlay').addEventListener('click', (e) => {
        if (e.target === document.getElementById('composeOverlay')) closeCompose();
      });
    </script>
  `;

  res.send(layout('發秘密', body));
});

// ---------- Search Page ----------
app.get('/search', (req, res) => {
  const subs = readSubmissions();
  const allCategories = [...new Set(subs.map(s => s.category).filter(Boolean))];
  const categoryOptions = allCategories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');

  const body = `
    <div class="container">
      <div class="content-header">
        <a class="logo" href="/">校草討伐區</a>
        <button class="theme-toggle" id="themeToggle">🌓</button>
      </div>
      <p class="tagline">搜尋秘密</p>
      <div class="filters">
        <div class="filter-group" style="flex:1;">
          <label>Keyword</label>
          <input type="text" id="searchKeyword" placeholder="Search secrets...">
        </div>
        <div class="filter-group">
          <label>Category</label>
          <select id="searchCategoryFilter"><option value="">All</option>${categoryOptions}</select>
        </div>
        <button class="btn btn-primary btn-sm" onclick="applySearchFilters()">Search</button>
      </div>
      <h2 class="section-title">搜尋結果</h2>
      <div class="posts-list" id="searchPostsList"></div>
    </div>

    <script>
      document.getElementById('themeToggle').addEventListener('click', () => {
        const dark = document.documentElement.dataset.theme === 'dark';
        document.documentElement.dataset.theme = dark ? 'light' : 'dark';
        localStorage.setItem('theme', dark ? 'light' : 'dark');
      });
      if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';

      async function loadSearchResults() {
        const keyword = document.getElementById('searchKeyword')?.value || '';
        const category = document.getElementById('searchCategoryFilter')?.value || '';
        const listEl = document.getElementById('searchPostsList');
        if (!listEl) return;
        listEl.innerHTML = '<div class="empty-state"><p>搜尋中...</p></div>';

        const url = new URL(window.location.origin + '/api/search');
        if (keyword) url.searchParams.set('q', keyword);
        if (category) url.searchParams.set('category', category);

        try {
          const res = await fetch(url.toString());
          const data = await res.json();
          listEl.innerHTML = data.length
            ? data.map(s => renderPostCardSearch(s)).join('')
            : '<div class="empty-state"><p>沒有找到結果</p></div>';
        } catch (e) {
          listEl.innerHTML = '<div class="empty-state"><p>搜尋失敗</p></div>';
        }
      }

      function applySearchFilters() {
        loadSearchResults();
      }

      function renderPostCardSearch(s) {
        const categoryClass = (s.category || 'General').toLowerCase().replace(' ', '-');
        const statusBadge = s.approved === false ? '<span class="badge badge-pending">Pending</span>' : (s.deleted ? '<span class="badge badge-deleted">Deleted</span>' : '<span class="badge badge-approved">Approved</span>');
        const pinBadge = s.pinned ? '<span class="pin-badge">置頂</span>' : '';
        const votesHtml = '<div class="vote-group">' +
          '<button class="vote-btn" onclick="votePost(' + s.id + ", 'up')">&#9650;</button>' +
          '<span class="vote-count">' + (s.votes || 0) + '</span>' +
          '<button class="vote-btn" onclick="votePost(' + s.id + ", 'down')">&#9660;</button>' +
          '</div>';
        return '<div class="post ' + (s.pinned ? 'pinned' : '') + ' ' + (s.approved === false ? 'pending' : '') + ' ' + (s.deleted ? 'hidden' : '') + '" id="post-' + s.id + '">' +
          '<div class="post-header">' +
            '<div style="display:flex;align-items:center;gap:8px;">' +
              '<span class="post-anonymous" style="font-weight:900;color:var(--muted);font-size:12px;">&#128102; Anonymous</span>' +
              '<span class="post-category ' + categoryClass + '">' + escapeHtml(s.category || 'General') + '</span>' +
              pinBadge + statusBadge +
            '</div>' +
            '<span class="post-time">' + escapeHtml(s.time) + '</span>' +
          '</div>' +
          '<div class="post-text">' + escapeHtml(s.opinion) + '</div>' +
          (s.tags && s.tags.length ? '<div class="post-tags">' + s.tags.map(t => '<span class="tag">#' + escapeHtml(t) + '</span>').join('') + '</div>' : '') +
          '<div class="post-meta">' +
            votesHtml +
            '<span>Replies: ' + (s.replies || []).filter(r => !r.deleted).length + '</span>' +
          '</div>' +
        '</div>';
      }

      loadSearchResults();
    </script>
  `;

  res.send(layout('搜尋', body));
});

// ---------- Settings Page ----------
app.get('/settings', (req, res) => {
  const body = `
    <div class="container">
      <div class="content-header">
        <a class="logo" href="/">校草討伐區</a>
        <button class="theme-toggle" id="themeToggle">🌓</button>
      </div>
      <p class="tagline">設定選項</p>
      <div class="settings-list">
        <div class="settings-item">
          <span>Dark Mode</span>
          <button class="btn btn-outline btn-sm" id="settingsThemeToggle">Toggle</button>
        </div>
      </div>
    </div>

    <script>
      document.getElementById('themeToggle').addEventListener('click', () => {
        const dark = document.documentElement.dataset.theme === 'dark';
        document.documentElement.dataset.theme = dark ? 'light' : 'dark';
        localStorage.setItem('theme', dark ? 'light' : 'dark');
      });
      document.getElementById('settingsThemeToggle').addEventListener('click', () => {
        const dark = document.documentElement.dataset.theme === 'dark';
        document.documentElement.dataset.theme = dark ? 'light' : 'dark';
        localStorage.setItem('theme', dark ? 'light' : 'dark');
      });
      if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
    </script>
  `;

  res.send(layout('設定', body));
});

// ---------- Legacy /submit redirect ----------
app.get('/submit', (req, res) => {
  res.redirect('/post');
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
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>校草討伐區 - 已提交</title>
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

// ---------- Search API ----------
app.get('/api/search', (req, res) => {
  const subs = readSubmissions().filter(s => !s.deleted && s.approved === true);
  const q = (req.query.q || '').toLowerCase();
  const category = req.query.category || '';
  let result = subs;
  if (q) result = result.filter(s => s.opinion.toLowerCase().includes(q) || (s.name || '').toLowerCase().includes(q));
  if (category) result = result.filter(s => s.category === category);
  result.sort(sortByVotesThenTime);
  res.json(result);
});

// ---------- Admin Panel ----------
app.get('/admin', (req, res) => {
  if (req.query.key !== ADMIN_KEY) {
    return res.send(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>校草討伐區 管理</title>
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
      <div style="margin-top:24px;"><a class="back-link" href="/">返回首頁</a></div>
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
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>校草討伐區 管理</title>
<style>${css}</style></head>
<body>
  <div class="admin-container container">
    <header>
      <div style="display:flex;align-items:center;gap:12px;">
        <div class="logo">校草討伐區</div>
        <button class="theme-toggle" id="themeToggle">🌓</button>
      </div>
      <a class="btn btn-outline" href="/">View Secrets</a>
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
      <h3>編輯秘密</h3>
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
  console.log(`Home:   http://localhost:${PORT}/`);
  console.log(`Categories: http://localhost:${PORT}/categories`);
  console.log(`Post:   http://localhost:${PORT}/post`);
  console.log(`Search: http://localhost:${PORT}/search`);
  console.log(`Settings: http://localhost:${PORT}/settings`);
  console.log(`Admin:  http://localhost:${PORT}/admin?key=${ADMIN_KEY}`);
});
