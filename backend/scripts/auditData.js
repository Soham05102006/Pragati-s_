import { pool } from '../config/db.js';

async function auditData() {
  try {
    console.log('=== COLLEGES ===');
    const colleges = await pool.query('SELECT id, name, user_id, departments FROM colleges');
    console.log(colleges.rows);

    console.log('\n=== DEPARTMENTS ===');
    const depts = await pool.query('SELECT * FROM departments');
    console.log(depts.rows);

    console.log('\n=== DEPARTMENT_STATISTICS ===');
    const deptStats = await pool.query('SELECT * FROM department_statistics');
    console.log(deptStats.rows);

    console.log('\n=== STUDENTS ===');
    const students = await pool.query('SELECT id, college_id, name, department, course, semester, batch, cgpa, placement_status, placed_at, package FROM students');
    console.log(students.rows);

    console.log('\n=== COLLEGE_COURSES ===');
    const courses = await pool.query('SELECT id, course_name, course_code, department_id, is_active FROM college_courses');
    console.log(courses.rows);

    console.log('\n=== DEPARTMENT_COURSES ===');
    const deptCourses = await pool.query('SELECT * FROM department_courses');
    console.log(deptCourses.rows);

    console.log('\n=== PLACEMENT_DRIVES ===');
    const drives = await pool.query('SELECT id, company, role, package, status, drive_date FROM placement_drives');
    console.log(drives.rows);

    console.log('\n=== OFFERS ===');
    const offers = await pool.query('SELECT * FROM offers');
    console.log(offers.rows);

  } catch (err) {
    console.error('Audit data error:', err);
  } finally {
    await pool.end();
  }
}

auditData();

