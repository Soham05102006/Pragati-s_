// admin.course.controller.js — PostgreSQL Persistent Training Course Controller

import { pool } from '../config/db.js';

/**
 * Format a database course row into the contract expected by frontend components.
 */
const formatCourseRow = (r) => {
  if (!r) return null;
  const durationWeeks = r.duration ? (parseInt(r.duration) || 4) : 4;
  return {
    id: r.id,
    courseId: r.id,
    title: r.title,
    description: r.description || '',
    targetRole: r.category || r.subcategory || '',
    durationWeeks,
    skillTags: Array.isArray(r.skill_tags) ? r.skill_tags : [],
    thumbnailUrl: r.thumbnail_url || null,
    status: r.status || 'draft',
    mentorId: r.mentor_id,
    mentorName: r.mentor_name || null,
    mentorEmail: r.mentor_email || null,
    mentor: (r.mentor_id || r.mentor_name) ? {
      id: r.mentor_id,
      name: r.mentor_name || 'Assigned Mentor',
      email: r.mentor_email || ''
    } : null,
    modulesCount: parseInt(r.modules_count || 0),
    enrollment: parseInt(r.enrollment || 0),
    completionRate: r.completion_rate && r.completion_rate !== '%' ? r.completion_rate : '0%',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
};

/**
 * Helper to resolve the matching training_courses ID for a given course ID,
 * ensuring public.course_modules foreign key constraint is satisfied.
 */
const resolveTrainingCourseId = async (courseId) => {
  const numId = Number(courseId);
  // 1. Direct foreign key match on training_courses.source_mentor_course_id
  const res = await pool.query(
    'SELECT id FROM training_courses WHERE source_mentor_course_id = $1 LIMIT 1',
    [numId]
  );
  if (res.rows.length > 0) return res.rows[0].id;

  // 2. Legacy check: is there a training_courses row where id = courseId and source_mentor_course_id is NULL?
  const legacyRes = await pool.query(
    'SELECT id FROM training_courses WHERE id = $1 AND source_mentor_course_id IS NULL LIMIT 1',
    [numId]
  );
  if (legacyRes.rows.length > 0) {
    await pool.query(
      'UPDATE training_courses SET source_mentor_course_id = $1, updated_at = NOW() WHERE id = $1',
      [numId]
    );
    return legacyRes.rows[0].id;
  }

  // 3. Otherwise, create / sync from courses table
  const syncRes = await pool.query(
    `INSERT INTO training_courses (
       source_mentor_course_id, title, category, level, duration, description, status
     )
     SELECT id, title, COALESCE(NULLIF(category, ''), 'General'), 'Beginner', estimated_duration, description,
            CASE WHEN status IN ('draft', 'published', 'archived') THEN status ELSE 'draft' END
     FROM courses WHERE id = $1
     ON CONFLICT (source_mentor_course_id) DO UPDATE SET updated_at = NOW()
     RETURNING id`,
    [numId]
  );
  return syncRes.rows[0]?.id || null;
};

/**
 * Helper to fetch a single formatted course by ID
 */
const fetchCourseById = async (courseId) => {
  const query = `
    SELECT
      c.id,
      c.title,
      c.description,
      c.category,
      c.subcategory,
      c.estimated_duration AS "duration",
      c.skill_tags,
      c.thumbnail_url,
      c.status,
      c.mentor_id,
      c.created_at,
      c.updated_at,
      u.full_name AS mentor_name,
      u.email AS mentor_email,
      (SELECT COUNT(*)::int
       FROM course_modules cm
       JOIN training_courses tc ON cm.course_id = tc.id
       WHERE tc.source_mentor_course_id = c.id OR (tc.id = c.id AND tc.source_mentor_course_id IS NULL)) AS modules_count,
      (SELECT COUNT(DISTINCT student_id)::int
       FROM student_course_enrollments
       WHERE (course_id = c.id OR course_id IN (SELECT id FROM training_courses WHERE source_mentor_course_id = c.id))
         AND (status IS NULL OR status NOT IN ('dropped', 'inactive', 'cancelled'))) AS enrollment,
      (SELECT CASE
         WHEN COUNT(DISTINCT sce.student_id) = 0 THEN '0%'
         ELSE ROUND(
           (COUNT(DISTINCT CASE
             WHEN COALESCE(scp.progress, 0) >= 100
               OR sce.status = 'completed'
               OR (scp.total_lessons > 0 AND scp.completed_lessons >= scp.total_lessons)
             THEN sce.student_id
           END)::numeric / COUNT(DISTINCT sce.student_id)) * 100
         )::text || '%'
       END
       FROM student_course_enrollments sce
       LEFT JOIN student_course_progress scp
         ON scp.student_id = sce.student_id
         AND (scp.course_id = sce.course_id OR scp.course_id IN (SELECT id FROM training_courses WHERE source_mentor_course_id = c.id))
       WHERE (sce.course_id = c.id OR sce.course_id IN (SELECT id FROM training_courses WHERE source_mentor_course_id = c.id))
         AND (sce.status IS NULL OR sce.status NOT IN ('dropped', 'inactive', 'cancelled'))
      ) AS completion_rate
    FROM courses c
    LEFT JOIN mentors m ON c.mentor_id = m.id
    LEFT JOIN users u ON m.user_id = u.id
    WHERE c.id = $1
  `;
  const { rows } = await pool.query(query, [courseId]);
  return rows.length > 0 ? formatCourseRow(rows[0]) : null;
};

/**
 * List all courses with optional status, mentor, and search filtering
 */
export const listCourses = async (req, res) => {
  try {
    const { status, mentorId, search, page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const filterClauses = [];
    const filterParams = [];

    if (status && status !== 'All') {
      if (status.toLowerCase() === 'active') {
        filterClauses.push(`(c.status = 'active' OR c.status = 'published')`);
      } else {
        filterParams.push(status);
        filterClauses.push(`c.status = $${filterParams.length}`);
      }
    }

    if (mentorId) {
      filterParams.push(mentorId);
      filterClauses.push(`c.mentor_id::text = $${filterParams.length}`);
    }

    if (search && search.trim()) {
      filterParams.push(`%${search.trim()}%`);
      filterClauses.push(`(c.title ILIKE $${filterParams.length} OR c.description ILIKE $${filterParams.length})`);
    }

    const whereSql = filterClauses.length > 0 ? `WHERE ${filterClauses.join(' AND ')}` : '';

    const dataQuery = `
      SELECT
        c.id,
        c.title,
        c.description,
        c.category,
        c.subcategory,
        c.estimated_duration AS "duration",
        c.skill_tags,
        c.thumbnail_url,
        c.status,
        c.mentor_id,
        c.created_at,
        c.updated_at,
        u.full_name AS mentor_name,
        u.email AS mentor_email,
        (SELECT COUNT(*)::int
         FROM course_modules cm
         JOIN training_courses tc ON cm.course_id = tc.id
         WHERE tc.source_mentor_course_id = c.id OR tc.id = c.id) AS modules_count,
        (SELECT COUNT(DISTINCT student_id)::int
         FROM student_course_enrollments
         WHERE (course_id = c.id OR course_id IN (SELECT id FROM training_courses WHERE source_mentor_course_id = c.id))
           AND (status IS NULL OR status NOT IN ('dropped', 'inactive', 'cancelled'))) AS enrollment,
        (SELECT CASE
           WHEN COUNT(DISTINCT sce.student_id) = 0 THEN '0%'
           ELSE ROUND(
             (COUNT(DISTINCT CASE
               WHEN COALESCE(scp.progress, 0) >= 100
                 OR sce.status = 'completed'
                 OR (scp.total_lessons > 0 AND scp.completed_lessons >= scp.total_lessons)
               THEN sce.student_id
             END)::numeric / COUNT(DISTINCT sce.student_id)) * 100
           )::text || '%'
         END
         FROM student_course_enrollments sce
         LEFT JOIN student_course_progress scp
           ON scp.student_id = sce.student_id
           AND (scp.course_id = sce.course_id OR scp.course_id IN (SELECT id FROM training_courses WHERE source_mentor_course_id = c.id))
         WHERE (sce.course_id = c.id OR sce.course_id IN (SELECT id FROM training_courses WHERE source_mentor_course_id = c.id))
           AND (sce.status IS NULL OR sce.status NOT IN ('dropped', 'inactive', 'cancelled'))
        ) AS completion_rate
      FROM courses c
      LEFT JOIN mentors m ON c.mentor_id = m.id
      LEFT JOIN users u ON m.user_id = u.id
      ${whereSql}
      ORDER BY c.id DESC LIMIT $${filterParams.length + 1} OFFSET $${filterParams.length + 2}
    `;
    const dataParams = [...filterParams, parseInt(limit), offset];

    const { rows } = await pool.query(dataQuery, dataParams);
    const courses = rows.map(formatCourseRow);

    const countQuery = `SELECT COUNT(*)::int AS total FROM courses c ${whereSql}`;
    const countRes = await pool.query(countQuery, filterParams);
    const total = countRes.rows[0]?.total ?? courses.length;

    return res.status(200).json({
      courses,
      total,
      page: parseInt(page),
      limit: parseInt(limit),
    });
  } catch (err) {
    console.error('Error in listCourses:', err);
    return res.status(500).json({ error: 'Failed to retrieve courses: ' + err.message });
  }
};

/**
 * Retrieve course detail including modules from public.course_modules
 */
export const getCourseById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || isNaN(Number(id))) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }

    const course = await fetchCourseById(Number(id));
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    // Retrieve modules from course_modules joined via training_courses
    const modulesRes = await pool.query(
      `SELECT
         cm.id,
         cm.id AS "moduleId",
         $1::int AS "courseId",
         cm.title,
         cm.description,
         cm.description AS "content",
         cm.module_order AS "order",
         cm.module_order AS "moduleOrder",
         cm.module_order AS "orderIndex",
         cm.created_at AS "createdAt",
         cm.updated_at AS "updatedAt"
       FROM course_modules cm
       JOIN training_courses tc ON cm.course_id = tc.id
       WHERE tc.source_mentor_course_id = $1 OR (tc.id = $1 AND tc.source_mentor_course_id IS NULL)
       ORDER BY cm.module_order ASC, cm.id ASC`,
      [Number(id)]
    );

    course.modules = modulesRes.rows.map(m => ({
      ...m,
      contentUrl: m.description?.startsWith('http') ? m.description.split(' ')[0] : '',
      durationHours: 1,
    }));
    course.modulesCount = modulesRes.rows.length;

    return res.status(200).json(course);
  } catch (err) {
    console.error('Error in getCourseById:', err);
    return res.status(500).json({ error: 'Failed to retrieve course: ' + err.message });
  }
};

/**
 * Retrieve course analytics
 */
export const getCourseAnalytics = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || isNaN(Number(id))) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }

    const courseRes = await pool.query(`SELECT id FROM courses WHERE id = $1`, [id]);
    if (courseRes.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found' });
    }

    // Resolve matching training_courses IDs (by source_mentor_course_id or legacy ID)
    const tcRes = await pool.query(
      `SELECT id FROM training_courses WHERE source_mentor_course_id = $1 OR (id = $1 AND source_mentor_course_id IS NULL)`,
      [id]
    );
    const tcIds = tcRes.rows.map((r) => r.id);

    // 1. Enrollment & Completion Rate from PostgreSQL student_course_enrollments and student_course_progress
    // Denominator: Actual active students enrolled in this course (excluding dropped/inactive/cancelled)
    // Numerator: Enrolled students with completed course progress (progress >= 100 or completed_lessons >= total_lessons)
    const compRes = await pool.query(
      `SELECT
         COUNT(DISTINCT sce.student_id)::int AS enrolled_count,
         COUNT(DISTINCT CASE
           WHEN COALESCE(scp.progress, 0) >= 100
             OR sce.status = 'completed'
             OR (scp.total_lessons > 0 AND scp.completed_lessons >= scp.total_lessons)
           THEN sce.student_id
         END)::int AS completed_count
       FROM student_course_enrollments sce
       LEFT JOIN student_course_progress scp
         ON scp.student_id = sce.student_id
         AND (scp.course_id = sce.course_id OR (scp.course_id = ANY($2::int[]) AND array_length($2::int[], 1) > 0))
       WHERE (sce.course_id = $1 OR (sce.course_id = ANY($2::int[]) AND array_length($2::int[], 1) > 0))
         AND (sce.status IS NULL OR sce.status NOT IN ('dropped', 'inactive', 'cancelled'))`,
      [id, tcIds]
    );
    const compRow = compRes.rows[0];
    const enrollment = compRow?.enrolled_count ?? 0;
    const completedCount = compRow?.completed_count ?? 0;
    const completionRate = enrollment > 0 ? `${Math.round((completedCount / enrollment) * 100)}%` : '0%';

    // 2. Modules Completed across enrolled students from course_modules, lessons, and lesson_progress
    // A module is completed by an enrolled student when all lessons in that module have completed = TRUE
    const modulesRes = await pool.query(
      `SELECT COUNT(*)::int AS modules_completed
       FROM (
         SELECT cm.id AS module_id, lp.student_id
         FROM course_modules cm
         JOIN lessons l ON l.module_id = cm.id
         JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.completed = TRUE
         JOIN student_course_enrollments sce
           ON sce.student_id = lp.student_id
           AND (sce.course_id = $1 OR (sce.course_id = ANY($2::int[]) AND array_length($2::int[], 1) > 0))
           AND (sce.status IS NULL OR sce.status NOT IN ('dropped', 'inactive', 'cancelled'))
         WHERE (cm.course_id = $1 OR (cm.course_id = ANY($2::int[]) AND array_length($2::int[], 1) > 0))
         GROUP BY cm.id, lp.student_id
         HAVING COUNT(DISTINCT l.id) = (
           SELECT COUNT(DISTINCT id) FROM lessons WHERE module_id = cm.id
         ) AND (SELECT COUNT(DISTINCT id) FROM lessons WHERE module_id = cm.id) > 0
       ) completed_mods`,
      [id, tcIds]
    );
    const modulesCompleted = modulesRes.rows[0]?.modules_completed ?? 0;

    // 3. Average Engagement:
    // Database inspection shows no logins-per-week table or session metrics tied to courses.
    // Display "N/A" per requirement rather than invented/mock data.
    return res.status(200).json({
      enrollment,
      completionRate,
      avgEngagement: 'N/A',
      avgEngagementLoginsPerWeek: 'N/A',
      modulesCompleted,
    });
  } catch (err) {
    console.error('Error in getCourseAnalytics:', err);
    return res.status(500).json({ error: 'Failed to retrieve analytics: ' + err.message });
  }
};

/**
 * Summary stats across all training courses
 */
export const getTrainingStats = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT
         COUNT(*)::int AS "totalCourses",
         COUNT(*) FILTER (WHERE status = 'published')::int AS "publishedCourses",
         COUNT(*) FILTER (WHERE status = 'active' OR status = 'published')::int AS "activeCourses",
         COUNT(*) FILTER (WHERE status = 'draft')::int AS "draftCourses",
         COUNT(*) FILTER (WHERE status = 'archived')::int AS "archivedCourses",
         (SELECT COUNT(*)::int FROM student_course_enrollments) AS "totalStudentsInTraining",
         (SELECT COALESCE(ROUND(AVG(progress)), 0)::int FROM student_course_progress) AS "averageAssessmentScore"
       FROM courses`
    );

    const stats = rows[0] || {
      totalCourses: 0,
      publishedCourses: 0,
      activeCourses: 0,
      draftCourses: 0,
      archivedCourses: 0,
      totalStudentsInTraining: 0,
      averageAssessmentScore: 0,
    };
    return res.status(200).json(stats);
  } catch (err) {
    console.error('Error in getTrainingStats:', err);
    return res.status(500).json({ error: 'Failed to retrieve stats: ' + err.message });
  }
};

/**
 * Active mentors for training assignment
 */
export const getMentors = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT m.id, u.full_name AS name, u.email
       FROM mentors m
       JOIN users u ON m.user_id = u.id
       WHERE m.is_active = true
       ORDER BY u.full_name ASC`
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('Error in getMentors:', err);
    return res.status(500).json({ error: 'Failed to retrieve mentors: ' + err.message });
  }
};

/**
 * Create a new course with PostgreSQL persistence
 */
export const createCourse = async (req, res) => {
  try {
    const { title, description, targetRole, skillTags, mentorId, durationWeeks, status = 'draft' } = req.body;

    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Course title is required' });
    }

    // G2: Require targetRole to be a non-empty string
    if (!targetRole || typeof targetRole !== 'string' || !targetRole.trim()) {
      return res.status(400).json({ error: 'Target role is required' });
    }

    // G3: If durationWeeks is supplied, require a finite positive number
    if (durationWeeks !== undefined && durationWeeks !== null && durationWeeks !== '') {
      const numDuration = Number(durationWeeks);
      if (isNaN(numDuration) || !Number.isFinite(numDuration) || numDuration <= 0) {
        return res.status(400).json({ error: 'Duration must be a positive number' });
      }
    }

    if (!mentorId) {
      return res.status(400).json({ error: 'Mentor ID is required (courses.mentor_id cannot be null)' });
    }

    // Validate mentor exists in mentors table
    const mentorCheck = await pool.query(
      `SELECT m.id, u.full_name, u.email
       FROM mentors m
       JOIN users u ON m.user_id = u.id
       WHERE m.id = $1`,
      [mentorId]
    );

    if (mentorCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Specified mentor does not exist' });
    }

    const allowedStatuses = ['draft', 'published', 'active', 'archived'];
    let courseStatus = allowedStatuses.includes(status) ? status : 'draft';
    if (courseStatus === 'active') {
      courseStatus = 'published';
    }

    const estimatedDuration = (durationWeeks !== undefined && durationWeeks !== null && durationWeeks !== '')
      ? `${Number(durationWeeks)} weeks`
      : null;
    const category = targetRole.trim();

    let tags = null;
    if (Array.isArray(skillTags)) {
      tags = skillTags;
    } else if (typeof skillTags === 'string' && skillTags.trim()) {
      tags = skillTags.split(',').map(s => s.trim()).filter(Boolean);
    }

    const insertQuery = `
      INSERT INTO courses (
        title,
        description,
        mentor_id,
        category,
        estimated_duration,
        skill_tags,
        status,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, NOW(), NOW()
      ) RETURNING id
    `;

    const insertRes = await pool.query(insertQuery, [
      title.trim(),
      description ? description.trim() : '',
      mentorId,
      category,
      estimatedDuration,
      tags,
      courseStatus,
    ]);

    const createdCourse = await fetchCourseById(insertRes.rows[0].id);
    return res.status(201).json({ success: true, course: createdCourse });
  } catch (err) {
    console.error('Error in createCourse:', err);
    return res.status(500).json({ error: 'Failed to create course: ' + err.message });
  }
};

/**
 * Update course details with PostgreSQL persistence
 */
export const updateCourse = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || isNaN(Number(id))) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }

    const courseCheck = await pool.query(`SELECT id FROM courses WHERE id = $1`, [id]);
    if (courseCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const { title, description, targetRole, skillTags, mentorId, durationWeeks, status } = req.body;

    // G1: If title is supplied, require a non-empty string after trim(). If omitted, preserve existing title.
    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        return res.status(400).json({ error: 'Course title cannot be empty' });
      }
    }

    // G3: If durationWeeks is supplied, require a finite positive number. Reject zero, negative, invalid with HTTP 400.
    if (durationWeeks !== undefined && durationWeeks !== null && durationWeeks !== '') {
      const numDuration = Number(durationWeeks);
      if (isNaN(numDuration) || !Number.isFinite(numDuration) || numDuration <= 0) {
        return res.status(400).json({ error: 'Duration must be a positive number' });
      }
    }

    // Validate mentor if provided
    if (mentorId !== undefined && mentorId !== null && mentorId !== '') {
      const mentorCheck = await pool.query(`SELECT id FROM mentors WHERE id = $1`, [mentorId]);
      if (mentorCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Specified mentor does not exist' });
      }
    }

    if (status !== undefined) {
      const allowed = ['draft', 'published', 'active', 'archived'];
      if (!allowed.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` });
      }
    }

    const estimatedDuration = (durationWeeks !== undefined && durationWeeks !== null && durationWeeks !== '')
      ? `${Number(durationWeeks)} weeks`
      : undefined;
    let tags = undefined;
    if (Array.isArray(skillTags)) {
      tags = skillTags;
    } else if (typeof skillTags === 'string') {
      tags = skillTags.split(',').map(s => s.trim()).filter(Boolean);
    }

    const updateQuery = `
      UPDATE courses
      SET
        title = COALESCE($1, title),
        description = COALESCE($2, description),
        category = COALESCE($3, category),
        estimated_duration = COALESCE($4, estimated_duration),
        skill_tags = COALESCE($5, skill_tags),
        mentor_id = COALESCE($6, mentor_id),
        status = COALESCE($7, status),
        updated_at = NOW()
      WHERE id = $8
      RETURNING id
    `;

    let normalizedStatus = status !== undefined ? status : null;
    if (normalizedStatus === 'active') {
      normalizedStatus = 'published';
    }

    await pool.query(updateQuery, [
      title !== undefined ? title.trim() : null,
      description !== undefined ? description.trim() : null,
      targetRole !== undefined ? targetRole.trim() : null,
      estimatedDuration !== undefined ? estimatedDuration : null,
      tags !== undefined ? tags : null,
      mentorId !== undefined && mentorId !== '' ? mentorId : null,
      normalizedStatus,
      id,
    ]);

    // Keep associated training_courses entry in sync
    await pool.query(
      `UPDATE training_courses
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           category = COALESCE($3, category),
           duration = COALESCE($4, duration),
           status = CASE
             WHEN $5 IN ('draft', 'published', 'archived') THEN $5
             WHEN $5 = 'active' THEN 'published'
             ELSE status
           END,
           updated_at = NOW()
       WHERE source_mentor_course_id = $6`,
      [
        title !== undefined ? title.trim() : null,
        description !== undefined ? description.trim() : null,
        targetRole !== undefined ? targetRole.trim() : null,
        estimatedDuration !== undefined ? estimatedDuration : null,
        status !== undefined ? status : null,
        id,
      ]
    );

    const updatedCourse = await fetchCourseById(Number(id));
    return res.status(200).json({ success: true, course: updatedCourse });
  } catch (err) {
    console.error('Error in updateCourse:', err);
    return res.status(500).json({ error: 'Failed to update course: ' + err.message });
  }
};

/**
 * Update course status (draft, published, active, archived)
 */
export const updateCourseStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || isNaN(Number(id))) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }

    const { status } = req.body;
    const allowed = ['draft', 'published', 'active', 'archived'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` });
    }

    const courseCheck = await pool.query(`SELECT id FROM courses WHERE id = $1`, [id]);
    if (courseCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const dbStatus = status === 'active' ? 'published' : status;

    await pool.query(
      `UPDATE courses SET status = $1, updated_at = NOW() WHERE id = $2`,
      [dbStatus, id]
    );

    await pool.query(
      `UPDATE training_courses
       SET status = CASE
             WHEN $1 IN ('draft', 'published', 'archived') THEN $1
             WHEN $1 = 'active' THEN 'published'
             ELSE status
           END,
           updated_at = NOW()
       WHERE source_mentor_course_id = $2`,
      [status, id]
    );

    const course = await fetchCourseById(Number(id));
    return res.status(200).json({ success: true, course });
  } catch (err) {
    console.error('Error in updateCourseStatus:', err);
    return res.status(500).json({ error: 'Failed to update course status: ' + err.message });
  }
};

/**
 * Assign a mentor to a course
 */
export const assignMentor = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || isNaN(Number(id))) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }

    const { mentorId } = req.body;
    if (!mentorId) {
      return res.status(400).json({ error: 'mentorId is required' });
    }

    const courseCheck = await pool.query(`SELECT id FROM courses WHERE id = $1`, [id]);
    if (courseCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const mentorCheck = await pool.query(
      `SELECT m.id, u.full_name, u.email
       FROM mentors m
       JOIN users u ON m.user_id = u.id
       WHERE m.id = $1`,
      [mentorId]
    );
    if (mentorCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Specified mentor does not exist' });
    }

    await pool.query(
      `UPDATE courses SET mentor_id = $1, updated_at = NOW() WHERE id = $2`,
      [mentorId, id]
    );

    const course = await fetchCourseById(Number(id));
    return res.status(200).json({ success: true, message: 'Mentor assigned', course });
  } catch (err) {
    console.error('Error in assignMentor:', err);
    return res.status(500).json({ error: 'Failed to assign mentor: ' + err.message });
  }
};

/**
 * Soft archive course (status = 'archived')
 */
export const archiveCourse = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || isNaN(Number(id))) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }

    const courseCheck = await pool.query(`SELECT id FROM courses WHERE id = $1`, [id]);
    if (courseCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found' });
    }

    await pool.query(
      `UPDATE courses SET status = 'archived', updated_at = NOW() WHERE id = $1`,
      [id]
    );

    await pool.query(
      `UPDATE training_courses SET status = 'archived', updated_at = NOW() WHERE source_mentor_course_id = $1`,
      [id]
    );

    const course = await fetchCourseById(Number(id));
    return res.status(200).json({ success: true, message: 'Course archived successfully', course });
  } catch (err) {
    console.error('Error in archiveCourse:', err);
    return res.status(500).json({ error: 'Failed to archive course: ' + err.message });
  }
};

/**
 * Add module to course in public.course_modules
 */
export const addModule = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || isNaN(Number(id))) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }

    const courseCheck = await pool.query(`SELECT id FROM courses WHERE id = $1`, [id]);
    if (courseCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const { title, description, content, contentUrl, durationHours, order, module_order } = req.body;
    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Module title is required' });
    }

    const desc = description || content || (contentUrl ? `${contentUrl}${durationHours ? ` (${durationHours} hrs)` : ''}` : '');

    const tcId = await resolveTrainingCourseId(id);
    if (!tcId) {
      return res.status(404).json({ error: 'Associated training course record not found' });
    }

    let moduleOrder;
    const suppliedOrder = order ?? module_order;
    if (suppliedOrder !== undefined && !isNaN(Number(suppliedOrder)) && Number(suppliedOrder) > 0) {
      moduleOrder = Number(suppliedOrder);
    } else {
      const maxOrderRes = await pool.query(
        `SELECT COALESCE(MAX(module_order), 0) + 1 AS next_order FROM course_modules WHERE course_id = $1`,
        [tcId]
      );
      moduleOrder = maxOrderRes.rows[0].next_order;
    }

    const insertRes = await pool.query(
      `INSERT INTO course_modules (
         course_id,
         title,
         description,
         module_order,
         created_at,
         updated_at
       ) VALUES ($1, $2, $3, $4, NOW(), NOW())
       RETURNING *`,
      [tcId, title.trim(), desc, moduleOrder]
    );

    const m = insertRes.rows[0];
    const newModule = {
      id: m.id,
      moduleId: m.id,
      courseId: Number(id),
      trainingCourseId: m.course_id,
      title: m.title,
      description: m.description,
      content: m.description,
      contentUrl: m.description?.startsWith('http') ? m.description.split(' ')[0] : '',
      durationHours: durationHours ? Number(durationHours) : 1,
      order: m.module_order,
      moduleOrder: m.module_order,
      orderIndex: m.module_order,
      createdAt: m.created_at,
      updatedAt: m.updated_at,
    };

    return res.status(201).json({ success: true, module: newModule });
  } catch (err) {
    console.error('Error in addModule:', err);
    return res.status(500).json({ error: 'Failed to add module: ' + err.message });
  }
};

/**
 * Update module in public.course_modules
 */
export const updateModule = async (req, res) => {
  try {
    const { id, moduleId } = req.params;
    if (!id || isNaN(Number(id)) || !moduleId || isNaN(Number(moduleId))) {
      return res.status(400).json({ error: 'Invalid course or module ID' });
    }

    const tcId = await resolveTrainingCourseId(id);

    const modCheck = await pool.query(
      `SELECT * FROM course_modules WHERE id = $1 AND (course_id = $2 OR course_id = $3)`,
      [moduleId, tcId, id]
    );
    if (modCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Module not found for this course' });
    }

    const existing = modCheck.rows[0];
    const { title, description, content, contentUrl, durationHours, order, module_order } = req.body;

    // G4: Reject an explicitly supplied empty or whitespace-only title with HTTP 400
    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        return res.status(400).json({ error: 'Module title cannot be empty' });
      }
    }

    // G4: If order is supplied, require a finite positive number. Reject zero, negative, and invalid values with HTTP 400.
    const suppliedOrder = order ?? module_order;
    if (suppliedOrder !== undefined && suppliedOrder !== null && suppliedOrder !== '') {
      const numOrder = Number(suppliedOrder);
      if (isNaN(numOrder) || !Number.isFinite(numOrder) || numOrder <= 0) {
        return res.status(400).json({ error: 'Module order must be a positive number' });
      }
    }

    const newTitle = title !== undefined ? title.trim() : existing.title;
    const newDesc = description !== undefined ? description : (
      content !== undefined ? content : (
        contentUrl !== undefined ? `${contentUrl}${durationHours ? ` (${durationHours} hrs)` : ''}` : existing.description
      )
    );

    // G4: If order is omitted, preserve the existing module order.
    const newOrder = (suppliedOrder !== undefined && suppliedOrder !== null && suppliedOrder !== '')
      ? Number(suppliedOrder)
      : existing.module_order;

    const updateRes = await pool.query(
      `UPDATE course_modules
       SET title = $1, description = $2, module_order = $3, updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [newTitle, newDesc, newOrder, moduleId]
    );

    const m = updateRes.rows[0];
    const updatedModule = {
      id: m.id,
      moduleId: m.id,
      courseId: Number(id),
      trainingCourseId: m.course_id,
      title: m.title,
      description: m.description,
      content: m.description,
      contentUrl: m.description?.startsWith('http') ? m.description.split(' ')[0] : '',
      durationHours: durationHours ? Number(durationHours) : 1,
      order: m.module_order,
      moduleOrder: m.module_order,
      orderIndex: m.module_order,
      createdAt: m.created_at,
      updatedAt: m.updated_at,
    };

    return res.status(200).json({ success: true, module: updatedModule });
  } catch (err) {
    console.error('Error in updateModule:', err);
    return res.status(500).json({ error: 'Failed to update module: ' + err.message });
  }
};

/**
 * Delete module from public.course_modules
 */
export const deleteModule = async (req, res) => {
  try {
    const { id, moduleId } = req.params;
    if (!id || isNaN(Number(id)) || !moduleId || isNaN(Number(moduleId))) {
      return res.status(400).json({ error: 'Invalid course or module ID' });
    }

    const tcId = await resolveTrainingCourseId(id);

    const modCheck = await pool.query(
      `SELECT id FROM course_modules WHERE id = $1 AND (course_id = $2 OR course_id = $3)`,
      [moduleId, tcId, id]
    );
    if (modCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Module not found for this course' });
    }

    await pool.query(
      `DELETE FROM course_modules WHERE id = $1`,
      [moduleId]
    );

    return res.status(200).json({ success: true, message: 'Module deleted successfully' });
  } catch (err) {
    console.error('Error in deleteModule:', err);
    return res.status(500).json({ error: 'Failed to delete module: ' + err.message });
  }
};
