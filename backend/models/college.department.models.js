import { pool } from "../config/db.js";

/**
 * Location: backend/models/college.department.models.js
 */

// Normalize department names and common aliases.
const normalizeDepartmentSql = (value) => `
  CASE
    WHEN REGEXP_REPLACE(LOWER(TRIM(COALESCE(${value}, ''))), '[^a-z0-9]', '', 'g')
      IN ('computerscience', 'computerscienceengineering', 'cs')
      THEN 'computerscience'

    WHEN REGEXP_REPLACE(LOWER(TRIM(COALESCE(${value}, ''))), '[^a-z0-9]', '', 'g')
      IN ('informationtechnology', 'it')
      THEN 'informationtechnology'

    WHEN REGEXP_REPLACE(LOWER(TRIM(COALESCE(${value}, ''))), '[^a-z0-9]', '', 'g')
      IN ('mechanical', 'mechanicalengineering')
      THEN 'mechanical'

    ELSE REGEXP_REPLACE(LOWER(TRIM(COALESCE(${value}, ''))), '[^a-z0-9]', '', 'g')
  END
`;

const getConfiguredDepartmentsQuery = (whereClause = "") => `
  WITH configured AS (
    SELECT
      TRIM(item.department_name) AS configured_name,
      item.position
    FROM colleges college
    CROSS JOIN LATERAL
      UNNEST(college.departments)
      WITH ORDINALITY AS item(department_name, position)
    WHERE college.id = $1
      AND NULLIF(TRIM(item.department_name), '') IS NOT NULL
  ),

  matched AS (
    -- Departments configured by the college.
    SELECT
      configured.configured_name,
      configured.position,
      matched_department.id AS department_id
    FROM configured

    LEFT JOIN LATERAL (
      SELECT department.id
      FROM departments department
      WHERE (
        department.college_id = $1
        OR department.college_id IS NULL
      )
      AND ${normalizeDepartmentSql("department.name")}
          = ${normalizeDepartmentSql("configured.configured_name")}
      ORDER BY
        CASE WHEN department.college_id = $1 THEN 0 ELSE 1 END,
        department.id
      LIMIT 1
    ) matched_department ON TRUE

    UNION ALL

    -- Also include college-owned departments missing
    -- from colleges.departments.
    SELECT
      department.name AS configured_name,
      (
        COALESCE((SELECT MAX(position) FROM configured), 0)
        + ROW_NUMBER() OVER (ORDER BY department.name)
      ) AS position,
      department.id AS department_id
    FROM departments department
    WHERE department.college_id = $1
      AND NOT EXISTS (
        SELECT 1
        FROM configured
        WHERE ${normalizeDepartmentSql("configured.configured_name")}
            = ${normalizeDepartmentSql("department.name")}
      )
  )

  SELECT
    matched.department_id AS id,
    COALESCE(department.name, matched.configured_name) AS name,
    department.code,
    department.hod,
    department.description,
    department.college_id,
    COALESCE(department.is_active, TRUE) AS is_active,
    department.created_at,
    department.updated_at,

    (matched.department_id IS NULL) AS is_configured_only,

    COALESCE(NULLIF(COUNT(DISTINCT student.id)::int, 0), statistics.total_students, 0)::int AS total_students,

    COALESCE(NULLIF(COUNT(DISTINCT course.id) FILTER (WHERE course.is_active = TRUE)::int, 0), statistics.total_courses, 0)::int AS total_courses,

    COALESCE(statistics.total_faculty, 0)::int AS total_faculty,

    COALESCE(statistics.average_credits, 0)::numeric(4,2)
      AS average_credits

  FROM matched

  LEFT JOIN departments department
    ON department.id = matched.department_id

  LEFT JOIN students student
    ON student.college_id = $1
    AND (
      (
        matched.department_id IS NOT NULL
        AND student.department_id = matched.department_id
      )
      OR
      (
        student.department_id IS NULL
        AND ${normalizeDepartmentSql("student.department")}
            = ${normalizeDepartmentSql("matched.configured_name")}
      )
    )

  LEFT JOIN college_courses course
    ON course.department_id = matched.department_id

  LEFT JOIN department_statistics statistics
    ON statistics.department_id = matched.department_id

  ${whereClause}

  GROUP BY
    matched.department_id,
    matched.configured_name,
    matched.position,
    department.id,
    department.name,
    department.code,
    department.hod,
    department.description,
    department.college_id,
    department.is_active,
    department.created_at,
    department.updated_at,
    statistics.total_students,
    statistics.total_courses,
    statistics.total_faculty,
    statistics.average_credits

  ORDER BY matched.position
`;

const getDepartmentSelect = (studentCollegeParam) => `
  SELECT
    d.id,
    d.name,
    d.code,
    d.hod,
    d.description,
    d.college_id,
    d.is_active,
    d.created_at,
    d.updated_at,

    COUNT(DISTINCT s.id)::int AS total_students,

    COUNT(DISTINCT c.id)
      FILTER (WHERE c.is_active = TRUE)::int AS total_courses,

    COALESCE(ds.total_faculty, 0)::int AS total_faculty,
    COALESCE(ds.average_credits, 0)::numeric(4,2) AS average_credits

  FROM departments d

  LEFT JOIN students s
    ON (
      s.department_id = d.id
      OR (
        s.department_id IS NULL
        AND ${normalizeDepartmentSql("s.department")}
            = ${normalizeDepartmentSql("d.name")}
      )
    )
    AND (
      ${studentCollegeParam}::int IS NULL
      OR s.college_id = ${studentCollegeParam}
    )

  LEFT JOIN college_courses c
    ON c.department_id = d.id

  LEFT JOIN department_statistics ds
    ON ds.department_id = d.id
`;

// GET ALL DEPARTMENTS
export const getAllDepartments = async ({
  limit = 50,
  offset = 0,
  activeOnly = false,
  collegeId = null,
} = {}) => {
  const normalizedCollegeId =
    collegeId == null ? null : Number(collegeId);

  if (
    normalizedCollegeId !== null &&
    (!Number.isInteger(normalizedCollegeId) || normalizedCollegeId <= 0)
  ) {
    throw new Error("Invalid college ID.");
  }

  if (normalizedCollegeId !== null) {
    const query = getConfiguredDepartmentsQuery(`
      WHERE (
        NOT $4::boolean
        OR COALESCE(department.is_active, TRUE) = TRUE
      )
    `);

    const { rows } = await pool.query(
      `
      SELECT *
      FROM (${query}) configured_departments
      LIMIT $2 OFFSET $3
      `,
      [normalizedCollegeId, limit, offset, activeOnly]
    );

    return rows;
  }

  const { rows } = await pool.query(
    `
    ${getDepartmentSelect("$3")}

    ${activeOnly ? "WHERE d.is_active = TRUE" : ""}

    GROUP BY
      d.id,
      d.name,
      d.code,
      d.hod,
      d.description,
      d.college_id,
      d.is_active,
      d.created_at,
      d.updated_at,
      ds.total_faculty,
      ds.average_credits

    ORDER BY d.name
    LIMIT $1 OFFSET $2
    `,
    [limit, offset, null]
  );

  return rows;
};

// COUNT DEPARTMENTS
export const countDepartments = async ({
  activeOnly = false,
  collegeId = null,
} = {}) => {
  const normalizedCollegeId =
    collegeId == null ? null : Number(collegeId);

  if (normalizedCollegeId !== null) {
    const query = getConfiguredDepartmentsQuery(`
      WHERE (
        NOT $2::boolean
        OR COALESCE(department.is_active, TRUE) = TRUE
      )
    `);

    const { rows } = await pool.query(
      `
      SELECT COUNT(*)::int AS total
      FROM (${query}) configured_departments
      `,
      [normalizedCollegeId, activeOnly]
    );

    return rows[0].total;
  }

  const { rows } = await pool.query(
    `
    SELECT COUNT(*)::int AS total
    FROM departments
    ${activeOnly ? "WHERE is_active = TRUE" : ""}
    `
  );

  return rows[0].total;
};

// GET DEPARTMENT BY ID
export const getDepartmentById = async (id, collegeId = null) => {
  const normalizedCollegeId =
    collegeId == null ? null : Number(collegeId);

  const { rows } = await pool.query(
    `
    ${getDepartmentSelect("$2")}

    WHERE d.id = $1
      AND (
        $2::int IS NULL
        OR d.college_id = $2
        OR d.college_id IS NULL
      )

    GROUP BY
      d.id,
      d.name,
      d.code,
      d.hod,
      d.description,
      d.college_id,
      d.is_active,
      d.created_at,
      d.updated_at,
      ds.total_faculty,
      ds.average_credits
    `,
    [id, normalizedCollegeId]
  );

  return rows[0] || null;
};

// GET DEPARTMENT BY CODE
export const getDepartmentByCode = async (code, collegeId = null) => {
  const { rows } = await pool.query(
    `
    SELECT *
    FROM departments
    WHERE UPPER(TRIM(code)) = UPPER(TRIM($1))
      AND (
        college_id IS NOT DISTINCT FROM $2
        OR ($2::int IS NOT NULL AND college_id IS NULL)
      )
    ORDER BY
      CASE WHEN college_id = $2 THEN 0 ELSE 1 END,
      id
    LIMIT 1
    `,
    [code, collegeId]
  );

  return rows[0] || null;
};

// GET DEPARTMENT BY NAME
export const getDepartmentByName = async (name, collegeId = null) => {
  const { rows } = await pool.query(
    `
    SELECT *
    FROM departments
    WHERE ${normalizeDepartmentSql("name")}
        = ${normalizeDepartmentSql("$1")}
      AND (
        college_id IS NOT DISTINCT FROM $2
        OR ($2::int IS NOT NULL AND college_id IS NULL)
      )
    ORDER BY
      CASE WHEN college_id = $2 THEN 0 ELSE 1 END,
      id
    LIMIT 1
    `,
    [name, collegeId]
  );

  return rows[0] || null;
};

// CREATE DEPARTMENT
export const createDepartment = async ({
  name,
  code,
  hod,
  description,
  collegeId,
}) => {
  const { rows } = await pool.query(
    `
    INSERT INTO departments (
      name,
      code,
      hod,
      description,
      college_id
    )
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *
    `,
    [name, code, hod || null, description || null, collegeId ?? null]
  );

  return rows[0];
};

// UPDATE DEPARTMENT
export const updateDepartment = async (id, fields, collegeId = null) => {
  const allowed = ["name", "code", "hod", "description", "is_active"];
  const setClauses = [];
  const params = [];

  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(fields, key)) {
      params.push(fields[key]);
      setClauses.push(`${key} = $${params.length}`);
    }
  }

  if (!setClauses.length) {
    return null;
  }

  params.push(id);
  let where = `id = $${params.length}`;

  if (collegeId !== null && collegeId !== undefined) {
    params.push(Number(collegeId));
    where += ` AND college_id = $${params.length}`;
  }

  const { rows } = await pool.query(
    `
    UPDATE departments
    SET ${setClauses.join(", ")}, updated_at = NOW()
    WHERE ${where}
    RETURNING *
    `,
    params
  );

  return rows[0] || null;
};

// DELETE DEPARTMENT
export const deleteDepartment = async (id, collegeId = null) => {
  const params = [id];
  let where = "id = $1";

  if (collegeId !== null && collegeId !== undefined) {
    params.push(Number(collegeId));
    where += ` AND college_id = $${params.length}`;
  }

  const { rows } = await pool.query(
    `DELETE FROM departments WHERE ${where} RETURNING id`,
    params
  );

  return rows[0] || null;
};

// SEARCH DEPARTMENTS
export const searchDepartments = async (
  searchTerm,
  { limit = 50, offset = 0, collegeId = null } = {}
) => {
  const normalizedCollegeId =
    collegeId == null ? null : Number(collegeId);

  if (normalizedCollegeId !== null) {
    const query = getConfiguredDepartmentsQuery(`
      WHERE (
        matched.configured_name ILIKE $4
        OR COALESCE(department.code, '') ILIKE $4
        OR COALESCE(department.hod, '') ILIKE $4
      )
    `);

    const { rows } = await pool.query(
      `
      SELECT *
      FROM (${query}) configured_departments
      LIMIT $2 OFFSET $3
      `,
      [normalizedCollegeId, limit, offset, `%${searchTerm}%`]
    );

    return rows;
  }

  const { rows } = await pool.query(
    `
    ${getDepartmentSelect("$4")}

    WHERE (
      d.name ILIKE $1
      OR d.code ILIKE $1
      OR COALESCE(d.hod, '') ILIKE $1
    )

    GROUP BY
      d.id,
      d.name,
      d.code,
      d.hod,
      d.description,
      d.college_id,
      d.is_active,
      d.created_at,
      d.updated_at,
      ds.total_faculty,
      ds.average_credits

    ORDER BY d.name
    LIMIT $2 OFFSET $3
    `,
    [`%${searchTerm}%`, limit, offset, null]
  );

  return rows;
};

// GET DEPARTMENT STATISTICS
export const getDepartmentStatistics = async (id) => {
  const { rows } = await pool.query(
    `
    SELECT
      d.id AS department_id,
      d.name,
      d.code,
      COALESCE(ds.total_courses, 0) AS total_courses,
      COALESCE(ds.total_students, 0) AS total_students,
      COALESCE(ds.total_faculty, 0) AS total_faculty,
      COALESCE(ds.average_credits, 0) AS average_credits,
      ds.updated_at
    FROM departments d
    LEFT JOIN department_statistics ds
      ON ds.department_id = d.id
    WHERE d.id = $1
    `,
    [id]
  );

  return rows[0] || null;
};

export default {
  getAllDepartments,
  countDepartments,
  getDepartmentById,
  getDepartmentByCode,
  getDepartmentByName,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  searchDepartments,
  getDepartmentStatistics,
};
