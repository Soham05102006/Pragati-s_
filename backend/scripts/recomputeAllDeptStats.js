import { pool } from '../config/db.js';
import * as statsModel from '../models/college.departmentstatistics.models.js';

async function main() {
  const { rows: depts } = await pool.query('SELECT id, name FROM departments');
  console.log(`Recomputing statistics for ${depts.length} departments...`);
  for (const d of depts) {
    const res = await statsModel.recomputeDepartmentStatistics(d.id);
    console.log(`Dept ${d.id} (${d.name}): total_students = ${res.total_students}, total_courses = ${res.total_courses}`);
  }
  await pool.end();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

