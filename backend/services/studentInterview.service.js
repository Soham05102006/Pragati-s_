import { pool } from '../config/db.js';
import { resolveStudentId } from '../utils/studentProfileIdentity.js';

const canJoinInterview = (scheduledAt) => {
  if (!scheduledAt) return false;
  const start = new Date(scheduledAt).getTime();
  return Date.now() >= start - 15 * 60 * 1000 && Date.now() <= start + 2 * 60 * 60 * 1000;
};

const baseInterviewQuery = `
  SELECT
    i.id,
    i.application_id AS "applicationId",
    i.student_id AS "studentId",
    COALESCE(i.drive_id, sdp.drive_id) AS "driveId",
    i.scheduled_at AS "scheduledAt",
    i.title,
    i.interview_type AS "interviewType",
    i.interviewer_id AS "interviewerId",
    i.meeting_link AS "meetingLink",
    i.result,
    i.status,
    i.attendance,
    i.feedback,
    i.created_at AS "createdAt",
    i.confirmed_at AS "confirmedAt",
    i.outcome_published_at AS "outcomePublishedAt",
    i.offer_letter_url AS "offerLetterUrl",
    rd.title AS "driveTitle",
    c.name AS "companyName"
  FROM interviews i
  LEFT JOIN student_drive_progress sdp ON sdp.id = i.application_id
  LEFT JOIN recruitment_drives rd ON rd.id = COALESCE(i.drive_id, sdp.drive_id)
  LEFT JOIN companies c ON c.id = rd.company_id
`;

const getStudentInterviews = async (user) => {
  const studentId = await resolveStudentId(user);
  const result = await pool.query(
    `${baseInterviewQuery}
     WHERE COALESCE(i.student_id, sdp.student_id) = $1
     ORDER BY i.scheduled_at ASC NULLS LAST, i.id DESC`,
    [studentId],
  );

  return result.rows.map((row) => ({ ...row, canJoin: canJoinInterview(row.scheduledAt) }));
};

const getInterview = async (user, interviewId) => {
  const studentId = await resolveStudentId(user);
  const result = await pool.query(
    `${baseInterviewQuery}
     WHERE i.id = $1 AND COALESCE(i.student_id, sdp.student_id) = $2
     LIMIT 1`,
    [interviewId, studentId],
  );

  if (!result.rows[0]) {
    const error = new Error('Interview not found');
    error.statusCode = 404;
    throw error;
  }
  return result.rows[0];
};

const confirmInterview = async (user, interviewId) => {
  const interview = await getInterview(user, interviewId);
  const normalizedStatus = String(interview.status || '').toLowerCase();

  if (!['scheduled', 'invited'].includes(normalizedStatus)) {
    const error = new Error('Interview already confirmed or is no longer confirmable');
    error.statusCode = 409;
    throw error;
  }

  if (interview.scheduledAt && Date.now() >= new Date(interview.scheduledAt).getTime()) {
    const error = new Error('Cannot confirm interview after its scheduled start time');
    error.statusCode = 409;
    throw error;
  }

  const studentId = await resolveStudentId(user);
  const result = await pool.query(
    `UPDATE interviews i
     SET status = 'confirmed', confirmed_at = NOW(), updated_at = NOW()
     WHERE i.id = $1
       AND (
         i.student_id = $2
         OR EXISTS (
           SELECT 1 FROM student_drive_progress sdp
           WHERE sdp.id = i.application_id AND sdp.student_id = $2
         )
       )
       AND LOWER(COALESCE(i.status, '')) IN ('scheduled', 'invited')
     RETURNING i.id, i.status, i.confirmed_at AS "confirmedAt"`,
    [interviewId, studentId],
  );

  if (!result.rows[0]) {
    const error = new Error('Unable to confirm interview');
    error.statusCode = 409;
    throw error;
  }
  return result.rows[0];
};

const joinInterview = async (user, interviewId) => {
  const interview = await getInterview(user, interviewId);
  if (!interview.scheduledAt) {
    const error = new Error('Interview schedule is not available');
    error.statusCode = 400;
    throw error;
  }

  const start = new Date(interview.scheduledAt).getTime();
  const now = Date.now();
  if (now < start - 15 * 60 * 1000) {
    const error = new Error('Interview join window opens 15 minutes before the scheduled time');
    error.statusCode = 400;
    throw error;
  }
  if (now > start + 2 * 60 * 60 * 1000) {
    const error = new Error('Interview join window has closed');
    error.statusCode = 400;
    throw error;
  }
  if (!interview.meetingLink) {
    const error = new Error('Interview meeting link is not available');
    error.statusCode = 409;
    throw error;
  }
  return { meetingLink: interview.meetingLink, interviewId: interview.id };
};

const getInterviewOutcome = async (user, interviewId) => {
  const interview = await getInterview(user, interviewId);
  const status = String(interview.status || '').toLowerCase();
  const result = interview.result == null ? '' : String(interview.result).trim();
  const published = Boolean(
    interview.outcomePublishedAt
    && ['completed', 'no_show'].includes(status)
    && result
    && result.toUpperCase() !== 'PENDING',
  );

  if (!published) {
    const error = new Error('Outcome not yet published');
    error.statusCode = 404;
    throw error;
  }

  return {
    status: interview.result,
    offerLetterUrl: interview.offerLetterUrl || null,
    feedback: interview.feedback || '',
    publishedAt: interview.outcomePublishedAt,
  };
};

export const listInterviews = (user) => getStudentInterviews(user);
export { getInterview, confirmInterview, joinInterview, getInterviewOutcome };
export default { listInterviews, getInterview, confirmInterview, joinInterview, getInterviewOutcome };
