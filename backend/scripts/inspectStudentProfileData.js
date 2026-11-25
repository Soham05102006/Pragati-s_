import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

async function check() {
  console.log('--- College 2 Students ---');
  const c2Students = await pool.query(`
    SELECT id, user_id, college_id, name, full_name, email, phone, gender, department, course, semester, batch, cgpa, placement_status, address, skills, placed_at, package
    FROM students
    WHERE college_id = 2
    ORDER BY id;
  `);
  console.table(c2Students.rows);

  const studentIds = c2Students.rows.map(s => s.id);

  console.log('\n--- student_academic_details Columns & Data ---');
  try {
    const acadCols = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'student_academic_details';
    `);
    console.table(acadCols.rows);

    const acadRows = await pool.query(`
      SELECT * FROM student_academic_details WHERE student_id = ANY($1::int[]);
    `, [studentIds]);
    console.log('Acad rows for College 2 students:', acadRows.rows);
  } catch (e) {
    console.log('student_academic_details query error:', e.message);
  }

  console.log('\n--- student_skills Data ---');
  try {
    const skillCols = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'student_skills';
    `);
    console.table(skillCols.rows);

    const skillRows = await pool.query(`
      SELECT * FROM student_skills WHERE student_id = ANY($1::int[]);
    `, [studentIds]);
    console.log('Skill rows for College 2 students:', skillRows.rows);
  } catch (e) {
    console.log('student_skills query error:', e.message);
  }

  console.log('\n--- student_certifications Data ---');
  try {
    const certCols = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'student_certifications';
    `);
    console.table(certCols.rows);

    const certRows = await pool.query(`
      SELECT * FROM student_certifications WHERE student_id = ANY($1::int[]);
    `, [studentIds]);
    console.log('Cert rows for College 2 students:', certRows.rows);
  } catch (e) {
    console.log('student_certifications query error:', e.message);
  }

  console.log('\n--- student_projects Data ---');
  try {
    const projRows = await pool.query(`
      SELECT * FROM student_projects WHERE student_id = ANY($1::int[]);
    `, [studentIds]);
    console.log('Project rows for College 2 students:', projRows.rows);
  } catch (e) {
    console.log('student_projects query error:', e.message);
  }

  console.log('\n--- Placement Applications/Interviews/Offers ---');
  try {
    const apps = await pool.query(`
      SELECT * FROM job_applications WHERE student_id = ANY($1::int[]);
    `, [studentIds]);
    console.log('job_applications:', apps.rows);
  } catch (e) {
    console.log('job_applications error:', e.message);
  }

  try {
    const noms = await pool.query(`
      SELECT * FROM student_nominations WHERE student_id = ANY($1::int[]);
    `, [studentIds]);
    console.log('student_nominations:', noms.rows);
  } catch (e) {
    console.log('student_nominations error:', e.message);
  }

  try {
    const driveNoms = await pool.query(`
      SELECT * FROM drive_nominations WHERE student_id = ANY($1::int[]);
    `, [studentIds]);
    console.log('drive_nominations:', driveNoms.rows);
  } catch (e) {
    console.log('drive_nominations error:', e.message);
  }

  process.exit(0);
}

check().catch(e => { console.error(e); process.exit(1); });

