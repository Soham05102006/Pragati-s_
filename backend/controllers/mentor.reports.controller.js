import { pool } from "../config/db.js";
import { resolveUserIntId } from "../utils/userResolver.js";

const validDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const reportQueries = {
  activities: async (mentor, since, until, studentName) => {
    if (studentName) return [];
    const result = await pool.query(
      `SELECT id, scheduled_at AS date, COALESCE(session_type, 'Session') AS type,
              title, status, duration
       FROM live_sessions
       WHERE mentor_id = $1
         AND ($2::timestamptz IS NULL OR scheduled_at >= $2)
         AND ($3::timestamptz IS NULL OR scheduled_at < $3)
       ORDER BY scheduled_at DESC`,
      [mentor.mentorId, since, until],
    );
    return result.rows;
  },
  assignments: async (mentor, since, until, studentName) => {
    const result = await pool.query(
      `SELECT a.id, a.title, a.description,
              a.created_at AS "assignedDate", a.due_date AS "dueDate",
              COALESCE(NULLIF(s.full_name, ''), s.name) AS "studentName",
              COALESCE(sub.status, 'Pending') AS status,
              CASE WHEN sub.id IS NULL THEN 0 ELSE 1 END AS submissions,
              CASE WHEN grade.score IS NULL OR a.total_marks <= 0 THEN NULL
                   ELSE ROUND(100.0 * grade.score / a.total_marks, 1)
              END AS "averageScore",
              sub.submitted_at AS "submittedAt"
       FROM assignments a
       LEFT JOIN students s ON s.id = a.student_id
       LEFT JOIN LATERAL (
         SELECT item.id, item.status, item.submitted_at
         FROM assignment_submissions item
         WHERE item.assignment_id = a.id
           AND (a.student_id IS NULL OR item.student_id = a.student_id)
         ORDER BY item.submitted_at DESC, item.id DESC
         LIMIT 1
       ) sub ON TRUE
       LEFT JOIN LATERAL (
         SELECT item.score
         FROM assignment_grades item
         WHERE item.assignment_id = a.id
           AND (a.student_id IS NULL OR item.student_id = a.student_id)
         ORDER BY item.created_at DESC, item.id DESC
         LIMIT 1
       ) grade ON TRUE
       WHERE a.mentor_id = $1
         AND ($2::timestamptz IS NULL OR COALESCE(sub.submitted_at, a.created_at) >= $2)
         AND ($3::timestamptz IS NULL OR COALESCE(sub.submitted_at, a.created_at) < $3)
         AND ($4::text IS NULL OR COALESCE(NULLIF(s.full_name, ''), s.name) = $4)
       ORDER BY COALESCE(sub.submitted_at, a.created_at) DESC, a.id DESC`,
      [mentor.mentorId, since, until, studentName],
    );
    return result.rows;
  },
  quizzes: async (mentor, since, until, studentName) => {
    const result = await pool.query(
      `SELECT a.id, a.title AS name, a.created_at AS "createdAt",
              a.due_at AS "dueDate", a.status,
              COUNT(DISTINCT qa.id)::int AS attempts,
              COUNT(DISTINCT aqb.question_id)::int AS "totalQuestions",
              AVG(100.0 * qa.score / NULLIF(a.total_marks, 0)) AS "averageScore",
              a.passing_percentage AS "passPercentage",
              COALESCE(NULLIF(s.full_name, ''), NULLIF(s.name, ''), u.full_name, u.email) AS "studentName"
       FROM assessments a
       LEFT JOIN assessment_question_bank aqb ON aqb.assessment_id = a.id
       LEFT JOIN quiz_attempts qa ON qa.assessment_id = a.id
         AND ($2::timestamptz IS NULL OR COALESCE(qa.completed_at, qa.started_at) >= $2)
         AND ($3::timestamptz IS NULL OR COALESCE(qa.completed_at, qa.started_at) < $3)
       LEFT JOIN users u ON u.id = qa.student_id
       LEFT JOIN students s ON s.user_id = u.id
       WHERE a.created_by = $1
         AND a.activity_configuration ? 'quiz'
         AND a.archived = FALSE
         AND a.status <> 'archived'
         AND ($4::text IS NULL OR COALESCE(NULLIF(s.full_name, ''), NULLIF(s.name, ''), u.full_name, u.email) = $4)
         AND ($2::timestamptz IS NULL OR a.created_at >= $2 OR qa.id IS NOT NULL)
         AND ($3::timestamptz IS NULL OR a.created_at < $3 OR qa.id IS NOT NULL)
       GROUP BY a.id, s.id, u.id
       ORDER BY a.created_at DESC, a.id DESC`,
      [mentor.userId, since, until, studentName],
    );
    return result.rows;
  },
  assessments: async (mentor, since, until, studentName) => {
    const result = await pool.query(
      `SELECT sub.id, a.title, a.activity_type AS type,
              COALESCE(NULLIF(s.full_name, ''), s.name) AS "studentName",
              sub.submitted_at AS date, sub.score, sub.total_marks AS "totalMarks",
              sub.percentage, sub.status
       FROM activity_submissions sub
       JOIN assessments a ON a.id = sub.assessment_id
       JOIN LATERAL (
         SELECT student.id, student.full_name, student.name
         FROM students student
         WHERE student.id = sub.student_id OR student.user_id = sub.student_id
         ORDER BY CASE WHEN student.id = sub.student_id THEN 0 ELSE 1 END, student.id
         LIMIT 1
       ) s ON TRUE
       WHERE a.created_by = $1
         AND a.activity_type IS NOT NULL
         AND NOT (a.activity_configuration ? 'quiz')
         AND ($2::timestamptz IS NULL OR sub.submitted_at >= $2)
         AND ($3::timestamptz IS NULL OR sub.submitted_at < $3)
         AND ($4::text IS NULL OR COALESCE(NULLIF(s.full_name, ''), s.name) = $4)
       ORDER BY sub.submitted_at DESC, sub.id DESC`,
      [mentor.userId, since, until, studentName],
    );
    return result.rows;
  },
  projects: async (mentor, since, until, studentName) => {
    const result = await pool.query(
      `SELECT sp.id, COALESCE(NULLIF(sp.title, ''), sp.project_title, 'Student project') AS title,
              sp.description, sp.assigned_at AS "assignedDate", sp.deadline AS "dueDate",
              COALESCE(NULLIF(s.full_name, ''), s.name) AS "studentName",
              COALESCE(ps.status, sp.status) AS status,
              COUNT(ps.id)::int AS submissions,
              MAX(evaluation.score) AS "averageScore",
              MAX(ps.submitted_at) AS "submittedAt"
       FROM student_projects sp
       JOIN students s ON s.id = sp.student_id
       LEFT JOIN project_submissions ps ON ps.project_id = sp.id
         AND ($2::timestamptz IS NULL OR ps.submitted_at >= $2)
         AND ($3::timestamptz IS NULL OR ps.submitted_at < $3)
       LEFT JOIN project_evaluations evaluation ON evaluation.project_id = sp.id
       WHERE sp.mentor_name = $1
         AND ($4::text IS NULL OR COALESCE(NULLIF(s.full_name, ''), s.name) = $4)
         AND ($2::timestamptz IS NULL OR sp.assigned_at >= $2 OR ps.id IS NOT NULL)
         AND ($3::timestamptz IS NULL OR sp.assigned_at < $3 OR ps.id IS NOT NULL)
       GROUP BY sp.id, s.id, ps.status
       ORDER BY COALESCE(MAX(ps.submitted_at), sp.assigned_at) DESC, sp.id DESC`,
      [mentor.mentorName, since, until, studentName],
    );
    return result.rows;
  },
  tasks: async (mentor, since, until, studentName) => {
    const result = await pool.query(
      `SELECT milestone.id, milestone.title, milestone.description,
              milestone.deadline AS "dueDate", milestone.status,
              milestone.progress AS completion,
              COALESCE(NULLIF(s.full_name, ''), s.name) AS "studentName",
              COALESCE(NULLIF(sp.title, ''), sp.project_title, 'Student project') AS project
       FROM project_milestones milestone
       JOIN student_projects sp ON sp.id = milestone.project_id
       JOIN students s ON s.id = sp.student_id
       WHERE sp.mentor_name = $1
         AND ($2::timestamptz IS NULL OR milestone.created_at >= $2)
         AND ($3::timestamptz IS NULL OR milestone.created_at < $3)
         AND ($4::text IS NULL OR COALESCE(NULLIF(s.full_name, ''), s.name) = $4)
       ORDER BY milestone.deadline, milestone.id`,
      [mentor.mentorName, since, until, studentName],
    );
    return result.rows;
  },
};

export const getMentorReport = async (req, res) => {
  try {
    const rawUserId = req.user?.userId || req.user?.id || req.user?.uid;
    const userId = await resolveUserIntId(rawUserId);
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const mentorResult = await pool.query(
      `SELECT m.id AS "mentorId", u.id AS "userId", u.full_name AS "mentorName"
       FROM mentors m JOIN users u ON u.id = m.user_id WHERE u.id = $1`,
      [userId],
    );
    const mentor = mentorResult.rows[0];
    if (!mentor) {
      return res.status(403).json({ success: false, message: "Mentor profile not found" });
    }

    const type = String(req.query.type || "");
    const queryReport = reportQueries[type];
    if (!queryReport) {
      return res.status(400).json({ success: false, message: "Unsupported report type" });
    }

    const since = req.query.since ? validDate(req.query.since) : null;
    const until = req.query.until ? validDate(req.query.until) : null;
    if ((req.query.since && !since) || (req.query.until && !until)) {
      return res.status(400).json({ success: false, message: "Invalid report date range" });
    }
    if (since && until && new Date(since) >= new Date(until)) {
      return res.status(400).json({ success: false, message: "Report start date must be before end date" });
    }

    const studentName = typeof req.query.studentName === "string" && req.query.studentName.trim()
      ? req.query.studentName.trim()
      : null;
    const data = await queryReport(mentor, since, until, studentName);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("getMentorReport error:", error);
    return res.status(500).json({ success: false, message: "Failed to generate report from database records" });
  }
};
