import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const sqlFile = path.join(__dirname, '../migrations/063_link_student_departments.sql');
  const sql = fs.readFileSync(sqlFile, 'utf8');
  console.log('Running migration 063...');
  await pool.query(sql);
  console.log('Migration 063 executed successfully.');

  // Verify backfilled departments
  const res = await pool.query(`
    SELECT s.id, s.college_id, s.name, s.department, s.department_id, d.name AS dept_name
    FROM students s
    LEFT JOIN departments d ON s.department_id = d.id
    WHERE s.college_id = 2
  `);
  console.log('College 2 students with linked departments:', res.rows);
  await pool.end();
}

main().catch(err => {
  console.error('Migration error:', err);
  process.exit(1);
});

