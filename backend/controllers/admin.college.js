import { pool } from '../config/db.js';
import Joi from 'joi';
import { resolveCollegeId } from '../services/collegeContext.service.js';

// @desc    List all colleges
// @route   GET /api/v1/admin/colleges
// @access  Private (Admin only)
export const listColleges = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.*,
             json_build_object('name', COALESCE(u.full_name, c.name), 'email', COALESCE(u.email, c.email)) AS "user"
      FROM colleges c
      LEFT JOIN users u ON (c.user_id = u.id OR c.user_id = u.auth_user_id)
      ORDER BY c.id ASC
    `);
    res.status(200).json({
      success: true,
      count: result.rows.length,
      colleges: result.rows
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
// @desc    Verify student profile onboarding status
// @route   POST /api/v1/admin/colleges/verify
// @access  Private (Admin or College)
export const verifyStudentProfile = async (req, res) => {
  const schema = Joi.object({
    studentId: Joi.number().integer().required(),
    onboardingComplete: Joi.boolean().required()
  });

  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, error: error.details[0].message });
  }

  const { studentId, onboardingComplete } = req.body;

  try {
    const studentRes = await pool.query(
      'SELECT id, user_id, college_id, profile_verified FROM students WHERE id = $1 OR user_id = $1',
      [studentId]
    );
    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Student profile not found' });
    }
    const student = studentRes.rows[0];

    // If request user is college, verify they own this student
    if (req.user && req.user.role === 'college') {
      const collegeId = await resolveCollegeId(req.user);
      if (!collegeId || String(student.college_id) !== String(collegeId)) {
        return res.status(403).json({ success: false, error: 'Not authorized to verify student from another college' });
      }
    }

    const updateRes = await pool.query(
      `UPDATE students
       SET profile_verified = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, user_id, college_id, profile_verified`,
      [onboardingComplete, student.id]
    );
    const updated = updateRes.rows[0];

    res.status(200).json({
      success: true,
      message: `Student onboarding profile status updated to ${onboardingComplete}`,
      profile: {
        id: updated.id,
        userId: updated.user_id,
        college: updated.college_id,
        onboardingComplete: updated.profile_verified
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
// @desc    Register a list/roster of student emails that belong to the college
// @route   POST /api/v1/admin/colleges/roster
// @access  Private (College only)
export const registerStudentRoster = async (req, res) => {
  const schema = Joi.object({
    collegeId: Joi.number().integer().positive().optional(),
    college_id: Joi.number().integer().positive().optional(),
    students: Joi.array().items(
      Joi.object({
        name: Joi.string().required(),
        email: Joi.string().email().required()
      })
    ).min(1).required()
  });

  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, error: error.details[0].message });
  }

  try {
    let collegeId = null;
    if (req.user?.role === 'admin') {
      const requestedId = Number(req.body?.collegeId ?? req.body?.college_id);
      if (!Number.isInteger(requestedId) || requestedId <= 0) {
        return res.status(400).json({ success: false, error: 'Valid collegeId is required when administrator registers a roster' });
      }
      const exists = await pool.query('SELECT id FROM colleges WHERE id = $1', [requestedId]);
      if (exists.rows.length === 0) {
        return res.status(404).json({ success: false, error: 'Target college not found' });
      }
      collegeId = exists.rows[0].id;
    } else {
      collegeId = await resolveCollegeId(req.user);
      if (!collegeId) {
        return res.status(403).json({ success: false, error: 'Unable to resolve verified college profile for this account' });
      }
    }
    const college = { id: collegeId };

    const newStudents = req.body.students;
    const roster = [];

    for (const student of newStudents) {
      const userCheck = await pool.query(
        "SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND role = 'student'",
        [student.email]
      );
      const isRegistered = userCheck.rows.length > 0;

      // Update or link student record in students table
      if (isRegistered) {
        await pool.query(
          `INSERT INTO students (name, email, user_id, college_id, status, created_at, updated_at)
           VALUES ($1, $2, $3, $4, 'active', NOW(), NOW())
           ON CONFLICT (email) DO UPDATE SET
             college_id = EXCLUDED.college_id,
             department_id = CASE
               WHEN students.college_id IS DISTINCT FROM EXCLUDED.college_id THEN (
                 SELECT d2.id
                 FROM departments d2
                 WHERE (d2.college_id = EXCLUDED.college_id OR d2.college_id IS NULL)
                   AND students.department IS NOT NULL
                   AND (LOWER(TRIM(d2.name)) = LOWER(TRIM(students.department)) OR d2.code = students.department)
                 ORDER BY CASE WHEN d2.college_id = EXCLUDED.college_id THEN 0 ELSE 1 END, d2.id
                 LIMIT 1
               )
               ELSE students.department_id
             END,
             updated_at = NOW()`,
          [student.name, student.email, userCheck.rows[0].id, college.id]
        );
      }

      roster.push({
        name: student.name,
        email: student.email,
        isRegistered
      });
    }

    res.status(200).json({
      success: true,
      message: 'Student roster updated successfully',
      roster
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
