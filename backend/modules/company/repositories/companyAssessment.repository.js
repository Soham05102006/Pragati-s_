const { pool } = require("../../../config/db");

const getAssessmentsRepo = async ({
  page = 1,
  limit = 10,
  search = "",
  type = ""
}) => {
  const offset = (page - 1) * limit;
  const values = [];
  const conditions = ["1=1"];

  if (search) {
    values.push(`%${search}%`);
    conditions.push(`(title ILIKE $${values.length} OR type ILIKE $${values.length})`);
  }

  if (type) {
    values.push(type);
    conditions.push(`type = $${values.length}`);
  }

  const whereClause = conditions.join(" AND ");

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total FROM assessments WHERE ${whereClause}`,
    values
  );
  const total = countResult.rows[0].total;

  const result = await pool.query(
    `SELECT * FROM assessments WHERE ${whereClause} ORDER BY "createdAt" DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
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
  const result = await pool.query(`SELECT * FROM assessments WHERE id = $1`, [id]);
  return result.rows[0];
};

const createAssessmentRepo = async (data) => {
  const result = await pool.query(
    `INSERT INTO assessments (title, type, description, questions, "createdBy", "createdAt", "updatedAt") 
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW()) RETURNING *`,
    [
      data.title,
      data.type || 'quiz',
      data.description || '',
      data.questions ? JSON.stringify(data.questions) : '[]',
      data.createdBy
    ]
  );
  return result.rows[0];
};

const updateAssessmentRepo = async (id, data) => {
  const result = await pool.query(
    `UPDATE assessments SET title = $1, type = $2, description = $3, questions = $4, "updatedAt" = NOW() WHERE id = $5 RETURNING *`,
    [
      data.title,
      data.type || 'quiz',
      data.description || '',
      data.questions ? JSON.stringify(data.questions) : '[]',
      id
    ]
  );
  return result.rows[0];
};

const deleteAssessmentRepo = async (id) => {
  await pool.query(`DELETE FROM assessments WHERE id = $1`, [id]);
};

const archiveAssessmentRepo = async (id) => {
  await pool.query(`DELETE FROM assessments WHERE id = $1`, [id]);
};

const assignAssessmentRepo = async (assessmentId, driveId) => {
  const result = await pool.query(
    `UPDATE recruitment_drives SET assigned_test_id = $1 WHERE id = $2 RETURNING *`,
    [assessmentId, driveId]
  );
  return result.rows[0];
};

module.exports = {
  getAssessmentsRepo,
  getAssessmentByIdRepo,
  createAssessmentRepo,
  updateAssessmentRepo,
  deleteAssessmentRepo,
  assignAssessmentRepo,
  archiveAssessmentRepo
};