const { pool } = require('../../../config/db');

const listCandidates = async (companyId, filters = {}, pagination = {}) => {
  let query = `
    SELECT 
      sdp.id AS "id",
      sdp.student_id AS "studentId",
      s.name AS "name",
      s.email AS "email",
      s.phone AS "phone",
      COALESCE(s.cgpa, 0.00) AS "gpa",
      s.skills AS "skills",
      c.name AS "college",
      '[]'::json AS "certifications",
      0.00 AS "score",
      sdp.stage AS "current_stage",
      sdp.stage AS "status",
      0.00 AS "trainingProgress"
    FROM student_drive_progress sdp
    JOIN students s ON s.id = sdp.student_id
    LEFT JOIN colleges c ON c.id = s.college_id
    JOIN recruitment_drives rd ON rd.id = sdp.drive_id
    WHERE sdp.company_id = $1
  `;
  
  const values = [companyId];
  let paramCount = 1;

  if (filters.skills) {
    paramCount++;
    query += ` AND $${paramCount} = ANY(s.skills)`;
    values.push(filters.skills);
  }

  if (filters.college) {
    paramCount++;
    query += ` AND c.name ILIKE $${paramCount}`;
    values.push(`%${filters.college}%`);
  }

  if (filters.gpa) {
    paramCount++;
    query += ` AND s.cgpa >= $${paramCount}`;
    values.push(parseFloat(filters.gpa));
  }

  if (filters.search) {
    paramCount++;
    query += ` AND (s.name ILIKE $${paramCount} OR c.name ILIKE $${paramCount} OR s.email ILIKE $${paramCount})`;
    values.push(`%${filters.search}%`);
  }

  if (filters.status) {
    paramCount++;
    query += ` AND sdp.stage = $${paramCount}`;
    values.push(filters.status);
  }

  query += ` ORDER BY sdp.updated_at DESC`;

  if (!pagination.page || !pagination.limit) {
    const result = await pool.query(query, values);
    return result.rows.map(row => {
      const avatar = row.name
        ? row.name.split(' ').map(n => n[0]).join('').toUpperCase()
        : 'C';
      return { ...row, avatar };
    });
  }

  const page = Math.max(parseInt(pagination.page, 10) || 1, 1);
  const limit = Math.max(parseInt(pagination.limit, 10) || 10, 1);
  const offset = (page - 1) * limit;

  const countQuery = `
    SELECT COUNT(*)::int AS total
    FROM student_drive_progress sdp
    JOIN students s ON s.id = sdp.student_id
    JOIN recruitment_drives rd ON rd.id = sdp.drive_id
    WHERE sdp.company_id = $1
    ${query.split('WHERE sdp.company_id = $1')[1].split('ORDER BY')[0]}
  `;

  const countResult = await pool.query(countQuery, values);
  const totalItems = countResult.rows[0].total;

  const paginatedQuery = `
    ${query}
    LIMIT $${values.length + 1}
    OFFSET $${values.length + 2}
  `;

  const result = await pool.query(
    paginatedQuery,
    [...values, limit, offset]
  );

  const totalPages = Math.ceil(totalItems / limit);

  const formatted = result.rows.map(row => {
    const avatar = row.name
      ? row.name.split(' ').map(n => n[0]).join('').toUpperCase()
      : 'C';
    return { ...row, avatar };
  });

  return {
    candidates: formatted,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
};

const getCandidateById = async (candidateId, companyId) => {
  const query = `
    SELECT 
      sdp.id AS "id",
      sdp.student_id AS "studentId",
      s.name AS "name",
      s.email AS "email",
      s.phone AS "phone",
      COALESCE(s.cgpa, 0.00) AS "gpa",
      s.skills AS "skills",
      c.name AS "college",
      '[]'::json AS "certifications",
      0.00 AS "score",
      sdp.stage AS "current_stage",
      sdp.stage AS "status",
      0.00 AS "trainingProgress"
    FROM student_drive_progress sdp
    JOIN students s ON s.id = sdp.student_id
    LEFT JOIN colleges c ON c.id = s.college_id
    WHERE sdp.id = $1 AND sdp.company_id = $2
  `;

  const result = await pool.query(query, [candidateId, companyId]);
  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  const avatar = row.name
    ? row.name.split(' ').map(n => n[0]).join('').toUpperCase()
    : 'C';

  return { ...row, avatar };
};

const shortlistCandidate = async (candidateId, companyId) => {
  const query = `
    UPDATE student_drive_progress
    SET stage = 'Shortlisted', updated_at = NOW()
    WHERE id = $1 AND company_id = $2
    RETURNING *
  `;
  const result = await pool.query(query, [candidateId, companyId]);
  return result.rows[0] || null;
};

const rejectCandidate = async (candidateId, companyId) => {
  const query = `
    UPDATE student_drive_progress
    SET stage = 'Rejected', updated_at = NOW()
    WHERE id = $1 AND company_id = $2
    RETURNING *
  `;
  const result = await pool.query(query, [candidateId, companyId]);
  return result.rows[0] || null;
};

const moveCandidateStage = async (candidateId, companyId, currentStage, stage, notes) => {
  let query = `UPDATE student_drive_progress SET updated_at = NOW(), stage = $1 WHERE id = $2 AND company_id = $3 RETURNING *`;
  const result = await pool.query(query, [stage || currentStage, candidateId, companyId]);
  return result.rows[0] || null;
};

const bulkShortlistCandidates = async (ids, companyId) => {
  const query = `
    UPDATE student_drive_progress
    SET stage = 'Shortlisted', updated_at = NOW()
    WHERE id = ANY($1::int[]) AND company_id = $2
    RETURNING id
  `;
  const result = await pool.query(query, [ids, companyId]);
  return result.rows;
};

const bulkRejectCandidates = async (ids, companyId) => {
  const query = `
    UPDATE student_drive_progress
    SET stage = 'Rejected', updated_at = NOW()
    WHERE id = ANY($1::int[]) AND company_id = $2
    RETURNING id
  `;
  const result = await pool.query(query, [ids, companyId]);
  return result.rows;
};

const bulkMoveCandidatesStage = async (ids, companyId, currentStage, stage) => {
  const query = `
    UPDATE student_drive_progress
    SET stage = COALESCE($1, stage), updated_at = NOW()
    WHERE id = ANY($2::int[]) AND company_id = $3
    RETURNING id
  `;
  const result = await pool.query(query, [stage, ids, companyId]);
  return result.rows;
};

module.exports = {
  listCandidates,
  getCandidateById,
  shortlistCandidate,
  rejectCandidate,
  moveCandidateStage,
  bulkShortlistCandidates,
  bulkRejectCandidates,
  bulkMoveCandidatesStage
};
