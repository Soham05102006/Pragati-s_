import { pool } from '../config/db.js';
import notificationService from './notification.service.js';

export const listNotifications = async ({ page = 1, limit = 20, tab = 'all', search = '', userId = null }) => {
  const offset = (page - 1) * limit;

  // Calculate live dynamic counts for all 4 tabs
  const [inboxCountRes, sentCountRes, scheduledCountRes, templateCountRes] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int as count FROM (
        SELECT an.id FROM admin_notifications an
        JOIN notification_deliveries nd ON nd.notification_id = an.id
        WHERE ($1::int IS NOT NULL AND nd.user_id = $1::int) OR an.recipient_group = 'individual'
        UNION
        SELECT n.id FROM notifications n
        WHERE ($1::int IS NOT NULL AND n.user_id = $1::int)
      ) inbox_items`,
      [userId || null]
    ),
    pool.query(`SELECT COUNT(*)::int as count FROM admin_notifications WHERE status = 'sent'`),
    pool.query(`SELECT COUNT(*)::int as count FROM admin_notifications WHERE status = 'scheduled'`),
    pool.query(`SELECT COUNT(*)::int as count FROM notification_templates`),
  ]);

  const counts = {
    inbox: inboxCountRes.rows[0]?.count || 0,
    sent: sentCountRes.rows[0]?.count || 0,
    scheduled: scheduledCountRes.rows[0]?.count || 0,
    templates: templateCountRes.rows[0]?.count || 0,
  };

  let rows = [];
  let total = 0;

  const searchPattern = search ? `%${search}%` : null;

  if (tab === 'inbox') {
    const whereSearch = searchPattern
      ? `AND (subject ILIKE $2 OR message ILIKE $2)`
      : '';
    const queryParams = searchPattern ? [userId || null, searchPattern, limit, offset] : [userId || null, limit, offset];
    const limitOffsetClauses = searchPattern ? `LIMIT $3 OFFSET $4` : `LIMIT $2 OFFSET $3`;

    const res = await pool.query(
      `WITH inbox_data AS (
        SELECT
          an.id,
          an.subject,
          'Admin' AS recipient_group,
          an.channels,
          1 AS recipient_count,
          'Delivered' AS status,
          COALESCE(nd.delivered_at, an.sent_at, an.created_at) AS sent_at,
          an.message,
          an.created_at
        FROM admin_notifications an
        JOIN notification_deliveries nd ON nd.notification_id = an.id
        WHERE ($1::int IS NOT NULL AND nd.user_id = $1::int) OR an.recipient_group = 'individual'
        UNION ALL
        SELECT
          n.id,
          n.title AS subject,
          'System' AS recipient_group,
          ARRAY['in-app']::text[] AS channels,
          1 AS recipient_count,
          CASE WHEN n.is_read THEN 'Read' ELSE 'Unread' END AS status,
          n.created_at AS sent_at,
          n.message,
          n.created_at
        FROM notifications n
        WHERE $1::int IS NOT NULL AND n.user_id = $1::int
      )
      SELECT * FROM inbox_data
      WHERE 1=1 ${whereSearch}
      ORDER BY created_at DESC
      ${limitOffsetClauses}`,
      queryParams
    );

    const countRes = await pool.query(
      `WITH inbox_data AS (
        SELECT
          an.id,
          an.subject,
          an.message
        FROM admin_notifications an
        JOIN notification_deliveries nd ON nd.notification_id = an.id
        WHERE ($1::int IS NOT NULL AND nd.user_id = $1::int) OR an.recipient_group = 'individual'
        UNION ALL
        SELECT
          n.id,
          n.title AS subject,
          n.message
        FROM notifications n
        WHERE $1::int IS NOT NULL AND n.user_id = $1::int
      )
      SELECT COUNT(*)::int as count FROM inbox_data
      WHERE 1=1 ${whereSearch}`,
      searchPattern ? [userId || null, searchPattern] : [userId || null]
    );

    rows = res.rows;
    total = countRes.rows[0]?.count || 0;
  } else if (tab === 'sent') {
    const whereSearch = searchPattern
      ? `AND (subject ILIKE $1 OR message ILIKE $1)`
      : '';
    const queryParams = searchPattern ? [searchPattern, limit, offset] : [limit, offset];
    const limitOffsetClauses = searchPattern ? `LIMIT $2 OFFSET $3` : `LIMIT $1 OFFSET $2`;

    const res = await pool.query(
      `SELECT id, subject, recipient_group, channels, recipient_count, status, sent_at, message, created_at
       FROM admin_notifications
       WHERE status = 'sent' ${whereSearch}
       ORDER BY created_at DESC
       ${limitOffsetClauses}`,
      queryParams
    );

    const countRes = await pool.query(
      `SELECT COUNT(*)::int as count FROM admin_notifications WHERE status = 'sent' ${whereSearch}`,
      searchPattern ? [searchPattern] : []
    );

    rows = res.rows;
    total = countRes.rows[0]?.count || 0;
  } else if (tab === 'scheduled') {
    const whereSearch = searchPattern
      ? `AND (subject ILIKE $1 OR message ILIKE $1)`
      : '';
    const queryParams = searchPattern ? [searchPattern, limit, offset] : [limit, offset];
    const limitOffsetClauses = searchPattern ? `LIMIT $2 OFFSET $3` : `LIMIT $1 OFFSET $2`;

    const res = await pool.query(
      `SELECT id, subject, recipient_group, channels, recipient_count, status, scheduled_at as sent_at, message, created_at
       FROM admin_notifications
       WHERE status = 'scheduled' ${whereSearch}
       ORDER BY created_at DESC
       ${limitOffsetClauses}`,
      queryParams
    );

    const countRes = await pool.query(
      `SELECT COUNT(*)::int as count FROM admin_notifications WHERE status = 'scheduled' ${whereSearch}`,
      searchPattern ? [searchPattern] : []
    );

    rows = res.rows;
    total = countRes.rows[0]?.count || 0;
  } else if (tab === 'templates') {
    const whereSearch = searchPattern
      ? `WHERE (name ILIKE $1 OR subject ILIKE $1 OR body ILIKE $1)`
      : '';
    const queryParams = searchPattern ? [searchPattern, limit, offset] : [limit, offset];
    const limitOffsetClauses = searchPattern ? `LIMIT $2 OFFSET $3` : `LIMIT $1 OFFSET $2`;

    const res = await pool.query(
      `SELECT id, name as subject, 'Template' as recipient_group, ARRAY['email', 'in-app']::text[] as channels,
              0 as recipient_count, 'Draft' as status, created_at as sent_at, body as message, created_at
       FROM notification_templates
       ${whereSearch}
       ORDER BY created_at DESC
       ${limitOffsetClauses}`,
      queryParams
    );

    const countRes = await pool.query(
      `SELECT COUNT(*)::int as count FROM notification_templates ${whereSearch}`,
      searchPattern ? [searchPattern] : []
    );

    rows = res.rows;
    total = countRes.rows[0]?.count || 0;
  } else {
    // tab === 'all' or default
    const whereSearch = searchPattern
      ? `WHERE (subject ILIKE $1 OR message ILIKE $1)`
      : '';
    const queryParams = searchPattern ? [searchPattern, limit, offset] : [limit, offset];
    const limitOffsetClauses = searchPattern ? `LIMIT $2 OFFSET $3` : `LIMIT $1 OFFSET $2`;

    const res = await pool.query(
      `SELECT id, subject, recipient_group, channels, recipient_count, status, sent_at, message, created_at
       FROM admin_notifications
       ${whereSearch}
       ORDER BY created_at DESC
       ${limitOffsetClauses}`,
      queryParams
    );

    const countRes = await pool.query(
      `SELECT COUNT(*)::int as count FROM admin_notifications ${whereSearch}`,
      searchPattern ? [searchPattern] : []
    );

    rows = res.rows;
    total = countRes.rows[0]?.count || 0;
  }

  return {
    notifications: rows.map((n) => ({
      id: `notif_${n.id}`,
      subject: n.subject,
      to: { group: n.recipient_group },
      recipientGroup: n.recipient_group,
      channel: n.channels,
      channels: n.channels,
      recipientCount: n.recipient_count,
      status: n.status,
      sentAt: n.sent_at,
      message: n.message,
    })),
    total,
    page,
    limit,
    counts,
  };
};

const ROLE_GROUP_MAP = {
  all: 'all',
  all_users: 'all',
  student: 'student',
  students: 'student',
  mentor: 'mentor',
  mentors: 'mentor',
  college: 'college',
  colleges: 'college',
  company: 'company',
  companies: 'company',
  recruiter: 'company',
  recruiters: 'company',
  admin: 'admin',
  admins: 'admin',
};

const normalizeRecipientGroup = (group) => {
  const key = String(group || 'all').trim().toLowerCase();
  return ROLE_GROUP_MAP[key] || key;
};

const resolveTargetUsers = async (to = {}) => {
  const specificUserId = to?.specificUserId || null;
  const rawGroups = Array.isArray(to?.groups) && to.groups.length > 0
    ? to.groups
    : [to?.group || 'all'];
  const normalizedGroups = [...new Set(rawGroups.map(normalizeRecipientGroup).filter(Boolean))];

  if (specificUserId) {
    const numericId = Number(specificUserId);
    if (Number.isInteger(numericId) && numericId > 0) {
      const res = await pool.query(`SELECT id, role FROM users WHERE id = $1`, [numericId]);
      return { groupLabel: 'individual', specificUserId: numericId, users: res.rows };
    }
    const res = await pool.query(
      `SELECT id, role FROM users WHERE LOWER(email) = LOWER($1) OR full_name ILIKE $2 LIMIT 1`,
      [String(specificUserId).trim(), `%${String(specificUserId).trim()}%`]
    );
    return {
      groupLabel: 'individual',
      specificUserId: res.rows[0]?.id || null,
      users: res.rows,
    };
  }

  if (normalizedGroups.includes('all')) {
    const res = await pool.query(`SELECT id, role FROM users`);
    return { groupLabel: 'all', specificUserId: null, users: res.rows };
  }

  const res = await pool.query(`SELECT id, role FROM users WHERE role = ANY($1::text[])`, [normalizedGroups]);
  return {
    groupLabel: normalizedGroups.join(','),
    specificUserId: null,
    users: res.rows,
  };
};

export const sendNotification = async ({ to, channel, subject, message, senderId = null }) => {
  const channels = (Array.isArray(channel)
    ? channel
    : String(channel || 'in-app').split(',')
  ).map((item) => item.trim().toLowerCase()).filter(Boolean);

  const { groupLabel, specificUserId, users: targetUsers } = await resolveTargetUsers(to);
  const recipientCount = targetUsers.length;

  const res = await pool.query(
    `INSERT INTO admin_notifications (recipient_group, specific_user_id, channels, subject, message, status, recipient_count, sent_at)
     VALUES ($1, $2, $3, $4, $5, 'sent', $6, NOW()) RETURNING id`,
    [groupLabel, specificUserId, channels, subject, message, recipientCount]
  );
  const notifId = res.rows[0].id;

  if (channels.includes('in-app') && targetUsers.length > 0) {
    for (const user of targetUsers) {
      await pool.query(
        `INSERT INTO notification_deliveries (notification_id, user_id, channel, delivery_status, delivered_at)
         VALUES ($1, $2, 'in-app', 'delivered', NOW())`,
        [notifId, user.id]
      );
    }

    // Bridge administrator broadcasts into public.notifications for ALL resolved users regardless of role
    try {
      await notificationService.sendNotification({
        userIds: targetUsers.map((u) => u.id),
        title: subject,
        message,
        type: notificationService.NOTIFICATION_TYPES.PLATFORM_ANNOUNCEMENT,
        linkUrl: null,
        sendEmail: channels.includes('email'),
        sendPush: channels.includes('push'),
        senderId,
      });
    } catch (error) {
      console.error('[admin.notification] Failed to bridge in-app notifications:', error.message);
    }
  }

  return {
    message: 'Notification sent successfully.',
    notification: { id: `notif_${notifId}`, status: 'sent', recipientCount },
  };
};

export const scheduleNotification = async ({ to, channel, subject, message, scheduledAt }) => {
  const group = to?.group || 'all';
  const specificUserId = to?.specificUserId || null;
  const res = await pool.query(
    `INSERT INTO admin_notifications (recipient_group, specific_user_id, channels, subject, message, status, scheduled_at)
     VALUES ($1, $2, $3, $4, $5, 'scheduled', $6) RETURNING id`,
    [group, specificUserId, channel, subject, message, scheduledAt]
  );
  return { message: 'Notification scheduled.', notification: { id: `notif_${res.rows[0].id}`, status: 'scheduled', scheduledAt } };
};

export const listTemplates = async () => {
  const res = await pool.query(`SELECT id, name, subject, body FROM notification_templates ORDER BY created_at DESC`);
  return res.rows;
};

export const createTemplate = async (payload) => {
  const { name, subject, body } = payload;
  const res = await pool.query(`INSERT INTO notification_templates (name, subject, body) VALUES ($1, $2, $3) RETURNING id`, [name, subject, body]);
  return { id: res.rows[0].id, name, subject, body };
};

export const deleteTemplate = async (id) => {
  const res = await pool.query(
    `DELETE FROM notification_templates WHERE id = $1 RETURNING id`,
    [id]
  );
  if (res.rows.length === 0) return null;
  return { id: res.rows[0].id };
};

export const getNotificationById = async (id) => {
  const realId = id.replace('notif_', '');
  const res = await pool.query(`SELECT id, recipient_group, channels, subject, message, status, sent_at, created_at FROM admin_notifications WHERE id = $1`, [realId]);
  if (res.rows.length === 0) return null;
  const n = res.rows[0];
  return { id: `notif_${n.id}`, to: { group: n.recipient_group }, channel: n.channels, subject: n.subject, message: n.message, status: n.status, sentAt: n.sent_at, createdAt: n.created_at };
};

export const searchNotificationUsers = async ({ q = '', role = 'all' }) => {
  const queryText = String(q || '').trim();
  if (!queryText) return [];

  const normalizedRole = normalizeRecipientGroup(role);
  const pattern = `%${queryText}%`;

  if (normalizedRole && normalizedRole !== 'all') {
    const res = await pool.query(
      `SELECT id, COALESCE(NULLIF(TRIM(full_name), ''), email) AS name, email, role
       FROM users
       WHERE role = $1 AND (full_name ILIKE $2 OR email ILIKE $2)
       ORDER BY full_name ASC NULLS LAST, id ASC
       LIMIT 15`,
      [normalizedRole, pattern]
    );
    return res.rows;
  }

  const res = await pool.query(
    `SELECT id, COALESCE(NULLIF(TRIM(full_name), ''), email) AS name, email, role
     FROM users
     WHERE full_name ILIKE $1 OR email ILIKE $1
     ORDER BY full_name ASC NULLS LAST, id ASC
     LIMIT 15`,
    [pattern]
  );
  return res.rows;
};
