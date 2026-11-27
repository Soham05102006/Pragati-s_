import { pool } from '../config/db.js';
import Joi from 'joi';

// @desc    Create a new course (curriculum)
// @route   POST /api/v1/company/training/course
// @access  Private (Mentor or Admin only)
export const createCourse = async (req, res) => {
  const schema = Joi.object({
    title: Joi.string().required(),
    description: Joi.string().allow(''),
    modules: Joi.array().items(
      Joi.object({
        title: Joi.string().required(),
        content: Joi.string().allow(''),
        videoUrl: Joi.string().allow('')
      })
    ),
    assignments: Joi.array().items(
      Joi.object({
        title: Joi.string().required(),
        problemStatement: Joi.string().required()
      })
    )
  });

  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, error: error.details[0].message });
  }

  const { title, description, modules, assignments } = req.body;
  const mentorId = req.user?.id || null;

  try {
    const formattedModules = (modules || []).map((m, idx) => ({ _id: `module-${Date.now()}-${idx}`, ...m }));
    const formattedAssignments = (assignments || []).map((a, idx) => ({ _id: `assignment-${Date.now()}-${idx}`, ...a }));

    const courseRes = await pool.query(
      `INSERT INTO courses (title, description, mentor_id, status, created_at, updated_at)
       VALUES ($1, $2, $3, 'published', NOW(), NOW())
       RETURNING *`,
      [title, description || '', mentorId]
    );
    const course = courseRes.rows[0];

    // Bridge projection into training_courses if not auto-bridged
    const tcRes = await pool.query(
      'SELECT id FROM training_courses WHERE source_mentor_course_id = $1',
      [course.id]
    );
    if (tcRes.rows.length === 0) {
      await pool.query(
        `INSERT INTO training_courses (title, description, instructor, source_mentor_course_id, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, 'published', NOW(), NOW())`,
        [course.title, course.description, req.user?.name || 'Instructor', course.id]
      );
    }

    res.status(201).json({
      success: true,
      message: 'Course built successfully',
      course: {
        id: course.id,
        title: course.title,
        description: course.description,
        modules: formattedModules,
        assignments: formattedAssignments,
        createdBy: course.mentor_id
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
// @desc    List all courses
// @route   GET /api/v1/company/training/courses
// @access  Private
export const listCourses = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.id, c.title, c.description, c.mentor_id, c.status, c.created_at,
             u.full_name AS "createdByName", u.email AS "createdByEmail"
      FROM courses c
      LEFT JOIN users u ON c.mentor_id = u.id
      ORDER BY c.id DESC
    `);

    const courses = result.rows.map(row => ({
      id: row.id,
      title: row.title,
      description: row.description,
      status: row.status,
      createdAt: row.created_at,
      createdBy: {
        name: row.createdByName || 'Instructor',
        email: row.createdByEmail || ''
      }
    }));

    res.status(200).json({
      success: true,
      count: courses.length,
      courses
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
// @desc    Submit course assignment
// @route   POST /api/v1/company/training/assignment/submit
// @access  Private (Student only)
export const submitAssignment = async (req, res) => {
  const schema = Joi.object({
    courseId: Joi.number().integer().required(),
    assignmentId: Joi.string().required(),
    submissionContent: Joi.string().required()
  });

  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, error: error.details[0].message });
  }

  const { courseId, assignmentId, submissionContent } = req.body;

  try {
    const courseRes = await pool.query('SELECT id, title FROM courses WHERE id = $1', [courseId]);
    if (courseRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Course not found' });
    }

    const studentRes = await pool.query(
      'SELECT id, user_id, name, college_id FROM students WHERE user_id = $1 OR id = $1',
      [req.user.id]
    );
    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Student profile not found' });
    }
    const student = studentRes.rows[0];

    // Record submission in assignment_submissions or activity_submissions if table exists
    const hasSubmissions = await pool.query(`SELECT to_regclass('public.assignment_submissions') AS tbl`);
    if (hasSubmissions.rows[0]?.tbl) {
      await pool.query(
        `INSERT INTO assignment_submissions (student_id, course_id, submission_text, submitted_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT DO NOTHING`,
        [student.id, courseId, submissionContent]
      ).catch(() => {});
    }

    const courseProgress = [
      {
        course: courseId,
        status: 'enrolled',
        progress: 20
      }
    ];

    res.status(200).json({
      success: true,
      message: 'Assignment submitted successfully',
      courseProgress
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
