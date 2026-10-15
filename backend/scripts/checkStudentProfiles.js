import { pool } from '../config/db.js';

async function check() {
  const res = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'student_profiles' ORDER BY ordinal_position;");
  console.log('COLUMNS:', res.rows.map(r => r.column_name));
  process.exit(0);
}

check().catch(err => {
  console.error(err);
  process.exit(1);
});
