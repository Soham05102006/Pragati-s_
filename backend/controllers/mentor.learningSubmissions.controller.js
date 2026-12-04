import { pool } from "../config/db.js";
import { resolveUserIntId } from "../utils/userResolver.js";
import { sendNotification } from "../services/notification.service.js";
import { autoIssueCertificatesForStudent } from "../services/certificate.service.js";

const getMentor = async (req) => {
  const rawUserId = req.user?.userId || req.user?.id || req.user?.uid;
  const userId = await resolveUserIntId(rawUserId);
  if (!userId) return null;
  const result = await pool.query(
    `SELECT m.id AS "mentorId", u.id AS "userId", u.full_name AS "mentorName"
     FROM mentors m JOIN users u ON u.id = m.user_id WHERE u.id = $1`,
    [userId],
  );
  return result.rows[0] || null;
};

const submissionQueries = {
  assignment: (mentor) => pool.query(
    `SELECT sub.id, 'assignment'::text AS source, a.title AS project,
            COALESCE(NULLIF(s.full_name, ''), s.name) AS student,
            s.id AS "studentId", sub.submitted_at AS "submittedAt",
            CASE WHEN sub.status = 'Late'
                       OR sub.submitted_at::date > a.due_date + a.grace_days THEN 'Late'
                 ELSE 'Submitted' END AS status,
            CASE WHEN grade.score IS NULL OR a.total_marks <= 0 THEN NULL
                 ELSE ROUND(100.0 * grade.score / a.total_marks, 1)
            END AS progress,
            grade.score, a.total_marks AS "maxScore",
            COALESCE(feedback.remarks, grade.remarks) AS feedback,
            sub.content, sub.file_url AS "fileUrl", a.description,
            a.due_date AS "dueAt"
     FROM assignment_submissions sub
     JOIN assignments a ON a.id = sub.assignment_id AND a.mentor_id = $1
     JOIN LATERAL (
       SELECT student.id, student.full_name, student.name
       FROM students student
       WHERE student.id = sub.student_id OR student.user_id = sub.student_id
       ORDER BY CASE WHEN student.id = sub.student_id THEN 0 ELSE 1 END, student.id
       LIMIT 1
     ) s ON TRUE
     LEFT JOIN assignment_grades grade
       ON grade.assignment_id = a.id AND grade.student_id = s.id
     LEFT JOIN assignment_feedback feedback
       ON feedback.assignment_id = a.id AND feedback.student_id = s.id
     ORDER BY sub.submitted_at DESC, sub.id DESC`,
    [mentor.mentorId],
  ),
  quiz: (mentor) => pool.query(
    `SELECT qa.id, 'quiz'::text AS source, a.title AS project,
            COALESCE(NULLIF(s.full_name, ''), NULLIF(s.name, ''), u.full_name, u.email) AS student,
            s.id AS "studentId", COALESCE(qa.completed_at, qa.started_at) AS "submittedAt",
            CASE WHEN qa.completed_at IS NULL THEN 'In Progress'
                 WHEN a.due_at IS NOT NULL AND qa.completed_at > a.due_at THEN 'Late'
                 ELSE 'Submitted' END AS status,
            CASE WHEN qa.completed_at IS NULL OR a.total_marks <= 0 THEN 0
                 ELSE ROUND(100.0 * qa.score / a.total_marks, 1)
            END AS progress,
            qa.score, a.total_marks AS "maxScore", qa.responses_json AS answers,
            qa.mentor_feedback AS feedback,
            a.due_at AS "dueAt", a.passing_percentage AS "passingPercentage"
     FROM quiz_attempts qa
     JOIN assessments a ON a.id = qa.assessment_id
     JOIN users u ON u.id = qa.student_id
     LEFT JOIN students s ON s.user_id = u.id
     WHERE a.created_by = $1 AND UPPER(a.type) = 'MCQ'
       AND a.activity_configuration ? 'quiz'
       AND a.archived = FALSE AND a.status <> 'archived'
     ORDER BY COALESCE(qa.completed_at, qa.started_at) DESC, qa.id DESC`,
    [mentor.userId],
  ),
  assessment: (mentor) => pool.query(
    `SELECT sub.id, 'assessment'::text AS source, a.title AS project,
            COALESCE(NULLIF(s.full_name, ''), s.name) AS student,
            s.id AS "studentId", sub.submitted_at AS "submittedAt",
            CASE WHEN a.due_at IS NOT NULL AND sub.submitted_at > a.due_at THEN 'Late'
                 ELSE 'Submitted' END AS status,
            sub.percentage AS progress, sub.score, sub.total_marks AS "maxScore",
            sub.status AS "reviewStatus", sub.activity_type AS type,
            sub.mentor_feedback AS feedback
     FROM activity_submissions sub
     JOIN assessments a ON a.id = sub.assessment_id
     JOIN LATERAL (
       SELECT student.id, student.full_name, student.name
       FROM students student
       WHERE student.id = sub.student_id OR student.user_id = sub.student_id
       ORDER BY CASE WHEN student.id = sub.student_id THEN 0 ELSE 1 END, student.id
       LIMIT 1
     ) s ON TRUE
     WHERE a.created_by = $1 AND a.activity_type IS NOT NULL
       AND NOT (a.activity_configuration ? 'quiz')
     ORDER BY sub.submitted_at DESC, sub.id DESC`,
    [mentor.userId],
  ),
  project: (mentor) => pool.query(
    `SELECT submission.id, 'project'::text AS source,
            COALESCE(NULLIF(project.title, ''), project.project_title, 'Student project') AS project,
            COALESCE(NULLIF(student.full_name, ''), student.name) AS student,
            student.id AS "studentId", submission.submitted_at AS "submittedAt",
            submission.status, evaluation.score AS progress,
            evaluation.score, 100::numeric AS "maxScore",
            COALESCE(evaluation.feedback, submission.feedback) AS feedback,
            submission.description, submission.github_url AS "githubUrl",
            submission.deployment_url AS "deploymentUrl", project.deadline AS "dueAt"
     FROM student_projects project
     JOIN project_submissions submission ON submission.project_id = project.id
     JOIN students student ON student.id = submission.student_id
     LEFT JOIN project_evaluations evaluation ON evaluation.project_id = project.id
     WHERE project.mentor_name = $1
     ORDER BY submission.submitted_at DESC, submission.id DESC`,
    [mentor.mentorName],
  ),
};

const scoreFromRequest = (value) => {
  const score = Number(value);
  return Number.isFinite(score) && score >= 0 ? score : null;
};

const invalidSubmission = () => {
  const error = new Error("Submission not found or not assigned to this mentor");
  error.statusCode = 404;
  return error;
};

export const getLearningSubmissions = async (req, res) => {
  try {
    const mentor = await getMentor(req);
    if (!mentor) return res.status(403).json({ success: false, message: "Mentor profile not found" });
    const results = await Promise.all(Object.values(submissionQueries).map((query) => query(mentor)));
    const submissions = results.flatMap((result) => result.rows).map((row) => ({
      ...row,
      recordId: row.id,
      progress: row.progress === null ? 0 : Number(row.progress),
      score: row.score === null ? null : Number(row.score),
      maxScore: row.maxScore === null ? null : Number(row.maxScore),
    })).sort((left, right) => new Date(right.submittedAt) - new Date(left.submittedAt));
    return res.status(200).json({ success: true, submissions });
  } catch (error) {
    console.error("getLearningSubmissions error:", error);
    return res.status(500).json({ success: false, message: "Failed to load learning submissions" });
  }
};

const notifyStudentGradeAndCertificates = async ({
  mentorUserId,
  source,
  rawStudentId,
  title,
  score,
  maxScore,
}) => {
  if (!rawStudentId) return;
  try {
    const studentRes = await pool.query(
      `SELECT id AS student_profile_id, user_id
       FROM students
       WHERE id = $1 OR user_id = $1
       ORDER BY CASE WHEN id = $1 THEN 0 ELSE 1 END, id
       LIMIT 1`,
      [rawStudentId],
    );
    const studentProfileId = studentRes.rows[0]?.student_profile_id || null;
    const studentUserId = studentRes.rows[0]?.user_id || rawStudentId;
    const linkBySource = {
      assignment: "/student/assignments",
      quiz: "/student/assessments",
      assessment: "/student/assessments",
      project: "/student/projects",
    };

    if (studentUserId) {
      const scoreLabel = maxScore ? `${score}/${maxScore}` : `${score}`;
      await sendNotification({
        userIds: [studentUserId],
        senderId: mentorUserId,
        title: `${source[0].toUpperCase() + source.slice(1)} Graded: ${title || "Submission"}`,
        message: `Your mentor graded your ${source}${title ? ` "${title}"` : ""} (${scoreLabel}).`,
        type: "grade_update",
        linkUrl: linkBySource[source] || "/student/dashboard",
        sendEmail: false,
        sendPush: true,
      });
    }

    if (studentProfileId || studentUserId) {
      await autoIssueCertificatesForStudent({
        userId: studentUserId || undefined,
        studentProfileId: studentProfileId || undefined,
        reason: `mentor-${source}-graded`,
      });
    }
  } catch (sideEffectError) {
    console.warn("gradeLearningSubmission post-grade hook warning:", sideEffectError?.message);
  }
};

export const gradeLearningSubmission = async (req, res) => {
  try {
    const mentor = await getMentor(req);
    if (!mentor) return res.status(403).json({ success: false, message: "Mentor profile not found" });
    const source = String(req.params.source || "");
    const id = Number.parseInt(req.params.id, 10);
    const score = scoreFromRequest(req.body?.score);
    const feedback = typeof req.body?.feedback === "string" ? req.body.feedback.trim() : null;
    if (!Number.isInteger(id) || id <= 0 || score === null || !submissionQueries[source]) {
      return res.status(400).json({ success: false, message: "A valid submission source, ID, and score are required" });
    }

    let result;
    let notifyTarget = null;
    if (source === "assignment") {
      result = await pool.query(
        `INSERT INTO assignment_grades (assignment_id, student_id, score, remarks)
         SELECT a.id, submission.student_id, $3, $4
         FROM assignment_submissions submission
         JOIN assignments a ON a.id = submission.assignment_id
         WHERE submission.id = $1 AND a.mentor_id = $2
           AND $3 <= a.total_marks
         ON CONFLICT (assignment_id, student_id)
         DO UPDATE SET score = EXCLUDED.score, remarks = EXCLUDED.remarks, created_at = NOW()
         RETURNING assignment_id, student_id`,
        [id, mentor.mentorId, score, feedback],
      );
      if (result.rowCount) {
        const metaRes = await pool.query(
          `SELECT title, total_marks FROM assignments WHERE id = $1 LIMIT 1`,
          [result.rows[0].assignment_id],
        );
        notifyTarget = {
          rawStudentId: result.rows[0].student_id,
          title: metaRes.rows[0]?.title,
          maxScore: metaRes.rows[0]?.total_marks,
        };
      }
    } else if (source === "quiz") {
      result = await pool.query(
        `UPDATE quiz_attempts qa
         SET score = $3, mentor_feedback = $4
         FROM assessments a
         WHERE qa.id = $1 AND a.id = qa.assessment_id
           AND a.created_by = $2 AND a.activity_configuration ? 'quiz'
           AND qa.completed_at IS NOT NULL
           AND $3 <= a.total_marks
         RETURNING qa.id, qa.student_id, a.title, a.total_marks`,
        [id, mentor.userId, score, feedback],
      );
      if (result.rowCount) {
        notifyTarget = {
          rawStudentId: result.rows[0].student_id,
          title: result.rows[0].title,
          maxScore: result.rows[0].total_marks,
        };
      }
    } else if (source === "assessment") {
      result = await pool.query(
        `UPDATE activity_submissions sub
         SET score = $2,
             percentage = ROUND(100.0 * $2 / NULLIF(sub.total_marks, 0), 2),
             status = 'graded',
             mentor_feedback = $4,
             updated_at = NOW()
         FROM assessments a
         WHERE sub.id = $1 AND a.id = sub.assessment_id
           AND a.created_by = $3 AND a.activity_type IS NOT NULL
           AND NOT (a.activity_configuration ? 'quiz')
           AND $2 <= sub.total_marks
         RETURNING sub.id, sub.student_id, a.title, sub.total_marks`,
        [id, score, mentor.userId, feedback],
      );
      if (result.rowCount) {
        notifyTarget = {
          rawStudentId: result.rows[0].student_id,
          title: result.rows[0].title,
          maxScore: result.rows[0].total_marks,
        };
      }
    } else {
      result = await pool.query(
        `INSERT INTO project_evaluations (project_id, score, feedback, status, evaluated_at, updated_at)
         SELECT project.id, $3::numeric, $4, 'EVALUATED', NOW(), NOW()
         FROM project_submissions submission
         JOIN student_projects project ON project.id = submission.project_id
         WHERE submission.id = $1 AND project.mentor_name = $2
           AND $3::numeric <= 100
         ON CONFLICT (project_id)
         DO UPDATE SET score = EXCLUDED.score, feedback = EXCLUDED.feedback,
                       status = EXCLUDED.status, evaluated_at = NOW(), updated_at = NOW()
         RETURNING project_id`,
        [id, mentor.mentorName, score, feedback],
      );
      if (result.rowCount) {
        const metaRes = await pool.query(
          `SELECT ps.student_id, COALESCE(NULLIF(p.title, ''), p.project_title, 'Student Project') AS title
           FROM project_submissions ps
           JOIN student_projects p ON p.id = ps.project_id
           WHERE ps.id = $1 LIMIT 1`,
          [id],
        );
        notifyTarget = {
          rawStudentId: metaRes.rows[0]?.student_id,
          title: metaRes.rows[0]?.title,
          maxScore: 100,
        };
      }
    }

    if (!result.rowCount) throw invalidSubmission();
    if (notifyTarget) {
      await notifyStudentGradeAndCertificates({
        mentorUserId: mentor.userId,
        source,
        rawStudentId: notifyTarget.rawStudentId,
        title: notifyTarget.title,
        score,
        maxScore: notifyTarget.maxScore,
      });
    }
    return res.status(200).json({ success: true, message: "Submission review saved" });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error("gradeLearningSubmission error:", error);
    return res.status(500).json({ success: false, message: "Failed to save submission review" });
  }
};
