const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'submissions.json');
const ADMIN_KEY = 'pakistanbombaclat2026'; // change this to your own secret key

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Make sure the data file exists
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, '[]');
}

function readSubmissions() {
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
}
function writeSubmissions(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// ---------- PUBLIC: student submission form ----------
app.get('/', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Student Opinions</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; color: #333; }
    .container { max-width: 500px; margin: 0 auto; }
    h1 { text-align: center; }
    form { display: flex; flex-direction: column; gap: 10px; background: #fff; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    input, textarea { padding: 10px; border: 1px solid #ccc; border-radius: 4px; font-size: 14px; }
    textarea { resize: vertical; }
    button { padding: 10px 16px; background: #2563eb; color: #fff; border: none; border-radius: 4px; font-size: 14px; cursor: pointer; }
    button:hover { background: #1d4ed8; }
    .ok { text-align: center; color: #166534; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Student Opinions</h1>
    <p>Share your thoughts below:</p>
    <form action="/submit" method="POST">
      <input type="text" name="name" placeholder="Your name (optional)" maxlength="50">
      <textarea name="opinion" placeholder="What's on your mind?" rows="4" required></textarea>
      <button type="submit">Post</button>
    </form>
  </div>
</body>
</html>
  `);
});

// ---------- PUBLIC: handle submission ----------
app.post('/submit', (req, res) => {
  const subs = readSubmissions();
  subs.push({
    name: (req.body.name || 'Anonymous').trim(),
    opinion: (req.body.opinion || '').trim(),
    time: new Date().toLocaleString()
  });
  writeSubmissions(subs);
  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Submitted</title>
  <style>
    body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #f5f5f5; }
    .card { background: #fff; padding: 24px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); display: inline-block; }
    .ok { color: #166534; font-weight: bold; }
  </style>
</head>
<body>
  <div class="card">
    <div class="ok">Thanks! Your opinion was submitted.</div>
    <p><a href="/">Submit another</a></p>
  </div>
</body>
</html>
  `);
});

// ---------- ADMIN: host views all submissions ----------
app.get('/admin', (req, res) => {
  // Simple key check via query param: /admin?key=opinions2026
  if (req.query.key !== ADMIN_KEY) {
    res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Admin Login</title>
  <style>
    body { font-family: Arial, sans-serif; text-align: center; padding: 60px; background: #f5f5f5; }
    .card { background: #fff; padding: 30px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); display: inline-block; }
    input { padding: 10px; font-size: 14px; width: 240px; margin-bottom: 10px; border: 1px solid #ccc; border-radius: 4px; }
    button { padding: 10px 20px; background: #2563eb; color: #fff; border: none; border-radius: 4px; cursor: pointer; }
    button:hover { background: #1d4ed8; }
    .warn { color: #b91c1c; margin-bottom: 15px; font-size: 13px; }
  </style>
</head>
<body>
  <div class="card">
    <h2>Admin Access</h2>
    <div class="warn">Enter the admin key to view all submissions</div>
    <form method="GET" action="/admin">
      <input type="password" name="key" placeholder="Admin key" required>
      <br>
      <button type="submit">Enter</button>
    </form>
  </div>
</body>
</html>
    `);
    return;
  }

  const subs = readSubmissions();
  const rows = subs.length
    ? subs.map((s, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(s.name)}</td>
        <td>${escapeHtml(s.opinion)}</td>
        <td>${escapeHtml(s.time)}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="4" style="text-align:center;color:#666;">No submissions yet.</td></tr>';

  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin - All Submissions</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; color: #333; }
    .container { max-width: 800px; margin: 0 auto; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    h1 { font-size: 20px; }
    a.logout { background: #dc2626; color: #fff; padding: 6px 12px; border-radius: 4px; text-decoration: none; font-size: 13px; }
    a.logout:hover { background: #b91c1c; }
    table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    th, td { padding: 12px 14px; text-align: left; border-bottom: 1px solid #e5e7eb; }
    th { background: #f3f4f6; font-weight: 600; color: #374151; font-size: 13px; text-transform: uppercase; }
    tr:last-child td { border-bottom: none; }
    td.opinion { max-width: 400px; white-space: pre-wrap; }
    .count { margin-bottom: 12px; color: #666; font-size: 14px; }
    .empty { text-align: center; color: #666; padding: 40px 0; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>Admin &mdash; All Submissions</h1>
      <a class="logout" href="/">Exit admin</a>
    </header>
    <div class="count">Total submissions: ${subs.length}</div>
    <table>
      <thead>
        <tr><th>#</th><th>Name</th><th>Opinion</th><th>Time</th></tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  </div>
</body>
</html>
  `);
});

function escapeHtml(text) {
  // server-side escape
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

app.listen(PORT, () => {
  console.log(`Host running at http://localhost:${PORT}`);
  console.log(`Students submit at:        http://localhost:${PORT}`);
  console.log(`You view submissions at:   http://localhost:${PORT}/admin?key=${ADMIN_KEY}`);
});
