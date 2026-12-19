const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const vm = require('node:vm');

test('public feed and authenticated moderation', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'opinions-test-'));
  const port = await new Promise(resolve => {
    const socket = net.createServer();
    socket.listen(0, '127.0.0.1', () => {
      const port = socket.address().port;
      socket.close(() => resolve(port));
    });
  });
  const child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, NODE_ENV: 'test', RENDER: '', DATABASE_URL: '',
      PUBLIC_ORIGIN: '', ADMIN_KEY: 'test-secret-long-enough', DATA_FILE: path.join(dir, 'data.json'), PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let errors = '';
  child.stderr.on('data', chunk => { errors += chunk; });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Startup timeout: ' + errors)), 10000);
      child.stdout.on('data', chunk => {
        if (String(chunk).includes('Listening')) { clearTimeout(timer); resolve(); }
      });
      child.once('exit', code => { clearTimeout(timer); reject(new Error('Server exited: ' + code + errors)); });
    });
    const base = 'http://127.0.0.1:' + port;
    const post = (url, body = {}, cookie = '') => fetch(base + url, {
      method: 'POST', redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...(cookie ? { Cookie: cookie } : {}) },
      body: new URLSearchParams(body)
    });
    const checkScripts = html => {
      for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);
    };
    const home = await (await fetch(base)).text();
    assert.match(home, /rel="icon" type="image\/png" href="\/website-icon.png"/);
    const icon = await fetch(base + '/website-icon.png');
    assert.equal(icon.status, 200);
    assert.match(icon.headers.get('content-type'), /image\/png/);
    assert.match(home, /校草討伐區/);
    checkScripts(home);
    checkScripts(await (await fetch(base + '/categories')).text());
    for (const route of ['/post', '/categories?q=anything', '/admin']) {
      const response = await fetch(base + route);
      assert.equal(response.status, 200, route);
      checkScripts(await response.text());
    }
    assert.equal((await fetch(base + '/submit', {
      method: 'POST', headers: { Origin: 'https://untrusted.example', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ opinion: 'Rejected' })
    })).status, 403);
    const badLogin = await post('/admin/login', { key: 'incorrect' });
    assert.equal(badLogin.headers.get('location'), '/admin?error=1');
    assert.match(await (await fetch(base + '/admin?error=1')).text(), /Incorrect admin key/);
    assert.equal((await fetch(base + '/server.js')).status, 404);
    assert.equal((await fetch(base + '/submissions.json')).status, 404);
    assert.equal((await post('/toggle/1')).status, 403);
    const compose = await (await fetch(base + '/post')).text();
    assert.match(compose, /name="title"/);
    assert.doesNotMatch(compose, /§\{tagPicker/);
    assert.equal((await post('/submit', { title: 'Library hours', opinion: 'Test secret', category: 'Grade 8', tags: 'library' })).status, 200);
    const id = JSON.parse(fs.readFileSync(path.join(dir, 'data.json'), 'utf8'))[0].id;
    assert.deepEqual(await (await fetch(base + '/api/search')).json(), []);
    const login = await post('/admin/login', { key: 'test-secret-long-enough' });
    assert.equal(login.headers.get('location'), '/admin/dashboard');
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const gate = await fetch(base + '/admin', { headers: { Cookie: cookie } });
    assert.match(await gate.text(), /name="key"/);
    assert.match(gate.headers.get('set-cookie'), /admin_session=;/);
    const denied = await fetch(base + '/admin/dashboard', { redirect: 'manual' });
    assert.equal(denied.headers.get('location'), '/admin');
    const admin = await (await fetch(base + '/admin/dashboard', { headers: { Cookie: cookie } })).text();
    assert.match(admin, /Test secret/);
    assert.match(admin, /<th>Title<\/th>/);
    const titleCell = admin.match(/<td class="opinion"[^>]*>(.*?)<\/td>/s)[1];
    assert.match(titleCell, /class="title-button"[^>]*>Library hours<\/button>/);
    assert.doesNotMatch(titleCell, /Test secret/);
    checkScripts(admin);
    assert.equal((await post('/toggle/' + id, {}, cookie)).status, 302);
    const byTitle = await (await fetch(base + '/api/search?q=Library%20hours')).json();
    assert.equal(byTitle[0].title, 'Library hours');
    assert.match(await (await fetch(base)).text(), /class="post-title">Library hours/);
    assert.equal((await (await fetch(base + '/api/search?q=Test')).json()).length, 1);
    assert.equal((await post('/posts/' + id + '/reply', {
      reply: 'A reply\nwith another line', title: 'Ignored title', tags: 'ignored'
    })).status, 302);
    const found = await (await fetch(base + '/api/search?q=another%20reply')).json();
    assert.equal(found.length, 1);
    assert.equal(found[0].replies[0].title, undefined);
    assert.equal(found[0].replies[0].tags, undefined);
    assert.equal((await (await fetch(base + '/api/search?q=library')).json()).length, 1);
    const updatedHome = await (await fetch(base)).text();
    assert.match(updatedHome, /<details class="comment-thread">/);
    assert.match(updatedHome, /Show 1 hidden comment/);
    assert.match(updatedHome, /another line/);
    assert.doesNotMatch(updatedHome, /name="title"/);
    const searchPage = await (await fetch(base + '/categories?q=another%20reply')).text();
    assert.match(searchPage, /another line/);
    const missingPage = await (await fetch(base + '/categories?q=missingword')).text();
    assert.match(missingPage, /No matching opinions or comments/);
    assert.doesNotMatch(updatedHome, /id="categorySearch"/);
    assert.doesNotMatch(updatedHome, /name="q"/);
    const updatedAdmin = await (await fetch(base + '/admin/dashboard', { headers: { Cookie: cookie } })).text();
    checkScripts(updatedAdmin);
    assert.match(updatedAdmin, /overflow-wrap:anywhere/);
    assert.equal((await post('/edit/' + id, { title: 'Updated title', opinion: 'Edited', category: 'Teachers', tags: 'updated, school' }, cookie)).status, 302);
    const edited = (await (await fetch(base + '/api/search?q=Updated%20title')).json())[0];
    assert.equal(edited.opinion, 'Edited');
    assert.equal(edited.category, 'Teachers');
    assert.deepEqual(edited.tags, ['updated', 'school']);
    assert.equal((await post('/edit/' + id, { opinion: 'Unauthorized' })).status, 403);
    assert.equal((await post('/reply/' + id, { reply: 'Admin response' }, cookie)).status, 302);
    const comments = (await (await fetch(base + '/api/search?q=Updated%20title')).json())[0].replies;
    const deleteComment = '/posts/' + id + '/comments/' + comments[0].id + '/delete';
    assert.equal((await post(deleteComment)).status, 403);
    assert.equal((await post(deleteComment, {}, cookie)).status, 302);
    const remaining = (await (await fetch(base + '/api/search?q=Updated%20title')).json())[0].replies;
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].opinion, 'Admin response');
    assert.equal((await post(deleteComment, {}, cookie)).status, 404);
    assert.equal((await post('/pin/' + id, {}, cookie)).status, 302);
    assert.equal((await post('/delete/' + id, {}, cookie)).status, 302);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'data.json'), 'utf8')), []);
    assert.equal((await post('/delete/' + id, {}, cookie)).status, 404);
    assert.deepEqual(await (await fetch(base + '/api/search')).json(), []);
  } finally {
    const stopped = new Promise(resolve => child.once('close', resolve));
    child.kill();
    await stopped;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
