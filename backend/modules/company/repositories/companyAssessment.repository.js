import { pool } from '../../../config/db.js';

const getAssessmentsRepo = async ({
  page = 1,
  limit = 10,
  search = "",
  type = "",
  difficulty = ""
}) => {
  const offset = (page - 1) * limit;
  const values = [];
  const conditions = ["archived = FALSE"];

  if (search) {
    values.push(`%${search}%`);
    conditions.push(
      `(title ILIKE $${values.length} OR type ILIKE $${values.length})`
    );
  }

  if (type) {
    values.push(type);
    conditions.push(`type = $${values.length}`);
  }

  if (difficulty) {
    values.push(difficulty.toLowerCase());
    conditions.push(`LOWER(difficulty) = $${values.length}`);
  }

  const whereClause = conditions.join(" AND ");

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total FROM assessments WHERE ${whereClause}`,
    values
  );

  const total = countResult.rows[0].total;

  const result = await pool.query(
    `SELECT * FROM assessments WHERE ${whereClause}
     ORDER BY created_at DESC
     LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, limit, offset]
  );

  const totalPages = Math.ceil(total / limit);

  return {
    assessments: result.rows,
    pagination: {
      page,
      limit,
      totalItems: total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
};

const getAssessmentByIdRepo = async (id) => {
  const result = await pool.query(
    `SELECT * FROM assessments WHERE id = $1`,
    [id]
  );
  return result.rows[0];
};

const createAssessmentRepo = async (data) => {
  const result = await pool.query(
    `INSERT INTO assessments (
      title, type, difficulty, time_limit_minutes, total_marks,
      status, description, questions, created_by, published_at,
      created_at, updated_at
    )
    VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9,
      CASE WHEN $6::varchar = 'active' THEN NOW() ELSE NULL END,
      NOW(), NOW()
    )
    RETURNING *`,
    [
      data.title,
      data.type || 'Technical',
      data.difficulty || 'Medium',
      Number(data.time_limit_minutes) || 60,
      Number(data.total_marks) || 100,
      data.status || 'draft',
      data.description || '',
      JSON.stringify(data.questions ?? []),
      data.createdBy
    ]
  );

  return result.rows[0];
};

const updateAssessmentRepo = async (id, data) => {
  const result = await pool.query(
    `UPDATE assessments
     SET
       title = COALESCE($1, title),
       type = COALESCE($2, type),
       difficulty = COALESCE($3, difficulty),
       time_limit_minutes = COALESCE($4, time_limit_minutes),
       total_marks = COALESCE($5, total_marks),
       description = COALESCE($6, description),
       questions = COALESCE($7, questions),
       updated_at = NOW()
     WHERE id = $8
     RETURNING *`,
    [
      data.title ?? null,
      data.type ?? null,
      data.difficulty ?? null,
      data.time_limit_minutes ?? null,
      data.total_marks ?? null,
      data.description ?? null,
      data.questions !== undefined
        ? JSON.stringify(data.questions)
        : null,
      id
    ]
  );

  return result.rows[0];
};

const deleteAssessmentRepo = async (id) => {
  await pool.query(`DELETE FROM assessments WHERE id = $1`, [id]);
};

const archiveAssessmentRepo = async (id) => {
  const result = await pool.query(
    `UPDATE assessments
     SET status = 'archived',
         archived = TRUE,
         archived_at = COALESCE(archived_at, NOW()),
         updated_at = NOW()
     WHERE id = $1
       AND archived = FALSE
     RETURNING id`,
    [id]
  );

  return result.rows[0];
};

const assignAssessmentRepo = async (assessmentId, driveId) => {
  const result = await pool.query(
    `UPDATE recruitment_drives SET assigned_test_id = $1 WHERE id = $2 RETURNING *`,
    [assessmentId, driveId]
  );
  return result.rows[0];
};

export {
  getAssessmentsRepo,
  getAssessmentByIdRepo,
  createAssessmentRepo,
  updateAssessmentRepo,
  deleteAssessmentRepo,
  assignAssessmentRepo,
  archiveAssessmentRepo
};
