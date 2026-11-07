import { pool } from '../config/db.js';

async function test(collegeId) {
  const query = `
    SELECT
      d.id,
      d.name,
      d.code,
      d.hod,
      d.description,
      d.is_active,
      d.created_at,
      d.updated_at,
      COUNT(DISTINCT s.id) FILTER (WHERE s.college_id = $1)::int AS total_students,
      COUNT(DISTINCT c.id) FILTER (WHERE c.is_active = TRUE)::int AS total_courses
    FROM departments d
    LEFT JOIN students s ON (s.department_id = d.id OR LOWER(TRIM(s.department)) = LOWER(TRIM(d.name))) AND s.college_id = $1
    LEFT JOIN college_courses c ON c.department_id = d.id
    GROUP BY d.id
    ORDER BY d.name
  `;
  const res = await pool.query(query, [collegeId]);
  console.log('Result for collegeId =', collegeId);
  console.table(res.rows.map(r => ({
    name: r.name,
    code: r.code,
    total_students: r.total_students,
    total_courses: r.total_courses
  })));
  
  const sumStudents = res.rows.reduce((sum, r) => sum + r.total_students, 0);
  const sumCourses = res.rows.reduce((sum, r) => sum + r.total_courses, 0);
  console.log(`Sum Students: ${sumStudents}, Sum Courses: ${sumCourses}`);
  await pool.end();
}

test(2).catch(console.error);

