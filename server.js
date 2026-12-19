const express = require('express');
const path = require('path');

const { installSecurity, installStorage, initializeStorage, writeSubmissions, isAdmin } = require('./services');
const app = express();
const PORT = process.env.PORT || 3000;
function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}
const categories = ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12', 'Teachers', 'General'];
function nextId(submissions) {
  return Math.max(Date.now(), submissions.reduce((highest, item) => Math.max(highest, Number(item.id) || 0), 0) + 1);
}
app.use(express.urlencoded({ extended: false, limit: '16kb' }));
app.use(express.json({ limit: '16kb' }));
installSecurity(app);
app.get('/logo.jpg', (req, res) => res.sendFile(path.join(__dirname, 'logo.jpg')));
app.get('/website-icon.png', (req, res) => res.sendFile(path.join(__dirname, 'website-icon.png')));
const postingLimits = new Map();
app.use((req, res, next) => {
  if (req.method !== 'POST' || !(req.path === '/submit' || /^\/posts\/\d+\/reply$/.test(req.path))) return next();
  const now = Date.now();
  for (const [ip, entry] of postingLimits) if (entry.until < now) postingLimits.delete(ip);
  const entry = postingLimits.get(req.ip) || { count: 0, until: now + 600000 };
  if (entry.count >= 10) return res.status(429).send('Please try again later.');
  entry.count++;
  postingLimits.set(req.ip, entry);
  next();
});
installStorage(app);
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
function cleanTags(input) {
  const tags = sanitizeTags(typeof input === 'string' ? input.slice(0, 250) : '')
    .map(tag => tag.slice(0, 40));
  return [...new Set(tags)];
}
function availableTags(subs) {
  return [...new Set(subs.filter(s => s.approved && !s.deleted).flatMap(s => s.tags || []))]
    .sort((a, b) => a.localeCompare(b));
}
function matchesSearch(post, query) {
  const normalize = value => String(value || '').normalize('NFKC').toLocaleLowerCase();
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  const texts = [post.title, post.opinion, post.category, ...(post.tags || [])];
  function collect(replies) {
    for (const reply of replies || []) {
      if (reply.deleted || reply.approved === false) continue;
      texts.push(reply.opinion);
      collect(reply.replies);
    }
  }
  collect(post.replies);
  const content = texts.map(normalize).join(' ');
  return terms.every(term => content.includes(term));
}
function searchLabel(post) {
  const text = String(post.title || post.opinion || 'Untitled').replace(/\s+/g, ' ').trim();
  const characters = Array.from(text);
  return characters.length > 120 ? characters.slice(0, 120).join('') + '…' : text;
}
function tagPicker(tags) {
  return tags.length ? `<select class="tag-picker" aria-label="Select an existing tag"><option value="">Select an existing tag</option>${tags.map(t => `<option value="${escapeHtml(t)}">#${escapeHtml(t)}</option>`).join('')}</select>` : '';
}
function replyFields() {
  return '<textarea name="reply" maxlength="2000" rows="3" required placeholder="Write a comment..." aria-label="Comment"></textarea>';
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

.post-title { font-size: 21px; font-weight: 800; margin-bottom: 8px; overflow-wrap: anywhere; }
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
  overflow-wrap: anywhere;
  word-break: normal;
}

.reply-form { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
.reply-form input, .reply-form textarea, .tag-picker {
  width: 100%; padding: 10px; border: 1px solid var(--border);
  border-radius: 8px; background: var(--bg); color: var(--text); font: inherit;
}
.comment-thread { margin-top: 12px; }
.comment-thread > summary {
  cursor: pointer; color: var(--text); border: 1px solid var(--border);
  border-radius: 8px; padding: 8px 12px; width: fit-content; font-weight: 600;
}
.comment-thread .when-open, .comment-thread[open] .when-closed { display: none; }
.comment-thread[open] .when-open { display: inline; }
.reply-title { font-weight: 700; overflow-wrap: anywhere; }
.reply .post-tags { margin-top: 8px; }
#detailContent { min-width: 0; overflow-wrap: anywhere; }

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

/* Shared visual styles */
:root, [data-theme="light"] {
  color-scheme: light;
  --bg: #f5f6fb;
  --surface: #eceef7;
  --card: #ffffff;
  --text: #20243b;
  --muted: #626983;
  --border: #dce0ed;
  --primary: #5144b8;
  --accent: #a39ae5;
  --action: #5144b8;
  --action-hover: #40349c;
  --on-action: #ffffff;
  --focus: #7869dc;
  --shadow: 0 2px 8px rgba(37, 42, 80, .06);
  --shadow-hover: 0 8px 24px rgba(37, 42, 80, .12);
  --radius: 18px;
}
[data-theme="dark"] {
  color-scheme: dark;
  --bg: #151727;
  --surface: #202337;
  --card: #1c1f32;
  --text: #f0f1fa;
  --muted: #a9afc8;
  --border: #363b55;
  --primary: #b8afff;
  --accent: #8175df;
  --action: #6858ce;
  --action-hover: #7969e0;
  --on-action: #ffffff;
  --focus: #b8afff;
  --shadow: 0 2px 8px rgba(0, 0, 0, .18);
  --shadow-hover: 0 8px 24px rgba(0, 0, 0, .3);
}
button, .btn, .login-card button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 9px 16px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--card);
  color: var(--text);
  font: inherit;
  font-size: 14px;
  font-weight: 650;
  line-height: 1.35;
  text-decoration: none;
  cursor: pointer;
  transition: background .16s ease, border-color .16s ease, box-shadow .16s ease, transform .16s ease;
}
button:hover, .btn:hover { border-color: var(--accent); box-shadow: var(--shadow); }
button:active, .btn:active { transform: translateY(1px); }
.btn-primary, .login-card button {
  background: var(--action);
  border-color: var(--action);
  color: var(--on-action);
}
.btn-primary:hover, .login-card button:hover { background: var(--action-hover); color: var(--on-action); }
.btn-outline, .btn-ghost { background: transparent; color: var(--text); }
.btn-danger { background: #b4233d; border-color: #b4233d; color: #fff; }
.btn-success { background: #15734e; border-color: #15734e; color: #fff; }
.btn-warning { background: #f6d781; border-color: #e7bd58; color: #493400; }
.btn-sm { min-height: 34px; padding: 7px 11px; font-size: 12px; border-radius: 10px; }
.theme-toggle { width: 42px; height: 42px; padding: 0; border-radius: 50%; font-size: 19px; }
.sidebar-toggle { border: 0; background: transparent; justify-content: flex-start; }
:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }
input, textarea, select { font-family: inherit; }
input:not([type="hidden"]), textarea, select {
  border-color: var(--border);
  border-radius: 12px;
  color: var(--text);
  background: var(--card);
}
input:focus, textarea:focus, select:focus {
  border-color: var(--focus);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--focus) 22%, transparent);
}
input::placeholder, textarea::placeholder { color: var(--muted); opacity: .85; }
.container { max-width: 780px; padding: 32px 24px 48px; }
.content-header { margin-bottom: 16px; padding: 12px 0 20px; }
.logo { color: var(--primary); font-size: clamp(24px, 4vw, 32px); }
.tagline { font-size: 15px; margin-bottom: 24px; }
.post, .card, .login-card {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}
.card { padding: 20px; }
.post { padding: clamp(18px, 3vw, 26px); }
.posts-list { gap: 12px; }
.post { padding: 14px 16px; }
.post-header { margin-bottom: 8px; }
.post-title { font-size: 18px; margin-bottom: 4px; }
.post-text { margin-bottom: 8px; font-size: 15px; line-height: 1.55; }
.post-meta:empty { display: none; }
.post .post-tags { margin-bottom: 4px; }
.post .comment-thread { margin-top: 8px; }
.post .comment-thread > summary { min-height: 32px; padding: 5px 10px; font-size: 12px; }
.post-excerpt > summary { cursor: pointer; list-style: none; }
.post-excerpt > summary::-webkit-details-marker { display: none; }
.post-excerpt .excerpt-text { display: block; white-space: pre-wrap; overflow-wrap: anywhere; }
.post-excerpt .excerpt-toggle { color: var(--primary); font-size: 12px; font-weight: 700; }
.post-excerpt[open] .excerpt-text, .post-excerpt .excerpt-less, .post-excerpt[open] .excerpt-more { display: none; }
.post-excerpt[open] .excerpt-less { display: inline; }
.post:hover { transform: none; }
.post-text { font-size: 16px; line-height: 1.75; word-break: normal; overflow-wrap: anywhere; }
.post-category, .tag, .pin-badge { border-radius: 999px; }
.post-category, [data-theme="light"] .post-category, .tag, [data-theme="light"] .tag {
  background: var(--surface); color: var(--muted); border: 1px solid var(--border);
}
.sidebar-item.active, [data-theme="light"] .sidebar-item.active {
  background: var(--action); color: var(--on-action);
}
.sidebar-item:hover, .category-item:hover, .tag-chip:hover,
[data-theme="light"] .sidebar-item:hover, [data-theme="light"] .category-item:hover,
[data-theme="light"] .tag-chip:hover { background: var(--surface); }
.category-item, .tag-chip { border-radius: 14px; }
.category-item:hover { border-color: var(--accent); }
.search-filters { align-items: center; margin: 20px 0; background: var(--card); }
.search-filters label { width: 100%; font-weight: 700; }
.search-filters input { flex: 1 1 180px; min-width: 0; }
.search-filters input, .search-filters select {
  min-height: 42px; padding: 10px 14px; border: 1px solid var(--border);
  font: inherit; line-height: 1.4;
}
.search-results-list { display: grid; gap: 12px; min-width: 0; }
.search-result { min-width: 0; overflow-wrap: anywhere; }
.search-result > a { display: block; white-space: normal; overflow-wrap: anywhere; font-weight: 650; }
.search-results-list h2 { margin-bottom: 8px; }
.search-filters a, a.back-link { color: var(--primary); }
.comment-thread > summary { border-radius: 999px; background: var(--surface); }
.comment-thread > summary:hover { border-color: var(--accent); }
[data-theme] .reply { background: var(--surface); border-color: var(--border); }
.sidebar-item.active:hover, [data-theme="light"] .sidebar-item.active:hover {
  background: var(--action); color: var(--on-action);
}
.sidebar-header { height: 72px; }
.sidebar-header .logo { min-height: 44px; }
.sidebar-item { min-height: 46px; }
.badge, .pin-badge {
  display: inline-flex; align-items: center; padding: 4px 9px; border-radius: 999px;
  font-size: 11px; font-weight: 700; line-height: 1.4; letter-spacing: .02em;
}
.badge-approved { background: #d9f5e8; color: #155b3b; }
.badge-pending { background: #fff0c2; color: #6b4600; }
.badge-deleted { background: #fce0e5; color: #90213b; }
.badge-pinned, .pin-badge { background: #e7e2ff; color: #44358e; }
.post-header > div { flex-wrap: wrap; }
.post-time { font-size: 12px; }
.post-title { line-height: 1.35; }
.post-tags { gap: 6px; }
.tag { font-size: 12px; padding: 4px 10px; }
.comment-thread > summary { min-height: 38px; line-height: 1.5; }
.reply-form .btn { align-self: flex-end; }
.login-card { margin: 16px auto; padding: clamp(20px, 4vw, 36px); }
.login-card p.warn { color: var(--muted); }
.modal-overlay { background: rgba(17, 20, 40, .58); backdrop-filter: blur(3px); }
.close-modal {
  display: grid; place-items: center; width: 34px; height: 34px;
  border: 1px solid var(--border); border-radius: 50%; background: var(--surface);
}
.modal textarea { resize: vertical; }
.admin-table-wrap td { vertical-align: middle; }
.admin-table-wrap tbody tr { cursor: pointer; }
.title-button { min-height: 0; padding: 0; border: 0; background: transparent; text-align: left; color: var(--primary); overflow-wrap: anywhere; }
.title-button:hover { text-decoration: underline; box-shadow: none; }
.admin-table-wrap tbody tr:last-child td { border-bottom: 0; }
a:not(.btn):not(.logo):not(.sidebar-item):not(.category-item):not(.tag-chip) {
  color: var(--primary); text-underline-offset: 3px;
}
.btn-danger:hover { background: #921b32; color: #fff; }
.btn-success:hover { background: #105b3d; color: #fff; }
.btn-warning:hover { background: #efc761; color: #493400; }
button:disabled, .btn:disabled { opacity: .55; cursor: not-allowed; transform: none; }
@media (min-width: 701px) {
  .sidebar:hover, .sidebar:focus-within { width: var(--sidebar-width); box-shadow: var(--shadow-hover); }
  .sidebar:focus-within .logo-text, .sidebar:focus-within .sidebar-item .label { display: inline; }
  .sidebar:focus-within .sidebar-item { justify-content: flex-start; padding: 12px 14px; }
  .sidebar:hover ~ .main-content { margin-left: var(--sidebar-min-width); }
}
.modal { position: relative; }
.modal input[type="text"] { min-height: 40px; }
.admin-table-wrap { overflow-x: auto; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card); }
.admin-table-wrap table { width: 100%; border-collapse: collapse; }
.admin-table-wrap th, .admin-table-wrap td { padding: 14px 12px; text-align: left; border-bottom: 1px solid var(--border); }
.admin-table-wrap th { background: var(--surface); color: var(--muted); font-size: 12px; }
.admin-table-wrap tbody tr:hover { background: var(--surface); }
.admin-actions { flex-wrap: wrap; }
@media (max-width: 700px) {
  .sidebar, .sidebar:hover {
    top: auto; bottom: 0; width: 100% !important; height: auto;
    border-right: 0; border-top: 1px solid var(--border);
  }
  .sidebar-header, .sidebar-footer { display: none; }
  .sidebar-nav { display: flex; justify-content: space-around; padding: 6px 10px; }
  .sidebar .sidebar-item, .sidebar:not(:hover) .sidebar-item {
    flex: 1; justify-content: center; padding: 10px 8px; gap: 6px;
  }
  .sidebar .sidebar-item .label, .sidebar:not(:hover) .sidebar-item .label { display: inline; }
  .main-content, .sidebar:hover ~ .main-content { margin-left: 0; padding-bottom: 76px; }
  .container { padding: 16px 14px 32px; }
  .search-filters { padding: 14px; }
  .search-filters select { max-width: 100%; }
  .modal-overlay { padding: 12px; }
  .modal { padding: 20px; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { scroll-behavior: auto !important; transition: none !important; }
}
`;

// ---------- Render Nested Reply ----------
function countComments(replies) {
  return (replies || []).filter(r => !r.deleted && r.approved !== false)
    .reduce((total, r) => total + 1 + countComments(r.replies), 0);
}
function renderReply(r, depth = 0) {
  const nestedClass = depth > 0 ? 'nested' : '';
  return `
  <div class="reply ${nestedClass}" style="--depth: ${depth};">
    <div class="reply-header">
      <span>${escapeHtml(r.time)}</span>
    </div>
    <div class="reply-text">${escapeHtml(r.opinion)}</div>
    ${(r.replies || []).filter(child => !child.deleted && child.approved !== false).map(child => renderReply(child, depth + 1)).join('')}
  </div>
  `;
}

// ---------- Render Post Card ----------
function renderPostCard(s, isAdmin = false, tags = []) {
  const opinionChars = Array.from(s.opinion || '');
  const opinionHtml = !isAdmin && opinionChars.length > 280
    ? `<details class="post-excerpt">
        <summary><span class="excerpt-text">${escapeHtml(opinionChars.slice(0, 280).join(''))}…</span>
          <span class="excerpt-toggle"><span class="excerpt-more">Read more</span><span class="excerpt-less">Read less</span></span></summary>
        <div class="post-text">${escapeHtml(s.opinion)}</div>
      </details>`
    : `<div class="post-text">${escapeHtml(s.opinion)}</div>`;
  const categoryClass = '';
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



  const visibleReplies = (s.replies || []).filter(r => !r.deleted && r.approved !== false);
  const hiddenCount = countComments(visibleReplies);
  const repliesHtml = visibleReplies.map(r => renderReply(r)).join('');

  const replyFormHtml = isAdmin
    ? `
      <div class="replies">
        <form action="/reply/${s.id}" method="POST" style="margin-top:12px; display:flex; gap:8px;">
          <input type="text" name="reply" maxlength="2000" placeholder="Write a reply..." required style="flex:1; padding:10px 12px; border:1px solid var(--border); border-radius:10px;">
          <button type="submit" class="btn btn-primary btn-sm">Reply</button>
        </form>
      </div>
    `
    : `
      <details class="comment-thread">
        <summary>
          <span class="when-closed">${hiddenCount ? `Show ${hiddenCount} hidden comment${hiddenCount === 1 ? '' : 's'}` : 'Add a comment'}</span>
          <span class="when-open">Hide comments</span>
        </summary>
        <div class="replies">
          ${repliesHtml}
          <form class="reply-form" action="/posts/${s.id}/reply" method="POST">
            ${replyFields(tags)}
            <button type="submit" class="btn btn-primary btn-sm">Comment</button>
          </form>
        </div>
      </details>
    `;

  return `
  <div class="post ${s.pinned ? 'pinned' : ''} ${s.approved === false ? 'pending' : ''} ${s.deleted ? 'hidden' : ''}" id="post-${s.id}">
    <div class="post-header">
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="post-category ${categoryClass}">${escapeHtml(s.category || 'General')}</span>
        ${pinBadge}
        ${isAdmin ? statusBadge : ''}
      </div>
      <span class="post-time">${escapeHtml(s.time)}</span>
    </div>
    ${s.title ? `<h3 class="post-title">${escapeHtml(s.title)}</h3>` : ''}
    ${opinionHtml}
    ${s.tags && s.tags.length ? `<div class="post-tags">${s.tags.map(t => `<span class="tag">#${escapeHtml(t)}</span>`).join('')}</div>` : ''}
    ${isAdmin ? `<div class="post-meta">${adminHtml}</div>` : ''}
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
  <link rel="icon" type="image/png" href="/website-icon.png">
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
        <img src="/website-icon.png" alt="Logo" class="logo-img">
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

    sidebarToggle.addEventListener('click', toggleSidebar);
    document.addEventListener('change', event => {
      const picker = event.target;
      if (!picker.matches('.tag-picker') || !picker.value) return;
      const field = picker.closest('form')?.querySelector('[name="tags"]');
      if (!field) return;
      const tags = field.value.split(/[,;，]+/).map(t => t.trim()).filter(Boolean);
      if (!tags.includes(picker.value) && tags.length < 5) {
        const value = [...tags, picker.value].join(', ');
        if (value.length <= 250) field.value = value;
      }
      picker.value = '';
    });
    // Page-specific scripts
    ${extraJs}
  </script>
</body>
</html>`;
}

function locationPath() {
  return '/';
}

// ---------- Home Page (student submissions only, NO filters/search) ----------
app.get('/', asyncRoute(async (req, res) => {
  const subs = req.submissions;
  const allTags = availableTags(subs);

  const tagOptions = allTags.map(t => `<option value="${escapeHtml(t)}">#${escapeHtml(t)}</option>`).join('');

  const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 200).trim() : '';
  const approvedSubs = subs.filter(s => !s.deleted && s.approved === true)
    .filter(s => !query || matchesSearch(s, query))
    .filter(s => !req.query.category || s.category === req.query.category)
    .filter(s => !req.query.tag || (s.tags || []).includes(req.query.tag));
  const pinned = approvedSubs.filter(s => s.pinned === true);
  const unpinned = approvedSubs.filter(s => s.pinned !== true).sort(sortByVotesThenTime);
  const feedSubs = [...pinned, ...unpinned];

  const postsHtml = feedSubs.length
    ? feedSubs.map(s => renderPostCard(s, false, allTags)).join('')
    : query
      ? '<div class="empty-state"><p>No matching opinions or comments. Try another keyword.</p></div>'
      : '<div class="empty-state"><p>沒有秘密</p><p style="font-size:14px;font-weight:400;">第一個發表秘密的人是你。</p></div>';

  const body = `
    <div class="container">
      <div class="content-header">
        <a class="logo" href="/">校草討伐區</a>
        <button class="theme-toggle" id="themeToggle">🌓</button>
      </div>
      <p class="tagline">匿名發表你的秘密。</p>
      <h2 class="section-title">${query ? 'Search results' : '所有秘密'}</h2>
      <div class="posts-list" id="postsList">${postsHtml}</div>
    </div>
  `;

  res.send(layout('校草討伐區', body));
}));

// ---------- Categories + Search Page ----------
app.get('/categories', asyncRoute(async (req, res) => {
  const subs = req.submissions;
  const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 200).trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const results = subs.filter(s => s.approved && !s.deleted)
    .filter(s => !query || matchesSearch(s, query))
    .filter(s => !category || s.category === category)
    .sort(sortByVotesThenTime);
  const showResults = Boolean(query || category);
  const allCategories = categories;
  const categoryItems = allCategories.map(c => `<a href="/?category=${encodeURIComponent(c)}" class="category-item"><span class="icon">#</span>${escapeHtml(c)}</a>`).join('');

  const categoryOptions = allCategories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');

  // Collect newest 8 tags
  const tagMap = new Map();
  subs.filter(s => s.approved && !s.deleted).forEach(s => {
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

      <form action="/categories" method="GET" class="search-filters">
        <label for="categorySearch">Search opinions and comments</label>
        <input type="search" id="categorySearch" name="q" maxlength="200" value="${escapeHtml(query)}" placeholder="Keyword or tag">
        <select name="category" aria-label="Category">
          <option value="">All categories</option>
          ${categories.map(c => `<option value="${escapeHtml(c)}" ${category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
        </select>
        <button class="btn btn-primary" type="submit">Search</button>
        <a href="/categories">Clear</a>
      </form>
      ${showResults ? `<section class="search-results-list"><h2>Search results</h2>
        ${results.length ? results.map(s => `<div class="card search-result">
          <a href="/#post-${s.id}">${escapeHtml(searchLabel(s))}</a>
          ${query && countComments(s.replies) ? `<details class="comment-thread">
            <summary>Show ${countComments(s.replies)} hidden comments</summary>
            ${(s.replies || []).filter(r => !r.deleted && r.approved !== false).map(r => renderReply(r)).join('')}
          </details>` : ''}
        </div>`).join('') : '<p>No matching opinions or comments.</p>'}
      </section>` : ''}
    </div>
  `;
  res.send(layout('分類', body));
}));

// ---------- Post Page (polished rounded compose form) ----------
app.get('/post', asyncRoute(async (req, res) => {
  const subs = req.submissions;
  const allCategories = categories;
  const predefinedCategories = ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12', 'Teachers'];
  const allOptions = [...new Set([...allCategories, ...predefinedCategories])];
  const categoryOptions = allOptions.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');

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
            <label for="opinionTitle">Opinion title (optional)</label>
            <input id="opinionTitle" name="title" maxlength="120" placeholder="Enter a title" style="width:100%;padding:12px 14px;border:1px solid var(--border);border-radius:12px;background:var(--bg);color:var(--text);">
          </div>
          <div style="margin-bottom:18px;">
            <label style="font-size:12px;font-weight:900;color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px;display:block;">What's on your mind?</label>
            <textarea name="opinion" rows="4" maxlength="4000" required placeholder="Share your secret..." style="width:100%;padding:14px;border:1px solid var(--border);border-radius:12px;font-size:15px;background:var(--bg);color:var(--text);resize:vertical;"></textarea>
          </div>
          <div style="margin-bottom:24px;">
            <label style="font-size:12px;font-weight:900;color:var(--muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px;display:block;">Tags (comma-separated)</label>
            <input type="text" name="tags" placeholder="urgent, suggestion, complaint" style="width:100%;padding:12px 14px;border:1px solid var(--border);border-radius:12px;font-size:14px;background:var(--bg);color:var(--text);">
            ${tagPicker(availableTags(subs))}
          </div>
          <button class="btn btn-primary" type="submit" style="width:100%;padding:14px;font-size:15px;font-weight:900;">發表秘密</button>
        </form>
      </div>
    </div>
  `;

  res.send(layout('發秘密', body));
}));

// ---------- Legacy /submit redirect ----------
app.get('/submit', asyncRoute(async (req, res) => {
  res.redirect('/post');
}));

// ---------- Submit (POST) ----------
app.post('/submit', asyncRoute(async (req, res) => {
  const subs = req.submissions;
  const opinion = typeof req.body.opinion === 'string' ? req.body.opinion.trim() : '';
  const category = categories.includes(req.body.category) ? req.body.category : 'General';
  if (!opinion || opinion.length > 4000) return res.status(400).send('Enter 1–4000 characters.');
  const tags = cleanTags(req.body.tags);
  const newSub = {
    id: nextId(subs),
    anonymous: true,
    opinion,
    title: typeof req.body.title === 'string' ? req.body.title.trim().slice(0, 120) : '',
    category,
    tags: tags,
    time: new Date().toLocaleString(),
    approved: false,
    deleted: false,
    pinned: false,
    votes: 0,
    replies: []
  };
  subs.push(newSub);
  await writeSubmissions(req, subs);

  res.send(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>校草討伐區 - 已提交</title>
<link rel="icon" type="image/png" href="/website-icon.png">
<style>${css}</style></head>
<body><div class="container" style="max-width:420px;"><div class="card" style="text-align:center;">
<div style="font-size:28px;margin-bottom:14px;">✨</div>
<h2 style="margin-bottom:8px;">Submitted!</h2><p style="color:var(--muted);font-size:14px;">Thanks! Your secret is pending approval.</p>
<a href="/" class="btn btn-primary" style="margin-top:16px;">返回首頁</a></div></div></body></html>
  `);
}));

// ---------- Student Reply ----------
app.post('/posts/:id/reply', asyncRoute(async (req, res) => {
  const id = parseInt(req.params.id);
  const subs = req.submissions;
  const sub = subs.find(s => s.id === id);
  if (!sub) return res.status(404).send('Not found');
  const replyText = typeof req.body.reply === 'string' ? req.body.reply.trim() : '';
  if (!replyText || replyText.length > 2000) return res.status(400).send('Enter 1–2000 characters.');
  if (!sub.approved || sub.deleted) return res.status(403).send('Post unavailable');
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
  await writeSubmissions(req, subs);
  res.redirect('/');
}));

// ---------- Toggle Approve/Hide ----------
app.post('/toggle/:id', asyncRoute(async (req, res) => {
  if (!isAdmin(req)) return res.status(403).send('Invalid admin key');
  const id = parseInt(req.params.id);
  const subs = req.submissions;
  const sub = subs.find(s => s.id === id);
  if (sub) sub.approved = sub.approved !== true;
  await writeSubmissions(req, subs);
  res.redirect('/admin/dashboard');
}));

// ---------- Toggle Pin ----------
app.post('/pin/:id', asyncRoute(async (req, res) => {
  if (!isAdmin(req)) return res.status(403).send('Invalid admin key');
  const id = parseInt(req.params.id);
  const subs = req.submissions;
  const sub = subs.find(s => s.id === id);
  if (sub) sub.pinned = sub.pinned !== true;
  await writeSubmissions(req, subs);
  res.redirect('/admin/dashboard');
}));

// ---------- Delete ----------
app.post('/delete/:id', asyncRoute(async (req, res) => {
  if (!isAdmin(req)) return res.status(403).send('Invalid admin key');
  const id = parseInt(req.params.id);
  const subs = req.submissions;
  const index = subs.findIndex(s => s.id === id);
  if (index === -1) return res.status(404).send('Not found');
  // Remove the opinion and its nested comments from persistent storage.
  subs.splice(index, 1);
  await writeSubmissions(req, subs);
  res.redirect('/admin/dashboard');
}));

// ---------- Admin Reply ----------
app.post('/posts/:id/comments/:commentId/delete', asyncRoute(async (req, res) => {
  if (!isAdmin(req)) return res.status(403).send('Invalid admin key');
  if (!/^\d+$/.test(req.params.id) || !/^\d+$/.test(req.params.commentId)) return res.status(400).send('Invalid ID');
  const post = req.submissions.find(s => String(s.id) === req.params.id);
  if (!post) return res.status(404).send('Opinion not found');
  function removeComment(comments) {
    if (!Array.isArray(comments)) return false;
    const index = comments.findIndex(c => String(c.id) === req.params.commentId);
    if (index !== -1) { comments.splice(index, 1); return true; }
    return comments.some(c => removeComment(c.replies));
  }
  if (!removeComment(post.replies)) return res.status(404).send('Comment not found');
  await writeSubmissions(req, req.submissions);
  res.redirect('/admin/dashboard');
}));

app.post('/reply/:id', asyncRoute(async (req, res) => {
  if (!isAdmin(req)) return res.status(403).send('Invalid admin key');
  const id = parseInt(req.params.id);
  const subs = req.submissions;
  const sub = subs.find(s => s.id === id);
  if (!sub) return res.status(404).send('Not found');
  const replyText = typeof req.body.reply === 'string' ? req.body.reply.trim() : '';
  if (!replyText || replyText.length > 2000) return res.status(400).send('Enter 1–2000 characters.');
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
  await writeSubmissions(req, subs);
  res.redirect('/admin/dashboard');
}));

// ---------- Edit ----------
app.post('/edit/:id', asyncRoute(async (req, res) => {
  if (!isAdmin(req)) return res.status(403).send('Invalid admin key');
  const id = parseInt(req.params.id);
  const subs = req.submissions;
  const sub = subs.find(s => s.id === id);
  if (sub) {
    const opinion = typeof req.body.opinion === 'string' ? req.body.opinion.trim() : '';
    if (!opinion || opinion.length > 4000) return res.status(400).send('Enter 1–4000 characters.');
    sub.opinion = opinion;
    sub.title = typeof req.body.title === 'string' ? req.body.title.trim().slice(0, 120) : (sub.title || '');
    sub.category = categories.includes(req.body.category) ? req.body.category : 'General';
    if (typeof req.body.tags === 'string') sub.tags = cleanTags(req.body.tags);
    await writeSubmissions(req, subs);
  } else return res.status(404).send('Opinion not found');
  res.redirect('/admin/dashboard');
}));

// ---------- Search API ----------
app.get('/api/search', asyncRoute(async (req, res) => {
  const subs = req.submissions.filter(s => !s.deleted && s.approved === true);
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 200).trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  let result = q ? subs.filter(s => matchesSearch(s, q)) : subs;
  if (category) result = result.filter(s => s.category === category);
  result.sort(sortByVotesThenTime);
  res.json(result.map(({ id, title, opinion, category, tags, time, pinned, approved, deleted, votes, replies }) =>
    ({ id, title, opinion, category, tags, time, pinned, approved, deleted, votes, replies })));
}));

// ---------- Admin Login Page ----------
app.get('/admin', asyncRoute(async (req, res) => {
  res.clearCookie('admin_session', { path: '/', httpOnly: true, sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production' || !!process.env.RENDER });
    const body = `
      <div class="container" style="max-width:400px;">
        <div class="content-header">
          <a class="logo" href="/">校草討伐區</a>
          <button class="theme-toggle" id="themeToggle">🌓</button>
        </div>
        <div class="login-card">
          <h2>Admin Access</h2>
          <p class="warn">Sign in to manage submissions</p>
          ${req.query.error === '1' ? '<p role="alert" style="color:#b4233d;margin-bottom:12px;">Incorrect admin key. Please try again.</p>' : ''}
          <form method="POST" action="/admin/login">
            <label for="adminKey">Admin key</label>
            <input id="adminKey" type="password" name="key" placeholder="Admin key" required autocomplete="current-password">
            <button type="submit">Enter</button>
          </form>
          <div style="margin-top:24px;"><a class="back-link" href="/">返回首頁</a></div>
        </div>
      </div>
    `;
    res.send(layout('校草討伐區 管理', body));
}));

app.get('/admin/dashboard', asyncRoute(async (req, res) => {
  if (!isAdmin(req)) return res.redirect('/admin');
  const subs = req.submissions;
  const total = subs.length;
  const approvedCount = subs.filter(s => s.approved === true && !s.deleted).length;
  const pendingCount = subs.filter(s => s.approved === false && !s.deleted).length;
  const deletedCount = subs.filter(s => s.deleted).length;

  let list = subs.filter(s => !s.deleted);
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const q = typeof req.query.q === 'string' ? req.query.q.toLowerCase() : '';
  if (category) list = list.filter(s => s.category === category);
  if (q) list = list.filter(s => s.opinion.toLowerCase().includes(q));
  list.sort((a, b) => new Date(b.time) - new Date(a.time));

  const allCategories = categories;
  const categoryOptions = allCategories.map(c => `<option value="${escapeHtml(c)}" ${category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');

  const rows = list.map(s => {
    const isApproved = s.approved === true;
    const statusBadge = isApproved ? '<span class="badge badge-approved">Approved</span>' : '<span class="badge badge-pending">Pending</span>';
    const pinBadge = s.pinned ? '<span class="badge badge-pinned">Pinned</span>' : '';
    const votes = s.votes || 0;

    return `
    <tr id="post-data-${s.id}" style="cursor:pointer;" onclick="openDetail(${s.id})"
        data-id="${s.id}"
        data-title="${escapeHtml(s.title || '')}"
        data-tags="${escapeHtml(JSON.stringify(s.tags || []))}"
        data-opinion="${escapeHtml(s.opinion)}"
        data-category="${escapeHtml(s.category || 'General')}"
        data-time="${escapeHtml(s.time)}"
        data-approved="${isApproved}"
        data-pinned="${s.pinned}"
        data-votes="${votes}"
        data-replies="${escapeHtml(JSON.stringify((s.replies || []).filter(r => !r.deleted)))}">
      <td>#${s.id}</td>
      <td class="opinion" style="overflow-wrap:anywhere;"><button type="button" class="title-button" onclick="event.stopPropagation(); openDetail(${s.id})">${escapeHtml(s.title || 'Untitled')}</button></td>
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
  }).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:40px;">No secrets yet.</td></tr>';

  res.send(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>校草討伐區 管理</title>
<link rel="icon" type="image/png" href="/website-icon.png">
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
      <a class="btn btn-outline" href="/">View Secrets</a><form method="POST" action="/admin/logout"><button class="btn btn-outline">Log out</button></form>
    </div>
    <h2 class="admin-title">All Submissions</h2>
    <div class="admin-table-wrap">
      <table style="table-layout: fixed;">
        <thead>
          <tr>
            <th style="width:60px;">ID</th>
            <th>Title</th>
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
      <button type="button" class="close-modal" aria-label="Close details" onclick="closeDetailModal()">&times;</button>
      <h3 style="margin-bottom:16px;">Secret Details</h3>
      <div id="detailContent">
      </div>
      <form id="adminReplyForm" class="reply-form" method="POST">
        <textarea name="reply" maxlength="2000" required placeholder="Write an admin reply"></textarea>
        <button class="btn btn-primary" type="submit">Reply</button>
      </form>
    </div>
  </div>

  <!-- Edit Modal -->
  <div class="modal-overlay" id="editModal" style="display:none;">
    <div class="modal">
      <button type="button" class="close-modal" aria-label="Close editor" onclick="closeEditModal()">&times;</button>
      <h3>編輯秘密</h3>
      <form id="editForm" action="" method="POST">
        <input type="hidden" name="id" id="editId">
        <div class="form-group">
          <label for="editTitle">Opinion title</label>
          <input type="text" name="title" id="editTitle" maxlength="120">
        </div>
        <div class="form-group">
          <label>Secret text</label>
          <textarea name="opinion" id="editOpinion" required></textarea>
        </div>
        <div class="form-group">
          <label>Category</label>
          <select name="category" id="editCategory">
            ${[...new Set([...allCategories, 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12', 'Teachers'])].map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="editTags">Tags (comma-separated)</label>
          <input type="text" name="tags" id="editTags" maxlength="250">
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-outline btn-sm" onclick="closeEditModal()">Cancel</button>
          <button type="submit" class="btn btn-primary btn-sm">Save</button>
        </div>
      </form>
    </div>
  </div>

  <script>
    document.addEventListener('change', event => {
      const picker = event.target;
      if (!picker.matches('.tag-picker') || !picker.value) return;
      const field = picker.closest('form')?.querySelector('[name="tags"]');
      if (!field) return;
      const tags = field.value.split(/[,;，]+/).map(t => t.trim()).filter(Boolean);
      if (!tags.includes(picker.value) && tags.length < 5) {
        const value = [...tags, picker.value].join(', ');
        if (value.length <= 250) field.value = value;
      }
      picker.value = '';
    });
    document.getElementById('themeToggle')?.addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      document.documentElement.dataset.theme = dark ? 'light' : 'dark';
      localStorage.setItem('theme', dark ? 'light' : 'dark');
    });
    if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';

    ${escapeHtml.toString()}
    function openDetail(id) {
      const row = document.getElementById('post-data-' + id);
      const modal = document.getElementById('detailModal');
      const content = document.getElementById('detailContent');
      document.getElementById('adminReplyForm').action = '/reply/' + id;
      document.getElementById('adminReplyForm').reset();

      const title = row.dataset.title || '';
      const opinion = row.dataset.opinion;
      const category = row.dataset.category;
      const time = row.dataset.time;
      const approved = row.dataset.approved === 'true';
      const pinned = row.dataset.pinned === 'true';
      const votes = row.dataset.votes;
      const replies = JSON.parse(row.dataset.replies);

      const statusBadge = approved ? '<span class="badge badge-approved">Approved</span>' : '<span class="badge badge-pending">Pending</span>';
      const pinBadge = pinned ? '<span class="badge badge-pinned">Pinned</span>' : '';

      function renderAdminComment(r) {
        return \`
          <div class="reply" style="background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin-top:6px;">
            <div class="reply-header" style="font-size:11px;color:var(--muted);margin-bottom:4px;display:flex;justify-content:space-between;">
              <span>Anonymous</span><span>\${escapeHtml(r.time)}</span>
            </div>
            <div class="reply-text" style="color:var(--text);white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal;">\${escapeHtml(r.opinion)}</div>
            <button type="button" class="btn btn-sm btn-danger" onclick="deleteComment(\${id}, \${Number(r.id)})">Delete comment</button>
            <div style="margin-left:12px;">\${(r.replies || []).filter(child => !child.deleted).map(renderAdminComment).join('')}</div>
          </div>
        \`;
      }
      let repliesHtml = '';
      if (replies.length > 0) {
        repliesHtml = '<h4 style="font-size:13px;color:var(--text);margin-bottom:8px;">Replies:</h4>' + replies.map(renderAdminComment).join('');
      } else {
        repliesHtml = '<p style="color:var(--muted);font-size:13px;">No replies yet.</p>';
      }

      content.innerHTML = \`
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;color:var(--muted);font-size:11px;">
              <span>#\${id}</span><span>•</span><span>\${escapeHtml(time)}</span>
            </div>
            <div style="margin-top:4px;"><span class="badge badge-approved">\${statusBadge}</span><span class="badge badge-pinned">\${pinBadge}</span></div>
          </div>
          <div class="admin-actions">
            <button class="btn btn-sm \${approved ? 'btn-danger' : 'btn-success'}" onclick="togglePost(\${id})">\${approved ? 'Hide' : 'Approve'}</button>
            <button class="btn btn-sm \${pinned ? 'btn-danger' : 'btn-warning'}" onclick="togglePin(\${id})">\${pinned ? 'Unpin' : 'Pin'}</button>
            <button class="btn btn-sm btn-danger" onclick="deletePost(\${id})">Delete</button>
            <button class="btn btn-sm btn-ghost" onclick="openEditModal(\${id})">Edit</button>
          </div>
        </div>
        <h3>\${escapeHtml(title)}</h3>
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

    async function moderate(action, id) {
      try {
        const response = await fetch('/' + action + '/' + id, { method: 'POST' });
        if (!response.ok || new URL(response.url).pathname !== '/admin/dashboard') throw new Error('Request failed');
        location.reload();
      } catch {
        alert('The action could not be completed. Check your session and try again.');
      }
    }
    function togglePost(id) { moderate('toggle', id); }
    function togglePin(id) { moderate('pin', id); }
    function deletePost(id) {
      if (!confirm('Permanently delete this opinion and all its comments?')) return;
      moderate('delete', id);
    }
    async function deleteComment(postId, commentId) {
      if (!confirm('Permanently delete this comment and its replies?')) return;
      try {
        const response = await fetch('/posts/' + postId + '/comments/' + commentId + '/delete', { method: 'POST' });
        if (!response.ok || new URL(response.url).pathname !== '/admin/dashboard') throw new Error('Delete failed');
        location.reload();
      } catch {
        alert('Could not delete the comment. Check your session and try again.');
      }
    }
    function openEditModal(id) {
      const row = document.getElementById('post-data-' + id);
      const opinion = row?.dataset.opinion || '';
      const category = row?.dataset.category || 'General';
      document.getElementById('editId').value = id;
      document.getElementById('editTitle').value = row?.dataset.title || '';
      document.getElementById('editOpinion').value = opinion;
      document.getElementById('editCategory').value = category;
      document.getElementById('editTags').value = JSON.parse(row?.dataset.tags || '[]').join(', ');
      document.getElementById('editModal').style.display = 'flex';
      document.getElementById('editTitle').focus();
      document.getElementById('editForm').action = '/edit/' + id + '';
    }
    function closeEditModal() {
      document.getElementById('editModal').style.display = 'none';
    }
    function decodeEntities(str) {
      const ta = document.createElement('textarea');
      ta.innerHTML = str;
      return ta.value;
    }
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (document.getElementById('editModal').style.display === 'flex') closeEditModal();
      else if (document.getElementById('detailModal').style.display === 'flex') closeDetailModal();
    });
    window.onclick = (e) => {
      if (e.target === document.getElementById('editModal')) closeEditModal();
      if (e.target === document.getElementById('detailModal')) closeDetailModal();
    };
  </script>
`);
}));

app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  res.status(error.status || 500).send('Request failed.');
});
initializeStorage().then(() => {
  app.listen(PORT, '0.0.0.0', () => console.log('Listening on port ' + PORT));
}).catch(error => { console.error('Storage initialization failed:', error); process.exit(1); });
