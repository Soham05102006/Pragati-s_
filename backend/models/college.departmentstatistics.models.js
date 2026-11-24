// 
import { pool } from "../config/db.js";

/**
 * Location: backend/models/college.departmentstatistics.models.js
 */

export const getDepartmentStatistics = async (departmentId = null) => {
  if (departmentId) {
    const { rows } = await pool.query(
      `
      SELECT
        ds.*,
        d.name AS department_name,
        d.code AS department_code
      FROM department_statistics ds
      JOIN departments d ON d.id = ds.department_id
      WHERE ds.department_id = $1
      `,
      [departmentId]
    );

    return rows[0] || null;
  }

  const { rows } = await pool.query(
    `
    SELECT
      ds.*,
      d.name AS department_name,
      d.code AS department_code
    FROM department_statistics ds
    JOIN departments d ON d.id = ds.department_id
    ORDER BY d.name
    `
  );

  return rows;
};

// Update editable statistics.
// Student count is deliberately NOT accepted here.
export const updateDepartmentStatistics = async (
  departmentId,
  {
    totalCourses,
    totalFaculty,
    averageCredits,
  }
) => {
  const existing = await getDepartmentStatistics(departmentId);

  const values = [
    totalCourses ?? existing?.total_courses ?? 0,
    existing?.total_students ?? 0,
    totalFaculty ?? existing?.total_faculty ?? 0,
    averageCredits ?? existing?.average_credits ?? 0,
  ];

  const { rows } = await pool.query(
    `
    INSERT INTO department_statistics (
      department_id,
      total_courses,
      total_students,
      total_faculty,
      average_credits,
      updated_at
    )
    VALUES ($1, $2, $3, $4, $5, NOW())

    ON CONFLICT (department_id)
    DO UPDATE SET
      total_courses = EXCLUDED.total_courses,
      total_faculty = EXCLUDED.total_faculty,
      average_credits = EXCLUDED.average_credits,
      updated_at = NOW()

    RETURNING *
    `,
    [departmentId, ...values]
  );

  return rows[0];
};

// Recalculate statistics from actual database records.
export const recomputeDepartmentStatistics = async (departmentId) => {
  const { rows: aggregateRows } = await pool.query(
    `
    SELECT
      COUNT(*)::INT AS total_courses,
      COALESCE(AVG(c.credits), 0)::NUMERIC(4,2) AS average_credits
    FROM college_courses c
    WHERE c.department_id = $1
      AND c.is_active = TRUE
    `,
    [departmentId]
  );

  const { rows: studentRows } = await pool.query(
    `
    SELECT COUNT(*)::INT AS total_students
    FROM students s
    JOIN departments d ON d.id = $1
    WHERE
      (
        s.department_id = d.id
        OR (
          s.department_id IS NULL
          AND
          CASE
            WHEN REGEXP_REPLACE(LOWER(TRIM(COALESCE(s.department, ''))), '[^a-z0-9]', '', 'g')
              IN ('computerscience', 'computerscienceengineering', 'cs')
              THEN 'computerscience'

            WHEN REGEXP_REPLACE(LOWER(TRIM(COALESCE(s.department, ''))), '[^a-z0-9]', '', 'g')
              IN ('informationtechnology', 'it')
              THEN 'informationtechnology'

            WHEN REGEXP_REPLACE(LOWER(TRIM(COALESCE(s.department, ''))), '[^a-z0-9]', '', 'g')
              IN ('mechanical', 'mechanicalengineering')
              THEN 'mechanical'

            ELSE REGEXP_REPLACE(LOWER(TRIM(COALESCE(s.department, ''))), '[^a-z0-9]', '', 'g')
          END
          =
          CASE
            WHEN REGEXP_REPLACE(LOWER(TRIM(COALESCE(d.name, ''))), '[^a-z0-9]', '', 'g')
              IN ('computerscience', 'computerscienceengineering', 'cs')
              THEN 'computerscience'

            WHEN REGEXP_REPLACE(LOWER(TRIM(COALESCE(d.name, ''))), '[^a-z0-9]', '', 'g')
              IN ('informationtechnology', 'it')
              THEN 'informationtechnology'

            WHEN REGEXP_REPLACE(LOWER(TRIM(COALESCE(d.name, ''))), '[^a-z0-9]', '', 'g')
              IN ('mechanical', 'mechanicalengineering')
              THEN 'mechanical'

            ELSE REGEXP_REPLACE(LOWER(TRIM(COALESCE(d.name, ''))), '[^a-z0-9]', '', 'g')
          END
        )
      )
      AND (
        d.college_id IS NULL
        OR s.college_id = d.college_id
      )
    `,
    [departmentId]
  );

  const existing = await getDepartmentStatistics(departmentId);

  const totalCourses = Number(aggregateRows[0]?.total_courses) || 0;
  const averageCredits = Number(aggregateRows[0]?.average_credits) || 0;
  const totalStudents = Number(studentRows[0]?.total_students) || 0;
  const totalFaculty = Number(existing?.total_faculty) || 0;

  const { rows } = await pool.query(
    `
    INSERT INTO department_statistics (
      department_id,
      total_courses,
      total_students,
      total_faculty,
      average_credits,
      updated_at
    )
    VALUES ($1, $2, $3, $4, $5, NOW())

    ON CONFLICT (department_id)
    DO UPDATE SET
      total_courses = EXCLUDED.total_courses,
      total_students = EXCLUDED.total_students,
      total_faculty = EXCLUDED.total_faculty,
      average_credits = EXCLUDED.average_credits,
      updated_at = NOW()

    RETURNING *
    `,
    [
      departmentId,
      totalCourses,
      totalStudents,
      totalFaculty,
      averageCredits,
    ]
  );

  return rows[0];
};

export default {
  getDepartmentStatistics,
  updateDepartmentStatistics,
  recomputeDepartmentStatistics,
};
