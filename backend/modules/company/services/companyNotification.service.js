import { pool } from '../../../config/db.js';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY || 're_dummy_123456789');
const FROM = 'onboarding@resend.dev';

const sendGeneralEmail = async (to, subject, text) => {
  try {
    await resend.emails.send({
      from: FROM,
      to,
      subject,
      text: text,
      html: `<div style="font-family: sans-serif; padding: 20px; line-height: 1.6;">${text.replace(/\n/g, '<br/>')}</div>`
    });
    console.log(`[Notification Service] Email sent successfully to ${to}`);
  } catch (err) {
    console.error(`[Notification Service] Failed to send email to ${to}:`, err.message);
  }
};

const getGroupCandidates = async (companyId, recipientGroup) => {
  let stageFilter = '';
  if (recipientGroup === 'shortlisted') {
    stageFilter = "AND sdp.current_stage = 'shortlist'";
  } else if (recipientGroup === 'interview') {
    stageFilter = "AND sdp.current_stage = 'interviews'";
  } else if (recipientGroup === 'offer') {
    stageFilter = "AND sdp.current_stage = 'selection'";
  }

  const query = `
    SELECT 
      s.id AS "studentId",
      s.email AS "email",
      s.name AS "name",
      u.id AS "userId",
      u.auth_user_id AS "authUserId"
    FROM student_drive_progress sdp
    JOIN students s ON s.id = sdp.student_id
    JOIN users u ON u.email = s.email
    WHERE sdp.company_id = $1 ${stageFilter}
  `;
  const result = await pool.query(query, [companyId]);
  return result.rows;
};

const listNotifications = async (intUserId) => {
  const query = `
    SELECT 
      id AS "notificationId",
      title AS "title",
      message AS "message",
      type AS "type",
      is_read AS "isRead",
      COALESCE(link_url, '') AS "link",
      created_at AS "createdAt"
    FROM notifications
    WHERE user_id = $1
    ORDER BY created_at DESC
    LIMIT 50
  `;
  const result = await pool.query(query, [intUserId]);
  return result.rows;
};

const sendNotification = async (companyId, intUserId, payload) => {
  const recipientGroup = payload.recipientGroup || payload.recipient || payload.recipientId;
  const { title, message, channels = ['email'] } = payload;
  
  if (!recipientGroup) {
    throw new Error('Please select a recipient');
  }

  if (!title || !message) {
    throw new Error('Title and message are required');
  }

  const candidates = await getGroupCandidates(companyId, recipientGroup);
  const recipientCount = candidates.length;

  // Save notification record and dispatch to all candidates
  let notificationId = null;

  for (const c of candidates) {
    if (channels.includes('email') && c.email) {
      await sendGeneralEmail(c.email, title, message);
    }
    
    // Insert into notifications table so it's reflected on the student portal
    if (c.userId) {
      try {
        const notifResult = await pool.query(
          `INSERT INTO notifications (user_id, title, message, type, link_url)
           VALUES ($1, $2, $3, 'info', '')
           RETURNING id`,
          [c.userId, title, message]
        );
        notificationId = notifResult.rows[0]?.id;
      } catch (err) {
        console.error('Error inserting notification:', err.message);
      }
    }
  }

  // Also log a copy under the company's user_id so it appears in history
  try {
    const notifResult = await pool.query(
      `INSERT INTO notifications (user_id, title, message, type, link_url)
       VALUES ($1, $2, $3, 'info', '')
       RETURNING id`,
      [intUserId, title, message]
    );
    if (!notificationId) notificationId = notifResult.rows[0]?.id;
  } catch (err) {
    console.error('Error inserting company notification history:', err.message);
  }

  return { success: true, message: 'Notification sent successfully', notificationId: notificationId || 1, recipientCount };
};

const scheduleNotification = async (companyId, intUserId, payload) => {
  const recipientGroup = payload.recipientGroup || payload.recipient || payload.recipientId;
  const { title, message, channels = ['email'], scheduleTime } = payload;
  
  if (!recipientGroup) {
    throw new Error('Please select a recipient');
  }

  if (!title || !message) {
    throw new Error('Title and message are required');
  }

  // For now, treat scheduled notifications as immediate sends since admin_notifications table doesn't exist
  return await sendNotification(companyId, intUserId, payload);
};

export {
  listNotifications,
  sendNotification,
  scheduleNotification,
  getGroupCandidates
};
