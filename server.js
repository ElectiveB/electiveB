const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'submissions.json');
const ADMIN_KEY = 'pakistanbombaclat2026'; // <-- CHANGE THIS to your own secret key

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(__dirname));
app.get('/logo.jpg', (req, res) => {
  res.sendFile(path.join(__dirname, 'logo.jpg'));
});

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
  --bg: #000000;
  --surface: #111111;
  --card: #0a0a0a;
  --text: #ffffff;
  --muted: #888888;
  --border: #333333;
  --primary: #ffffff;
  --accent: #444444;
  --upvote: #dc2626;
  --downvote: #b91c1c;
  --success: #dc2626;
  --warning: #f59e0b;
  --radius: 16px;
  --shadow: 0 2px 8px rgba(0,0,0,0.3);
  --shadow-hover: 0 4px 16px rgba(0,0,0,0.4);
  --font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --sidebar-width: 260px;
  --sidebar-min-width: 72px;
}

[data-theme="light"] {
  --bg: #ffffff;
  --surface: #f5f5f5;
  --card: #ffffff;
  --text: #000000;
  --muted: #666666;
  --border: #cccccc;
  --primary: #000000;
  --accent: #cccccc;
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
  display: flex;
  align-items: center;
  gap: 8px;
  text-decoration: none;
}

.logo-img {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
}

.logo-text {
  font-size: 18px;
  font-weight: 900;
  letter-spacing: -0.02em;
  color: var(--primary);
  white-space: nowrap;
  opacity: 1;
  transition: opacity 0.2s ease;
}

.sidebar:hover .sidebar-header .logo-text {
  opacity: 1;
}

.sidebar:not(:hover) .logo-text {
  display: none;
}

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

[data-theme="light"] .sidebar-item:hover {
  background: rgba(0,0,0,0.04);
}

.sidebar-item.active {
  background: var(--primary);
  color: #000;
  box-shadow: var(--shadow);
}

[data-theme="light"] .sidebar-item.active {
  background: #000;
  color: #fff;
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

[data-theme="light"] .sidebar-toggle:hover {
  background: rgba(0,0,0,0.04);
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

/* ---------- Posts (Home - NO filters/search) ---------- */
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
  background: linear-gradient(135deg, #141414 0%, #0a0a0a 100%);
}

[data-theme="light"] .post.pinned {
  background: linear-gradient(135deg, #fdfdfd 0%, #f0f0f0 100%);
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

[data-theme="light"] .post-category {
  background: rgba(0,0,0,0.05);
  color: #666;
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

[data-theme="light"] .pin-badge {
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
  word-break: break-all;
  overflow-wrap: break-word;
}

.reply-text {
  color: var(--text);
  white-space: pre-wrap;
  line-height: 1.6;
  word-break: break-all;
  overflow-wrap: break-word;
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
  background: #1a1a1a;
  color: #888888;
  border: 1px solid var(--border);
}

[data-theme="light"] .tag {
  background: #f1f1f1;
  color: #666;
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

[data-theme="light"] .vote-btn:hover {
  background: rgba(0,0,0,0.05);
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

[data-theme="light"] .reply {
  background: #f5f5f5;
  border-color: #cccccc;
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

[data-theme="light"] .category-item:hover {
  background: rgba(0,0,0,0.03);
}

.category-item.active {
  background: var(--primary);
  color: #000;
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

select, input[type="text"] {
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: 14px;
  font-size: 14px;
  background: var(--bg);
  color: var(--text);
  transition: all 0.15s ease;
}

select:focus, input[type="text"]:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(0,0,0,0.1);
}

/* ---------- Search page ---------- */
.search-section {
  margin-bottom: 32px;
}

.search-section h3 {
  font-size: 16px;
  font-weight: 900;
  margin-bottom: 12px;
  color: var(--text);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.search-filters {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  background: var(--surface);
  padding: 20px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  box-shadow: var(--shadow);
}

.search-filters .filter-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-filters .filter-group label {
  font-size: 11px;
  font-weight: 800;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

.search-filters .filter-group input,
.search-filters .filter-group select {
  flex: 1;
  min-width: 0;
}

.search-results-title {
  font-size: 16px;
  font-weight: 900;
  margin-top: 24px;
  margin-bottom: 12px;
  color: var(--text);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

/* ---------- Newest tags chips ---------- */
.newest-tags {
  margin-bottom: 24px;
}

.newest-tags h4 {
  font-size: 14px;
  font-weight: 900;
  margin-bottom: 10px;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid var(--border);
  border-radius: 20px;
  background: var(--card);
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  transition: all 0.15s ease;
  margin-bottom: 8px;
}

.tag-chip:hover {
  border-color: var(--primary);
  background: rgba(0,0,0,0.03);
  color: var(--primary);
}

[data-theme="light"] .tag-chip:hover {
  background: rgba(0,0,0,0.03);
}

.tag-chip .icon {
  font-size: 12px;
}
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
      <a class="logo" href="/">
        <img src="/logo.jpg" alt="Logo" class="logo-img">
        <span class="logo-text">校草討伐區</span>
      </a>
    </div>
    <nav class="sidebar-nav">
      <a class="sidebar-item" href="/">
        <span class="icon">🏠</span><span class="label">首頁</span>
      </a>
      <a class="sidebar-item" href="/categories">
        <span class="icon">📂</span><span class="label">分類</span>
      </a>
      <a class="sidebar-item" href="/post">
        <span class="icon">✏️</span><span class="label">發秘密</span>
      </a>
    </nav>
    <div class="sidebar-footer">
      <button class="sidebar-toggle" id="sidebarToggle">
        <span class="icon">↔</span>
      </button>
    </div>
  </aside>

  <!-- Main Content -->
  <div class="main-content" id="mainContent">
    ${bodyContent}
  </div>

  <script>
    // Theme - centralized, persists across pages
    (function() {
      const toggle = document.getElementById('themeToggle');
      const saved = localStorage.getItem('theme');
      if (saved === 'dark') {
        document.documentElement.dataset.theme = 'dark';
      } else {
        document.documentElement.dataset.theme = 'light';
      }
      function applyTheme() {
        const dark = document.documentElement.dataset.theme === 'dark';
        if (toggle) toggle.textContent = dark ? '🌙' : '🌞';
      }
      applyTheme();
      if (toggle) toggle.addEventListener('click', () => {
        const dark = document.documentElement.dataset.theme === 'dark';
        document.documentElement.dataset.theme = dark ? 'light' : 'dark';
        localStorage.setItem('theme', dark ? 'light' : 'dark');
        applyTheme();
      });
    })();

    // Highlight active sidebar item based on current page
    (function() {
      const path = window.location.pathname;
      document.querySelectorAll('.sidebar-item').forEach(item => {
        if (item.getAttribute('href') === path) {
          item.classList.add('active');
        }
      });
    })();

    // Sidebar toggle button (manual expand/collapse)
    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle');
    let isMinimized = false;
    function toggleSidebar() {
      isMinimized = !isMinimized;
      if (isMinimized) {
        sidebar.style.width = 'var(--sidebar-min-width)';
        sidebarToggle.innerHTML = '<span class="icon">›</span>';
      } else {
        sidebar.style.width = 'var(--sidebar-width)';
        sidebarToggle.innerHTML = '<span class="icon">↔</span>';
      }
    }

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
  return '/';
}

// ---------- Home Page (student submissions only, NO filters/search) ----------
app.get('/', (req, res) => {
  const subs = readSubmissions();
  const allTags = [...new Set(subs.flatMap(s => s.tags || []))];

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
      <h2 class="section-title">所有秘密</h2>
      <div class="posts-list" id="postsList">${postsHtml}</div>
    </div>
  `;

  res.send(layout('校草討伐區', body));
});

// ---------- Categories + Search Page ----------
app.get('/categories', (req, res) => {
  const subs = readSubmissions();
  const allCategories = [...new Set(subs.map(s => s.category).filter(Boolean))];
  const categoryItems = allCategories.map(c => `<a href="/?category=${encodeURIComponent(c)}" class="category-item"><span class="icon">#</span>${escapeHtml(c)}</a>`).join('');

  const categoryOptions = allCategories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');

  // Collect newest 8 tags
  const tagMap = new Map();
  subs.forEach(s => {
    (s.tags || []).forEach(tag => {
      const existing = tagMap.get(tag);
      if (!existing || new Date(s.time) > new Date(existing.time)) {
        tagMap.set(tag, { tag, time: s.time });
      }
    });
  });
  const newestTags = Array.from(tagMap.values())
    .sort((a, b) => new Date(b.time) - new Date(a.time))
    .slice(0, 8);
  const tagChips = newestTags.map(t => `<a href="/?tag=${encodeURIComponent(t.tag)}" class="tag-chip"><span class="icon">#</span>${escapeHtml(t.tag)}</a>`).join('');

  const body = `
    <div class="container">
      <div class="content-header">
        <a class="logo" href="/">校草討伐區</a>
        <button class="theme-toggle" id="themeToggle">🌓</button>
      </div>
      <p class="tagline">分類與搜尋</p>
      <div class="category-grid">${categoryItems}</div>

      <div class="newest-tags">
        <h4>Newest Tags</h4>
        ${tagChips || '<span style="color:var(--muted);font-size:13px;">No tags yet.</span>'}
      </div>

      <div class="search-section">
        <div class="content-header">
          <a class="logo" href="/">校草討伐區</a>
          <button class="theme-toggle" id="themeToggle">🌓</button>
        </div>
        <h3 class="search-section-title">搜尋秘密</h3>
        <div class="search-filters">
          <div class="filter-group">
            <label>Keyword</label>
            <input type="text" id="searchKeyword" placeholder="Search secrets...">
          </div>
          <div class="filter-group">
            <label>Category</label>
            <select id="searchCategoryFilter"><option value="">All</option>${categoryOptions}</select>
          </div>
          <button class="btn btn-primary btn-sm" onclick="applySearchFilters()">Search</button>
        </div>
      </div>
      <h3 class="search-results-title">搜尋結果</h3>
      <div class="posts-list" id="searchPostsList"></div>
    </div>

    <script>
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

  res.send(layout('分類', body));
});

// ---------- Post Page (polished rounded compose form) ----------
app.get('/post', (req, res) => {
  const subs = readSubmissions();
  const allCategories = [...new Set(subs.map(s => s.category).filter(Boolean))];
  const categoryOptions = allCategories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('') || '<option value="General">General</option>';

  const body = `
    <div class="container" style="max-width:520px;">
      <div class="content-header">
        <a class="logo" href="/">校草討伐區</a>
        <button class="theme-toggle" id="themeToggle">🌓</button>
      </div>
      <p class="tagline">匿名發表你的秘密</p>
      <div class="card" style="padding:0;">
        <form id="composeForm" action="/submit" method="POST" style="padding:28px;">
          <div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:18px;">
            <label style="font-size:12px;font-weight:900;color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;margin-top:4px;">Category</label>
            <select name="category" required style="flex:1;padding:12px 14px;border:1px solid var(--border);border-radius:12px;font-size:14px;background:var(--bg);color:var(--text);">
              ${categoryOptions}
            </select>
          </div>
          <div style="margin-bottom:18px;">
            <label style="font-size:12px;font-weight:900;color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px;display:block;">What's on your mind?</label>
            <textarea name="opinion" rows="4" required placeholder="Share your secret..." style="width:100%;padding:14px;border:1px solid var(--border);border-radius:12px;font-size:15px;background:var(--bg);color:var(--text);resize:vertical;"></textarea>
          </div>
          <div style="margin-bottom:24px;">
            <label style="font-size:12px;font-weight:900;color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px;display:block;">Tags (comma-separated)</label>
            <input type="text" name="tags" placeholder="urgent, suggestion, complaint" style="width:100%;padding:12px 14px;border:1px solid var(--border);border-radius:12px;font-size:14px;background:var(--bg);color:var(--text);">
          </div>
          <button class="btn btn-primary" type="submit" style="width:100%;padding:14px;font-size:15px;font-weight:900;">發表秘密</button>
        </form>
      </div>
    </div>
  `;

  res.send(layout('發秘密', body));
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

// ---------- Admin Login Page ----------
app.get('/admin', (req, res) => {
  if (req.query.key !== ADMIN_KEY) {
    const body = `
      <div class="container" style="max-width:400px;">
        <div class="content-header">
          <a class="logo" href="/">校草討伐區</a>
          <button class="theme-toggle" id="themeToggle">🌓</button>
        </div>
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
    `;
    res.send(layout('校草討伐區 管理', body));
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
    const pinBadge = s.pinned ? '<span class="badge badge-pinned">Pinned</span>' : '';
    const votes = s.votes || 0;
    const preview = s.opinion.length > 50 ? escapeHtml(s.opinion.slice(0, 50)) + '...' : escapeHtml(s.opinion);

    return `
    <tr id="post-data-${s.id}" style="cursor:pointer;" onclick="openDetail(${s.id})"
        data-id="${s.id}"
        data-name="Anonymous"
        data-opinion="${escapeHtml(s.opinion)}"
        data-category="${escapeHtml(s.category || 'General')}"
        data-time="${escapeHtml(s.time)}"
        data-approved="${isApproved}"
        data-pinned="${s.pinned}"
        data-votes="${votes}"
        data-replies="${escapeHtml(JSON.stringify((s.replies || []).filter(r => !r.deleted)))}">
      <td>#${s.id}</td>
      <td><strong style="color:var(--muted)">Anonymous</strong></td>
      <td class="opinion" style="word-break: break-all; overflow-wrap: break-word;">${preview}</td>
      <td>${escapeHtml(s.category || 'General')}</td>
      <td>${escapeHtml(s.time)}</td>
      <td>${statusBadge}${pinBadge}</td>
      <td>
        <div class="admin-actions">
          <button class="btn btn-sm ${isApproved ? 'btn-danger' : 'btn-success'}" onclick="event.stopPropagation(); togglePost(${s.id})">${isApproved ? 'Hide' : 'Approve'}</button>
          <button class="btn btn-sm ${s.pinned ? 'btn-danger' : 'btn-warning'}" onclick="event.stopPropagation(); togglePin(${s.id})">${s.pinned ? 'Unpin' : 'Pin'}</button>
          <button class="btn btn-sm btn-danger" onclick="event.stopPropagation(); deletePost(${s.id})">Delete</button>
          <button class="btn btn-sm btn-ghost" onclick="event.stopPropagation(); openEditModal(${s.id})">Edit</button>
        </div>
      </td>
    </tr>
    `;
  }).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:40px;">No secrets yet.</td></tr>';

  res.send(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>校草討伐區 管理</title>
<style>${css}</style>
<style>
  .admin-page-container { max-width:1400px; margin:0 auto; padding:32px 20px; }
  .admin-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; padding:16px 0; border-bottom:1px solid var(--border); }
  .admin-header .logo { font-size:24px; font-weight:900; letter-spacing:-0.03em; color:var(--primary); text-decoration:none; }
  .admin-header .btn-outline { margin-left:auto; }
  .admin-title { font-size:18px; font-weight:900; color:var(--text); margin-bottom:20px; text-transform:uppercase; letter-spacing:0.05em; font-size:15px; }
</style>
</head>
<body>
  <div class="admin-page-container">
    <div class="admin-header">
      <a class="logo" href="/">校草討伐區</a>
      <a class="btn btn-outline" href="/">View Secrets</a>
    </div>
    <h2 class="admin-title">All Submissions</h2>
    <div class="admin-table-wrap">
      <table style="table-layout: fixed;">
        <thead>
          <tr>
            <th style="width:60px;">ID</th>
            <th style="width:130px;">Name</th>
            <th>Secret</th>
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

  <!-- Detail Modal -->
  <div class="modal-overlay" id="detailModal" style="display:none;">
    <div class="modal" style="max-width:700px;">
      <a class="close-modal" onclick="closeDetailModal()">&times;</a>
      <h3 style="margin-bottom:16px;">Secret Details</h3>
      <div id="detailContent">
      </div>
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
            ${allCategories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('') || '<option value="General">General</option>'}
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

    function openDetail(id) {
      const row = document.getElementById('post-data-' + id);
      const modal = document.getElementById('detailModal');
      const content = document.getElementById('detailContent');

      const name = row.dataset.name;
      const opinion = decodeEntities(row.dataset.opinion);
      const category = row.dataset.category;
      const time = row.dataset.time;
      const approved = row.dataset.approved === 'true';
      const pinned = row.dataset.pinned === 'true';
      const votes = row.dataset.votes;
      const replies = JSON.parse(row.dataset.replies);

      const statusBadge = approved ? '<span class="badge badge-approved">Approved</span>' : '<span class="badge badge-pending">Pending</span>';
      const pinBadge = pinned ? '<span class="badge badge-pinned">Pinned</span>' : '';

      let repliesHtml = '';
      if (replies.length > 0) {
        repliesHtml = '<h4 style="font-size:13px;color:var(--text);margin-bottom:8px;">Replies:</h4>' + replies.map(r => \`
          <div class="reply" style="background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin-top:6px;">
            <div class="reply-header" style="font-size:11px;color:var(--muted);margin-bottom:4px;display:flex;justify-content:space-between;">
              <span>Anonymous</span><span>\${escapeHtml(r.time)}</span>
            </div>
            <div class="reply-text" style="color:var(--text);white-space:pre-wrap;">\${escapeHtml(r.opinion)}</div>
          </div>
        \`).join('');
      } else {
        repliesHtml = '<p style="color:var(--muted);font-size:13px;">No replies yet.</p>';
      }

      content.innerHTML = \`
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;color:var(--muted);font-size:11px;">
              <span>#\${id}</span><span>•</span><span>\${escapeHtml(name)}</span><span>•</span><span>\${escapeHtml(time)}</span>
            </div>
            <div style="margin-top:4px;"><span class="badge badge-approved">\${statusBadge}</span><span class="badge badge-pinned">\${pinBadge}</span></div>
          </div>
          <div class="admin-actions">
            <button class="btn btn-sm \${isApproved ? 'btn-danger' : 'btn-success'}" onclick="togglePost(\${id})">\${isApproved ? 'Hide' : 'Approve'}</button>
            <button class="btn btn-sm \${pinned ? 'btn-danger' : 'btn-warning'}" onclick="togglePin(\${id})">\${pinned ? 'Unpin' : 'Pin'}</button>
            <button class="btn btn-sm btn-danger" onclick="deletePost(\${id})">Delete</button>
            <button class="btn btn-sm btn-ghost" onclick="openEditModal(\${id})">Edit</button>
          </div>
        </div>
        <div style="border-top:1px solid var(--border);border-bottom:1px solid var(--border);padding:16px 0;color:var(--text);font-size:16px;line-height:1.7;margin-bottom:16px;white-space:pre-wrap;">\${escapeHtml(opinion)}</div>
        <div style="color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:0.08em;">Categories</div>
        <div style="color:var(--text);margin-bottom:16px;">\${escapeHtml(category || 'General')}</div>
        <div style="color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:0.08em;">Replies (\${replies.length})</div>
        \${repliesHtml}
      \`;
      modal.style.display = 'flex';
    }

    function closeDetailModal() {
      document.getElementById('detailModal').style.display = 'none';
    }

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
    window.onclick = (e) => {
      if (e.target === document.getElementById('editModal')) closeEditModal();
      if (e.target === document.getElementById('detailModal')) closeDetailModal();
    };
  </script>
</body></html>
  `);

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
            ${allCategories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('') || '<option value="General">General</option>'}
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
    window.onclick = (e) => { if (e.target === document.getElementById('editModal')) closeEditModal(); };
  </script>
</body></html>
  `);
});

app.listen(PORT, () => {
  console.log(`Host running at http://localhost:${PORT}`);
  console.log(`Home:   http://localhost:${PORT}/`);
  console.log(`Categories+Search: http://localhost:${PORT}/categories`);
  console.log(`Post:   http://localhost:${PORT}/post`);
  console.log(`Settings: http://localhost:${PORT}/settings`);
  console.log(`Admin:  http://localhost:${PORT}/admin?key=${ADMIN_KEY}`);
});
