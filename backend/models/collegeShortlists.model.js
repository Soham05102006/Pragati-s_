import { pool } from '../config/db.js';

// ─── Helper for Pool vs Client Executor ────────────────────────────────────────
const resolveClient = async (db = pool) => {
  if (db && typeof db.totalCount === 'number') {
    const client = await db.connect();
    return { client, release: () => client.release() };
  }
  return { client: db, release: () => {} };
};

// eligible_students is a VIEW over students — all JOINs work as before.

export const getShortlistedStudents = async ({ company_id, college_id, status, limit, offset }, executor = pool) => {
  if (!college_id) {
    const error = new Error('College tenant context is required to query shortlists');
    error.statusCode = 403;
    throw error;
  }

  const params = [college_id];
  let idx = 1;
  const conditions = ['e.college_id = $1'];

  if (company_id) {
    idx++;
    conditions.push(`s.company_id = $${idx}`);
    params.push(company_id);
  }

  if (status) {
    idx++;
    conditions.push(`s.status = $${idx}`);
    params.push(status);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const countResult = await executor.query(
    `SELECT COUNT(*)
     FROM shortlisted_students s
     JOIN eligible_students e ON e.id = s.student_id
     ${whereClause}`,
    params
  );
  const total = parseInt(countResult.rows[0].count);

  const dataParams = [...params, limit, offset];

  const result = await executor.query(
    `SELECT
       s.*,
       e.name           AS student_name,
       e.enrollment_no,
       e.department,
       e.course,
       e.cgpa,
       e.batch,
       e.email,
       e.college_id
     FROM shortlisted_students s
     JOIN eligible_students e ON e.id = s.student_id
     ${whereClause}
     ORDER BY s.shortlist_date DESC
     LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
    dataParams
  );

  return { rows: result.rows, total };
};

/**
 * Internal-only unscoped shortlist lookup.
 * WARNING: Do not expose this function directly to API routes or external consumers.
 * For college-scoped access, use getShortlistByIdScoped(id, college_id).
 */
export const getShortlistById = async (id, executor = pool) => {
  const result = await executor.query(
    `SELECT
       s.*,
       e.name           AS student_name,
       e.enrollment_no,
       e.department,
       e.course,
       e.cgpa,
       e.batch,
       e.email,
       e.college_id
     FROM shortlisted_students s
     JOIN eligible_students e ON e.id = s.student_id
     WHERE s.id = $1`,
    [id]
  );
  return result.rows[0] || null;
};

/**
 * Scoped shortlist lookup by ID and authenticated college ID.
 * Guarantees that ordinary lookups cannot expose another tenant's records.
 */
export const getShortlistByIdScoped = async (id, college_id, executor = pool) => {
  const validCollegeId = validateCollegeId(college_id, 'getShortlistByIdScoped');
  const result = await executor.query(
    `SELECT
       s.*,
       e.name           AS student_name,
       e.enrollment_no,
       e.department,
       e.course,
       e.cgpa,
       e.batch,
       e.email,
       e.college_id
     FROM shortlisted_students s
     JOIN eligible_students e ON e.id = s.student_id
     WHERE s.id = $1
       AND (
         s.college_id = $2
         OR (s.college_id IS NULL AND e.college_id = $2)
       )`,
    [id, validCollegeId]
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

export const updateShortlist = async (id, { status, round, remarks } = {}, college_id, executor = pool) => {
  const validCollegeId = validateCollegeId(college_id, 'updateShortlist');

  const result = await executor.query(
    `UPDATE shortlisted_students
     SET status = COALESCE($1, status),
         round = COALESCE($2, round),
         remarks = COALESCE($3, remarks),
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $4
       AND (
         college_id = $5
         OR (college_id IS NULL AND EXISTS (
           SELECT 1 FROM students s WHERE s.id = shortlisted_students.student_id AND s.college_id = $5
         ))
       )
     RETURNING *`,
    [status ?? null, round ?? null, remarks ?? null, id, validCollegeId]
  );
  return result.rows[0] || null;
};

export const removeShortlistedStudent = async (id, college_id, executor = pool) => {
  const validCollegeId = validateCollegeId(college_id, 'removeShortlistedStudent');

  const result = await executor.query(
    `DELETE FROM shortlisted_students
     WHERE id = $1
       AND (
         college_id = $2
         OR (college_id IS NULL AND EXISTS (
           SELECT 1 FROM students s WHERE s.id = shortlisted_students.student_id AND s.college_id = $2
         ))
       )
     RETURNING *`,
    [id, validCollegeId]
  );
  return result.rows[0] || null;
};

export const createShortlist = async ({
  nomination_id,
  student_id,
  company_id,
  company_name,
  round,
  remarks,
  college_id,
}, executor = pool) => {
  const validCollegeId = validateCollegeId(college_id, 'createShortlist');

  // Verify student exists and belongs to this college
  const studentRes = await executor.query(
    `SELECT id, college_id FROM students WHERE id = $1`,
    [student_id]
  );
  if (studentRes.rows.length === 0) {
    const error = new Error('Student not found');
    error.statusCode = 404;
    throw error;
  }
  if (Number(studentRes.rows[0].college_id) !== validCollegeId) {
    const error = new Error('Unauthorized: student belongs to another college');
    error.statusCode = 403;
    throw error;
  }

  // If nomination_id is provided, verify it belongs to this college and student
  if (nomination_id) {
    const nomRes = await executor.query(
      `SELECT id, student_id, college_id, company_id, company_name FROM student_nominations WHERE id = $1`,
      [nomination_id]
    );
    if (nomRes.rows.length === 0) {
      const error = new Error('Nomination not found');
      error.statusCode = 404;
      throw error;
    }
    const nom = nomRes.rows[0];
    if (nom.college_id !== null && Number(nom.college_id) !== validCollegeId) {
      const error = new Error('Unauthorized: nomination belongs to another college');
      error.statusCode = 403;
      throw error;
    }
    if (Number(nom.student_id) !== Number(student_id)) {
      const error = new Error('Mismatched relationship: nomination does not belong to the supplied student');
      error.statusCode = 400;
      throw error;
    }
    company_id = company_id || nom.company_id;
    company_name = company_name || nom.company_name;
  }

  // Database-level scoped insertion
  const result = await executor.query(
    `INSERT INTO shortlisted_students
       (nomination_id, student_id, company_id, company_name, round, remarks, college_id)
     SELECT $1, s.id, $3, $4, $5, $6, $7
     FROM students s
     WHERE s.id = $2 AND s.college_id = $7
     RETURNING *`,
    [nomination_id || null, student_id, company_id, company_name, round, remarks, validCollegeId]
  );

  if (result.rows.length === 0) {
    const error = new Error('Unauthorized: student does not belong to the authenticated college');
    error.statusCode = 403;
    throw error;
  }

  return result.rows[0];
};

export const bulkCreateShortlists = async ({
  student_ids = [],
  nomination_ids = [],
  company_id,
  company_name,
  round = 'Round 1',
  remarks = 'Bulk Shortlisted',
  college_id,
}, executor = pool) => {
  const validCollegeId = validateCollegeId(college_id, 'bulkCreateShortlists');

  const { client, release } = await resolveClient(executor);
  try {
    await client.query('BEGIN');
    const results = [];

    if (nomination_ids.length > 0) {
      // Validate all nomination_ids are valid positive safe integers
      for (const nId of nomination_ids) {
        const num = Number(nId);
        if (!Number.isSafeInteger(num) || num <= 0) {
          const error = new Error(`Invalid nomination ID: ${nId}`);
          error.statusCode = 400;
          throw error;
        }
      }

      // 1. Pre-validate ALL nomination_ids to guarantee atomicity and tenant isolation
      const nomCheckRes = await client.query(
        `SELECT n.id, n.student_id, n.company_id, n.company_name, n.college_id, s.college_id AS student_college_id
         FROM student_nominations n
         JOIN students s ON s.id = n.student_id
         WHERE n.id = ANY($1::int[])`,
        [nomination_ids]
      );

      const nomMap = new Map();
      if (nomCheckRes?.rows) {
        nomCheckRes.rows.forEach((r) => nomMap.set(Number(r.id), r));

        for (const nId of nomination_ids) {
          const numId = Number(nId);
          if (!nomMap.has(numId)) {
            const error = new Error(`Nomination ${nId} not found`);
            error.statusCode = 404;
            throw error;
          }
          const record = nomMap.get(numId);
          const effectiveCollege = record.college_id !== null ? Number(record.college_id) : Number(record.student_college_id);
          if (effectiveCollege !== validCollegeId || Number(record.student_college_id) !== validCollegeId) {
            const error = new Error(`Unauthorized: nomination ${nId} belongs to another college`);
            error.statusCode = 403;
            throw error;
          }
        }
      }

      // 2. Perform updates and inserts
      for (const nId of nomination_ids) {
        const nom = nomMap.get(Number(nId)) || { id: Number(nId) };
        await client.query(
          `UPDATE student_nominations
           SET status = 'Shortlisted', updated_at = NOW()
           WHERE id = $1 AND (
             college_id = $2
             OR (college_id IS NULL AND EXISTS (
               SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $2
             ))
           )`,
          [nom.id, validCollegeId]
        );

        const insRes = await client.query(
          `INSERT INTO shortlisted_students
             (nomination_id, student_id, company_id, company_name, round, remarks, college_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [nom.id, nom.student_id, nom.company_id || company_id, nom.company_name || company_name, round, remarks, validCollegeId]
        );
        results.push(insRes.rows[0]);
      }
    } else if (student_ids.length > 0) {
      // Validate all student_ids are valid positive safe integers
      for (const sId of student_ids) {
        const num = Number(sId);
        if (!Number.isSafeInteger(num) || num <= 0) {
          const error = new Error(`Invalid student ID: ${sId}`);
          error.statusCode = 400;
          throw error;
        }
      }

      // 1. Pre-validate ALL student_ids
      const studentCheckRes = await client.query(
        `SELECT id, college_id FROM students WHERE id = ANY($1::int[])`,
        [student_ids]
      );

      const sMap = new Map();
      if (studentCheckRes?.rows) {
        studentCheckRes.rows.forEach((r) => sMap.set(Number(r.id), Number(r.college_id)));

        for (const sId of student_ids) {
          const numId = Number(sId);
          if (!sMap.has(numId)) {
            const error = new Error(`Student ${sId} not found`);
            error.statusCode = 404;
            throw error;
          }
          if (sMap.get(numId) !== validCollegeId) {
            const error = new Error(`Unauthorized: student ${sId} belongs to another college`);
            error.statusCode = 403;
            throw error;
          }
        }
      }

      // 2. Perform updates and inserts
      for (const sId of student_ids) {
        const numId = Number(sId);
        const nomRes = await client.query(
          `SELECT id, company_id, company_name FROM student_nominations
           WHERE student_id = $1
             AND (
               college_id = $2
               OR (college_id IS NULL AND EXISTS (
                 SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $2
               ))
             )
           ORDER BY id DESC LIMIT 1`,
          [numId, validCollegeId]
        );
        const nom = nomRes.rows?.[0] || {};
        if (nom.id) {
          await client.query(
            `UPDATE student_nominations
             SET status = 'Shortlisted', updated_at = NOW()
             WHERE id = $1 AND (
               college_id = $2
               OR (college_id IS NULL AND EXISTS (
                 SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $2
               ))
             )`,
            [nom.id, validCollegeId]
          );
        }

        const insRes = await client.query(
          `INSERT INTO shortlisted_students
             (nomination_id, student_id, company_id, company_name, round, remarks, college_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [nom.id || null, numId, nom.company_id || company_id, nom.company_name || company_name, round, remarks, validCollegeId]
        );
        results.push(insRes.rows[0]);
      }
    }

    await client.query('COMMIT');
    return results;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    release();
  }
};
