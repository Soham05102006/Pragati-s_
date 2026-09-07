// import { pool } from '../../../config/db.js';
// import { sendInterviewScheduledEmail, sendInterviewResultEmail } from '../../../src/modules/company/services/email.service.js';

// export const listInterviews = async (companyId) => {
//   const query = `
//     SELECT 
//       i.id AS "id",
//       i.id AS "interviewId",
//       i.application_id AS "applicationId",
//       i.scheduled_at AS "scheduledAt",
//       i.interview_type AS "round",
//       i.interviewer_id AS "interviewerId",
//       i.meeting_link AS "meetingLink",
//       i.result AS "result",
//       i.attendance AS "attendance",
//       i.feedback AS "feedback",
//       s.name AS "candidateName",
//       s.email AS "email",
//       s.phone AS "phone",
//       c.name AS "college",
//       rd.job_title AS "jobTitle",
//       COALESCE(i.interviewer_name, u.full_name) AS "interviewerName"
//     FROM interviews i
//     JOIN student_drive_progress sdp ON sdp.id = i.application_id
//     JOIN students s ON s.id = sdp.student_id
//     LEFT JOIN colleges c ON c.id = s.college_id
//     JOIN recruitment_drives rd ON rd.id = sdp.drive_id
//     LEFT JOIN users u ON u.id = i.interviewer_id
//     WHERE sdp.company_id = $1
//     ORDER BY i.scheduled_at DESC
//   `;
//   const result = await pool.query(query, [companyId]);
//   return result.rows;
// };

// export const getInterviewById = async (interviewId, companyId) => {
//   const query = `
//     SELECT 
//       i.id AS "id",
//       i.id AS "interviewId",
//       i.application_id AS "applicationId",
//       i.scheduled_at AS "scheduledAt",
//       i.interview_type AS "round",
//       i.interviewer_id AS "interviewerId",
//       i.meeting_link AS "meetingLink",
//       i.result AS "result",
//       i.attendance AS "attendance",
//       i.feedback AS "feedback",
//       s.name AS "candidateName",
//       s.email AS "email",
//       s.phone AS "phone",
//       c.name AS "college",
//       rd.job_title AS "jobTitle",
//       COALESCE(i.interviewer_name, u.full_name) AS "interviewerName"
//     FROM interviews i
//     JOIN student_drive_progress sdp ON sdp.id = i.application_id
//     JOIN students s ON s.id = sdp.student_id
//     LEFT JOIN colleges c ON c.id = s.college_id
//     JOIN recruitment_drives rd ON rd.id = sdp.drive_id
//     LEFT JOIN users u ON u.id = i.interviewer_id
//     WHERE i.id = $1 AND sdp.company_id = $2
//   `;
//   const result = await pool.query(query, [interviewId, companyId]);
//   return result.rows[0] || null;
// };

// export const scheduleInterview = async (companyId, { candidateId, round, date, time, interviewerId,interviewerName, meetingLink, notes }) => {
//   // Validate candidateId exists for this company
//   const validCheck = await pool.query(
//     `SELECT id FROM student_drive_progress WHERE id = $1 AND company_id = $2`,
//     [candidateId, companyId]
//   );
//   if (validCheck.rows.length === 0) {
//     throw new Error('Invalid candidate association');
//   }

//   const generatedMeetLink = meetingLink || `https://meet.google.com/mock-meet-${Math.random().toString(36).substring(2, 7)}-${Math.random().toString(36).substring(2, 7)}`;
//   const scheduledTime = time ? `${date}T${time}` : date;

//   const result = await pool.query(
//     `
//     INSERT INTO interviews
//     (
//         application_id,
//         scheduled_at,
//         interview_type,
//         interviewer_id,
//         interviewer_name,
//         meeting_link,
//         status,
//         result
//     )
//     VALUES ($1, $2, $3, $4, $5,$6, 'scheduled', 'PENDING')
//     RETURNING *
//     `,
//     [
//       candidateId,
//       scheduledTime,
//       round,
//       interviewerId || null,
//       interviewerName || null,
//       generatedMeetLink
//     ]
//   );

//   const interview = result.rows[0];

//   // Try to update student_drive_progress stage to 'interviews'
//   await pool.query(
//     `UPDATE student_drive_progress SET current_stage = 'interviews', stage = 'trained' WHERE id = $1`,
//     [candidateId]
//   );

//   // Send email notification
//   try {
//     const candidateDetails = await pool.query(
//       `
//       SELECT u.email, u.full_name
//       FROM student_drive_progress sdp
//       JOIN students s ON s.id = sdp.student_id
//       JOIN users u ON u.id = s.user_id
//       WHERE sdp.id = $1
//       `,
//       [candidateId]
//     );

//     if (candidateDetails.rows.length > 0) {
//       const { email, full_name } = candidateDetails.rows[0];
//       await sendInterviewScheduledEmail(
//         email,
//         full_name,
//         round,
//         scheduledTime,
//         generatedMeetLink
//       );
//     }
//   } catch (emailErr) {
//     console.error("[companyInterview.service] Failed to send email:", emailErr.message);
//   }

//   return interview;
// };

// export const submitFeedback = async (interviewId, companyId, feedback) => {
//   const interview = await getInterviewById(interviewId, companyId);
//   if (!interview) return null;
//   const hasInterviewer = interview.interviewerId || (interview.interviewerName && interview.interviewerName.trim() !== '');
// if (!hasInterviewer) {
//   const error = new Error('An interviewer must be assigned before submitting interview feedback.');
//   error.status = 400;
//   throw error;
// }
  

//   const result = await pool.query(
//     `
//     UPDATE interviews i
//     SET feedback = $3
//     FROM student_drive_progress sdp
//     WHERE i.id = $1 AND sdp.id = i.application_id AND sdp.company_id = $2
//     RETURNING i.*
//     `,
//     [interviewId, companyId, feedback]
//   );
//   return result.rows[0] || null;
// };

// export const updateResult = async (interviewId, companyId, resultStatus, attendanceStatus) => {
//   const interviewCheck = await getInterviewById(interviewId, companyId);
//   if (!interviewCheck) return null;

//   if (!interviewCheck.interviewerId || String(interviewCheck.interviewerId).trim() === '' || String(interviewCheck.interviewerId).toLowerCase() === 'unassigned') {
//     const error = new Error('An interviewer must be assigned before submitting interview feedback.');
//     error.status = 400;
//     throw error;
//   }

//   let status = 'completed';
//   let attendance = attendanceStatus || 'present';

//   if (attendance === 'absent') {
//     status = 'no_show';
//   }

//   const result = await pool.query(
//     `
//     UPDATE interviews i
//     SET result = $3,
//         status = $4,
//         attendance = $5
//     FROM student_drive_progress sdp
//     WHERE i.id = $1 AND sdp.id = i.application_id AND sdp.company_id = $2
//     RETURNING i.*
//     `,
//     [interviewId, companyId, resultStatus, status, attendance]
//   );

//   const interview = result.rows[0];

//   if (interview) {
//     // Notify candidate
//     try {
//       const candidateDetails = await pool.query(
//         `
//         SELECT u.email, u.full_name
//         FROM student_drive_progress sdp
//         JOIN students s ON s.id = sdp.student_id
//         JOIN users u ON u.id = s.user_id
//         WHERE sdp.id = $1
//         `,
//         [interview.application_id]
//       );

//       if (candidateDetails.rows.length > 0) {
//         const { email, full_name } = candidateDetails.rows[0];
//         await sendInterviewResultEmail(
//           email,
//           full_name,
//           interview.interview_type,
//           resultStatus
//         );
//       }
//     } catch (emailErr) {
//       console.error("[companyInterview.service] Failed to send email:", emailErr.message);
//     }
//   }

//   return interview;

// };

// export const updateInterview = async (interviewId, companyId, updates) => {
//   const existing = await getInterviewById(interviewId, companyId);
//   if (!existing) return null;

//   const fields = [];
//   const values = [];
//   let idx = 1;

//   if (updates.date || updates.time) {
//     // Rebuild scheduled_at from whichever of date/time was provided,
//     // falling back to the existing value's date/time parts.
//     const existingDate = new Date(existing.scheduledAt);
//     const datePart = updates.date || existingDate.toISOString().slice(0, 10);
//     const existingTime = isNaN(existingDate.getTime())
//       ? "00:00"
//       : existingDate.toISOString().slice(11, 16);
//     const timePart = updates.time || existingTime;
//     fields.push(`scheduled_at = $${idx++}`);
//     values.push(`${datePart}T${timePart}`);
//   }

//   if (updates.round) {
//     fields.push(`interview_type = $${idx++}`);
//     values.push(updates.round);
//   }

//   if (updates.interviewerId !== undefined) {
//     fields.push(`interviewer_id = $${idx++}`);
//     values.push(updates.interviewerId);
//   }
//   if (updates.interviewerName !== undefined) {
//     fields.push(`interviewer_name = $${idx++}`);
//     values.push(updates.interviewerName);
//   }

//   if (updates.meetingLink !== undefined) {
//     fields.push(`meeting_link = $${idx++}`);
//     values.push(updates.meetingLink);
//   }

//   if (fields.length === 0) {
//     return existing;
//   }

//   values.push(interviewId, companyId);

//   const result = await pool.query(
//     `
//     UPDATE interviews i
//     SET ${fields.join(", ")}
//     FROM student_drive_progress sdp
//     WHERE i.id = $${idx++} AND sdp.id = i.application_id AND sdp.company_id = $${idx}
//     RETURNING i.*
//     `,
//     values
//   );

//   return result.rows[0] || null;
// };

// export const cancelInterview = async (interviewId, companyId) => {
//   const existing = await getInterviewById(interviewId, companyId);
//   if (!existing) return null;

//   const result = await pool.query(
//     `
//     UPDATE interviews i
//     SET status = 'cancelled'
//     FROM student_drive_progress sdp
//     WHERE i.id = $1 AND sdp.id = i.application_id AND sdp.company_id = $2
//     RETURNING i.*
//     `,
//     [interviewId, companyId]
//   );

//   return result.rows[0] || null;
// };
// export const notifyCandidate = async (interviewId, companyId) => {

//   const result = await pool.query(`
//     SELECT
//       i.id,
//       s.name,
//       s.email,
//       i.interview_type,
//       i.scheduled_at,
//       i.meeting_link
//     FROM interviews i
//     JOIN student_drive_progress sdp
//       ON sdp.id = i.application_id
//     JOIN students s
//       ON s.id = sdp.student_id
//     WHERE i.id = $1
//       AND sdp.company_id = $2
//   `, [interviewId, companyId]);

//   const interview = result.rows[0];

//   if (!interview) {
//     return null;
//   }

//   // email function call
//   await sendInterviewScheduledEmail(
//     interview.email,
//     interview.name,
//     interview.interview_type,
//     interview.scheduled_at,
//     interview.meeting_link
//   );

//   return interview;
// };
import { pool } from '../../../config/db.js';
import { sendInterviewScheduledEmail, sendInterviewResultEmail } from '../../../src/modules/company/services/email.service.js';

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
      i.feedback AS "feedback",
      s.name AS "candidateName",
      s.email AS "email",
      s.phone AS "phone",
      c.name AS "college",
      rd.job_title AS "jobTitle",
      COALESCE(i.interviewer_name, u.full_name) AS "interviewerName"
    FROM interviews i
    JOIN student_drive_progress sdp ON sdp.id = i.application_id
    JOIN students s ON s.id = sdp.student_id
    LEFT JOIN colleges c ON c.id = s.college_id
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
      i.feedback AS "feedback",
      s.name AS "candidateName",
      s.email AS "email",
      s.phone AS "phone",
      c.name AS "college",
      rd.job_title AS "jobTitle",
      COALESCE(i.interviewer_name, u.full_name) AS "interviewerName"
    FROM interviews i
    JOIN student_drive_progress sdp ON sdp.id = i.application_id
    JOIN students s ON s.id = sdp.student_id
    LEFT JOIN colleges c ON c.id = s.college_id
    JOIN recruitment_drives rd ON rd.id = sdp.drive_id
    LEFT JOIN users u ON u.id = i.interviewer_id
    WHERE i.id = $1 AND sdp.company_id = $2
  `;
  const result = await pool.query(query, [interviewId, companyId]);
  return result.rows[0] || null;
};

export const scheduleInterview = async (companyId, { candidateId, round, date, time, interviewerId, interviewerName, meetingLink, notes }) => {
  // Validate candidateId exists for this company
  const validCheck = await pool.query(
    `SELECT id FROM student_drive_progress WHERE id = $1 AND company_id = $2`,
    [candidateId, companyId]
  );
  if (validCheck.rows.length === 0) {
    throw new Error('Invalid candidate association');
  }

  const generatedMeetLink = meetingLink || `https://meet.google.com/mock-meet-${Math.random().toString(36).substring(2, 7)}-${Math.random().toString(36).substring(2, 7)}`;
  const scheduledTime = time ? `${date}T${time}` : date;

  const result = await pool.query(
    `
    INSERT INTO interviews
    (
        application_id,
        scheduled_at,
        interview_type,
        interviewer_id,
        interviewer_name,
        meeting_link,
        status,
        result
    )
    VALUES ($1, $2, $3, $4, $5, $6, 'scheduled', 'PENDING')
    RETURNING *
    `,
    [
      candidateId,
      scheduledTime,
      round,
      interviewerId || null,
      interviewerName || null,
      generatedMeetLink
    ]
  );

  const interview = result.rows[0];

  // Try to update student_drive_progress stage to 'interviews'
  await pool.query(
    `UPDATE student_drive_progress SET current_stage = 'interviews', stage = 'Interview' WHERE id = $1`,
    [candidateId]
  );

  // Send email notification
  try {
    const candidateDetails = await pool.query(
      `
      SELECT u.email, u.full_name
      FROM student_drive_progress sdp
      JOIN students s ON s.id = sdp.student_id
      JOIN users u ON u.id = s.user_id
      WHERE sdp.id = $1
      `,
      [candidateId]
    );

    if (candidateDetails.rows.length > 0) {
      const { email, full_name } = candidateDetails.rows[0];
      await sendInterviewScheduledEmail(
        email,
        full_name,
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
  const interview = await getInterviewById(interviewId, companyId);
  if (!interview) return null;

  const hasInterviewer = interview.interviewerId || (interview.interviewerName && interview.interviewerName.trim() !== '');
  if (!hasInterviewer) {
    const error = new Error('An interviewer must be assigned before submitting interview feedback.');
    error.status = 400;
    throw error;
  }

  const result = await pool.query(
    `
    UPDATE interviews i
    SET feedback = $3
    FROM student_drive_progress sdp
    WHERE i.id = $1 AND sdp.id = i.application_id AND sdp.company_id = $2
    RETURNING i.*
    `,
    [interviewId, companyId, feedback]
  );
  return result.rows[0] || null;
};

export const updateResult = async (interviewId, companyId, resultStatus, attendanceStatus) => {
  const interviewCheck = await getInterviewById(interviewId, companyId);
  if (!interviewCheck) return null;

  const hasInterviewer = interviewCheck.interviewerId || (interviewCheck.interviewerName && interviewCheck.interviewerName.trim() !== '');
  if (!hasInterviewer) {
    const error = new Error('An interviewer must be assigned before submitting interview feedback.');
    error.status = 400;
    throw error;
  }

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
        attendance = $5
    FROM student_drive_progress sdp
    WHERE i.id = $1 AND sdp.id = i.application_id AND sdp.company_id = $2
    RETURNING i.*
    `,
    [interviewId, companyId, resultStatus, status, attendance]
  );

  const interview = result.rows[0];

  if (interview) {
    await pool.query(
      `
      UPDATE student_drive_progress
      SET interview_feedback = $2
      WHERE id = $1
      `,
      [interview.application_id, `Interview Result: ${resultStatus}`]
    );
    // Notify candidate
    try {
      const candidateDetails = await pool.query(
        `
        SELECT u.email, u.full_name
        FROM student_drive_progress sdp
        JOIN students s ON s.id = sdp.student_id
        JOIN users u ON u.id = s.user_id
        WHERE sdp.id = $1
        `,
        [interview.application_id]
      );

      if (candidateDetails.rows.length > 0) {
        const { email, full_name } = candidateDetails.rows[0];
        await sendInterviewResultEmail(
          email,
          full_name,
          interview.interview_type,
          resultStatus
        );
      }
    } catch (emailErr) {
      console.error("[companyInterview.service] Failed to send email:", emailErr.message);
    }
  }

  return interview;
};

export const updateInterview = async (interviewId, companyId, updates) => {
  const existing = await getInterviewById(interviewId, companyId);
  if (!existing) return null;

  const fields = [];
  const values = [];
  let idx = 1;

  if (updates.date || updates.time) {
    // Rebuild scheduled_at from whichever of date/time was provided,
    // falling back to the existing value's date/time parts.
    const existingDate = new Date(existing.scheduledAt);
    const datePart = updates.date || existingDate.toISOString().slice(0, 10);
    const existingTime = isNaN(existingDate.getTime())
      ? "00:00"
      : existingDate.toISOString().slice(11, 16);
    const timePart = updates.time || existingTime;
    fields.push(`scheduled_at = $${idx++}`);
    values.push(`${datePart}T${timePart}`);
  }

  if (updates.round) {
    fields.push(`interview_type = $${idx++}`);
    values.push(updates.round);
  }

  if (updates.interviewerId !== undefined) {
    fields.push(`interviewer_id = $${idx++}`);
    values.push(updates.interviewerId);
  }

  if (updates.interviewerName !== undefined) {
    fields.push(`interviewer_name = $${idx++}`);
    values.push(updates.interviewerName);
  }

  if (updates.meetingLink !== undefined) {
    fields.push(`meeting_link = $${idx++}`);
    values.push(updates.meetingLink);
  }

  if (fields.length === 0) {
    return existing;
  }

  values.push(interviewId, companyId);

  const result = await pool.query(
    `
    UPDATE interviews i
    SET ${fields.join(", ")}
    FROM student_drive_progress sdp
    WHERE i.id = $${idx++} AND sdp.id = i.application_id AND sdp.company_id = $${idx}
    RETURNING i.*
    `,
    values
  );

  return result.rows[0] || null;
};

export const cancelInterview = async (interviewId, companyId) => {
  const existing = await getInterviewById(interviewId, companyId);
  if (!existing) return null;

  const result = await pool.query(
    `
    UPDATE interviews i
    SET status = 'cancelled'
    FROM student_drive_progress sdp
    WHERE i.id = $1 AND sdp.id = i.application_id AND sdp.company_id = $2
    RETURNING i.*
    `,
    [interviewId, companyId]
  );

  return result.rows[0] || null;
};