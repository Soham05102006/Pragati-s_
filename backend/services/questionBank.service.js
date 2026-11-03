import { pool } from "../config/db.js";

// Helper function to map JWT token userId (auth_users.uuid_id) to mentors.id
export const resolveMentorIntId = async (uuid) => {
  const result = await pool.query(
    `SELECT mentors.id
     FROM mentors
     JOIN users ON mentors.user_id = users.id
     JOIN auth_users ON users.auth_user_id = auth_users.id
     WHERE auth_users.uuid_id = $1`,
    [uuid],
  );
  return result.rows[0]?.id ?? null;
};

export const createQuestion = async (mentorId, data) => {
  const {
    type,
    difficulty = "medium",
    body,
    options,
    correct,
    timeLimitSec,
    tags,
  } = data;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const insertQuestionQuery = `
      INSERT INTO question_bank (
        mentor_id, type, difficulty, body, options_json, correct_json, time_limit_sec
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id
    `;
    const optionsJson =
      options !== undefined && options !== null
        ? JSON.stringify(options)
        : null;
    const correctJson = JSON.stringify(correct);

    const questionRes = await client.query(insertQuestionQuery, [
      mentorId,
      type,
      difficulty,
      body,
      optionsJson,
      correctJson,
      timeLimitSec !== undefined ? timeLimitSec : null,
    ]);
    const questionId = questionRes.rows[0].id;

    if (tags && tags.length > 0) {
      const insertTagQuery = `
        INSERT INTO question_tags (question_id, tag_name)
        VALUES ($1, $2)
      `;
      for (const tag of tags) {
        await client.query(insertTagQuery, [questionId, tag]);
      }
    }

    await client.query("COMMIT");
    return { success: true, questionId };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const getQuestionBankStats = async (mentorId) => {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE LOWER(type) = 'mcq')::int AS mcqs,
            COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::int AS "recentlyAdded",
            AVG(
              CASE LOWER(difficulty::text)
                WHEN 'easy' THEN 1
                WHEN 'medium' THEN 2
                WHEN 'hard' THEN 3
                ELSE 2
              END
            ) AS average_difficulty
     FROM question_bank
     WHERE mentor_id = $1 AND is_deleted = false`,
    [mentorId],
  );
  const row = result.rows[0];
  const average = Number(row.average_difficulty || 2);
  return {
    total: row.total,
    mcqs: row.mcqs,
    recentlyAdded: row.recentlyAdded,
    avgDifficulty: average < 1.5 ? "Easy" : average < 2.5 ? "Medium" : "Hard",
  };
};

export const getQuestionBankTags = async (mentorId) => {
  const result = await pool.query(
    `SELECT DISTINCT qt.tag_name
     FROM question_tags qt
     JOIN question_bank qb ON qb.id = qt.question_id
     WHERE qb.mentor_id = $1 AND qb.is_deleted = false
     ORDER BY qt.tag_name`,
    [mentorId],
  );
  return result.rows.map((row) => row.tag_name);
};

export const createQuiz = async (mentorId, data) => {
  const name = data.name.trim();
  const questionSpecs = data.questions.map((question) => (
    question && typeof question === "object"
      ? { ...question, id: Number(question.id), marks: Number(question.marks) || 1 }
      : { id: Number(question), marks: 1 }
  ));
  const questionIds = questionSpecs.map((question) => question.id);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const mentorUser = await client.query(
      `SELECT user_id FROM mentors WHERE id = $1`,
      [mentorId],
    );
    const mentorUserId = mentorUser.rows[0]?.user_id;
    if (!mentorUserId) {
      await client.query("ROLLBACK");
      return { status: "MENTOR_NOT_FOUND" };
    }
    const scheduleResult = await client.query(
      "SELECT $1::timestamptz > NOW() AS valid",
      [data.scheduledAt],
    );
    if (!scheduleResult.rows[0].valid) {
      await client.query("ROLLBACK");
      return { status: "INVALID_SCHEDULE" };
    }

    const questions = await client.query(
      `SELECT id
       FROM question_bank
       WHERE mentor_id = $1 AND is_deleted = false AND id = ANY($2::int[])
       ORDER BY array_position($2::int[], id)`,
      [mentorId, questionIds],
    );
    if (questions.rowCount !== questionIds.length) {
      await client.query("ROLLBACK");
      return { status: "INVALID_QUESTIONS" };
    }

    const activityConfiguration = {
      quiz: {
        selectionMode: data.selectionMode,
        totalQuestions: data.totalQuestions,
        categoryDistribution: data.categoryDistribution || {},
        difficultyDistribution: data.difficultyDistribution || {},
        randomSeed: data.randomSeed || null,
        perQuestionTimer: data.perQuestionTimer,
        negativeMarking: data.negativeMarking,
        negativeMarkValue: data.negativeMarkValue,
        answerReveal: data.answerReveal,
        questionIds,
      },
    };
    const totalMarks = questionSpecs.reduce((sum, question) => sum + question.marks, 0);
    const assessment = await client.query(
      `INSERT INTO assessments (
         title, description, type, difficulty, time_limit_minutes, total_marks,
         status, created_by, published_at, shuffle_questions, shuffle_options,
         passing_percentage, review_enabled, activity_configuration, available_from, updated_at
       )
       VALUES ($1, $2, 'MCQ', 'Medium', $3, $4, 'active', $5, NOW(),
               $6, $7, $8, $9, $10::jsonb, $11::timestamptz, NOW())
       RETURNING id, title, description, difficulty, time_limit_minutes,
                 total_marks, status, created_at, activity_configuration,
                 shuffle_questions, shuffle_options, passing_percentage,
                 review_enabled, available_from`,
      [
        name,
        data.description?.trim() || null,
        Number(data.quizDuration || 60),
        totalMarks,
        mentorUserId,
        data.shuffleQuestions !== false,
        data.shuffleOptions !== false,
        Number(data.passingPercentage ?? 60),
        data.answerReveal !== "never",
        JSON.stringify(activityConfiguration),
        data.scheduledAt,
      ],
    );
    const assessmentId = assessment.rows[0].id;
    for (const [order, question] of questionSpecs.entries()) {
      await client.query(
        `INSERT INTO assessment_question_bank (assessment_id, question_id, order_index, marks)
         VALUES ($1, $2, $3, $4)`,
        [assessmentId, question.id, order, question.marks],
      );
    }
    await client.query("COMMIT");
    return { status: "SUCCESS", quiz: { ...assessment.rows[0], questionCount: questionIds.length } };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const updateQuiz = async (mentorId, assessmentId, data) => {
  const questionSpecs = data.questions.map((question) => (
    question && typeof question === "object"
      ? { ...question, id: Number(question.id), marks: Number(question.marks) || 1 }
      : { id: Number(question), marks: 1 }
  ));
  const questionIds = questionSpecs.map((question) => question.id);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const assessmentResult = await client.query(
      `SELECT a.id, a.available_from, a.activity_configuration
       FROM assessments a
       JOIN mentors m ON m.user_id = a.created_by AND m.id = $1
       WHERE a.id = $2 AND UPPER(a.type) = 'MCQ'
         AND a.activity_configuration ? 'quiz'
         AND a.archived = FALSE AND a.status <> 'archived'
       FOR UPDATE OF a`,
      [mentorId, assessmentId],
    );
    const assessment = assessmentResult.rows[0];
    if (!assessment) {
      await client.query("ROLLBACK");
      return { status: "NOT_FOUND" };
    }

    const deadline = await client.query(
      `SELECT $1::timestamptz <= NOW() AS passed,
              $2::timestamptz > NOW() AS schedule_valid`,
      [assessment.available_from, data.scheduledAt],
    );
    if (deadline.rows[0].passed) {
      await client.query("ROLLBACK");
      return { status: "DEADLINE_PASSED" };
    }
    if (!deadline.rows[0].schedule_valid) {
      await client.query("ROLLBACK");
      return { status: "INVALID_SCHEDULE" };
    }

    const questionResult = await client.query(
      `SELECT qb.id, qb.type, qb.difficulty, qb.body, qb.options_json,
              qb.correct_json, qb.time_limit_sec,
              COALESCE(
                JSONB_AGG(qt.tag_name ORDER BY qt.tag_name)
                  FILTER (WHERE qt.tag_name IS NOT NULL),
                '[]'::jsonb
              ) AS tags
       FROM question_bank qb
       LEFT JOIN question_tags qt ON qt.question_id = qb.id
       WHERE qb.mentor_id = $1
         AND qb.id = ANY($2::int[])
         AND (qb.is_deleted = FALSE OR EXISTS (
           SELECT 1 FROM assessment_question_bank current_question
           WHERE current_question.assessment_id = $3
             AND current_question.question_id = qb.id
         ))
       GROUP BY qb.id`,
      [mentorId, questionIds, assessmentId],
    );
    const questionsById = new Map(questionResult.rows.map((question) => [question.id, question]));
    if (questionsById.size !== questionIds.length) {
      await client.query("ROLLBACK");
      return { status: "INVALID_QUESTIONS" };
    }

    const savedQuestionSpecs = [];
    for (const spec of questionSpecs) {
      const current = questionsById.get(spec.id);
      const edited = ["type", "difficulty", "body", "options", "correct", "timeLimitSec", "tags"]
        .some((key) => Object.prototype.hasOwnProperty.call(spec, key));
      let questionId = spec.id;
      if (edited) {
        const type = spec.type ?? current.type;
        const difficulty = spec.difficulty ?? current.difficulty;
        const body = spec.body ?? current.body;
        const options = spec.options !== undefined ? spec.options : current.options_json;
        const correct = spec.correct !== undefined ? spec.correct : current.correct_json;
        const timeLimitSec = spec.timeLimitSec ?? current.time_limit_sec;
        const clone = await client.query(
          `INSERT INTO question_bank (
             mentor_id, type, difficulty, body, options_json, correct_json, time_limit_sec
           )
           VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)
           RETURNING id`,
          [
            mentorId,
            type,
            difficulty,
            body,
            options === null ? null : JSON.stringify(options),
            JSON.stringify(correct),
            timeLimitSec,
          ],
        );
        questionId = clone.rows[0].id;
        const tags = spec.tags ?? current.tags;
        for (const tag of tags) {
          await client.query(
            "INSERT INTO question_tags (question_id, tag_name) VALUES ($1, $2)",
            [questionId, tag],
          );
        }
      }
      savedQuestionSpecs.push({ id: questionId, marks: spec.marks });
    }

    const oldConfiguration = assessment.activity_configuration || {};
    const oldQuizConfiguration = oldConfiguration.quiz || {};
    const questionConfiguration = {
      selectionMode: data.selectionMode ?? oldQuizConfiguration.selectionMode ?? "manual",
      totalQuestions: data.totalQuestions ?? oldQuizConfiguration.totalQuestions,
      categoryDistribution: data.categoryDistribution ?? oldQuizConfiguration.categoryDistribution ?? {},
      difficultyDistribution: data.difficultyDistribution ?? oldQuizConfiguration.difficultyDistribution ?? {},
      randomSeed: data.randomSeed ?? oldQuizConfiguration.randomSeed ?? null,
      perQuestionTimer: data.perQuestionTimer ?? oldQuizConfiguration.perQuestionTimer ?? 0,
      negativeMarking: data.negativeMarking ?? oldQuizConfiguration.negativeMarking ?? false,
      negativeMarkValue: data.negativeMarkValue ?? oldQuizConfiguration.negativeMarkValue ?? 0,
      answerReveal: data.answerReveal ?? oldQuizConfiguration.answerReveal ?? "after_submission",
      questionIds: savedQuestionSpecs.map((question) => question.id),
    };
    const activityConfiguration = { ...oldConfiguration, quiz: questionConfiguration };
    const totalMarks = savedQuestionSpecs.reduce((sum, question) => sum + question.marks, 0);

    await client.query("DELETE FROM assessment_question_bank WHERE assessment_id = $1", [assessmentId]);
    for (const [order, question] of savedQuestionSpecs.entries()) {
      await client.query(
        `INSERT INTO assessment_question_bank (assessment_id, question_id, order_index, marks)
         VALUES ($1, $2, $3, $4)`,
        [assessmentId, question.id, order, question.marks],
      );
    }

    const result = await client.query(
      `UPDATE assessments
       SET title = $1, description = $2, time_limit_minutes = $3, total_marks = $4,
           shuffle_questions = $5, shuffle_options = $6, passing_percentage = $7,
           review_enabled = $8, activity_configuration = $9::jsonb,
           available_from = $10::timestamptz, updated_at = NOW()
       WHERE id = $11
       RETURNING id, title AS name, description, difficulty,
                 time_limit_minutes AS "quizDuration", total_marks AS "totalMarks",
                 status, created_at AS "createdAt", available_from AS "scheduledAt",
                 activity_configuration AS "activityConfiguration"`,
      [
        data.name.trim(),
        data.description?.trim() || null,
        Number(data.quizDuration || 60),
        totalMarks,
        data.shuffleQuestions !== false,
        data.shuffleOptions !== false,
        Number(data.passingPercentage ?? 60),
        data.answerReveal !== "never",
        JSON.stringify(activityConfiguration),
        data.scheduledAt,
        assessmentId,
      ],
    );
    await client.query("COMMIT");
    return {
      status: "SUCCESS",
      quiz: { ...result.rows[0], questionCount: savedQuestionSpecs.length },
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const listQuizzes = async (mentorId) => {
  const result = await pool.query(
    `SELECT a.id, a.title AS name, a.description, a.difficulty,
            a.time_limit_minutes AS "quizDuration", a.total_marks AS "totalMarks",
            a.status, a.created_at AS "createdAt",
            a.available_from AS "scheduledAt",
            a.shuffle_questions AS "shuffleQuestions",
            a.shuffle_options AS "shuffleOptions",
            a.passing_percentage AS "passingPercentage",
            a.review_enabled AS "reviewEnabled",
            a.activity_configuration AS "activityConfiguration",
            COUNT(aqb.question_id)::int AS "questionCount",
            COALESCE(
              JSONB_AGG(
                JSONB_BUILD_OBJECT(
                  'id', qb.id,
                  'type', qb.type,
                  'difficulty', qb.difficulty,
                  'body', qb.body,
                  'options', qb.options_json,
                  'correct', qb.correct_json,
                  'timeLimitSec', qb.time_limit_sec,
                  'marks', aqb.marks,
                  'tags', COALESCE(tags.tag_values, '[]'::jsonb)
                ) ORDER BY aqb.order_index
              ) FILTER (WHERE qb.id IS NOT NULL),
              '[]'::jsonb
            ) AS questions
     FROM assessments a
     JOIN users u ON u.id = a.created_by
     JOIN mentors m ON m.user_id = u.id AND m.id = $1
     LEFT JOIN assessment_question_bank aqb ON aqb.assessment_id = a.id
     LEFT JOIN question_bank qb ON qb.id = aqb.question_id
     LEFT JOIN LATERAL (
       SELECT        JSONB_AGG(qt.tag_name ORDER BY qt.tag_name) AS tag_values
       FROM question_tags qt WHERE qt.question_id = qb.id
     ) tags ON TRUE
     WHERE UPPER(a.type) = 'MCQ' AND a.archived = false AND a.status <> 'archived'
       AND a.activity_configuration ? 'quiz'
     GROUP BY a.id
     ORDER BY a.created_at DESC, a.id DESC`,
    [mentorId],
  );
  return result.rows;
};

const quizAttemptCte = `
  WITH attempt_records AS (
    SELECT qa.id,
           COALESCE(NULLIF(students.full_name, ''), NULLIF(students.name, ''),
                    NULLIF(users.full_name, ''), users.email) AS "studentName",
           users.email AS "studentEmail",
           a.title AS "quizName",
           qa.score,
           a.total_marks AS "totalMarks",
           ROUND(100.0 * qa.score / NULLIF(a.total_marks, 0))::int AS percentage,
           CASE
             WHEN qa.completed_at IS NULL THEN 'in-progress'
             WHEN 100.0 * qa.score / NULLIF(a.total_marks, 0) >= COALESCE(a.passing_percentage, 60)
               THEN 'passed'
             ELSE 'failed'
           END AS status,
           COALESCE(qa.completed_at, qa.started_at) AS "submittedAt",
           GREATEST(0, ROUND(EXTRACT(EPOCH FROM (COALESCE(qa.completed_at, NOW()) - qa.started_at)) / 60))::int
             AS "timeTakenMinutes",
           qa.responses_json AS answers,
           qa.mentor_feedback AS feedback
    FROM quiz_attempts qa
    JOIN assessments a ON a.id = qa.assessment_id
    JOIN users ON users.id = qa.student_id
    JOIN mentors m ON m.user_id = a.created_by AND m.id = $1
    LEFT JOIN students ON students.user_id = users.id
    WHERE UPPER(a.type) = 'MCQ'
      AND a.activity_configuration ? 'quiz'
      AND a.archived = FALSE
      AND a.status <> 'archived'
  )
`;

const serializeQuizAttempt = (row) => ({
  ...row,
  score: Number(row.score) || 0,
  totalMarks: Number(row.totalMarks) || 0,
  percentage: Number(row.percentage) || 0,
  timeTaken: `${Number(row.timeTakenMinutes) || 0} mins`,
  answers: Array.isArray(row.answers) ? row.answers : [],
});

export const listQuizAttempts = async (mentorId, filters = {}) => {
  const page = Math.max(1, Number.parseInt(filters.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(filters.pageSize, 10) || 10));
  const status = String(filters.status || "").trim().toLowerCase();
  const search = String(filters.search || "").trim();
  if (status && !["passed", "failed", "in-progress"].includes(status)) {
    const error = new Error("Invalid attempt status");
    error.statusCode = 400;
    throw error;
  }

  const conditions = [];
  const values = [mentorId];
  if (status) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }
  if (search) {
    values.push(`%${search}%`);
    conditions.push(`("studentName" ILIKE $${values.length} OR "studentEmail" ILIKE $${values.length} OR "quizName" ILIKE $${values.length})`);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const offset = (page - 1) * pageSize;
  const [countResult, attemptsResult] = await Promise.all([
    pool.query(`${quizAttemptCte} SELECT COUNT(*)::int AS total FROM attempt_records ${whereClause}`, values),
    pool.query(
      `${quizAttemptCte}
       SELECT * FROM attempt_records ${whereClause}
       ORDER BY "submittedAt" DESC, id DESC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, pageSize, offset],
    ),
  ]);
  const total = Number(countResult.rows[0]?.total || 0);
  return {
    attempts: attemptsResult.rows.map(serializeQuizAttempt),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
};

export const getQuizAttemptById = async (mentorId, attemptId) => {
  const result = await pool.query(
    `${quizAttemptCte} SELECT * FROM attempt_records WHERE id = $2`,
    [mentorId, attemptId],
  );
  return result.rows[0] ? serializeQuizAttempt(result.rows[0]) : null;
};

export const getQuestions = async (mentorId, filters = {}) => {
  const page = Math.max(1, Number.parseInt(filters.page, 10) || 1);
  const limit = Math.min(1000, Math.max(1, Number.parseInt(filters.pageSize ?? filters.limit, 10) || 10));
  const { search, difficulty } = filters;
  const rawTags = filters.tags ?? filters["tags[]"] ?? filters.tag;
  const requestedTags = Array.isArray(rawTags)
    ? rawTags
    : rawTags
      ? [rawTags]
      : [];
  const offset = (page - 1) * limit;

  const conditions = ["qb.mentor_id = $1", "qb.is_deleted = false"];
  const values = [mentorId];
  let index = 2;

  if (search?.trim()) {
    conditions.push(`qb.body ILIKE $${index++}`);
    values.push(`%${search.trim()}%`);
  }

  if (difficulty) {
    conditions.push(`LOWER(qb.difficulty::text) = LOWER($${index++})`);
    values.push(difficulty);
  }

  if (filters.type) {
    conditions.push(`LOWER(qb.type) = LOWER($${index++})`);
    values.push(filters.type);
  }

  if (requestedTags.length > 0) {
    conditions.push(`qb.id IN (
      SELECT question_id FROM question_tags WHERE tag_name = ANY($${index++}::text[])
    )`);
    values.push(requestedTags);
  }

  const whereClause = conditions.join(" AND ");

  const countQuery = `
    SELECT COUNT(*) 
    FROM question_bank qb
    WHERE ${whereClause}
  `;
  const countResult = await pool.query(countQuery, values);
  const total = parseInt(countResult.rows[0].count, 10);

  const sortOrder = filters.sort === "oldest"
    ? "ASC"
    : filters.sort === "a-z"
      ? "ASC"
      : filters.sort === "z-a"
        ? "DESC"
        : "DESC";
  const sortColumn = filters.sort === "a-z" || filters.sort === "z-a"
    ? "qb.body"
    : "qb.created_at";
  const dataQuery = `
    SELECT qb.id, qb.type, qb.difficulty, qb.body, qb.options_json,
           qb.correct_json, qb.time_limit_sec, qb.created_at,
           COALESCE(ARRAY_AGG(qt.tag_name) FILTER (WHERE qt.tag_name IS NOT NULL), '{}') as tags
    FROM question_bank qb
    LEFT JOIN question_tags qt ON qb.id = qt.question_id
    WHERE ${whereClause}
    GROUP BY qb.id
    ORDER BY ${sortColumn} ${sortOrder}, qb.id DESC
    LIMIT $${index++} OFFSET $${index++}
  `;

  const dataResult = await pool.query(dataQuery, [...values, limit, offset]);

  return {
    total,
    page,
    pageSize: limit,
    totalPages: Math.ceil(total / limit),
    data: dataResult.rows.map((row) => ({
      id: row.id,
      type: row.type,
      difficulty: row.difficulty,
      body: row.body,
      options: row.options_json,
      correct: row.correct_json,
      timeLimitSec: row.time_limit_sec,
      createdAt: row.created_at,
      tags: row.tags,
    })),
  };
};

export const getQuestionById = async (id, mentorId) => {
  const result = await pool.query(
    `SELECT qb.*, COALESCE(ARRAY_AGG(qt.tag_name) FILTER (WHERE qt.tag_name IS NOT NULL), '{}') as tags
     FROM question_bank qb
     LEFT JOIN question_tags qt ON qb.id = qt.question_id
     WHERE qb.id = $1 AND qb.mentor_id = $2 AND qb.is_deleted = false
     GROUP BY qb.id`,
    [id, mentorId],
  );
  return result.rows[0] || null;
};

export const updateQuestion = async (id, mentorId, data) => {
  const { type, difficulty, body, options, correct, timeLimitSec, tags } = data;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const updates = [];
    const values = [];
    let index = 1;

    if (type !== undefined) {
      updates.push(`type = $${index++}`);
      values.push(type);
    }
    if (difficulty !== undefined) {
      updates.push(`difficulty = $${index++}`);
      values.push(difficulty);
    }
    if (body !== undefined) {
      updates.push(`body = $${index++}`);
      values.push(body);
    }
    if (options !== undefined) {
      updates.push(`options_json = $${index++}`);
      values.push(options !== null ? JSON.stringify(options) : null);
    }
    if (correct !== undefined) {
      updates.push(`correct_json = $${index++}`);
      values.push(correct !== null ? JSON.stringify(correct) : null);
    }
    if (timeLimitSec !== undefined) {
      updates.push(`time_limit_sec = $${index++}`);
      values.push(timeLimitSec);
    }

    if (updates.length > 0) {
      values.push(id);
      const updateQuery = `
        UPDATE question_bank
        SET ${updates.join(", ")}, created_at = created_at
        WHERE id = $${index} AND mentor_id = $${index + 1}
      `;
      values.push(mentorId);
      await client.query(updateQuery, values);
    }

    if (tags !== undefined) {
      // Delete old tags
      await client.query(`DELETE FROM question_tags WHERE question_id = $1`, [
        id,
      ]);
      // Insert new tags
      if (tags && tags.length > 0) {
        const insertTagQuery = `
          INSERT INTO question_tags (question_id, tag_name)
          VALUES ($1, $2)
        `;
        for (const tag of tags) {
          await client.query(insertTagQuery, [id, tag]);
        }
      }
    }

    await client.query("COMMIT");
    return { success: true };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const deleteQuestion = async (id, mentorId) => {
  const result = await pool.query(
    `UPDATE question_bank
     SET is_deleted = true
     WHERE id = $1 AND mentor_id = $2`,
    [id, mentorId],
  );
  return { success: result.rowCount > 0 };
};

// Helper array shuffle function
const shuffleArray = (array) => {
  if (!Array.isArray(array)) return array;
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

export const generateQuiz = async (mentorId, assessmentId, criteria) => {
  const {
    skillTags,
    difficulty,
    questionCount = 10,
    randomizeOrder = true,
    randomizeOptions = true,
  } = criteria;

  const checkAssessmentQuery = `
    SELECT a.created_by
    FROM assessments a
    WHERE a.id = $1
  `;
  const checkAssessmentRes = await pool.query(checkAssessmentQuery, [
    assessmentId,
  ]);

  if (checkAssessmentRes.rows.length === 0) {
    return { status: "NOT_FOUND" };
  }

  const getMentorUserIdQuery = `
    SELECT user_id
    FROM mentors
    WHERE id = $1
  `;
  const getMentorUserIdRes = await pool.query(getMentorUserIdQuery, [mentorId]);
  const mentorUserId = getMentorUserIdRes.rows[0]?.user_id;

  if (checkAssessmentRes.rows[0].created_by !== mentorUserId) {
    return { status: "FORBIDDEN" };
  }

  const conditions = ["qb.is_deleted = false"];
  const values = [];
  let index = 1;

  if (difficulty) {
    conditions.push(`qb.difficulty = $${index++}`);
    values.push(difficulty);
  }

  if (skillTags && skillTags.length > 0) {
    conditions.push(`qb.id IN (
      SELECT question_id FROM question_tags WHERE tag_name = ANY($${index++})
    )`);
    values.push(skillTags);
  }

  const whereClause = conditions.join(" AND ");
  const query = `
    SELECT qb.id, qb.type, qb.difficulty, qb.body, qb.options_json, qb.correct_json, qb.time_limit_sec,
           COALESCE(ARRAY_AGG(qt.tag_name) FILTER (WHERE qt.tag_name IS NOT NULL), '{}') as tags
    FROM question_bank qb
    LEFT JOIN question_tags qt ON qb.id = qt.question_id
    WHERE ${whereClause}
    GROUP BY qb.id
    ORDER BY RANDOM()
    LIMIT $${index++}
  `;

  const questionResult = await pool.query(query, [...values, questionCount]);
  const questionsFetched = questionResult.rows;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Clear existing assessment questions
    await client.query(
      `DELETE FROM assessment_question_bank
       WHERE assessment_id = $1`,
      [assessmentId],
    );

    // Insert new mappings
    const insertMappingQuery = `
      INSERT INTO assessment_question_bank (assessment_id, question_id, order_index)
      VALUES ($1, $2, $3)
    `;

    // Determine ordering
    let orderedQuestions = [...questionsFetched];
    if (!randomizeOrder) {
      orderedQuestions.sort((a, b) => a.id - b.id);
    }

    for (let i = 0; i < orderedQuestions.length; i++) {
      await client.query(insertMappingQuery, [
        assessmentId,
        orderedQuestions[i].id,
        i,
      ]);
    }

    await client.query("COMMIT");

    // Format the final questions output
    const formattedQuestions = orderedQuestions.map((q, idx) => {
      let options = q.options_json;
      if (
        randomizeOptions &&
        (q.type === "mcq" || q.type === "multi_select") &&
        Array.isArray(options)
      ) {
        options = shuffleArray(options);
      }
      return {
        id: q.id,
        type: q.type,
        difficulty: q.difficulty,
        body: q.body,
        options,
        correct: q.correct_json,
        timeLimitSec: q.time_limit_sec,
        tags: q.tags,
        orderIndex: idx,
      };
    });

    return {
      status: "SUCCESS",
      questionsAdded: formattedQuestions.length,
      questions: formattedQuestions,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};
