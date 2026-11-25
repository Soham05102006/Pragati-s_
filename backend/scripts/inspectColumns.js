import { pool } from '../config/db.js';

async function main() {
  const tables = ['departments', 'department_statistics', 'college_courses', 'students', 'colleges'];
  for (const t of tables) {
    const res = await pool.query(
      `SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position`,
      [t]
    );
    console.log(t + ':', res.rows.map(r => `${r.column_name} (${r.data_type})`).join(', '));
  }
  await pool.end();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

