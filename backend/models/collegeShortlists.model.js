import { pool } from '../config/db.js';

// eligible_students is a VIEW over students — all JOINs work as before.

export const getShortlistedStudents = async ({ company_id, college_id, status, limit, offset }) => {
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

  const countResult = await pool.query(
    `SELECT COUNT(*)
     FROM shortlisted_students s
     JOIN eligible_students e ON e.id = s.student_id
     ${whereClause}`,
    params
  );
  const total = parseInt(countResult.rows[0].count);

  const dataParams = [...params, limit, offset];

  const result = await pool.query(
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

export const getShortlistById = async (id) => {
  const result = await pool.query(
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

export const updateShortlist = async (id, { status, round, remarks } = {}, college_id) => {
  const validCollegeId = validateCollegeId(college_id, 'updateShortlist');

  const result = await pool.query(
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

export const removeShortlistedStudent = async (id, college_id) => {
  const validCollegeId = validateCollegeId(college_id, 'removeShortlistedStudent');

  const result = await pool.query(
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
}) => {
  const validCollegeId = validateCollegeId(college_id, 'createShortlist');

  const result = await pool.query(
    `INSERT INTO shortlisted_students
       (nomination_id, student_id, company_id, company_name, round, remarks, college_id)
     VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, (SELECT college_id FROM students WHERE id = $2)))
     RETURNING *`,
    [nomination_id, student_id, company_id, company_name, round, remarks, validCollegeId]
  );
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
}) => {
  const validCollegeId = validateCollegeId(college_id, 'bulkCreateShortlists');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const results = [];

    if (nomination_ids.length > 0) {
      for (const nomId of nomination_ids) {
        const nomQuery = `
          SELECT * FROM student_nominations 
          WHERE id = $1 
            AND (
              college_id = $2 
              OR (college_id IS NULL AND EXISTS (
                SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $2
              ))
            )`;
        const nomRes = await client.query(nomQuery, [nomId, validCollegeId]);

        if (nomRes.rows.length > 0) {
          const nom = nomRes.rows[0];
          const updateNomQuery = `
            UPDATE student_nominations 
            SET status = 'Shortlisted', updated_at = NOW() 
            WHERE id = $1 
              AND (
                college_id = $2 
                OR (college_id IS NULL AND EXISTS (
                  SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $2
                ))
              )`;
          await client.query(updateNomQuery, [nom.id, validCollegeId]);

          const insRes = await client.query(
            `INSERT INTO shortlisted_students
               (nomination_id, student_id, company_id, company_name, round, remarks, college_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *`,
            [nom.id, nom.student_id, nom.company_id || company_id, nom.company_name || company_name, round, remarks, validCollegeId]
          );
          results.push(insRes.rows[0]);
        }
      }
    } else if (student_ids.length > 0) {
      for (const sId of student_ids) {
        const nomRes = await client.query(
          `SELECT * FROM student_nominations 
           WHERE student_id = $1 
             AND (
               college_id = $2 
               OR (college_id IS NULL AND EXISTS (
                 SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $2
               ))
             )
           ORDER BY id DESC LIMIT 1`,
          [sId, validCollegeId]
        );
        const nom = nomRes.rows[0] || {};
        if (nom.id) {
          const updateNomQuery = `
            UPDATE student_nominations 
            SET status = 'Shortlisted', updated_at = NOW() 
            WHERE id = $1 
              AND (
                college_id = $2 
                OR (college_id IS NULL AND EXISTS (
                  SELECT 1 FROM students s WHERE s.id = student_nominations.student_id AND s.college_id = $2
                ))
              )`;
          await client.query(updateNomQuery, [nom.id, validCollegeId]);
        }
        const insRes = await client.query(
          `INSERT INTO shortlisted_students
             (nomination_id, student_id, company_id, company_name, round, remarks, college_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [nom.id || null, sId, nom.company_id || company_id, nom.company_name || company_name, round, remarks, validCollegeId]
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
    client.release();
  }
};
