import { pool } from "../config/db.js";
import notificationService from "./notification.service.js";
import { resolveUserIntId } from "../utils/userResolver.js";

const getMentorIdentity = async (uid) => {
  const userId = await resolveUserIntId(uid);
  if (!userId) return null;
  const result = await pool.query("SELECT id FROM mentors WHERE user_id = $1 LIMIT 1", [userId]);
  return { userId, mentorId: result.rows[0]?.id ?? null };
};

const requireMentor = async (uid) => {
  const identity = await getMentorIdentity(uid);
  if (!identity?.mentorId) return null;
  return identity;
};

export const getHiringPipelineDataService = async ({ userId, driveId }) => {
  const identity = await requireMentor(userId);
  if (!identity) return { status: 403, message: "Mentor profile not found" };

  const drivesResult = await pool.query(
    `SELECT id, title, COALESCE(required_skills, ARRAY[]::text[]) AS required_skills,
            COALESCE(minimum_readiness_score, 70) AS minimum_readiness_score
     FROM recruitment_drives WHERE mentor_id = $1 ORDER BY created_at DESC`,
    [identity.userId]
  );
  const drives = drivesResult.rows;
  const selectedDriveId = driveId && drives.some((drive) => String(drive.id) === String(driveId))
    ? Number(driveId)
    : drives[0]?.id ?? null;

  if (!selectedDriveId) {
    return { status: 200, data: { drives: [], selectedDriveId: null, settings: { minimumScore: 70, requiredSkills: [] }, content: { courses: [], projects: [] }, readinessStudents: [], shortlistedCandidates: [] } };
  }

  const [coursesResult, projectsResult, studentsResult, shortlistedResult] = await Promise.all([
    pool.query(
      `SELECT id, title, COALESCE(hiring_relevant, FALSE) AS hiring_relevant
       FROM courses WHERE mentor_id = $1 AND (drive_id = $2 OR drive_id IS NULL)
       ORDER BY title`, [identity.mentorId, selectedDriveId]
    ),
    pool.query(
      `SELECT id, title, COALESCE(hiring_relevant, FALSE) AS hiring_relevant
       FROM projects WHERE mentor_id = $1 AND (drive_id = $2 OR drive_id IS NULL)
       ORDER BY title`, [identity.mentorId, selectedDriveId]
    ),
    pool.query(
      `SELECT s.id, COALESCE(NULLIF(s.full_name, ''), s.name) AS name,
              COALESCE(s.branch, 'Mentee') AS track,
              COALESCE(sdp.assessment_score, sdp.training_completion, 0)::numeric AS score,
              COALESCE(sdp.is_shortlisted, FALSE) AS shortlisted,
              sdp.mentor_recommendation AS recommendation
       FROM student_drive_progress sdp
       INNER JOIN students s ON s.id = sdp.student_id
       WHERE sdp.drive_id = $1
       ORDER BY score DESC, name`, [selectedDriveId]
    ),
    pool.query(
      `SELECT s.id, COALESCE(NULLIF(s.full_name, ''), s.name) AS name,
              COALESCE(sdp.assessment_score, sdp.training_completion, 0)::numeric AS score,
              sdp.mentor_recommendation AS note,
              'Visible to Companies' AS status
       FROM student_drive_progress sdp
       INNER JOIN students s ON s.id = sdp.student_id
       WHERE sdp.drive_id = $1 AND sdp.is_shortlisted = TRUE
       ORDER BY score DESC, name`, [selectedDriveId]
    ),
  ]);

  const drive = drives.find((item) => item.id === selectedDriveId);
  const readinessStudents = studentsResult.rows.map((student) => ({
    ...student,
    id: student.id,
    score: Number(student.score || 0),
    status: Number(student.score || 0) >= Number(drive.minimum_readiness_score || 70) ? "Eligible" : "Below Threshold",
  }));

  return {
    status: 200,
    data: {
      drives,
      selectedDriveId,
      settings: { minimumScore: Number(drive.minimum_readiness_score || 70), requiredSkills: drive.required_skills || [] },
      content: {
        courses: coursesResult.rows.map((course) => ({ id: course.id, title: course.title, category: "Course", required: course.hiring_relevant })),
        projects: projectsResult.rows.map((project) => ({ id: project.id, title: project.title, category: "Project", required: project.hiring_relevant })),
      },
      readinessStudents,
      shortlistedCandidates: shortlistedResult.rows.map((student) => ({ ...student, score: Number(student.score || 0), note: student.note || "", status: "Visible to Companies" })),
    },
  };
};

export const getMentorSubmissionsService = async ({ userId }) => {
  const identity = await requireMentor(userId);
  if (!identity) return { status: 403, message: "Mentor profile not found" };
  const [activityResult, assignmentResult] = await Promise.all([
    pool.query(
      `SELECT sub.id, sub.student_id AS "studentId",
              COALESCE(NULLIF(s.full_name, ''), s.name, 'Student') AS student,
              COALESCE(sub.activity_title, 'Activity') AS project,
              CASE WHEN LOWER(COALESCE(sub.status, '')) IN ('submitted','graded','approved','late') THEN 100 ELSE 0 END AS progress,
              CASE WHEN LOWER(COALESCE(sub.status, '')) = 'late' THEN 'Late'
                   WHEN LOWER(COALESCE(sub.status, '')) IN ('submitted','graded','approved') THEN 'Submitted'
                   ELSE 'In Progress' END AS status,
              COALESCE(sub.score, 0) AS score,
              sub.submitted_at AS "submittedAt",
              sub.created_at AS "createdAt",
              NULL::text AS content, NULL::text AS "fileUrl", NULL::text AS "fileName",
              'activity' AS source
       FROM activity_submissions sub
       INNER JOIN recruitment_drives rd ON rd.id = sub.drive_id
       LEFT JOIN students s ON s.id = sub.student_id
       WHERE rd.mentor_id = $1`, [identity.userId]
    ),
    pool.query(
      `SELECT asub.id, asub.student_id AS "studentId",
              COALESCE(NULLIF(s.full_name, ''), s.name, 'Student') AS student,
              a.title AS project,
              100 AS progress,
              CASE WHEN LOWER(asub.status) = 'late' OR COALESCE(asub.late_days, 0) > 0 THEN 'Late' ELSE 'Submitted' END AS status,
              0 AS score,
              asub.submitted_at AS "submittedAt",
              asub.submitted_at AS "createdAt",
              asub.content, asub.file_url AS "fileUrl",
              asub.submitted_file_name AS "fileName",
              COALESCE(asub.late_penalty, 0) AS "latePenalty",
              'assignment' AS source
       FROM assignment_submissions asub
       INNER JOIN assignments a ON a.id = asub.assignment_id
       LEFT JOIN students s ON s.id = asub.student_id
       WHERE EXISTS (
         SELECT 1 FROM student_drive_progress sdp
         INNER JOIN recruitment_drives rd ON rd.id = sdp.drive_id
         WHERE sdp.student_id = asub.student_id AND rd.mentor_id = $1
       )`, [identity.userId]
    ),
  ]);
  const rows = [...activityResult.rows, ...assignmentResult.rows]
    .sort((a, b) => new Date(b.submittedAt || b.createdAt || 0).getTime() - new Date(a.submittedAt || a.createdAt || 0).getTime());
  return { status: 200, data: rows.map((row) => ({ ...row, recordId: Number(row.id), id: `${row.source}-${row.id}`, progress: Number(row.progress || 0), penalty: Number(row.latePenalty || 0) ? `${Number(row.latePenalty)}%` : "-" })) };
};

export const updateCourseHiringRelevantService = async ({ userId, courseId, hiringRelevant }) => {
  const identity = await requireMentor(userId);
  if (!identity) return { status: 403, message: "Forbidden" };
  const res = await pool.query(`UPDATE courses SET hiring_relevant = $1, updated_at = NOW() WHERE id = $2 AND mentor_id = $3 RETURNING id, hiring_relevant`, [hiringRelevant, courseId, identity.mentorId]);
  if (!res.rows.length) return { status: 404, message: "Course not found" };
  return { status: 200, data: { courseId: res.rows[0].id, hiringRelevant: res.rows[0].hiring_relevant } };
};

export const updateProjectHiringRelevantService = async ({ userId, projectId, hiringRelevant }) => {
  const identity = await requireMentor(userId);
  if (!identity) return { status: 403, message: "Forbidden" };
  const res = await pool.query(`UPDATE projects SET hiring_relevant = $1, updated_at = NOW() WHERE id = $2 AND mentor_id = $3 RETURNING id, hiring_relevant`, [hiringRelevant, projectId, identity.mentorId]);
  if (!res.rows.length) return { status: 404, message: "Project not found" };
  return { status: 200, data: { projectId: res.rows[0].id, hiringRelevant: res.rows[0].hiring_relevant } };
};

export const updateDriveSkillsService = async ({ userId, driveId, requiredSkills }) => {
  const identity = await requireMentor(userId);
  if (!identity) return { status: 403, message: "Forbidden" };
  const res = await pool.query(`UPDATE recruitment_drives SET required_skills = $1, updated_at = NOW() WHERE id = $2 AND mentor_id = $3 RETURNING id, required_skills`, [requiredSkills, driveId, identity.userId]);
  if (!res.rows.length) return { status: 404, message: "Drive not found" };
  return { status: 200, data: { driveId: res.rows[0].id, requiredSkills: res.rows[0].required_skills } };
};

export const updateReadinessThresholdService = async ({ userId, driveId, minimumReadinessScore }) => {
  const identity = await requireMentor(userId);
  if (!identity) return { status: 403, message: "Forbidden" };
  const res = await pool.query(`UPDATE recruitment_drives SET minimum_readiness_score = $1, updated_at = NOW() WHERE id = $2 AND mentor_id = $3 RETURNING id, minimum_readiness_score`, [minimumReadinessScore, driveId, identity.userId]);
  if (!res.rows.length) return { status: 404, message: "Drive not found" };
  return { status: 200, data: { driveId: res.rows[0].id, minimumReadinessScore: res.rows[0].minimum_readiness_score } };
};

export const shortlistStudentService = async ({ userId, studentId, shortlisted }) => {
  const identity = await requireMentor(userId);
  if (!identity) return { status: 403, message: "Forbidden" };
  const res = await pool.query(
    `UPDATE student_drive_progress SET is_shortlisted = $1
     WHERE student_id = $2 AND drive_id IN (SELECT id FROM recruitment_drives WHERE mentor_id = $3)
     RETURNING student_id, drive_id, is_shortlisted`, [shortlisted, studentId, identity.userId]
  );
  if (!res.rows.length) return { status: 404, message: "Student not found in mentor drives" };
  if (res.rows[0].is_shortlisted) {
    try {
      const drive = await pool.query(`SELECT title FROM recruitment_drives WHERE id = $1 LIMIT 1`, [res.rows[0].drive_id]);
      await notificationService.sendNotificationToStudents({
        studentIds: [res.rows[0].student_id], title: "You have been shortlisted",
        message: `${drive.rows[0]?.title || "A placement drive"} has shortlisted you for the next stage.`,
        type: notificationService.NOTIFICATION_TYPES.SHORTLISTED, linkUrl: "/student/dashboard",
      });
    } catch (error) { console.error("[mentorHiring] Shortlist notification failed:", error.message); }
  }
  return { status: 200, data: { studentId: res.rows[0].student_id, shortlisted: res.rows[0].is_shortlisted } };
};

export const saveRecommendationService = async ({ userId, studentId, recommendation }) => {
  const identity = await requireMentor(userId);
  if (!identity) return { status: 403, message: "Forbidden" };
  const res = await pool.query(
    `UPDATE student_drive_progress SET mentor_recommendation = $1 WHERE student_id = $2 AND drive_id IN (SELECT id FROM recruitment_drives WHERE mentor_id = $3) RETURNING student_id`,
    [recommendation, studentId, identity.userId]
  );
  if (!res.rows.length) return { status: 404, message: "Student not found in mentor drives" };
  return { status: 200, data: { studentId: res.rows[0].student_id, saved: true } };
};

export const getShortlistedStudentsService = async ({ userId }) => {
  const identity = await requireMentor(userId);
  if (!identity) return { status: 403, message: "Forbidden" };
  const res = await pool.query(
    `SELECT s.id AS "studentId", COALESCE(NULLIF(s.full_name, ''), s.name) AS name,
            sdp.assessment_score AS "readinessScore", sdp.is_shortlisted AS shortlisted,
            sdp.mentor_recommendation AS recommendation, rd.id AS "driveId", rd.title AS "driveTitle"
     FROM student_drive_progress sdp
     INNER JOIN students s ON s.id = sdp.student_id
     INNER JOIN recruitment_drives rd ON rd.id = sdp.drive_id
     WHERE rd.mentor_id = $1 AND sdp.is_shortlisted = TRUE
     ORDER BY sdp.assessment_score DESC NULLS LAST`, [identity.userId]
  );
  return { status: 200, data: res.rows };
};

export const nudgeStudentService = async ({ userId, studentId }) => {
  const identity = await requireMentor(userId);
  if (!identity) return { status: 403, message: "Forbidden" };
  const check = await pool.query(
    `SELECT sdp.student_id, rd.title FROM student_drive_progress sdp
     INNER JOIN recruitment_drives rd ON rd.id = sdp.drive_id
     WHERE sdp.student_id = $1 AND rd.mentor_id = $2 LIMIT 1`, [studentId, identity.userId]
  );
  if (!check.rows.length) return { status: 404, message: "Student not found in mentor drives" };
  await notificationService.sendNotificationToStudents({
    studentIds: [Number(studentId)], title: "Reminder from your mentor",
    message: `Your mentor has sent you a reminder about ${check.rows[0].title}.`,
    type: notificationService.NOTIFICATION_TYPES.PLATFORM_ANNOUNCEMENT, linkUrl: "/student/dashboard",
  });
  return { status: 200, data: { studentId: Number(studentId), sent: true } };
};


export const gradeSubmissionService = async ({ userId, source, submissionId, score }) => {
  const identity = await requireMentor(userId);
  if (!identity) return { status: 403, message: "Forbidden" };
  if (source === "activity") {
    const result = await pool.query(
      `UPDATE activity_submissions sub SET score = $1, status = 'graded'
       WHERE sub.id = $2 AND sub.drive_id IN (SELECT id FROM recruitment_drives WHERE mentor_id = $3)
       RETURNING sub.id`, [score, submissionId, identity.userId]
    );
    if (!result.rows.length) return { status: 404, message: "Activity submission not found" };
    return { status: 200, data: { submissionId: Number(submissionId), score, source } };
  }
  if (source === "assignment") {
    const submission = await pool.query(
      `SELECT asub.assignment_id, asub.student_id FROM assignment_submissions asub
       WHERE asub.id = $1 AND EXISTS (
         SELECT 1 FROM student_drive_progress sdp
         INNER JOIN recruitment_drives rd ON rd.id = sdp.drive_id
         WHERE sdp.student_id = asub.student_id AND rd.mentor_id = $2
       ) LIMIT 1`, [submissionId, identity.userId]
    );
    if (!submission.rows.length) return { status: 404, message: "Assignment submission not found" };
    const { assignment_id: assignmentId, student_id: studentId } = submission.rows[0];
    await pool.query(
      `INSERT INTO assignment_grades (assignment_id, student_id, score, remarks)
       VALUES ($1, $2, $3, NULL)
       ON CONFLICT (assignment_id, student_id) DO UPDATE SET score = EXCLUDED.score, created_at = NOW()`,
      [assignmentId, studentId, score]
    );
    return { status: 200, data: { submissionId: Number(submissionId), score, source } };
  }
  return { status: 400, message: "Unsupported submission type" };
};
