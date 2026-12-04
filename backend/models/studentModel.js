import { pool } from '../config/db.js';

// ─── Helper to build parameterized WHERE clauses ─────────────────────────────
const buildFilter = (filters) => {
  const conditions = [];
  const values = [];

  if (filters.department) {
    conditions.push(`s.department ILIKE $${values.length + 1}`);
    values.push(`%${filters.department}%`);
  }
  if (filters.course) {
    conditions.push(`s.course ILIKE $${values.length + 1}`);
    values.push(`%${filters.course}%`);
  }
  if (filters.batch) {
    conditions.push(`s.batch = $${values.length + 1}`);
    values.push(filters.batch);
  }
  if (filters.semester) {
    conditions.push(`s.semester = $${values.length + 1}`);
    values.push(parseInt(filters.semester));
  }
  if (filters.placementStatus) {
    conditions.push(`s.placement_status = $${values.length + 1}`);
    values.push(filters.placementStatus);
  }
  if (filters.registrationStatus && filters.registrationStatus !== 'all') {
    conditions.push(`s.registration_status = $${values.length + 1}`);
    values.push(filters.registrationStatus);
  }
  if (filters.collegeId) {
    conditions.push(`s.college_id = $${values.length + 1}`);
    values.push(filters.collegeId);
  } else if (filters.college) {
    conditions.push(`s.college ILIKE $${values.length + 1}`);
    values.push(`%${filters.college}%`);
  }
  if (filters.search) {
    conditions.push(
      `(s.name ILIKE $${values.length + 1} OR s.email ILIKE $${values.length + 1} OR COALESCE(s.enrollment_no, '') ILIKE $${values.length + 1} OR COALESCE(s.student_code, '') ILIKE $${values.length + 1} OR COALESCE(s.department, '') ILIKE $${values.length + 1})`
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
  id:                 row.id,
  userId:             row.user_id ?? null,
  studentCode:        row.student_code || row.enrollment_no || null,
  enrollmentNo:       row.enrollment_no || row.student_code || null,
  name:               row.name,
  fullName:           row.full_name,
  email:              row.email,
  phone:              row.phone,
  gender:             row.gender || null,
  dateOfBirth:        row.date_of_birth || null,
  department:         row.department,
  departmentId:       row.department_id,
  course:             row.course,
  branch:             row.branch || row.course || null,
  semester:           row.semester,
  batch:              row.batch,
  academicYear:       row.academic_year || row.batch || null,
  graduationYear:     row.graduation_year || null,
  cgpa:               row.cgpa !== null ? parseFloat(row.cgpa) : null,
  placementStatus:    row.placement_status,
  address:            row.address,
  resumeStatus:       row.resume_status,
  resumeUrl:          row.resume_url || null,
  bio:                row.bio || null,
  linkedin:           row.linkedin || row.linkedin_url || null,
  github:             row.github || row.github_url || null,
  placedAt:           row.placed_at,
  package:            row.package,
  college:            row.college,
  collegeId:          row.college_id,
  collegeCode:        row.college_code || null,
  status:             row.status || 'pending',
  registrationStatus: row.registration_status || 'Not Registered',
  accountActivatedAt: row.account_activated_at || null,
  skills:             skills,
  createdAt:          row.created_at,
  updatedAt:          row.updated_at,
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
    `SELECT COUNT(*) FROM students s ${whereClause}`,
    values
  );
  const total = parseInt(countResult.rows[0].count);

  const dataResult = await pool.query(
    `SELECT s.*, c.profile_code AS college_code
     FROM students s
     LEFT JOIN colleges c ON c.id = s.college_id
     ${whereClause}
     ORDER BY s.created_at DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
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
  const result = await pool.query(
    `SELECT s.*, c.profile_code AS college_code
     FROM students s
     LEFT JOIN colleges c ON c.id = s.college_id
     WHERE s.id = $1`,
    [id]
  );
  if (!result.rows[0]) return null;
  const skills = await getSkillsForStudent(id);
  return formatStudent(result.rows[0], skills);
};

// ─── Generate unique alphanumeric Student ID within a college ─────────────────
export const generateUniqueStudentCode = async (collegeId = null) => {
  const seqRes = await pool.query(`SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM students`);
  const baseNum = 1000 + Number(seqRes.rows[0]?.next_id || 1);
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const code = `STU-${String(baseNum + attempt).padStart(4, '0')}`;
    const dup = collegeId
      ? await pool.query(
          `SELECT 1 FROM students WHERE college_id = $1 AND (UPPER(student_code) = UPPER($2) OR UPPER(enrollment_no) = UPPER($2)) LIMIT 1`,
          [collegeId, code]
        )
      : await pool.query(
          `SELECT 1 FROM students WHERE UPPER(student_code) = UPPER($1) OR UPPER(enrollment_no) = UPPER($1) LIMIT 1`,
          [code]
        );
    if (dup.rowCount === 0) return code;
  }
  return `STU-${Date.now().toString().slice(-6)}`;
};

// ─── Check if student_code / enrollment_no (within college) or email exists ───
export const checkDuplicate = async (enrollmentNo, email, excludeId = null, collegeId = null, studentCode = null) => {
  const cleanCode = typeof (studentCode || enrollmentNo) === 'string'
    ? (studentCode || enrollmentNo).trim()
    : null;
  const cleanEmail = typeof email === 'string' ? email.trim() : null;

  const conditions = [];
  const values = [];

  if (cleanCode) {
    values.push(cleanCode);
    const codeIdx = values.length;
    if (collegeId) {
      values.push(collegeId);
      const colIdx = values.length;
      conditions.push(`(college_id = $${colIdx} AND (UPPER(TRIM(COALESCE(student_code, ''))) = UPPER($${codeIdx}) OR UPPER(TRIM(COALESCE(enrollment_no, ''))) = UPPER($${codeIdx})))`);
    } else {
      conditions.push(`(UPPER(TRIM(COALESCE(student_code, ''))) = UPPER($${codeIdx}) OR UPPER(TRIM(COALESCE(enrollment_no, ''))) = UPPER($${codeIdx}))`);
    }
  }

  if (cleanEmail) {
    values.push(cleanEmail);
    conditions.push(`LOWER(TRIM(email)) = LOWER($${values.length})`);
  }

  if (conditions.length === 0) return null;

  let query = `SELECT id, student_code, enrollment_no, email, college_id FROM students WHERE (${conditions.join(' OR ')})`;
  if (excludeId) {
    values.push(excludeId);
    query += ` AND id != $${values.length}`;
  }
  query += ` LIMIT 1`;

  const result = await pool.query(query, values);
  return result.rows[0] || null;
};

// ─── Resolve department_id from department name/code (text param only) ────────
export const resolveDepartmentId = async (clientOrPool, department, collegeId = null) => {
  if (department == null || String(department).trim() === '') return null;

  const dept = String(department).trim();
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
    const resolvedStudentCode = String(data.studentCode || data.enrollmentNo || '').trim().toUpperCase()
      || await generateUniqueStudentCode(data.collegeId || null);
    const resolvedEnrollmentNo = String(data.enrollmentNo || resolvedStudentCode).trim().toUpperCase();
    const regStatus = data.registrationStatus || 'Not Registered';
    const studentStatus = regStatus === 'Disabled' ? 'blocked' : (data.status || 'pending');

    const insertResult = await client.query(
      `INSERT INTO students
        (student_code, enrollment_no, name, email, phone, department, department_id, course, branch, semester, batch, academic_year,
         cgpa, placement_status, address, resume_status, linkedin, github,
         placed_at, package, college, college_id, registration_status, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
       RETURNING *`,
      [
        resolvedStudentCode,
        resolvedEnrollmentNo,
        data.name,
        data.email,
        data.phone || null,
        department,
        departmentId,
        data.course || data.branch || null,
        data.branch || data.course || null,
        toNullableInt(data.semester),
        data.batch || data.academicYear || null,
        data.academicYear || data.batch || null,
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
        regStatus,
        studentStatus,
      ]
    );

    const student = insertResult.rows[0];

    if (skills.length > 0) {
      const skillInserts = skills.map((skill) =>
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

    const nextStudentCode = data.studentCode ? String(data.studentCode).trim().toUpperCase() : null;
    const nextEnrollmentNo = data.enrollmentNo ? String(data.enrollmentNo).trim().toUpperCase() : nextStudentCode;
    const nextRegStatus = data.registrationStatus || null;
    const nextStatus = nextRegStatus === 'Disabled'
      ? 'blocked'
      : nextRegStatus === 'Not Registered'
        ? 'pending'
        : nextRegStatus === 'Account Active'
          ? 'verified'
          : (data.status || null);

    const updateResult = await client.query(
      `UPDATE students SET
        student_code        = COALESCE($1, student_code),
        enrollment_no       = COALESCE($2, enrollment_no),
        name                = COALESCE($3, name),
        email               = COALESCE($4, email),
        phone               = COALESCE($5, phone),
        department          = COALESCE($6, department),
        department_id       = CASE WHEN $25::boolean THEN $7 ELSE department_id END,
        course              = COALESCE($8, course),
        branch              = COALESCE($9, branch),
        semester            = COALESCE($10, semester),
        batch               = COALESCE($11, batch),
        academic_year       = COALESCE($12, academic_year),
        cgpa                = COALESCE($13, cgpa),
        placement_status    = COALESCE($14, placement_status),
        address             = COALESCE($15, address),
        resume_status       = COALESCE($16, resume_status),
        linkedin            = COALESCE($17, linkedin),
        github              = COALESCE($18, github),
        placed_at           = COALESCE($19, placed_at),
        package             = COALESCE($20, package),
        college             = COALESCE($21, college),
        college_id          = COALESCE($22, college_id),
        registration_status = COALESCE($23, registration_status),
        status              = COALESCE($24, status),
        updated_at          = CURRENT_TIMESTAMP
       WHERE id = $26
       RETURNING *`,
      [
        nextStudentCode,
        nextEnrollmentNo,
        data.name || null,
        data.email || null,
        data.phone !== undefined ? data.phone : null,
        department,
        departmentId !== undefined ? departmentId : null,
        data.course !== undefined ? data.course : null,
        data.branch !== undefined ? data.branch : (data.course !== undefined ? data.course : null),
        data.semester !== undefined ? toNullableInt(data.semester) : null,
        data.batch !== undefined ? data.batch : null,
        data.academicYear !== undefined ? data.academicYear : null,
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
        nextRegStatus,
        nextStatus,
        shouldReconcileDepartment,
        id,
      ]
    );

    if (!updateResult.rows[0]) {
      await client.query('ROLLBACK');
      return null;
    }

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
