import { pool } from '../../../config/db.js';
import { sendTemplatedEmail } from '../../../services/emailService.js';
import { renderAnnouncementEmail } from '../../../templates/announcementEmail.js';

const getGroupCandidates = async (companyId, recipientGroup) => {
  const numericRecipientId = Number(recipientGroup);
  if (Number.isInteger(numericRecipientId) && numericRecipientId > 0) {
    const query = `
      SELECT DISTINCT
        s.id AS "studentId",
        s.email AS "email",
        s.name AS "name",
        u.id AS "userId",
        u.auth_user_id AS "authUserId"
      FROM student_drive_progress sdp
      JOIN students s ON s.id = sdp.student_id
      LEFT JOIN users u ON LOWER(u.email) = LOWER(s.email)
      WHERE sdp.company_id = $1 AND s.id = $2
    `;
    const result = await pool.query(query, [companyId, numericRecipientId]);
    return result.rows;
  }

  let stageFilter = '';
  if (recipientGroup === 'shortlisted') {
    stageFilter = "AND (LOWER(COALESCE(sdp.stage, '')) IN ('shortlist', 'shortlisted') OR LOWER(COALESCE(sdp.current_stage, '')) IN ('shortlist', 'shortlisted'))";
  } else if (recipientGroup === 'interview') {
    stageFilter = "AND (LOWER(COALESCE(sdp.stage, '')) LIKE '%interview%' OR LOWER(COALESCE(sdp.current_stage, '')) IN ('interview', 'interviews'))";
  } else if (recipientGroup === 'offer') {
    stageFilter = "AND (LOWER(COALESCE(sdp.stage, '')) IN ('offered', 'selected', 'selection') OR LOWER(COALESCE(sdp.current_stage, '')) IN ('selection', 'offered'))";
  }

  const query = `
    SELECT DISTINCT
      s.id AS "studentId",
      s.email AS "email",
      s.name AS "name",
      u.id AS "userId",
      u.auth_user_id AS "authUserId"
    FROM student_drive_progress sdp
    JOIN students s ON s.id = sdp.student_id
    LEFT JOIN users u ON LOWER(u.email) = LOWER(s.email)
    WHERE sdp.company_id = $1 ${stageFilter}
  `;
  const result = await pool.query(query, [companyId]);
  return result.rows;
};

const listNotifications = async (intUserId) => {
  const query = `
    SELECT 
      n.id AS "notificationId",
      n.id AS "id",
      n.title AS "title",
      n.message AS "message",
      n.type AS "type",
      n.is_read AS "isRead",
      COALESCE(n.link_url, '') AS "link",
      COALESCE(n.link_url, '') AS "linkUrl",
      n.related_request_id AS "relatedRequestId",
      LOWER(su.role) AS "senderRole",
      COALESCE(
        NULLIF(BTRIM((SELECT col.name FROM colleges col WHERE col.user_id = su.id LIMIT 1)), ''),
        NULLIF(BTRIM((SELECT co.name FROM companies co WHERE co.user_id = su.id LIMIT 1)), ''),
        NULLIF(BTRIM((SELECT m.name FROM mentors m WHERE m.user_id = su.id LIMIT 1)), ''),
        NULLIF(BTRIM((SELECT COALESCE(NULLIF(BTRIM(s.full_name), ''), s.name) FROM students s WHERE s.user_id = su.id LIMIT 1)), ''),
        NULLIF(BTRIM(su.full_name), ''),
        su.email
      ) AS "senderName",
      n.created_at AS "createdAt"
    FROM notifications n
    LEFT JOIN users su ON su.id = n.sender_id
    WHERE n.user_id = $1
    ORDER BY n.created_at DESC, n.id DESC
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

  let companyName = 'Recruiting Partner';
  const companyRes = await pool.query(`SELECT name FROM companies WHERE id = $1 LIMIT 1`, [companyId]);
  if (companyRes.rows[0]?.name) companyName = companyRes.rows[0].name;

  const candidates = await getGroupCandidates(companyId, recipientGroup);
  const recipientCount = candidates.length;

  let notificationId = null;
  const emailStats = { accepted: 0, failed: 0, skipped: 0 };

  for (const c of candidates) {
    if (channels.includes('email') && c.email) {
      const emailRes = await sendTemplatedEmail({
        to: c.email,
        template: renderAnnouncementEmail({
          recipientName: c.name || 'Candidate',
          organizationName: companyName,
          title,
          message,
          category: 'Placement Update',
          actionUrl: '/student/placement',
          eyebrow: 'Company Notification',
        }),
        module: 'company',
        eventType: 'company_candidate_notification',
        userId: c.userId || null,
        metadata: { companyId, studentId: c.studentId },
      });
      if (emailRes.accepted) emailStats.accepted += 1;
      else if (emailRes.skipped) emailStats.skipped += 1;
      else emailStats.failed += 1;
    }

    if (c.userId) {
      try {
        const notifResult = await pool.query(
          `INSERT INTO notifications (user_id, title, message, type, link_url, is_read, sender_id, recipient_name, recipient_email)
           VALUES ($1, $2, $3, 'info', '/student/placement', false, $4, $5, $6)
           RETURNING id`,
          [c.userId, title, message, intUserId, c.name || null, c.email || null]
        );
        notificationId = notifResult.rows[0]?.id;
      } catch (err) {
        console.error('Error inserting notification:', err.message);
      }
    }
  }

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
    message: 'Notification processed',
    notificationId: notificationId || 1,
    recipientCount,
    emailStats,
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
