import { pool } from '../config/db.js';
import Joi from 'joi';
import { resolveStudentId } from '../utils/studentAssessmentIdentity.js';

// @desc    Create a new assessment
// @route   POST /api/v1/admin/assessments
// @access  Private (Admin or Mentor only)
export const createAssessment = async (req, res) => {
  const schema = Joi.object({
    title: Joi.string().required(),
    description: Joi.string().allow('', null),
    type: Joi.string().valid('quiz', 'coding', 'Coding', 'MCQ', 'Technical').default('quiz'),
    difficulty: Joi.string().default('Medium'),
    timeLimitMinutes: Joi.number().integer().min(1).default(30),
    totalMarks: Joi.number().integer().min(1).default(100),
    questions: Joi.array().items(
      Joi.object({
        questionText: Joi.string().allow('', null),
        question: Joi.string().allow('', null),
        options: Joi.array().items(Joi.string()).optional(),
        correctOption: Joi.alternatives().try(Joi.number(), Joi.string()).optional(),
        testCases: Joi.array().items(
          Joi.object({
            input: Joi.string().required(),
            expectedOutput: Joi.string().required()
          })
        ).optional()
      })
    ).optional().default([])
  });

  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, error: error.details[0].message });
  }

  try {
    const { title, description, type, difficulty, timeLimitMinutes, totalMarks, questions } = req.body;
    const userId = req.user?.id || req.user?.userId || null;

    const result = await pool.query(
      `INSERT INTO assessments (title, description, type, difficulty, time_limit_minutes, total_marks, questions, created_by, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'draft', NOW(), NOW())
       RETURNING *`,
      [
        title,
        description || '',
        (type && type.toLowerCase() === 'quiz') ? 'MCQ' : (type || 'MCQ'),
        difficulty || 'Medium',
        timeLimitMinutes || 30,
        totalMarks || 100,
        JSON.stringify(questions || []),
        typeof userId === 'number' ? userId : null
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Assessment created successfully',
      assessment: result.rows[0]
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Get all assessments
// @route   GET /api/v1/admin/assessments
// @access  Private
export const listAssessments = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT a.*, 
              u.full_name AS created_by_name, 
              u.email AS created_by_email,
              a.time_limit_minutes AS "timeLimitMinutes",
              a.total_marks AS "totalMarks",
              COALESCE(jsonb_array_length(CASE WHEN jsonb_typeof(a.questions) = 'array' THEN a.questions ELSE '[]'::jsonb END), 0) AS "questionsCount"
       FROM assessments a
       LEFT JOIN users u ON a.created_by = u.id
       ORDER BY a.created_at DESC`
    );

    res.status(200).json({
      success: true,
      count: rows.length,
      assessments: rows
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Get single assessment by ID
// @route   GET /api/v1/admin/assessments/:id
// @access  Private
export const getAssessmentById = async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await pool.query(
      `SELECT a.*, 
              u.full_name AS created_by_name, 
              u.email AS created_by_email,
              a.time_limit_minutes AS "timeLimitMinutes",
              a.total_marks AS "totalMarks"
       FROM assessments a
       LEFT JOIN users u ON a.created_by = u.id
       WHERE a.id = $1`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Assessment not found' });
    }

    res.status(200).json({
      success: true,
      assessment: rows[0]
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Submit assessment answers
// @route   POST /api/v1/admin/assessments/submit
// @access  Private (Student only)
export const submitAssessment = async (req, res) => {
  const schema = Joi.object({
    assessmentId: Joi.number().integer().required(),
    score: Joi.number().min(0).max(100).required()
  });

  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, error: error.details[0].message });
  }

  const { assessmentId, score } = req.body;

  try {
    const assessmentRes = await pool.query('SELECT * FROM assessments WHERE id = $1', [assessmentId]);
    if (assessmentRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Assessment not found' });
    }

    const assessment = assessmentRes.rows[0];

    let studentId;
    try {
      studentId = await resolveStudentId(req.user);
    } catch (identityError) {
      return res.status(404).json({ success: false, error: 'Student profile not found for authenticated user' });
    }

    const attemptRes = await pool.query(
      'SELECT COALESCE(MAX(attempt_number), 0) + 1 AS next_attempt FROM student_assessment_attempts WHERE assessment_id = $1 AND student_id = $2',
      [assessmentId, studentId]
    );
    const attemptNumber = attemptRes.rows[0].next_attempt;

    const totalMarks = Number(assessment.total_marks) || 100;
    const percentage = totalMarks > 0 ? Number(((score / totalMarks) * 100).toFixed(2)) : 0;
    const passingPercentage = Number(assessment.passing_percentage) || 40;
    const passed = percentage >= passingPercentage;
    const timeLimit = Number(assessment.time_limit_minutes) || 30;

    const insertAttempt = await pool.query(
      `INSERT INTO student_assessment_attempts
        (assessment_id, student_id, attempt_number, status, started_at, expires_at, submitted_at, score, total_marks, percentage, passed, tab_switch_count, created_at, updated_at)
       VALUES
        ($1, $2, $3, 'submitted', NOW(), NOW() + ($4 * INTERVAL '1 minute'), NOW(), $5, $6, $7, $8, 0, NOW(), NOW())
       RETURNING *`,
      [assessmentId, studentId, attemptNumber, timeLimit, score, totalMarks, percentage, passed]
    );
    const attempt = insertAttempt.rows[0];

    const userId = req.user?.id || req.user?.userId;
    if (userId) {
      try {
        await pool.query(
          `INSERT INTO activity_submissions
            (student_id, assessment_id, attempt_id, activity_type, score, total_marks, percentage, status, time_taken_seconds, tab_switch_count, submitted_at, created_at, updated_at)
           VALUES
            ($1, $2, $3, 'assessment', $4, $5, $6, 'submitted', 0, 0, NOW(), NOW(), NOW())
           ON CONFLICT (attempt_id) DO UPDATE SET
            score = EXCLUDED.score,
            total_marks = EXCLUDED.total_marks,
            percentage = EXCLUDED.percentage,
            status = EXCLUDED.status,
            submitted_at = EXCLUDED.submitted_at,
            updated_at = NOW()`,
          [userId, assessmentId, attempt.id, Math.round(score), totalMarks, percentage]
        );
      } catch (activityErr) {
        console.warn('activity_submissions insert non-blocking warning:', activityErr.message);
      }
    }

    res.status(200).json({
      success: true,
      message: 'Assessment submitted successfully',
      score,
      attempt,
      submission: {
        attemptId: `attempt_${attempt.id}`,
        assessmentId: `assess_${assessmentId}`,
        attemptNumber,
        score: Number(score),
        totalMarks,
        percentage,
        passed,
        submittedAt: attempt.submitted_at
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Update an assessment
// @route   PUT /api/v1/admin/assessments/:id
// @access  Private (Admin or Mentor only)
export const updateAssessment = async (req, res) => {
  const { id } = req.params;
  const numericId = parseInt(id, 10);
  if (isNaN(numericId)) {
    return res.status(400).json({ success: false, error: 'Invalid assessment ID' });
  }

  const schema = Joi.object({
    title: Joi.string().allow('', null).optional(),
    description: Joi.string().allow('', null).optional(),
    type: Joi.string().valid('quiz', 'coding', 'Coding', 'MCQ', 'Technical').optional(),
    difficulty: Joi.string().valid('Easy', 'Medium', 'Hard').optional(),
    timeLimitMinutes: Joi.number().integer().min(1).optional(),
    totalMarks: Joi.number().integer().min(1).optional(),
    questions: Joi.array().optional()
  });

  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, error: error.details[0].message });
  }

  try {
    const { title, description, type, difficulty, timeLimitMinutes, totalMarks, questions } = req.body;

    const existing = await pool.query('SELECT * FROM assessments WHERE id = $1', [numericId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Assessment not found' });
    }

    const current = existing.rows[0];
    if (current.archived === true || current.status === 'archived') {
      return res.status(409).json({
        success: false,
        error: 'Cannot modify an archived assessment. It must remain archived or be restored.'
      });
    }

    const updatedTitle = title !== undefined && title !== '' ? title : current.title;
    const updatedDesc = description !== undefined ? description : current.description;
    const updatedType = type !== undefined ? type : current.type;
    const updatedDiff = difficulty !== undefined ? difficulty : current.difficulty;
    const updatedTime = timeLimitMinutes !== undefined ? timeLimitMinutes : current.time_limit_minutes;
    const updatedMarks = totalMarks !== undefined ? totalMarks : current.total_marks;
    const updatedQuestions = questions !== undefined
      ? (typeof questions === 'string' ? questions : JSON.stringify(questions))
      : (current.questions ? (typeof current.questions === 'string' ? current.questions : JSON.stringify(current.questions)) : '[]');

    const result = await pool.query(
      `UPDATE assessments
       SET title = $1,
           description = $2,
           type = $3,
           difficulty = $4,
           time_limit_minutes = $5,
           total_marks = $6,
           questions = $7,
           updated_at = NOW()
       WHERE id = $8 AND status <> 'archived' AND archived = FALSE
       RETURNING *`,
      [
        updatedTitle,
        updatedDesc,
        updatedType,
        updatedDiff,
        updatedTime,
        updatedMarks,
        updatedQuestions,
        numericId
      ]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({
        success: false,
        error: 'Cannot modify an archived assessment'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Assessment updated successfully',
      assessment: result.rows[0]
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Publish an assessment (mark as active)
// @route   PATCH /api/v1/admin/assessments/:id/publish
// @access  Private (Admin or Mentor only)
export const publishAssessment = async (req, res) => {
  const { id } = req.params;
  const numericId = parseInt(id, 10);
  if (isNaN(numericId)) {
    return res.status(400).json({ success: false, error: 'Invalid assessment ID' });
  }

  try {
    const existing = await pool.query(
      'SELECT id, status, archived FROM assessments WHERE id = $1',
      [numericId]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Assessment not found' });
    }

    const current = existing.rows[0];
    if (current.archived === true || current.status === 'archived') {
      return res.status(409).json({
        success: false,
        error: 'Archived assessments cannot be published. Restore the assessment before publishing it.'
      });
    }

    const result = await pool.query(
      `UPDATE assessments
       SET status = 'active',
           published_at = NOW(),
           updated_at = NOW()
       WHERE id = $1 AND status <> 'archived' AND archived = FALSE
       RETURNING *`,
      [numericId]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({
        success: false,
        error: 'Archived assessments cannot be published. Restore the assessment before publishing it.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Assessment published successfully',
      assessment: result.rows[0]
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Archive an assessment (mark as archived)
// @route   PATCH /api/v1/admin/assessments/:id/archive
// @access  Private (Admin or Mentor only)
export const archiveAssessment = async (req, res) => {
  const { id } = req.params;
  const numericId = parseInt(id, 10);
  if (isNaN(numericId)) {
    return res.status(400).json({ success: false, error: 'Invalid assessment ID' });
  }

  try {
    const result = await pool.query(
      `UPDATE assessments
       SET status = 'archived',
           archived = TRUE,
           archived_at = NOW(),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [numericId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Assessment not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Assessment archived successfully',
      assessment: result.rows[0]
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Restore an archived assessment
// @route   PATCH /api/v1/admin/assessments/:id/restore
// @access  Private (Admin or Mentor only)
export const restoreAssessment = async (req, res) => {
  const { id } = req.params;
  const numericId = parseInt(String(id).replace('assess_', ''), 10);
  if (isNaN(numericId)) {
    return res.status(400).json({ success: false, error: 'Invalid assessment ID' });
  }

  try {
    const result = await pool.query(
      `UPDATE assessments
       SET status = CASE WHEN published_at IS NOT NULL THEN 'active' ELSE 'draft' END,
           archived = FALSE,
           archived_at = NULL,
           updated_at = NOW()
       WHERE id = $1 AND (status = 'archived' OR archived = TRUE)
       RETURNING *`,
      [numericId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Archived assessment not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Assessment restored successfully',
      assessment: result.rows[0]
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Add a question to an assessment (JSONB questions array)
// @route   POST /api/v1/admin/assessments/:id/questions
// @access  Private (Admin or Mentor only)
export const addQuestionToAssessment = async (req, res) => {
  const { id } = req.params;
  const numericId = parseInt(String(id).replace('assess_', ''), 10);
  if (isNaN(numericId)) {
    return res.status(400).json({ success: false, error: 'Invalid assessment ID' });
  }

  const { type, questionText, text, problemStatement, options, correctAnswer, correctOption, marks, languages, languageSupport, sampleInput, sampleOutput, testCases } = req.body;

  const content = questionText || text || problemStatement;
  if (!content || !content.trim()) {
    return res.status(400).json({ success: false, error: 'Question content (questionText, text, or problemStatement) is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const assessRes = await client.query(
      'SELECT id, questions, status, archived FROM assessments WHERE id = $1 FOR UPDATE',
      [numericId]
    );

    if (assessRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Assessment not found' });
    }

    const current = assessRes.rows[0];
    if (current.archived === true || current.status === 'archived') {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        error: 'Cannot modify questions in an archived assessment'
      });
    }

    let questions = [];
    if (current.questions) {
      questions = Array.isArray(current.questions)
        ? [...current.questions]
        : (typeof current.questions === 'string' ? JSON.parse(current.questions) : []);
    }

    const questionId = req.body.id || req.body.questionId || (`q_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`);

    const langsArray = Array.isArray(languages)
      ? languages
      : (typeof languageSupport === 'string'
          ? languageSupport.split(',').map(s => s.trim()).filter(Boolean)
          : []);

    const newQuestion = {
      ...req.body,
      id: questionId,
      questionId: questionId,
      type: type || (problemStatement ? 'CODING' : 'MCQ'),
      questionText: questionText || text || '',
      text: text || questionText || '',
      problemStatement: problemStatement || '',
      options: Array.isArray(options) ? options : [],
      correctAnswer: correctAnswer !== undefined ? correctAnswer : (correctOption !== undefined ? correctOption : ''),
      correctOption: correctOption !== undefined ? correctOption : (correctAnswer !== undefined ? correctAnswer : ''),
      languages: langsArray,
      languageSupport: languageSupport || (langsArray.length ? langsArray.join(', ') : 'Standard Languages'),
      sampleInput: sampleInput || '',
      sampleOutput: sampleOutput || '',
      marks: Number(marks) || 1,
      testCases: Array.isArray(testCases) ? testCases : [],
      createdAt: new Date().toISOString()
    };

    questions.push(newQuestion);

    await client.query(
      `UPDATE assessments
       SET questions = $1::jsonb,
           updated_at = NOW()
       WHERE id = $2`,
      [JSON.stringify(questions), numericId]
    );

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Question added successfully',
      question: newQuestion,
      questions
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }
};

// @desc    Update a question in an assessment (JSONB questions array)
// @route   PUT /api/v1/admin/assessments/:id/questions/:questionId
// @access  Private (Admin or Mentor only)
export const updateQuestionInAssessment = async (req, res) => {
  const { id, questionId } = req.params;
  const numericId = parseInt(String(id).replace('assess_', ''), 10);
  if (isNaN(numericId)) {
    return res.status(400).json({ success: false, error: 'Invalid assessment ID' });
  }

  if (!questionId) {
    return res.status(400).json({ success: false, error: 'Question ID is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const assessRes = await client.query(
      'SELECT id, questions, status, archived FROM assessments WHERE id = $1 FOR UPDATE',
      [numericId]
    );

    if (assessRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Assessment not found' });
    }

    const current = assessRes.rows[0];
    if (current.archived === true || current.status === 'archived') {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        error: 'Cannot modify questions in an archived assessment'
      });
    }

    let questions = [];
    if (current.questions) {
      questions = Array.isArray(current.questions)
        ? [...current.questions]
        : (typeof current.questions === 'string' ? JSON.parse(current.questions) : []);
    }

    const qIndex = questions.findIndex(
      (q, idx) =>
        String(q.id) === String(questionId) ||
        String(q.questionId) === String(questionId) ||
        String(q._id) === String(questionId) ||
        String(idx) === String(questionId)
    );

    if (qIndex === -1) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Question not found' });
    }

    const existingQ = questions[qIndex];
    const langsArray = Array.isArray(req.body.languages)
      ? req.body.languages
      : (typeof req.body.languageSupport === 'string'
          ? req.body.languageSupport.split(',').map(s => s.trim()).filter(Boolean)
          : existingQ.languages || []);

    const updatedQ = {
      ...existingQ,
      ...req.body,
      id: existingQ.id || questionId,
      questionId: existingQ.questionId || questionId,
      text: req.body.text !== undefined ? req.body.text : (req.body.questionText !== undefined ? req.body.questionText : existingQ.text),
      questionText: req.body.questionText !== undefined ? req.body.questionText : (req.body.text !== undefined ? req.body.text : existingQ.questionText),
      problemStatement: req.body.problemStatement !== undefined ? req.body.problemStatement : existingQ.problemStatement,
      options: req.body.options !== undefined ? (Array.isArray(req.body.options) ? req.body.options : []) : existingQ.options,
      correctAnswer: req.body.correctAnswer !== undefined ? req.body.correctAnswer : (req.body.correctOption !== undefined ? req.body.correctOption : existingQ.correctAnswer),
      correctOption: req.body.correctOption !== undefined ? req.body.correctOption : (req.body.correctAnswer !== undefined ? req.body.correctAnswer : existingQ.correctOption),
      languages: langsArray,
      languageSupport: req.body.languageSupport || (langsArray.length ? langsArray.join(', ') : existingQ.languageSupport),
      sampleInput: req.body.sampleInput !== undefined ? req.body.sampleInput : existingQ.sampleInput,
      sampleOutput: req.body.sampleOutput !== undefined ? req.body.sampleOutput : existingQ.sampleOutput,
      marks: req.body.marks !== undefined ? Number(req.body.marks) : existingQ.marks,
      updatedAt: new Date().toISOString()
    };

    questions[qIndex] = updatedQ;

    await client.query(
      `UPDATE assessments
       SET questions = $1::jsonb,
           updated_at = NOW()
       WHERE id = $2`,
      [JSON.stringify(questions), numericId]
    );

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Question updated successfully',
      question: updatedQ,
      questions
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }
};

// @desc    Delete a question from an assessment (JSONB questions array)
// @route   DELETE /api/v1/admin/assessments/:id/questions/:questionId
// @access  Private (Admin or Mentor only)
export const deleteQuestionFromAssessment = async (req, res) => {
  const { id, questionId } = req.params;
  const numericId = parseInt(String(id).replace('assess_', ''), 10);
  if (isNaN(numericId)) {
    return res.status(400).json({ success: false, error: 'Invalid assessment ID' });
  }

  if (!questionId) {
    return res.status(400).json({ success: false, error: 'Question ID is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const assessRes = await client.query(
      'SELECT id, questions, status, archived FROM assessments WHERE id = $1 FOR UPDATE',
      [numericId]
    );

    if (assessRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Assessment not found' });
    }

    const current = assessRes.rows[0];
    if (current.archived === true || current.status === 'archived') {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        error: 'Cannot modify questions in an archived assessment'
      });
    }

    let questions = [];
    if (current.questions) {
      questions = Array.isArray(current.questions)
        ? [...current.questions]
        : (typeof current.questions === 'string' ? JSON.parse(current.questions) : []);
    }

    const initialLen = questions.length;
    questions = questions.filter(
      (q, idx) =>
        !(
          String(q.id) === String(questionId) ||
          String(q.questionId) === String(questionId) ||
          String(q._id) === String(questionId) ||
          String(idx) === String(questionId)
        )
    );

    if (questions.length === initialLen) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Question not found' });
    }

    await client.query(
      `UPDATE assessments
       SET questions = $1::jsonb,
           updated_at = NOW()
       WHERE id = $2`,
      [JSON.stringify(questions), numericId]
    );

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Question removed successfully',
      questions
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }
};

// @desc    Assign an assessment to a recruitment drive
// @route   POST /api/v1/admin/assessments/:id/assign
// @access  Private (Admin or Mentor only)
export const assignAssessmentToDrive = async (req, res) => {
  const { id } = req.params;
  const numericAssessmentId = parseInt(String(id).replace('assess_', ''), 10);
  if (isNaN(numericAssessmentId)) {
    return res.status(400).json({ success: false, error: 'Invalid assessment ID' });
  }

  const rawDriveId = req.body.driveId || req.body.testId;
  const numericDriveId = parseInt(String(rawDriveId).replace('drive_', ''), 10);
  if (isNaN(numericDriveId)) {
    return res.status(400).json({ success: false, error: 'driveId is required and must be valid' });
  }

  try {
    const assessRes = await pool.query('SELECT id FROM assessments WHERE id = $1', [numericAssessmentId]);
    if (assessRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Assessment not found' });
    }

    // Update recruitment_drives
    const driveRes = await pool.query(
      'UPDATE recruitment_drives SET assigned_test_id = $1, updated_at = NOW() WHERE id = $2 RETURNING id',
      [numericAssessmentId, numericDriveId]
    );

    if (driveRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Drive not found' });
    }

    // Also link in assessment_assignments if table exists
    try {
      await pool.query(
        'INSERT INTO assessment_assignments (assessment_id, drive_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [numericAssessmentId, numericDriveId]
      );
    } catch {
      // non-blocking
    }

    res.status(200).json({
      success: true,
      message: 'Assessment assigned to drive successfully',
      assessmentId: numericAssessmentId,
      driveId: numericDriveId
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

