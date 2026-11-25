import { pool } from '../config/db.js';

async function run() {
  try {
    const colleges = await pool.query('SELECT id, name, user_id FROM colleges');
    console.log('--- Colleges ---');
    console.log(colleges.rows);

    const users = await pool.query("SELECT id, email, role FROM users WHERE role = 'college'");
    console.log('--- College Users ---');
    console.log(users.rows);

    const viewDef = await pool.query("SELECT definition FROM pg_views WHERE viewname = 'eligible_students'");
    console.log('--- eligible_students view definition ---');
    console.log(viewDef.rows[0]?.definition);

    const totalStudents = await pool.query(`
      SELECT college_id, 
             count(*) as total, 
             count(*) FILTER (WHERE cgpa >= 7.0) as cgpa_7plus, 
             count(*) FILTER (WHERE placement_status != 'Placed') as not_placed 
      FROM students 
      GROUP BY college_id
    `);
    console.log('--- Students by college_id ---');
    console.log(totalStudents.rows);

    const eligibleViewCount = await pool.query('SELECT count(*) FROM eligible_students');
    console.log('--- Count in eligible_students view ---');
    console.log(eligibleViewCount.rows[0]);

    const allEligible = await pool.query('SELECT id, name, enrollment_no, college_id, cgpa, placement_status FROM eligible_students');
    console.log('--- All eligible_students rows ---');
    console.log(allEligible.rows);

    const nominations = await pool.query('SELECT id, student_id, company_name, status FROM student_nominations');
    console.log('--- Nominations ---');
    console.log('Count:', nominations.rows.length, nominations.rows);

    const shortlists = await pool.query('SELECT id, student_id, status FROM shortlisted_students');
    console.log('--- Shortlists ---');
    console.log('Count:', shortlists.rows.length, shortlists.rows);
  } catch (err) {
    console.error('Diagnostic error:', err);
  } finally {
    await pool.end();
  }
}

run();
