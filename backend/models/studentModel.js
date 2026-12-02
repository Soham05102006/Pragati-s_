import { pool } from '../config/db.js';

// ─── Helper to build parameterized WHERE clauses ─────────────────────────────
const buildFilter = (filters) => {
  const conditions = [];
  const values = [];

  if (filters.department) {
    conditions.push(`department ILIKE $${values.length + 1}`);
    values.push(`%${filters.department}%`);
  }
  if (filters.course) {
    conditions.push(`course ILIKE $${values.length + 1}`);
    values.push(`%${filters.course}%`);
  }
  if (filters.batch) {
    conditions.push(`batch = $${values.length + 1}`);
    values.push(filters.batch);
  }
  if (filters.semester) {
    conditions.push(`semester = $${values.length + 1}`);
    values.push(parseInt(filters.semester));
  }
  if (filters.placementStatus) {
    conditions.push(`placement_status = $${values.length + 1}`);
    values.push(filters.placementStatus);
  }
  if (filters.collegeId) {
    conditions.push(`college_id = $${values.length + 1}`);
    values.push(filters.collegeId);
  } else if (filters.college) {
    conditions.push(`college ILIKE $${values.length + 1}`);
    values.push(`%${filters.college}%`);
  }
  if (filters.search) {
    conditions.push(
      `(name ILIKE $${values.length + 1} OR email ILIKE $${values.length + 1} OR enrollment_no ILIKE $${values.length + 1})`
    );
    values.push(`%${filters.search}%`);
  }

  return {
    whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    values,
  };
};

// ─── Format a DB row into the API response shape ─────────────────────────────
const formatStudent = (row, skills = []) => ({
  id:              row.id,
  userId:          row.user_id ?? null,
  enrollmentNo:    row.enrollment_no,
  name:            row.name,
  fullName:        row.full_name,
  email:           row.email,
  phone:           row.phone,
  gender:          row.gender || null,
  dateOfBirth:     row.date_of_birth || null,
  department:      row.department,
  departmentId:    row.department_id,
  course:          row.course,
  semester:        row.semester,
  batch:           row.batch,
  graduationYear:  row.graduation_year || null,
  cgpa:            row.cgpa !== null ? parseFloat(row.cgpa) : null,
  placementStatus: row.placement_status,
  address:         row.address,
  resumeStatus:    row.resume_status,
  resumeUrl:       row.resume_url || null,
  bio:             row.bio || null,
  linkedin:        row.linkedin || row.linkedin_url || null,
  github:          row.github || row.github_url || null,
  placedAt:        row.placed_at,
  package:         row.package,
  college:         row.college,
  collegeId:       row.college_id,
  skills:          skills,
  createdAt:       row.created_at,
  updatedAt:       row.updated_at,
});

// ─── Get skills for a student ─────────────────────────────────────────────────
const getSkillsForStudent = async (studentId) => {
  const result = await pool.query(
    'SELECT skill_name FROM student_skills WHERE student_id = $1 ORDER BY id',
    [studentId]
  );
  return result.rows.map((r) => r.skill_name);
};

// ─── Get all students with optional filters & pagination ──────────────────────
export const getAllStudents = async (filters = {}, pagination = {}) => {
  const { whereClause, values } = buildFilter(filters);
  const page     = parseInt(pagination.page) || 1;
  const pageSize = parseInt(pagination.pageSize) || 1000;
  const offset   = (page - 1) * pageSize;

  const countResult = await pool.query(
    `SELECT COUNT(*) FROM students ${whereClause}`,
    values
  );
  const total = parseInt(countResult.rows[0].count);

  const dataResult = await pool.query(
    `SELECT * FROM students ${whereClause} ORDER BY created_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, pageSize, offset]
  );

  const students = await Promise.all(
    dataResult.rows.map(async (row) => {
      const skills = await getSkillsForStudent(row.id);
      return formatStudent(row, skills);
    })
  );

  return { students, total, page, pageSize };
};

// ─── Get single student by id ─────────────────────────────────────────────────
export const getStudentById = async (id) => {
  const result = await pool.query('SELECT * FROM students WHERE id = $1', [id]);
  if (!result.rows[0]) return null;
  const skills = await getSkillsForStudent(id);
  return formatStudent(result.rows[0], skills);
};

// ─── Check if enrollment_no or email already exists ──────────────────────────
export const checkDuplicate = async (enrollmentNo, email, excludeId = null) => {
  const cleanEnrollment = typeof enrollmentNo === 'string' ? enrollmentNo.trim() : null;
  const cleanEmail = typeof email === 'string' ? email.trim() : null;

  let query = `
    SELECT id, enrollment_no, email 
    FROM students 
    WHERE (
      ($1::text IS NOT NULL AND $1::text != '' AND LOWER(TRIM(enrollment_no)) = LOWER($1::text))
      OR 
      ($2::text IS NOT NULL AND $2::text != '' AND LOWER(TRIM(email)) = LOWER($2::text))
    )
  `;
  const values = [cleanEnrollment, cleanEmail];
  if (excludeId) {
    query += ` AND id != $3`;
    values.push(excludeId);
  }
  const result = await pool.query(query, values);
  return result.rows[0] || null;
};

// ─── Resolve department_id from department name/code (text param only) ────────
export const resolveDepartmentId = async (clientOrPool, department, collegeId = null) => {
  if (department == null || String(department).trim() === '') return null;

  const dept = String(department).trim();
  // Use a dedicated text-typed parameter so Postgres never mixes $N across
  // VARCHAR department columns and INTEGER department_id expressions.
  if (collegeId != null) {
    const result = await clientOrPool.query(
      `SELECT id FROM departments
       WHERE (college_id = $2 OR college_id IS NULL)
         AND (LOWER(TRIM(name)) = LOWER(TRIM($1::text)) OR code = $1::text)
       ORDER BY CASE WHEN college_id = $2 THEN 0 ELSE 1 END, id
       LIMIT 1`,
      [dept, collegeId]
    );
    return result.rows[0]?.id ?? null;
  }

  // Only match shared global departments (college_id IS NULL) when collegeId is absent
  const result = await clientOrPool.query(
    `SELECT id FROM departments
     WHERE college_id IS NULL
       AND (LOWER(TRIM(name)) = LOWER(TRIM($1::text)) OR code = $1::text)
     ORDER BY id
     LIMIT 1`,
    [dept]
  );
  return result.rows[0]?.id ?? null;
};

const toNullableFloat = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : null;
};

const toNullableInt = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : null;
};

// ─── Create student + skills ──────────────────────────────────────────────────
export const createStudent = async (data, skills = []) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const department = data.department || null;
    const departmentId = await resolveDepartmentId(client, department, data.collegeId || null);

    const insertResult = await client.query(
      `INSERT INTO students
        (enrollment_no, name, email, phone, department, department_id, course, semester, batch,
         cgpa, placement_status, address, resume_status, linkedin, github,
         placed_at, package, college, college_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       RETURNING *`,
      [
        data.enrollmentNo,
        data.name,
        data.email,
        data.phone || null,
        department,
        departmentId,
        data.course || null,
        toNullableInt(data.semester),
        data.batch || null,
        toNullableFloat(data.cgpa),
        data.placementStatus || 'Not Eligible',
        data.address || null,
        data.resumeStatus || 'Not Uploaded',
        data.linkedin || null,
        data.github || null,
        data.placedAt || null,
        data.package || null,
        data.college || null,
        data.collegeId || null,
      ]
    );

    const student = insertResult.rows[0];

    if (skills.length > 0) {
      const skillInserts = skills.map((skill, i) =>
        client.query(
          'INSERT INTO student_skills (student_id, skill_name) VALUES ($1, $2)',
          [student.id, skill]
        )
      );
      await Promise.all(skillInserts);
    }

    await client.query('COMMIT');
    return formatStudent(student, skills);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

// ─── Update student + skills ──────────────────────────────────────────────────
export const updateStudent = async (id, data, skills) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const department =
      data.department !== undefined ? data.department : null;
    const shouldReconcileDepartment =
      data.department !== undefined || data.collegeId !== undefined;
    let departmentId = undefined;

    if (shouldReconcileDepartment) {
      const existingRes = await client.query(
        'SELECT college_id, department FROM students WHERE id = $1',
        [id]
      );
      const existingRow = existingRes.rows[0];
      const targetCollegeId =
        data.collegeId !== undefined ? data.collegeId : (existingRow?.college_id ?? null);
      const targetDepartment =
        data.department !== undefined ? data.department : (existingRow?.department ?? null);

      departmentId = await resolveDepartmentId(
        client,
        targetDepartment,
        targetCollegeId
      );
    }

    const updateResult = await client.query(
      `UPDATE students SET
        enrollment_no    = COALESCE($1, enrollment_no),
        name             = COALESCE($2, name),
        email            = COALESCE($3, email),
        phone            = COALESCE($4, phone),
        department       = COALESCE($5, department),
        department_id    = CASE WHEN $21::boolean THEN $6 ELSE department_id END,
        course           = COALESCE($7, course),
        semester         = COALESCE($8, semester),
        batch            = COALESCE($9, batch),
        cgpa             = COALESCE($10, cgpa),
        placement_status = COALESCE($11, placement_status),
        address          = COALESCE($12, address),
        resume_status    = COALESCE($13, resume_status),
        linkedin         = COALESCE($14, linkedin),
        github           = COALESCE($15, github),
        placed_at        = COALESCE($16, placed_at),
        package          = COALESCE($17, package),
        college          = COALESCE($18, college),
        college_id       = COALESCE($19, college_id),
        updated_at       = CURRENT_TIMESTAMP
       WHERE id = $20
       RETURNING *`,
      [
        data.enrollmentNo || null,
        data.name || null,
        data.email || null,
        data.phone !== undefined ? data.phone : null,
        department,
        departmentId !== undefined ? departmentId : null,
        data.course !== undefined ? data.course : null,
        data.semester !== undefined ? toNullableInt(data.semester) : null,
        data.batch !== undefined ? data.batch : null,
        data.cgpa !== undefined ? toNullableFloat(data.cgpa) : null,
        data.placementStatus !== undefined ? data.placementStatus : null,
        data.address !== undefined ? data.address : null,
        data.resumeStatus !== undefined ? data.resumeStatus : null,
        data.linkedin !== undefined ? data.linkedin : null,
        data.github !== undefined ? data.github : null,
        data.placedAt !== undefined ? data.placedAt : null,
        data.package !== undefined ? data.package : null,
        data.college !== undefined ? data.college : null,
        data.collegeId !== undefined ? data.collegeId : null,
        id,
        shouldReconcileDepartment,
      ]
    );

    if (!updateResult.rows[0]) {
      await client.query('ROLLBACK');
      return null;
    }

    // If skills are provided, replace them
    if (Array.isArray(skills)) {
      await client.query('DELETE FROM student_skills WHERE student_id = $1', [id]);
      if (skills.length > 0) {
        const skillInserts = skills.map((skill) =>
          client.query(
            'INSERT INTO student_skills (student_id, skill_name) VALUES ($1, $2)',
            [id, skill]
          )
        );
        await Promise.all(skillInserts);
      }
    }

    await client.query('COMMIT');
    const finalSkills = Array.isArray(skills) ? skills : await getSkillsForStudent(id);
    return formatStudent(updateResult.rows[0], finalSkills);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

// ─── Delete student ───────────────────────────────────────────────────────────
export const deleteStudent = async (id) => {
  const result = await pool.query(
    'DELETE FROM students WHERE id = $1 RETURNING id',
    [id]
  );
  return result.rows[0] || null;
};

// ─── Get student statistics ───────────────────────────────────────────────────
export const getStudentStatistics = async (college = null, collegeId = null) => {
  let whereClause = '';
  let values = [];
  
  if (collegeId) {
    whereClause = 'WHERE college_id = $1';
    values = [collegeId];
  } else if (college) {
    whereClause = 'WHERE college ILIKE $1';
    values = [`%${college}%`];
  }

  const result = await pool.query(
    `SELECT
       COUNT(*)                                        AS total,
       COUNT(*) FILTER (WHERE placement_status = 'Placed')        AS placed,
       COUNT(*) FILTER (WHERE placement_status = 'Eligible')      AS eligible,
       COUNT(*) FILTER (WHERE placement_status = 'Not Eligible')  AS not_eligible,
       ROUND(AVG(cgpa)::numeric, 2)                   AS avg_cgpa
     FROM students ${whereClause}`,
    values
  );

  const row = result.rows[0];
  const total = parseInt(row.total);
  return {
    total,
    placed:       parseInt(row.placed),
    eligible:     parseInt(row.eligible),
    notEligible:  parseInt(row.not_eligible),
    placementRate: total > 0 ? Math.round((parseInt(row.placed) / total) * 100) : 0,
    avgCgpa:      parseFloat(row.avg_cgpa) || 0,
  };
};

// ─── Academic Details ─────────────────────────────────────────────────────────
export const getAcademicDetails = async (studentId) => {
  const result = await pool.query(
    'SELECT * FROM student_academic_details WHERE student_id = $1',
    [studentId]
  );
  return result.rows[0] || null;
};

export const upsertAcademicDetails = async (studentId, data) => {
  const result = await pool.query(
    `INSERT INTO student_academic_details
       (student_id, tenth_percentage, twelfth_percentage, backlogs, active_backlogs)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (student_id) DO UPDATE SET
       tenth_percentage   = EXCLUDED.tenth_percentage,
       twelfth_percentage = EXCLUDED.twelfth_percentage,
       backlogs           = EXCLUDED.backlogs,
       active_backlogs    = EXCLUDED.active_backlogs,
       updated_at         = CURRENT_TIMESTAMP
     RETURNING *`,
    [
      studentId,
      data.tenthPercentage || null,
      data.twelfthPercentage || null,
      data.backlogs || 0,
      data.activeBacklogs || 0,
    ]
  );
  return result.rows[0];
};

// ─── Skills CRUD ──────────────────────────────────────────────────────────────
export const getStudentSkills = async (studentId) => {
  const result = await pool.query(
    'SELECT * FROM student_skills WHERE student_id = $1 ORDER BY id',
    [studentId]
  );
  return result.rows;
};

export const addStudentSkill = async (studentId, skillName) => {
  const result = await pool.query(
    'INSERT INTO student_skills (student_id, skill_name) VALUES ($1, $2) RETURNING *',
    [studentId, skillName]
  );
  return result.rows[0];
};

export const deleteStudentSkill = async (studentId, skillId) => {
  const result = await pool.query(
    'DELETE FROM student_skills WHERE id = $1 AND student_id = $2 RETURNING id',
    [skillId, studentId]
  );
  return result.rows[0] || null;
};
