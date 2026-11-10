import { pool } from "../config/db.js";

/**
 * backend/models/college.department.models.js
 */

export const getAllDepartments = async ({
    limit = 50,
    offset = 0,
    activeOnly = false,
    collegeId = null,
} = {}) => {
    const studentJoin = collegeId
      ? `LEFT JOIN students s ON (s.department_id = d.id OR LOWER(TRIM(s.department)) = LOWER(TRIM(d.name))) AND s.college_id = $3`
      : `LEFT JOIN students s ON (s.department_id = d.id OR LOWER(TRIM(s.department)) = LOWER(TRIM(d.name)))`;

    const studentCount = collegeId
      ? `COUNT(DISTINCT s.id) FILTER (WHERE s.college_id = $3)::int`
      : `COUNT(DISTINCT s.id)::int`;

    const where = activeOnly ? "WHERE d.is_active = TRUE" : "";
    const params = [limit, offset];
    if (collegeId) params.push(collegeId);

    const { rows } = await pool.query(
        `SELECT
            d.id,
            d.name,
            d.code,
            d.hod,
            d.description,
            d.is_active,
            d.created_at,
            d.updated_at,
            ${studentCount} AS total_students,
            COUNT(DISTINCT c.id) FILTER (WHERE c.is_active = TRUE)::int AS total_courses
        FROM departments d
        ${studentJoin}
        LEFT JOIN college_courses c ON c.department_id = d.id
        ${where}
        GROUP BY
            d.id, d.name, d.code, d.hod, d.description, d.is_active, d.created_at, d.updated_at
        ORDER BY d.name
        LIMIT $1 OFFSET $2`,
        params
    );

    return rows;
};

export const countDepartments = async ({
    activeOnly = false,
} = {}) => {

    const where = activeOnly ? "WHERE is_active = TRUE" : "";

    const { rows } = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM departments
         ${where}`
    );

    return rows[0].total;
};

export const getDepartmentById = async (id, collegeId = null) => {
    const studentJoin = collegeId
      ? `LEFT JOIN students s ON (s.department_id = d.id OR LOWER(TRIM(s.department)) = LOWER(TRIM(d.name))) AND s.college_id = $2`
      : `LEFT JOIN students s ON (s.department_id = d.id OR LOWER(TRIM(s.department)) = LOWER(TRIM(d.name)))`;

    const studentCount = collegeId
      ? `COUNT(DISTINCT s.id) FILTER (WHERE s.college_id = $2)::int`
      : `COUNT(DISTINCT s.id)::int`;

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
          ${studentCount} AS total_students,
          COUNT(DISTINCT c.id) FILTER (WHERE c.is_active = TRUE)::int AS total_courses
      FROM departments d
      ${studentJoin}
      LEFT JOIN college_courses c ON c.department_id = d.id
      WHERE d.id = $1
      GROUP BY
          d.id, d.name, d.code, d.hod, d.description, d.is_active, d.created_at, d.updated_at
    `;
    const { rows } = await pool.query(query, collegeId ? [id, collegeId] : [id]);

    return rows[0] || null;
};

export const getDepartmentByCode = async (code) => {

    const { rows } = await pool.query(
        `SELECT *
         FROM departments
         WHERE code = $1`,
        [code]
    );

    return rows[0] || null;
};

export const getDepartmentByName = async (name) => {

    const { rows } = await pool.query(
        `SELECT *
         FROM departments
         WHERE LOWER(name)=LOWER($1)`,
        [name]
    );

    return rows[0] || null;
};

export const createDepartment = async ({
    name,
    code,
    hod,
    description,
}) => {

    const { rows } = await pool.query(
        `
        INSERT INTO departments
        (
            name,
            code,
            hod,
            description
        )
        VALUES
        (
            $1,$2,$3,$4
        )
        RETURNING
        id,
        name,
        code,
        hod,
        description,
        is_active,
        created_at,
        updated_at
        `,
        [
            name,
            code,
            hod || null,
            description || null,
        ]
    );

    return rows[0];
};

export const updateDepartment = async (id, fields) => {

    const allowed = [
        "name",
        "code",
        "hod",
        "description",
        "is_active",
    ];

    const setClauses = [];
    const params = [];

    let index = 1;

    for (const key of allowed) {
        if (Object.prototype.hasOwnProperty.call(fields, key)) {
            setClauses.push(`${key}=$${index}`);
            params.push(fields[key]);
            index++;
        }
    }

    if (!setClauses.length) {
        return getDepartmentById(id);
    }

    params.push(id);

    const { rows } = await pool.query(
        `
        UPDATE departments
        SET ${setClauses.join(",")}
        WHERE id=$${index}
        RETURNING
        id,
        name,
        code,
        hod,
        description,
        is_active,
        created_at,
        updated_at
        `,
        params
    );

    return rows[0] || null;
};

export const deleteDepartment = async (id) => {

    const { rows } = await pool.query(
        `
        DELETE FROM departments
        WHERE id=$1
        RETURNING id
        `,
        [id]
    );

    return rows[0] || null;
};

export const searchDepartments = async (
    searchTerm,
    {
        limit = 50,
        offset = 0,
        collegeId = null,
    } = {}
) => {
    const studentJoin = collegeId
      ? `LEFT JOIN students s ON (s.department_id = d.id OR LOWER(TRIM(s.department)) = LOWER(TRIM(d.name))) AND s.college_id = $4`
      : `LEFT JOIN students s ON (s.department_id = d.id OR LOWER(TRIM(s.department)) = LOWER(TRIM(d.name)))`;

    const studentCount = collegeId
      ? `COUNT(DISTINCT s.id) FILTER (WHERE s.college_id = $4)::int`
      : `COUNT(DISTINCT s.id)::int`;

    const params = [
        `%${searchTerm}%`,
        limit,
        offset,
    ];
    if (collegeId) params.push(collegeId);

    const { rows } = await pool.query(
        `
        SELECT
            d.id,
            d.name,
            d.code,
            d.hod,
            d.description,
            d.is_active,
            d.created_at,
            d.updated_at,
            ${studentCount} AS total_students,
            COUNT(DISTINCT c.id) FILTER (WHERE c.is_active = TRUE)::int AS total_courses
        FROM departments d
        ${studentJoin}
        LEFT JOIN college_courses c ON c.department_id = d.id
        WHERE
            d.name ILIKE $1
            OR d.code ILIKE $1
            OR d.hod ILIKE $1
        GROUP BY
            d.id,
            d.name,
            d.code,
            d.hod,
            d.description,
            d.is_active,
            d.created_at,
            d.updated_at
        ORDER BY d.name
        LIMIT $2 OFFSET $3
        `,
        params
    );

    return rows;
};

export const getDepartmentStatistics = async (id) => {

    const { rows } = await pool.query(
        `
        SELECT
            d.id AS department_id,
            d.name,
            d.code,

            COALESCE(ds.total_courses,0) AS total_courses,
            COALESCE(ds.total_students,0) AS total_students,
            COALESCE(ds.total_faculty,0) AS total_faculty,
            COALESCE(ds.average_credits,0) AS average_credits,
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
