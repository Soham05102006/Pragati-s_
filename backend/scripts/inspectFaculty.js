import { pool } from '../config/db.js';

async function main() {
  const m = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'mentors'");
  console.log('mentors columns:', m.rows.map(r => r.column_name));
  const count = await pool.query("SELECT count(*)::int as count FROM mentors");
  console.log('mentors count:', count.rows[0].count);

  const internships = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_name ILIKE '%intern%'");
  console.log('internship tables:', internships.rows.map(r => r.table_name));

  await pool.end();
}

main().catch(console.error);

