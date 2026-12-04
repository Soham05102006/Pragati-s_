import { pool } from '../../../config/db.js';
import { sendInterviewScheduledEmail, sendInterviewResultEmail } from '../../../src/modules/company/services/email.service.js';
import { autoIssueCertificatesForStudent } from '../../../services/certificate.service.js';
import { sendNotification } from '../../../services/notification.service.js';
import { syncRecruitmentProgressToCollege } from '../../../services/recruitmentStatusSync.service.js';

export const listInterviews = async (companyId) => {
  const query = `
    SELECT 
      i.id AS "id",
      i.id AS "interviewId",
      i.application_id AS "applicationId",
      i.scheduled_at AS "scheduledAt",
      i.interview_type AS "round",
      i.interviewer_id AS "interviewerId",
      i.meeting_link AS "meetingLink",
      i.result AS "result",
      i.attendance AS "attendance",
      i.status AS "status",
      i.feedback AS "feedback",
      s.name AS "candidateName",
      s.email AS "email",
      s.phone AS "phone",
      s.college AS "college",
      rd.job_title AS "jobTitle",
      COALESCE(i.interviewer_name, u.full_name) AS "interviewerName"
    FROM interviews i
    JOIN student_drive_progress sdp ON sdp.id = i.application_id
    JOIN students s ON s.id = sdp.student_id
    JOIN recruitment_drives rd ON rd.id = sdp.drive_id
    LEFT JOIN users u ON u.id = i.interviewer_id
    WHERE sdp.company_id = $1
    ORDER BY i.scheduled_at DESC
  `;
  const result = await pool.query(query, [companyId]);
  return result.rows;
};

export const getInterviewById = async (interviewId, companyId) => {
  const query = `
    SELECT 
      i.id AS "id",
      i.id AS "interviewId",
      i.application_id AS "applicationId",
      i.scheduled_at AS "scheduledAt",
      i.interview_type AS "round",
      i.interviewer_id AS "interviewerId",
      i.meeting_link AS "meetingLink",
      i.result AS "result",
      i.attendance AS "attendance",
      i.status AS "status",
      i.feedback AS "feedback",
      s.name AS "candidateName",
      s.email AS "email",
      s.phone AS "phone",
      s.college AS "college",
      rd.job_title AS "jobTitle",
      COALESCE(i.interviewer_name, u.full_name) AS "interviewerName"
    FROM interviews i
    JOIN student_drive_progress sdp ON sdp.id = i.application_id
    JOIN students s ON s.id = sdp.student_id
    JOIN recruitment_drives rd ON rd.id = sdp.drive_id
    LEFT JOIN users u ON u.id = i.interviewer_id
    WHERE i.id = $1 AND sdp.company_id = $2
  `;
  const result = await pool.query(query, [interviewId, companyId]);
  return result.rows[0] || null;
};

export const scheduleInterview = async (companyId, { candidateId, round, date, time, interviewerId, interviewerName, interviewer, meetingLink, notes }) => {
  const validCheck = await pool.query(
    `SELECT sdp.id, sdp.student_id, sdp.drive_id, rd.title AS drive_title,
            s.user_id AS student_user_id, u.email, u.full_name
     FROM student_drive_progress sdp
     LEFT JOIN recruitment_drives rd ON rd.id = sdp.drive_id
     LEFT JOIN students s ON s.id = sdp.student_id
     LEFT JOIN users u ON u.id = s.user_id
     WHERE sdp.id = $1 AND sdp.company_id = $2`,
    [candidateId, companyId]
  );
  if (validCheck.rows.length === 0) {
    throw new Error('Invalid candidate association');
  }

  const candidateMeta = validCheck.rows[0];
  const generatedMeetLink = meetingLink || null;
  const scheduledTime = time ? `${date}T${time}` : date;
  const interviewTitle = candidateMeta.drive_title
    ? `${round || 'Interview'} - ${candidateMeta.drive_title}`
    : (round || 'Interview');

  const result = await pool.query(
    `
    INSERT INTO interviews
    (
        application_id,
        student_id,
        drive_id,
        title,
        scheduled_at,
        interview_type,
        interviewer_id,
        interviewer_name,
        meeting_link,
        status,
        result
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'scheduled', 'PENDING')
    RETURNING *
    `,
    [
      candidateId,
      candidateMeta.student_id || null,
      candidateMeta.drive_id || null,
      interviewTitle,
      scheduledTime,
      round,
      interviewerId || null,
      interviewerName || interviewer || null,
      generatedMeetLink
    ]
  );

  const interview = result.rows[0];

  await pool.query(
    `UPDATE student_drive_progress SET current_stage = 'interviews', stage = 'Interview', updated_at = NOW() WHERE id = $1`,
    [candidateId]
  );

  if (candidateMeta.student_id) {
    await syncRecruitmentProgressToCollege(pool, {
      studentIds: [candidateMeta.student_id],
      companyId,
      stage: 'Interview',
      round: round || 'Interview',
    });
  }

  if (candidateMeta.student_user_id) {
    try {
      await sendNotification({
        userIds: [candidateMeta.student_user_id],
        title: `Interview Scheduled: ${round || 'Interview'}`,
        message: `Your ${round || 'interview'}${candidateMeta.drive_title ? ` for ${candidateMeta.drive_title}` : ''} is scheduled for ${scheduledTime}.`,
        type: 'interview_scheduled',
        linkUrl: '/student/interviews',
        sendEmail: false,
        sendPush: true,
      });
    } catch (notifErr) {
      console.warn('[companyInterview.service] Failed to create notification:', notifErr.message);
    }
  }

  try {
    if (candidateMeta.email) {
      await sendInterviewScheduledEmail(
        candidateMeta.email,
        candidateMeta.full_name,
        round,
        scheduledTime,
        generatedMeetLink
      );
    }
  } catch (emailErr) {
    console.error("[companyInterview.service] Failed to send email:", emailErr.message);
  }

  return interview;
};

export const submitFeedback = async (interviewId, companyId, feedback) => {
  const result = await pool.query(
    `
    UPDATE interviews i
    SET feedback = $3,
        updated_at = NOW()
    FROM student_drive_progress sdp
    WHERE i.id = $1 AND sdp.id = i.application_id AND sdp.company_id = $2
    RETURNING i.*
    `,
    [interviewId, companyId, feedback]
  );
  return result.rows[0] || null;
};

export const updateResult = async (interviewId, companyId, resultStatus, attendanceStatus) => {
  let status = 'completed';
  let attendance = attendanceStatus || 'present';

  if (attendance === 'absent') {
    status = 'no_show';
  }

  const result = await pool.query(
    `
    UPDATE interviews i
    SET result = $3,
        status = $4,
        attendance = $5,
        outcome_published_at = NOW(),
        updated_at = NOW()
    FROM student_drive_progress sdp
    WHERE i.id = $1 AND sdp.id = i.application_id AND sdp.company_id = $2
    RETURNING i.*
    `,
    [interviewId, companyId, resultStatus, status, attendance]
  );

  const interview = result.rows[0];

  if (interview) {
    const normalizedOutcome = String(resultStatus || '').trim().toUpperCase();
    if (interview.application_id) {
      if (['PASS', 'PASSED', 'SELECTED', 'CLEARED'].includes(normalizedOutcome)) {
        const sdpRes = await pool.query(
          `UPDATE student_drive_progress
           SET stage = 'Selected', current_stage = 'selection', updated_at = NOW()
           WHERE id = $1
           RETURNING student_id, company_id`,
          [interview.application_id]
        );
        if (sdpRes.rows[0]?.student_id) {
          await syncRecruitmentProgressToCollege(pool, {
            studentIds: [sdpRes.rows[0].student_id],
            companyId: sdpRes.rows[0].company_id || companyId,
            stage: 'Selected',
            round: interview.interview_type || 'Final Selection',
          });
        }
      } else if (['FAIL', 'FAILED', 'REJECTED'].includes(normalizedOutcome)) {
        const sdpRes = await pool.query(
          `UPDATE student_drive_progress
           SET stage = 'Rejected', updated_at = NOW()
           WHERE id = $1
           RETURNING student_id, company_id`,
          [interview.application_id]
        );
        if (sdpRes.rows[0]?.student_id) {
          await syncRecruitmentProgressToCollege(pool, {
            studentIds: [sdpRes.rows[0].student_id],
            companyId: sdpRes.rows[0].company_id || companyId,
            stage: 'Rejected',
            round: interview.interview_type || null,
          });
        }
      }
    }

    try {
      const candidateDetails = await pool.query(
        `
        SELECT u.id AS user_id, u.email, u.full_name, s.id AS student_id
        FROM student_drive_progress sdp
        JOIN students s ON s.id = sdp.student_id
        LEFT JOIN users u ON u.id = s.user_id
        WHERE sdp.id = $1
        `,
        [interview.application_id]
      );

      if (candidateDetails.rows.length > 0) {
        const { user_id: studentUserId, email, full_name, student_id: studentProfileId } = candidateDetails.rows[0];
        if (studentUserId) {
          try {
            await sendNotification({
              userIds: [studentUserId],
              title: `Interview Outcome: ${interview.interview_type || 'Interview'}`,
              message: `Your ${interview.interview_type || 'interview'} outcome has been published: ${resultStatus}.`,
              type: 'interview_result',
              linkUrl: '/student/interviews',
              sendEmail: false,
              sendPush: true,
            });
          } catch (notifErr) {
            console.warn('[companyInterview.service] Failed to create result notification:', notifErr.message);
          }
        }
        if (email) {
          await sendInterviewResultEmail(
            email,
            full_name,
            interview.interview_type,
            resultStatus
          );
        }
        if (studentProfileId) {
          await autoIssueCertificatesForStudent({
            studentProfileId: Number(studentProfileId),
            reason: 'interview-outcome',
          });
        }
      }
    } catch (emailErr) {
      console.error("[companyInterview.service] Failed to send email or post-result update:", emailErr.message);
    }
  }

  return interview;
};


export const updateInterview = async (interviewId, companyId, payload = {}) => {
  const {
    date,
    time,
    round,
    status
  } = payload || {};

  // Validate status when it is provided
  const allowedStatuses = [
    'scheduled',
    'completed',
    'cancelled',
    'no_show'
  ];

  const normalizedStatus =
    typeof status === 'string' ? status.trim().toLowerCase() : undefined;

  if (
    normalizedStatus !== undefined &&
    !allowedStatuses.includes(normalizedStatus)
  ) {
    throw new Error(
      'Invalid interview status. Allowed values: scheduled, completed, cancelled, no_show'
    );
  }

  // Make sure at least one field is provided
  if (
    date === undefined &&
    time === undefined &&
    round === undefined &&
    normalizedStatus === undefined
  ) {
    throw new Error('Please provide at least one field to update');
  }

  const result = await pool.query(
    `
    UPDATE interviews i
    SET
        scheduled_at = CASE
          WHEN $3::text IS NOT NULL AND $4::text IS NOT NULL
            THEN ($3::date + $4::time)
          WHEN $3::text IS NOT NULL
            THEN ($3::date + i.scheduled_at::time)
          WHEN $4::text IS NOT NULL
            THEN (i.scheduled_at::date + $4::time)
          ELSE i.scheduled_at
        END,

        interview_type = COALESCE($5, i.interview_type),

        status = COALESCE($6, i.status),

        updated_at = NOW()

    FROM student_drive_progress sdp

    WHERE i.id = $1
      AND sdp.id = i.application_id
      AND sdp.company_id = $2

    RETURNING i.*
    `,
    [
      interviewId,
      companyId,
      date ?? null,
      time ?? null,
      round ?? null,
      normalizedStatus ?? null
    ]
  );

  return result.rows[0] || null;
};


export const cancelInterview = async (interviewId, companyId) => {
  const result = await pool.query(
    `
    UPDATE interviews i
    SET status = 'cancelled',
        updated_at = NOW()
    FROM student_drive_progress sdp
    WHERE i.id = $1
      AND sdp.id = i.application_id
      AND sdp.company_id = $2
    RETURNING i.*
    `,
    [interviewId, companyId]
  );

  return result.rows[0] || null;
};

export const notifyCandidate = async (interviewId, companyId) => {
  const result = await pool.query(
    `
    SELECT
      COALESCE(u.email, s.email) AS email,
      COALESCE(u.full_name, s.name) AS full_name,
      i.interview_type,
      i.scheduled_at,
      i.meeting_link
    FROM interviews i
    JOIN student_drive_progress sdp ON sdp.id = i.application_id
    JOIN students s ON s.id = sdp.student_id
    LEFT JOIN users u ON u.id = s.user_id
    WHERE i.id = $1
      AND sdp.company_id = $2
    `,
    [interviewId, companyId]
  );

  if (result.rows.length === 0) {
    const error = new Error('Interview or candidate not found');
    error.statusCode = 404;
    throw error;
  }

  const interview = result.rows[0];

  const emailResult = await sendInterviewScheduledEmail(
    interview.email,
    interview.full_name,
    interview.interview_type,
    interview.scheduled_at,
    interview.meeting_link
  );

  if (!emailResult?.success) {
    const error = new Error('Failed to send interview notification');
    error.statusCode = 502;
    throw error;
  }

  return { success: true };
};


