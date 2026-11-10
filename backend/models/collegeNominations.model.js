import { pool } from '../config/db.js';

// ─── Get all nominations (paginated, filterable) ──────────────────────────────
// eligible_students is a VIEW over students, so the JOIN works automatically.
// collegeId scopes results to a specific college's students.
export const getAllNominations = async ({ status, company_id, college_id, limit, offset }) => {
  if (!college_id) {
    const error = new Error('College tenant context is required to query nominations');
    error.statusCode = 403;
    throw error;
  }

  const params = [college_id];
  let idx = 1;
  const conditions = ['e.college_id = $1'];

  if (status) {
    idx++;
    conditions.push(`n.status = $${idx}`);
    params.push(status);
  }

  if (company_id) {
    idx++;
    conditions.push(`n.company_id = $${idx}`);
    params.push(company_id);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const countResult = await pool.query(
    `SELECT COUNT(*)
     FROM student_nominations n
     JOIN eligible_students e ON e.id = n.student_id
     ${whereClause}`,
    params
  );
  const total = parseInt(countResult.rows[0].count);

  const dataParams = [...params, limit, offset];

  const result = await pool.query(
    `SELECT
       n.*,
       e.name           AS student_name,
       e.enrollment_no,
       e.department,
       e.course,
       e.cgpa,
       e.batch,
       e.email,
       e.college_id
     FROM student_nominations n
     JOIN eligible_students e ON e.id = n.student_id
     ${whereClause}
     ORDER BY n.nomination_date DESC
     LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
    dataParams
  );

  return { rows: result.rows, total };
};

// ─── Get single nomination by id ──────────────────────────────────────────────
export const getNominationById = async (id) => {
  const result = await pool.query(
    `SELECT
       n.*,
       e.name           AS student_name,
       e.enrollment_no,
       e.department,
       e.course,
       e.cgpa,
       e.email,
       e.college_id
     FROM student_nominations n
     JOIN eligible_students e ON e.id = n.student_id
     WHERE n.id = $1`,
    [id]
  );
  return result.rows[0] || null;
};

export const validateCollegeId = (college_id, operationName = 'mutation') => {
  if (college_id === null || college_id === undefined || typeof college_id === 'boolean') {
    const error = new Error(`College tenant context (positive integer college_id) is strictly required for ${operationName}`);
    error.statusCode = 403;
    throw error;
  }

  if (typeof college_id === 'string' && college_id.trim() === '') {
    const error = new Error(`College tenant context (positive integer college_id) is strictly required for ${operationName}`);
    error.statusCode = 403;
    throw error;
  }

  const numericId = Number(college_id);

  if (!Number.isSafeInteger(numericId) || numericId <= 0) {
    const error = new Error(`College tenant context (positive integer college_id) is strictly required for ${operationName}`);
    error.statusCode = 403;
    throw error;
  }

  return numericId;
};

// ─── Create a nomination ──────────────────────────────────────────────────────
export const createNomination = async ({
  student_id,
  company_id,
  company_name,
  role,
  package: pkg,
  nominated_by,
  remarks,
  college_id,
}) => {
  const validCollegeId = validateCollegeId(college_id, 'createNomination');

  const result = await pool.query(
    `INSERT INTO student_nominations
       (student_id, company_id, company_name, role, package, nominated_by, remarks, college_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [student_id, company_id, company_name, role, pkg ?? 0, nominated_by, remarks, validCollegeId]
  );
  return result.rows[0];
};

// ─── Update nomination status / remarks (atomic tenant ownership) ──────────────
export const updateNomination = async (id, { status, remarks } = {}, college_id) => {
  const validCollegeId = validateCollegeId(college_id, 'updateNomination');

  const result = await pool.query(
    `UPDATE student_nominations
     SET status = COALESCE($1, status),
         remarks = COALESCE($2, remarks),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $3
       AND (
         college_id = $4
         OR (college_id IS NULL AND EXISTS (
           SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $4
         ))
       )
     RETURNING *`,
    [status ?? null, remarks ?? null, id, validCollegeId]
  );
  return result.rows[0] || null;
};

// ─── Update nomination and create shortlist within a single transaction ──────
export const updateNominationWithShortlist = async (id, { status, remarks } = {}, college_id) => {
  const validCollegeId = validateCollegeId(college_id, 'updateNominationWithShortlist');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const result = await client.query(
      `UPDATE student_nominations
       SET status = COALESCE($1, status),
           remarks = COALESCE($2, remarks),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
         AND (
           college_id = $4
           OR (college_id IS NULL AND EXISTS (
             SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $4
           ))
         )
       RETURNING *`,
      [status ?? null, remarks ?? null, id, validCollegeId]
    );
    const updated = result.rows[0];

    if (!updated) {
      // Zero rows affected: rollback and return null
      await client.query('ROLLBACK');
      return null;
    }

    if (status === 'Approved') {
      await client.query(
        `INSERT INTO shortlisted_students
           (nomination_id, student_id, company_id, company_name, round, remarks, college_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [id, updated.student_id, updated.company_id, updated.company_name, 'Initial', remarks, validCollegeId]
      );
    }
    await client.query('COMMIT');
    return updated;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

// ─── Delete a nomination and related shortlist in a transaction ───────────────
export const deleteNomination = async (id, college_id) => {
  const validCollegeId = validateCollegeId(college_id, 'deleteNomination');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `DELETE FROM shortlisted_students
       WHERE nomination_id = $1
         AND (
           college_id = $2
           OR (college_id IS NULL AND EXISTS (
             SELECT 1 FROM students s WHERE s.id = shortlisted_students.student_id AND s.college_id = $2
           ))
         )`,
      [id, validCollegeId]
    );

    const result = await client.query(
      `DELETE FROM student_nominations
       WHERE id = $1
         AND (
           college_id = $2
           OR (college_id IS NULL AND EXISTS (
             SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $2
           ))
         )
       RETURNING *`,
      [id, validCollegeId]
    );

    const deleted = result.rows[0] || null;
    if (!deleted) {
      await client.query('ROLLBACK');
      return null;
    }

    await client.query('COMMIT');
    return deleted;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

// ─── Get all nominations for a company (college-scoped) ──────────────────────
export const getNominatedStudents = async (company_id, college_id) => {
  if (!college_id) {
    const error = new Error('College tenant context is required');
    error.statusCode = 403;
    throw error;
  }
  const result = await pool.query(
    `SELECT
       n.*,
       e.name           AS student_name,
       e.enrollment_no,
       e.department,
       e.cgpa,
       e.college_id
     FROM student_nominations n
     JOIN eligible_students e ON e.id = n.student_id
     WHERE n.company_id = $1 AND e.college_id = $2
     ORDER BY e.cgpa DESC`,
    [company_id, college_id]
  );
  return result.rows;
};

// ─── Bulk Create Nominations ──────────────────────────────────────────────────
export const bulkCreateNominations = async ({
  student_ids = [],
  company_id,
  company_name,
  role,
  package: pkg,
  nominated_by,
  remarks,
  college_id,
}) => {
  const validCollegeId = validateCollegeId(college_id, 'bulkCreateNominations');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const results = [];
    for (const student_id of student_ids) {
      const existing = await client.query(
        `SELECT id FROM student_nominations WHERE student_id = $1 AND (company_id = $2 OR $2 IS NULL) AND college_id = $3`,
        [student_id, company_id || null, validCollegeId]
      );
      if (existing.rows.length === 0) {
        const res = await client.query(
          `INSERT INTO student_nominations
             (student_id, company_id, company_name, role, package, nominated_by, remarks, college_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING *`,
          [student_id, company_id, company_name, role, pkg ?? 0, nominated_by, remarks, validCollegeId]
        );
        results.push(res.rows[0]);
      }
    }
    await client.query('COMMIT');
    return results;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
