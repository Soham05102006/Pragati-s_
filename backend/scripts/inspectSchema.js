import { pool } from '../config/db.js';

async function main() {
  try {
    const depts = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'departments'");
    console.log('departments columns:', depts.rows.map(r => `${r.column_name} (${r.data_type})`));
    
    const colleges = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'colleges'");
    console.log('colleges columns:', colleges.rows.map(r => `${r.column_name} (${r.data_type})`));

    const students = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'students'");
    console.log('students columns:', students.rows.map(r => `${r.column_name} (${r.data_type})`));

    const deptCourses = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'college_courses'");
    console.log('college_courses columns:', deptCourses.rows.map(r => `${r.column_name} (${r.data_type})`));

    // Also inspect sample records in departments
    const sampleDepts = await pool.query("SELECT * FROM departments LIMIT 5");
    console.log('Sample departments:', sampleDepts.rows);

    // Also inspect sample records in colleges
    const sampleColleges = await pool.query("SELECT id, name, user_id, departments FROM colleges LIMIT 5");
    console.log('Sample colleges:', sampleColleges.rows);

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
  }
}

main();

