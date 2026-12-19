const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL first.');
  const file = process.env.DATA_FILE || path.join(__dirname, 'submissions.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(data)) throw new Error('Expected an array of submissions.');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE TABLE IF NOT EXISTS app_state (id integer PRIMARY KEY, submissions jsonb NOT NULL)');
    await client.query("INSERT INTO app_state VALUES (1, '[]'::jsonb) ON CONFLICT DO NOTHING");
    const result = await client.query('SELECT submissions FROM app_state WHERE id = 1 FOR UPDATE');
    if (result.rows[0].submissions.length) throw new Error('Database already contains submissions.');
    await client.query('UPDATE app_state SET submissions = $1::jsonb WHERE id = 1', [JSON.stringify(data)]);
    await client.query('COMMIT');
    console.log('Imported ' + data.length + ' submissions.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
