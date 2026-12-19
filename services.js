const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const key = process.env.ADMIN_KEY || '';
const production = process.env.NODE_ENV === 'production' || !!process.env.RENDER;
const dataFile = process.env.DATA_FILE || path.join(__dirname, 'submissions.json');
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;
if (pool) pool.on('error', error => console.error('Idle database connection failed:', error.message));

function equal(a, b) {
  const hash = value => crypto.createHash('sha256').update(String(value)).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
}
function sign(value) {
  return crypto.createHmac('sha256', key).update(value).digest('hex');
}
function isAdmin(req) {
  if (!key) return false;
  const cookie = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith('admin_session='));
  if (!cookie) return false;
  const [expiry, nonce, signature, extra] = cookie.slice('admin_session='.length).split('.');
  if (!expiry || !nonce || !signature || extra || !/^\d+$/.test(expiry) || Number(expiry) <= Date.now()) return false;
  return equal(signature, sign(expiry + '.' + nonce));
}
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: production, path: '/' };
const attempts = new Map();
function installSecurity(app) {
  if (production && key.length < 16) throw new Error('Set ADMIN_KEY to a secret of at least 16 characters.');
  if (production && !pool) throw new Error('Set DATABASE_URL for persistent production storage.');
  if (process.env.RENDER) app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'POST' && req.get('origin')) {
      try {
        const origin = new URL(req.get('origin'));
        const expected = process.env.PUBLIC_ORIGIN;
        if (expected ? origin.origin !== new URL(expected).origin : origin.host !== req.get('host')) {
          return res.status(403).send('Invalid origin');
        }
      } catch { return res.status(403).send('Invalid origin'); }
    }
    next();
  });
  app.post('/admin/login', (req, res) => {
    const now = Date.now();
    for (const [ip, entry] of attempts) if (entry.until < now) attempts.delete(ip);
    let entry = attempts.get(req.ip) || { count: 0, until: now + 900000 };
    if (entry.count >= 10) return res.status(429).send('Too many attempts. Try again later.');
    if (!key || !equal(req.body.key || '', key)) {
      entry.count++;
      attempts.set(req.ip, entry);
      return res.redirect('/admin?error=1');
    }
    attempts.delete(req.ip);
    const value = (now + 28800000) + '.' + crypto.randomBytes(24).toString('hex');
    res.cookie('admin_session', value + '.' + sign(value), { ...cookieOptions, maxAge: 28800000 });
    res.redirect('/admin/dashboard');
  });
  app.post('/admin/logout', (req, res) => {
    res.clearCookie('admin_session', cookieOptions);
    res.redirect('/admin');
  });
}

async function initializeStorage() {
  if (!pool) return;
  await pool.query('CREATE TABLE IF NOT EXISTS app_state (id integer PRIMARY KEY, submissions jsonb NOT NULL)');
  await pool.query("INSERT INTO app_state VALUES (1, '[]'::jsonb) ON CONFLICT DO NOTHING");
}
function installStorage(app) {
  app.use(async (req, res, next) => {
    if (!pool) {
      try {
        req.submissions = fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : [];
        return next();
      } catch (error) { return next(error); }
    }
    let client;
    try {
      if (req.method === 'POST') {
        client = await pool.connect();
        await client.query('BEGIN');
        const result = await client.query('SELECT submissions FROM app_state WHERE id = 1 FOR UPDATE');
        req.db = client;
        req.submissions = result.rows[0].submissions;
        const cleanup = () => {
          if (!req.db) return;
          req.db = null;
          client.query('ROLLBACK').finally(() => client.release()).catch(console.error);
        };
        res.once('finish', cleanup);
        res.once('close', cleanup);
      } else {
        const result = await pool.query('SELECT submissions FROM app_state WHERE id = 1');
        req.submissions = result.rows[0].submissions;
      }
      next();
    } catch (error) {
      if (client) { await client.query('ROLLBACK').catch(() => {}); client.release(); }
      next(error);
    }
  });
}
async function writeSubmissions(req, data) {
  if (req.db) {
    const client = req.db;
    await client.query('UPDATE app_state SET submissions = $1::jsonb WHERE id = 1', [JSON.stringify(data)]);
    await client.query('COMMIT');
    req.db = null;
    client.release();
  } else {
    if (pool) throw new Error('Database transaction is unavailable.');
    fs.writeFileSync(dataFile + '.tmp', JSON.stringify(data, null, 2));
    fs.renameSync(dataFile + '.tmp', dataFile);
  }
}
module.exports = { installSecurity, installStorage, initializeStorage, writeSubmissions, isAdmin };
