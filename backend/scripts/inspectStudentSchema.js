import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

async function check() {
  const tablesRes = await pool.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name;
  `);
  console.log('Tables:', tablesRes.rows.map(r => r.table_name).join(', '));
  
  const studentCols = await pool.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'students'
    ORDER BY ordinal_position;
  `);
  console.log('\nStudents Columns:');
  console.table(studentCols.rows);

  const studentRows = await pool.query(`
    SELECT * FROM students LIMIT 5;
  `);
  console.log('\nSample Student Rows:');
  console.log(studentRows.rows);

  // Check student academics, attendance, interviews, placements tables if any
  const relatedTables = tablesRes.rows
    .map(r => r.table_name)
    .filter(t => t.includes('student') || t.includes('academic') || t.includes('interview') || t.includes('placement') || t.includes('nomination') || t.includes('offer') || t.includes('skill'));
  console.log('\nRelated Tables:', relatedTables);

  process.exit(0);
}
check().catch(e => { console.error(e); process.exit(1); });
