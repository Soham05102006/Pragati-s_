import { pool } from '../config/db.js';

async function audit() {
  try {
    const tablesRes = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);
    console.log('=== TABLES IN PUBLIC SCHEMA ===');
    console.log(tablesRes.rows.map(r => r.table_name));

    // Specifically inspect columns of key tables
    const keyTables = [
      'colleges',
      'college_profiles',
      'students',
      'departments',
      'college_courses',
      'department_courses',
      'department_statistics',
      'placement_drives',
      'drive_eligibility',
      'drive_nominations',
      'student_nominations',
      'shortlisted_students',
      'company_offers',
      'offers',
      'companies',
      'job_postings',
      'interviews',
      'announcements',
      'college_analytics'
    ];

    console.log('\n=== COLUMNS OF KEY TABLES ===');
    for (const t of keyTables) {
      const cols = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1
        ORDER BY ordinal_position;
      `, [t]);
      if (cols.rows.length > 0) {
        console.log(`\nTable: ${t}`);
        console.log(cols.rows.map(c => `${c.column_name} (${c.data_type})`).join(', '));
      } else {
        console.log(`\nTable: ${t} DOES NOT EXIST`);
      }
    }

  } catch (err) {
    console.error('Audit schema error:', err);
  } finally {
    await pool.end();
  }
}

audit();

