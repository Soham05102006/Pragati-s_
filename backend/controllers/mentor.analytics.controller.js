import { pool } from "../config/db.js";
import { resolveUserIntId } from "../utils/userResolver.js";

const EMPTY_RADAR = null;

const getMentor = async (req) => {
  const rawUserId = req.user?.userId || req.user?.id || req.user?.uid;
  const userId = await resolveUserIntId(rawUserId);
  if (!userId) return null;

  const result = await pool.query(
    `SELECT m.id AS "mentorId", u.id AS "userId", u.full_name AS "mentorName"
     FROM mentors m
     JOIN users u ON u.id = m.user_id
     WHERE u.id = $1`,
    [userId],
  );
  return result.rows[0] || null;
};

const getMenteeRows = async (mentor) => {
  const result = await pool.query(
    `SELECT DISTINCT s.id, COALESCE(NULLIF(s.full_name, ''), s.name) AS name,
            COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name') AS batch
     FROM students s
     WHERE EXISTS (
       SELECT 1 FROM assignments a
       WHERE a.mentor_id = $1 AND a.student_id = s.id
     )
     OR EXISTS (
       SELECT 1
       FROM mentor_course_student_access access
       JOIN courses c ON c.id = access.course_id AND c.mentor_id = $1
       WHERE access.student_id = s.id
     )
     OR EXISTS (
       SELECT 1 FROM student_projects sp
       WHERE sp.student_id = s.id AND sp.mentor_name = $2
     )
     OR EXISTS (
       SELECT 1
       FROM activity_submissions sub
       JOIN assessments a ON a.id = sub.assessment_id AND a.created_by = $3
       WHERE sub.student_id = s.id OR sub.student_id = s.user_id
     )
     OR EXISTS (
      SELECT 1
      FROM quiz_attempts qa
      JOIN assessments a ON a.id = qa.assessment_id AND a.created_by = $3
      WHERE qa.student_id = s.user_id
    )
    ORDER BY name`,
    [mentor.mentorId, mentor.mentorName, mentor.userId],
  );
  return result.rows;
};

const getRequestFilters = (query) => {
  const period = query.period === "This Week" || query.period === "week"
    ? "This Week"
    : query.period === "This Month" || query.period === "month"
      ? "This Month"
      : "All Time";
  const studentValue = query.menteeId || query.studentId;
  const assessmentValue = query.assessmentId || query.activityId;
  const studentId = studentValue && studentValue !== "All Mentees"
    ? Number.parseInt(studentValue, 10)
    : null;
  const assessmentId = assessmentValue && assessmentValue !== "All Assessments"
    ? Number.parseInt(assessmentValue, 10)
    : null;

  if ((studentId !== null && (!Number.isInteger(studentId) || studentId <= 0))
    || (assessmentId !== null && (!Number.isInteger(assessmentId) || assessmentId <= 0))) {
    const error = new Error("Invalid analytics filter");
    error.statusCode = 400;
    throw error;
  }

  return {
    period,
    batch: query.batch && query.batch !== "All Batches" ? String(query.batch) : null,
    projectId: query.projectId && query.projectId !== "All Projects"
      ? String(query.projectId)
      : null,
    studentId,
    assessmentId,
  };
};

const timeColumnCondition = (column, periodParam) => (
  `($${periodParam} = 'All Time' OR ${column} >= CASE WHEN $${periodParam} = 'This Month' `
  + "THEN date_trunc('month', NOW()) ELSE date_trunc('week', NOW()) END)"
);

const getLearningRecords = async (mentor, filters, mentees) => {
  const menteeIds = mentees.map((mentee) => mentee.id);
  if (filters.studentId && !menteeIds.includes(filters.studentId)) {
    return [];
  }
  const studentFilter = filters.studentId ? filters.studentId : null;
  const batchFilter = filters.batch;
  const period = filters.period;

  const assignments = await pool.query(
    `SELECT 'assignment'::text AS source, a.id AS "assignmentId", a.title AS label,
            COALESCE(NULLIF(s.full_name, ''), s.name) AS "studentName",
            s.id AS "studentId", sub.submitted_at AS "submittedAt",
            CASE WHEN a.due_date IS NULL THEN NULL
                 ELSE a.due_date::timestamptz + (a.grace_days + 1) * INTERVAL '1 day'
            END AS "dueAt",
            grade.score AS score,
            a.total_marks AS "totalMarks", sub.status,
            grade.created_at AS "reviewedAt", NULL::numeric AS "passingPercentage"
     FROM assignments a
     JOIN assignment_submissions sub ON sub.assignment_id = a.id
     JOIN students s ON s.id = sub.student_id
     LEFT JOIN LATERAL (
       SELECT ag.score, ag.created_at
       FROM assignment_grades ag
       WHERE ag.assignment_id = a.id AND ag.student_id = s.id
       ORDER BY ag.created_at DESC, ag.id DESC
       LIMIT 1
     ) grade ON TRUE
     WHERE a.mentor_id = $1
       AND ($2::integer IS NULL OR s.id = $2)
       AND ($3::text IS NULL OR
         CASE
           WHEN COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name') LIKE 'Batch %'
             THEN COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name')
           ELSE 'Batch ' || COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name')
         END = $3)
       AND ${timeColumnCondition("sub.submitted_at", 4)}
     ORDER BY sub.submitted_at DESC`,
    [mentor.mentorId, studentFilter, batchFilter, period],
  );

  const quizzes = await pool.query(
    `SELECT 'quiz'::text AS source, a.title AS label,
            COALESCE(NULLIF(s.full_name, ''), NULLIF(s.name, ''), u.full_name, u.email) AS "studentName",
            s.id AS "studentId", COALESCE(qa.completed_at, qa.started_at) AS "submittedAt",
            a.id AS "assessmentId", a.due_at AS "dueAt", qa.score AS score,
            a.total_marks AS "totalMarks",
            CASE WHEN qa.completed_at IS NULL THEN 'in-progress' ELSE 'submitted' END AS status,
            NULL::timestamptz AS "reviewedAt",
            a.passing_percentage AS "passingPercentage"
     FROM quiz_attempts qa
     JOIN assessments a ON a.id = qa.assessment_id
     JOIN users u ON u.id = qa.student_id
     LEFT JOIN students s ON s.user_id = u.id
     WHERE a.created_by = $1
       AND UPPER(a.type) = 'MCQ'
       AND a.activity_configuration ? 'quiz'
       AND a.archived = FALSE
       AND a.status <> 'archived'
       AND ($2::integer IS NULL OR s.id = $2)
       AND ($3::text IS NULL OR
         CASE
           WHEN COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name') LIKE 'Batch %'
             THEN COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name')
           ELSE 'Batch ' || COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name')
         END = $3)
       AND ${timeColumnCondition("COALESCE(qa.completed_at, qa.started_at)", 4)}
     ORDER BY COALESCE(qa.completed_at, qa.started_at) DESC`,
    [mentor.userId, studentFilter, batchFilter, period],
  );

  const projectSubmissions = await pool.query(
    `SELECT 'project'::text AS source,
            COALESCE(NULLIF(sp.title, ''), sp.project_title, 'Student project') AS label,
            COALESCE(NULLIF(s.full_name, ''), s.name) AS "studentName",
            s.id AS "studentId", ps.submitted_at AS "submittedAt",
            sp.deadline AS "dueAt", evaluation.score AS score,
            100::numeric AS "totalMarks", ps.status,
            evaluation.evaluated_at AS "reviewedAt",
            NULL::numeric AS "passingPercentage"
     FROM student_projects sp
     JOIN project_submissions ps ON ps.project_id = sp.id
     JOIN students s ON s.id = ps.student_id
     LEFT JOIN project_evaluations evaluation ON evaluation.project_id = sp.id
     WHERE sp.mentor_name = $1
       AND ($2::integer IS NULL OR s.id = $2)
       AND ($3::text IS NULL OR
         CASE
           WHEN COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name') LIKE 'Batch %'
             THEN COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name')
           ELSE 'Batch ' || COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name')
         END = $3)
       AND ${timeColumnCondition("ps.submitted_at", 4)}
     ORDER BY ps.submitted_at DESC`,
    [mentor.mentorName, studentFilter, batchFilter, period],
  );

  const assessmentSubmissions = await pool.query(
    `SELECT 'assessment'::text AS source, a.id AS "assessmentId", a.title AS label,
            COALESCE(NULLIF(s.full_name, ''), s.name) AS "studentName",
            s.id AS "studentId", sub.submitted_at AS "submittedAt",
            a.due_at AS "dueAt", sub.score, sub.total_marks AS "totalMarks",
            sub.status,
            CASE WHEN sub.status = 'graded' THEN sub.updated_at END AS "reviewedAt",
            a.passing_percentage AS "passingPercentage"
     FROM activity_submissions sub
     JOIN assessments a ON a.id = sub.assessment_id
     JOIN LATERAL (
       SELECT student.id, student.full_name, student.name,
              to_jsonb(student)->>'batch' AS batch,
              to_jsonb(student)->>'batch_name' AS batch_name
       FROM students student
       WHERE student.id = sub.student_id OR student.user_id = sub.student_id
       ORDER BY CASE WHEN student.id = sub.student_id THEN 0 ELSE 1 END, student.id
       LIMIT 1
     ) s ON TRUE
     WHERE a.created_by = $1 AND a.activity_type IS NOT NULL
       AND NOT (a.activity_configuration ? 'quiz')
       AND ($2::integer IS NULL OR s.id = $2)
       AND ($3::text IS NULL OR
         CASE
           WHEN COALESCE(s.batch, s.batch_name) LIKE 'Batch %'
             THEN COALESCE(s.batch, s.batch_name)
           ELSE 'Batch ' || COALESCE(s.batch, s.batch_name)
         END = $3)
       AND ${timeColumnCondition("sub.submitted_at", 4)}
     ORDER BY sub.submitted_at DESC`,
    [mentor.userId, studentFilter, batchFilter, period],
  );

  const records = [
    ...assignments.rows,
    ...quizzes.rows,
    ...projectSubmissions.rows,
    ...assessmentSubmissions.rows,
  ];

  if (filters.assessmentId) {
    const assessment = await pool.query(
      `SELECT 1 FROM assessments
       WHERE id = $1 AND created_by = $2
         AND (activity_configuration ? 'quiz' OR activity_type IS NOT NULL)
       LIMIT 1`,
      [filters.assessmentId, mentor.userId],
    );
    if (assessment.rowCount === 0) return [];
    return records.filter((record) => Number(record.assessmentId) === filters.assessmentId);
  }

  return records;
};

const percentScore = (record) => {
  if (record.score === null || record.score === undefined) return null;
  const score = Number(record.score);
  const total = Number(record.totalMarks);
  if (!Number.isFinite(score) || !Number.isFinite(total) || total <= 0) return null;
  return Math.round((score / total) * 100);
};

const getAssignmentOpportunityCount = async (mentor, filters) => {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM assignments a
     JOIN students s ON s.id = a.student_id
     WHERE a.mentor_id = $1
       AND ($2::integer IS NULL OR s.id = $2)
       AND ($3::text IS NULL OR
         CASE
           WHEN COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name') LIKE 'Batch %'
             THEN COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name')
           ELSE 'Batch ' || COALESCE(to_jsonb(s)->>'batch', to_jsonb(s)->>'batch_name')
         END = $3)
       AND ${timeColumnCondition("a.created_at", 4)}`,
    [mentor.mentorId, filters.studentId || null, filters.batch, filters.period],
  );
  return Number(result.rows[0]?.total || 0);
};

const buildVelocity = (records, period) => {
  if (period === "All Time") {
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        label: d.toLocaleString("en-US", { month: "short", year: "2-digit" }),
        count: 0,
      });
    }
    const monthMap = new Map(months.map((m) => [m.key, m]));
    for (const record of records) {
      const date = new Date(record.submittedAt);
      if (Number.isNaN(date.getTime())) continue;
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const bucket = monthMap.get(key);
      if (bucket) bucket.count += 1;
    }
    return {
      velocity: months.map((m) => m.count),
      velocityLabels: months.map((m) => m.label),
    };
  }

  const count = period === "This Month" ? 4 : 7;
  const buckets = Array.from({ length: count }, () => 0);
  const now = new Date();
  const mondayOffset = (now.getDay() + 6) % 7;
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  for (const record of records) {
    const date = new Date(record.submittedAt);
    if (Number.isNaN(date.getTime())) continue;
    const bucket = period === "This Month"
      ? Math.min(3, Math.floor((date.getDate() - 1) / 7))
      : Math.floor((date.getTime() - weekStart.getTime()) / 86400000);
    if (bucket >= 0 && bucket < count && (period !== "This Month" || date >= monthStart)) {
      buckets[bucket] += 1;
    }
  }
  return {
    velocity: buckets,
    velocityLabels: period === "This Month"
      ? ["Week 1", "Week 2", "Week 3", "Week 4"]
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  };
};

const buildAnalytics = (records, filters, context, assignmentOpportunities = 0) => {
  const scored = records.map((record) => ({ ...record, scorePercent: percentScore(record) }));
  const scores = scored.map((record) => record.scorePercent).filter(Number.isFinite);
  const assignmentRecords = scored.filter((record) => record.source === "assignment");
  const assignmentsSubmitted = new Set(assignmentRecords.map((record) => `${record.assignmentId}:${record.studentId}`)).size;
  const overdueRecords = scored.filter((record) => (
    record.dueAt && new Date(record.submittedAt) > new Date(record.dueAt)
  ));
  const reviewedRecords = scored.filter((record) => (
    record.reviewedAt && record.submittedAt
  ));
  const reviewMinutes = reviewedRecords
    .map((record) => (new Date(record.reviewedAt) - new Date(record.submittedAt)) / 60000)
    .filter((minutes) => Number.isFinite(minutes) && minutes >= 0);
  const deadlineRecords = scored.filter((record) => record.dueAt);
  const scoredQuizzes = scored.filter((record) => (
    record.source === "quiz" && record.scorePercent !== null
      && record.passingPercentage !== null && record.passingPercentage !== undefined
  ));
  const passed = scoredQuizzes.filter((record) => (
    Number(record.scorePercent) >= Number(record.passingPercentage)
  )).length;
  const kpis = {
    submissionRate: assignmentOpportunities
      ? Math.round((assignmentsSubmitted / assignmentOpportunities) * 100)
      : null,
    avgScore: scores.length
      ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
      : null,
    avgReviewTime: reviewMinutes.length
      ? `${(reviewMinutes.reduce((sum, minutes) => sum + minutes, 0) / reviewMinutes.length / 60).toFixed(1)}h`
      : null,
    lateRate: deadlineRecords.length
      ? Math.round((overdueRecords.length / deadlineRecords.length) * 100)
      : null,
    passRate: scoredQuizzes.length
      ? Math.round((passed / scoredQuizzes.length) * 100)
      : null,
  };
  const insights = [];
  if (scored.length) {
    insights.push({
      title: "Recorded submissions",
      description: `${scored.length} submissions are recorded for the selected scope and timeframe.`,
      color: "teal",
    });
  }
  if (overdueRecords.length) {
    insights.push({
      title: "Late submissions",
      description: `${overdueRecords.length} recorded submission(s) arrived after their stored due date.`,
      color: "red",
    });
  }
  const { velocity, velocityLabels } = buildVelocity(scored, filters.period);
  return {
    success: true,
    context,
    kpis,
    velocity,
    velocityLabels,
    totalSubmissions: scored.length,
    insights,
    teams: scored.map((record) => ({
      team: `${record.studentName || "Student"} — ${record.label}`,
      overall: record.scorePercent,
      status: record.status || "Submitted",
    })),
    radar: EMPTY_RADAR,
  };
};

export const getAnalyticsEntities = async (req, res) => {
  try {
    const mentor = await getMentor(req);
    if (!mentor) {
      return res.status(403).json({ success: false, message: "Mentor profile not found" });
    }

    const [projectsResult, mentees, assessmentsResult] = await Promise.all([
      pool.query(
        `SELECT id, title, category
         FROM mentor_projects
         WHERE created_by = $1::text OR created_by = $2::text
         ORDER BY created_at DESC, id`,
        [mentor.userId, mentor.mentorId],
      ),
      getMenteeRows(mentor),
      pool.query(
        `SELECT id, title, type
         FROM assessments
         WHERE created_by = $1
           AND (activity_configuration ? 'quiz' OR activity_type IS NOT NULL)
           AND archived = FALSE
           AND status <> 'archived'
         ORDER BY created_at DESC, id DESC`,
        [mentor.userId],
      ),
    ]);

    const batches = [...new Set(mentees.map((mentee) => mentee.batch).filter(Boolean))]
      .map((batch) => String(batch).startsWith("Batch ") ? String(batch) : `Batch ${batch}`);
    return res.status(200).json({
      success: true,
      data: {
        projects: projectsResult.rows.map((project) => ({
          id: project.id,
          title: project.title,
          category: project.category,
        })),
        mentees: mentees.map((mentee) => ({
          id: mentee.id,
          name: mentee.name,
          batch: mentee.batch
            ? String(mentee.batch).startsWith("Batch ")
              ? String(mentee.batch)
              : `Batch ${mentee.batch}`
            : null,
        })),
        assessments: assessmentsResult.rows,
        batches: ["All Batches", ...batches],
      },
    });
  } catch (error) {
    console.error("Error in getAnalyticsEntities:", error);
    return res.status(500).json({ success: false, message: "Failed to load analytics entities" });
  }
};

export const getMentorAnalytics = async (req, res) => {
  try {
    const mentor = await getMentor(req);
    if (!mentor) {
      return res.status(403).json({ success: false, message: "Mentor profile not found" });
    }
    const filters = getRequestFilters(req.query);
    const mentees = await getMenteeRows(mentor);
    const contextType = String(req.query.contextType || (
      filters.projectId ? "project" : filters.studentId ? "mentee" : filters.assessmentId ? "assessment" : "global"
    )).toLowerCase();

    if (contextType === "project") {
      if (!filters.projectId) {
        return res.status(400).json({ success: false, message: "A project ID is required" });
      }
      const projectResult = await pool.query(
        `SELECT id, title, category, status, progress, students, tasks
         FROM mentor_projects
         WHERE id = $1 AND (created_by = $2::text OR created_by = $3::text)`,
        [filters.projectId, mentor.userId, mentor.mentorId],
      );
      const project = projectResult.rows[0];
      if (!project) {
        return res.status(404).json({ success: false, message: "Project not found" });
      }
      const projectRecords = (await getLearningRecords(mentor, filters, mentees))
        .filter((record) => record.source === "project");
      return res.status(200).json(buildAnalytics(projectRecords, filters, {
        type: "project",
        id: project.id,
        title: project.title,
        category: project.category,
        status: project.status,
        progress: project.progress,
        studentsCount: project.students,
        tasksCount: project.tasks,
      }));
    }

    if (contextType === "assessment" && !filters.assessmentId) {
      return res.status(400).json({ success: false, message: "An assessment ID is required" });
    }

    if (filters.assessmentId) {
      const assessmentResult = await pool.query(
        `SELECT id, title, type, difficulty, total_marks, passing_percentage
         FROM assessments
         WHERE id = $1 AND created_by = $2
           AND (activity_configuration ? 'quiz' OR activity_type IS NOT NULL)
           AND archived = FALSE AND status <> 'archived'`,
        [filters.assessmentId, mentor.userId],
      );
      const assessment = assessmentResult.rows[0];
      if (!assessment) {
        return res.status(404).json({ success: false, message: "Assessment not found" });
      }
      const scopedFilters = { ...filters, assessmentId: assessment.id };
      const records = (await getLearningRecords(mentor, scopedFilters, mentees))
        .filter((record) => Number(record.assessmentId) === assessment.id);
      return res.status(200).json(buildAnalytics(records, filters, {
        type: "assessment",
        id: assessment.id,
        title: assessment.title,
        category: assessment.type,
        difficulty: assessment.difficulty,
        totalMarks: assessment.total_marks,
      }));
    }

    if (contextType === "mentee" && !filters.studentId) {
      return res.status(400).json({ success: false, message: "A mentee ID is required" });
    }
    if (filters.studentId && !mentees.some((mentee) => mentee.id === filters.studentId)) {
      return res.status(404).json({ success: false, message: "Mentee not found" });
    }

    const [records, assignmentOpportunities] = await Promise.all([
      getLearningRecords(mentor, filters, mentees),
      getAssignmentOpportunityCount(mentor, filters),
    ]);
    const selectedMentee = mentees.find((mentee) => mentee.id === filters.studentId);
    return res.status(200).json(buildAnalytics(records, filters, selectedMentee
      ? { type: "mentee", id: selectedMentee.id, name: selectedMentee.name }
      : { type: "global", title: "All Mentees" }, assignmentOpportunities));
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    console.error("Error in getMentorAnalytics:", error);
    return res.status(500).json({ success: false, message: "Failed to calculate analytics" });
  }
};
