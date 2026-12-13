const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'submissions.json');
const ADMIN_KEY = 'pakistanbombaclat2026'; // <-- CHANGE THIS to your own secret key

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, '[]');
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
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ========================= SHARED CSS ========================= */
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
}
body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.5;
}
.container {
  max-width: 700px;
  margin: 0 auto;
  padding: 32px 16px;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.logo {
  font-size: 28px;
  font-weight: 800;
  letter-spacing: -0.5px;
  color: var(--primary);
}
.tagline {
  color: var(--muted);
  font-size: 15px;
  margin-bottom: 26px;
}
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
.btn-outline { background: #fff; color: var(--primary); border: 1px solid var(--border); }
.btn-outline:hover { background: #f1f5f9; }
.btn-sm { padding: 6px 12px; font-size: 12px; }
.btn-danger { background: var(--danger); color: #fff; }
.btn-danger:hover { background: #b91c1c; }
.btn-success { background: var(--success); color: #fff; }
.btn-success:hover { background: #15803d; }

/* ========================= STUDENT PAGE ========================= */
form.card {
  background: var(--card);
  padding: 28px;
  border-radius: var(--radius);
  box-shadow: 0 1px 3px rgba(0,0,0,0.08), 0 4px 6px rgba(0,0,0,0.04);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 34px;
}
input, textarea {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  background: #fff;
  color: var(--text);
  transition: border 0.2s, box-shadow 0.2s;
}
input:focus, textarea:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}
textarea { resize: vertical; min-height: 110px; }
label {
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
  margin-bottom: 4px;
  display: block;
}
.section-title {
  font-size: 19px;
  font-weight: 700;
  margin-bottom: 16px;
  color: var(--text);
}
.opinion-card {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 18px;
  margin-top: 12px;
  box-shadow: 0 1px 2px rgba(0,0,0,0.05);
}
.opinion-card .name {
  font-weight: 700;
  color: var(--primary);
  font-size: 14px;
  margin-bottom: 6px;
}
.opinion-card .text {
  font-size: 15px;
  color: var(--text);
  margin-bottom: 8px;
  white-space: pre-wrap;
}
.opinion-card .time {
  font-size: 12px;
  color: var(--muted);
  display: flex;
  justify-content: flex-end;
}
.empty-state {
  text-align: center;
  padding: 40px 20px;
  color: var(--muted);
}

/* ========================= ADMIN PAGE ========================= */
.admin-container { max-width: 1000px; }
.admin-table-wrap {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0,0,0,0.08);
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
th, td {
  padding: 14px 16px;
  text-align: left;
  border-bottom: 1px solid var(--border);
}
th {
  background: #f8fafc;
  font-weight: 700;
  color: var(--muted);
  text-transform: uppercase;
  font-size: 11px;
  letter-spacing: 0.05em;
}
tbody tr:last-child td { border-bottom: none; }
tbody tr:hover { background: #f8fafc; }
td.opinion { max-width: 420px; white-space: pre-wrap; }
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

.meta-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 22px;
  color: var(--muted);
  font-size: 14px;
}
.meta-row .highlight {
  color: var(--text);
  font-weight: 600;
}

/* ========================= LOGIN PAGE ========================= */
.login-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
  background: var(--bg);
}
.login-card {
  background: var(--card);
  padding: 40px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  width: 100%;
  max-width: 380px;
  box-shadow: 0 4px 6px rgba(0,0,0,0.05);
}
.login-card h2 { margin-bottom: 20px; font-size: 22px; color: var(--text); }
.login-card p.warn { color: var(--danger); font-size: 13px; margin-bottom: 18px; }
.login-card input { width: 100%; margin-bottom: 16px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 8px; font-size: 14px; }
.login-card button { width: 100%; padding: 12px; background: var(--primary); color: #fff; border: none; border-radius: 8px; font-weight: 600; font-size: 15px; cursor: pointer; }
.login-card button:hover { background: var(--primary-hover); }

.back-link {
  display: inline-block;
  margin-top: 10px;
  font-size: 13px;
  color: var(--primary);
  text-decoration: none;
}
.back-link:hover { text-decoration: underline; }
`;

/* ========================= STUDENT PAGE ========================= */
app.get('/', (req, res) => {
  const subs = readSubmissions();
  const approved = subs.filter(s => s.approved === true);

  const cards = approved.length
    ? approved.map((s) => `
      <div class="opinion-card">
        <div class="name">${escapeHtml(s.name || 'Anonymous')}</div>
        <div class="text">${escapeHtml(s.opinion)}</div>
        <div class="time">${escapeHtml(s.time)}</div>
      </div>
    `).join('')
    : '<div class="empty-state">No approved opinions yet.</div>';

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
      <div class="logo">Student<span style="color:var(--text)">Opinions</span></div>
      <a class="btn btn-outline btn-sm" href="/admin?key=${ADMIN_KEY}">Admin</a>
    </header>
    <p class="tagline">Share your thoughts below. Submissions appear after approval.</p>

    <form class="card" action="/submit" method="POST">
      <label>Your name (optional)</label>
      <input type="text" name="name" placeholder="e.g. Alex" maxlength="50">
      <label>What's on your mind?</label>
      <textarea name="opinion" rows="4" required></textarea>
      <button class="btn btn-primary" type="submit">Post</button>
    </form>

    <h2 class="section-title">Approved Opinions</h2>
    <div id="opinions-list">${cards}</div>
  </div>
</body>
</html>
  `);
});

/* ========================= HANDLE SUBMISSION ========================= */
app.post('/submit', (req, res) => {
  const subs = readSubmissions();
  subs.push({
    id: nextId(subs),
    name: (req.body.name || 'Anonymous').trim(),
    opinion: (req.body.opinion || '').trim(),
    time: new Date().toLocaleString(),
    approved: false
  });
  writeSubmissions(subs);
  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Submitted</title>
  <style>${css}</style>
</head>
<body>
  <div class="container" style="max-width:420px;">
    <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:32px;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,0.08);">
      <div style="font-size:24px;margin-bottom:12px;">&#10004;</div>
      <h2 style="margin-bottom:8px;">Submitted!</h2>
      <p style="color:var(--muted);font-size:14px;">Thanks! Your opinion is pending approval.</p>
      <a href="/" class="btn btn-primary btn-sm" style="margin-top:16px;">Submit another</a>
    </div>
  </div>
</body>
</html>
  `);
});

/* ========================= ADMIN PAGE ========================= */
app.get('/admin', (req, res) => {
  if (req.query.key !== ADMIN_KEY) {
    return res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Login</title>
  <style>${css}</style>
</head>
<body>
  <div class="login-wrap">
    <div class="login-card">
      <h2>Admin Access</h2>
      <p class="warn">Enter the admin key to manage submissions</p>
      <form method="GET" action="/admin">
        <input type="password" name="key" placeholder="Admin key" required autocomplete="off">
        <button type="submit">Enter</button>
      </form>
      <div style="margin-top:18px;">
        <a class="back-link" href="/">Back to student page</a>
      </div>
    </div>
  </div>
</body>
</html>
    `);
    return;
  }

  const subs = readSubmissions();
  const approvedCount = subs.filter(s => s.approved === true).length;

  const rows = subs.length
    ? subs.map((s) => {
      const isApproved = s.approved === true;
      return `
      <tr>
        <td>#${s.id}</td>
        <td><strong>${escapeHtml(s.name || 'Anonymous')}</strong></td>
        <td class="opinion">${escapeHtml(s.opinion)}</td>
        <td>${escapeHtml(s.time)}</td>
        <td><span class="badge ${isApproved ? 'badge-approved' : 'badge-pending'}">${isApproved ? 'Approved' : 'Pending'}</span></td>
        <td>
          <form method="POST" action="/toggle/${s.id}?key=${ADMIN_KEY}" style="margin:0;display:inline;">
            <button type="submit" class="btn btn-sm ${isApproved ? 'btn-danger' : 'btn-success'}">
              ${isApproved ? 'Hide' : 'Approve'}
            </button>
          </form>
        </td>
      </tr>
    `;
    }).join('')
    : '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:24px;">No submissions yet.</td></tr>';

  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin - Manage Submissions</title>
  <style>${css}</style>
</head>
<body>
  <div class="admin-container container">
    <header>
      <div class="logo">Admin<span style="color:var(--text)">Panel</span></div>
      <a class="btn btn-outline btn-sm" href="/">View student page</a>
    </header>
    <div class="meta-row">
      <span class="highlight">Total:</span> <span>${subs.length}</span>
      <span class="highlight">Approved:</span> <span>${approvedCount}</span>
    </div>

    <div class="admin-table-wrap">
      <table>
        <thead>
          <tr>
            <th style="width:60px;">ID</th>
            <th style="width:140px;">Name</th>
            <th>Opinion</th>
            <th style="width:170px;">Time</th>
            <th style="width:110px;">Status</th>
            <th style="width:110px;">Action</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>
  `);
});

/* ========================= TOGGLE APPROVE / HIDE ========================= */
app.post('/toggle/:id', (req, res) => {
  if (req.query.key !== ADMIN_KEY) {
    return res.status(403).send('Invalid admin key');
  }
  const id = parseInt(req.params.id);
  const subs = readSubmissions();
  const sub = subs.find(s => s.id === id);
  if (sub) {
    sub.approved = sub.approved !== true;
    writeSubmissions(subs);
  }
  res.redirect(`/admin?key=${ADMIN_KEY}`);
});

app.listen(PORT, () => {
  console.log(`Host running at http://localhost:${PORT}`);
  console.log(`Students:      http://localhost:${PORT}`);
  console.log(`Admin panel:   http://localhost:${PORT}/admin?key=${ADMIN_KEY}`);
});
