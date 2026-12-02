import { pool } from '../../../config/db.js';
import { Resend } from 'resend';

const FROM = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

const getResendClient = () => {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;
  return new Resend(apiKey);
};

const sendGeneralEmail = async (to, subject, text) => {
  const resend = getResendClient();
  if (!resend) {
    console.warn(`[Notification Service] Skipping external email to ${to}: RESEND_API_KEY is not configured.`);
    return { sent: false, skipped: true, reason: 'RESEND_API_KEY not configured' };
  }
  try {
    await resend.emails.send({
      from: FROM,
      to,
      subject,
      text: text,
      html: `<div style="font-family: sans-serif; padding: 20px; line-height: 1.6;">${text.replace(/\n/g, '<br/>')}</div>`
    });
    console.log(`[Notification Service] Email sent successfully to ${to}`);
    return { sent: true };
  } catch (err) {
    console.error(`[Notification Service] Failed to send email to ${to}:`, err.message);
    return { sent: false, error: err.message };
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

// created_at ko UTC timestamptz ki tarah return karte hain taaki frontend par time sahi dikhe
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

const getUnreadCount = async (intUserId) => {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS count
     FROM notifications
     WHERE user_id = $1 AND is_read = false`,
    [intUserId]
  );
  return result.rows[0].count;
};

// created_at ko touch nahi karte, isliye time same rahega
const markAsRead = async (intUserId, notificationId) => {
  const result = await pool.query(
    `UPDATE notifications
     SET is_read = true
     WHERE id = $1 AND user_id = $2
     RETURNING id AS "notificationId", is_read AS "isRead", created_at AS "createdAt"`,
    [notificationId, intUserId]
  );
  return result.rows[0] || null;
};

const markAllAsRead = async (intUserId) => {
  const result = await pool.query(
    `UPDATE notifications
     SET is_read = true
     WHERE user_id = $1 AND is_read = false`,
    [intUserId]
  );
  return { updated: result.rowCount };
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

  let notificationId = null;

  for (const c of candidates) {
    if (channels.includes('email') && c.email) {
      await sendGeneralEmail(c.email, title, message);
    }

    // Student portal ke liye notification (is_read default false = bright/unread)
    if (c.userId) {
      try {
        const notifResult = await pool.query(
          `INSERT INTO notifications (user_id, title, message, type, link_url, is_read)
           VALUES ($1, $2, $3, 'info', '', false)
           RETURNING id`,
          [c.userId, title, message]
        );
        notificationId = notifResult.rows[0]?.id;
      } catch (err) {
        console.error('Error inserting notification:', err.message);
      }
    }
  }

  // Company ki history copy: pehle se read (dull) rakhte hain
  try {
    const notifResult = await pool.query(
      `INSERT INTO notifications (user_id, title, message, type, link_url, is_read)
       VALUES ($1, $2, $3, 'info', '', true)
       RETURNING id`,
      [intUserId, title, message]
    );
    if (!notificationId) notificationId = notifResult.rows[0]?.id;
  } catch (err) {
    console.error('Error inserting company notification history:', err.message);
  }

  return {
    success: true,
    message: 'Notification sent successfully',
    notificationId: notificationId || 1,
    recipientCount
  };
};

const scheduleNotification = async (companyId, intUserId, payload) => {
  const recipientGroup = payload.recipientGroup || payload.recipient || payload.recipientId;
  const { title, message } = payload;

  if (!recipientGroup) {
    throw new Error('Please select a recipient');
  }

  if (!title || !message) {
    throw new Error('Title and message are required');
  }

  // admin_notifications table nahi hai, isliye abhi immediate send
  return await sendNotification(companyId, intUserId, payload);
};

export {
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  sendNotification,
  scheduleNotification,
  getGroupCandidates
};