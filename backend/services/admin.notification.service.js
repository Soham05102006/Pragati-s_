import { pool } from '../config/db.js';
import notificationService from './notification.service.js';
import { getAdminsWithPreference, notifyAdminsWithPreference } from './admin.preferences.service.js';

export const listNotifications = async ({ page = 1, limit = 20, tab = 'all', search = '', userId = null }) => {
  const offset = (page - 1) * limit;
  const searchPattern = search ? `%${search}%` : null;

  // Calculate live dynamic counts for all 4 tabs (same filters as the row queries)
  const [inboxCountRes, sentCountRes, scheduledCountRes, templateCountRes] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int as count FROM (
        SELECT an.id, an.subject, an.message FROM admin_notifications an
        JOIN notification_deliveries nd ON nd.notification_id = an.id
        WHERE $1::int IS NOT NULL AND nd.user_id = $1::int
        UNION ALL
        SELECT n.id, n.title AS subject, n.message FROM notifications n
        WHERE $1::int IS NOT NULL AND n.user_id = $1::int
          AND NOT EXISTS (
            SELECT 1 FROM notification_deliveries nd2
            JOIN admin_notifications an2 ON an2.id = nd2.notification_id
            WHERE nd2.user_id = n.user_id
              AND an2.subject = n.title
              AND an2.message = n.message
              AND ABS(EXTRACT(EPOCH FROM (an2.created_at - n.created_at))) < 10
          )
      ) inbox_items
      WHERE 1=1 ${searchPattern ? 'AND (subject ILIKE $2 OR message ILIKE $2)' : ''}`,
      searchPattern ? [userId || null, searchPattern] : [userId || null]
    ),
    pool.query(
      `SELECT COUNT(*)::int as count FROM admin_notifications WHERE status = 'sent' ${searchPattern ? "AND (subject ILIKE $1 OR message ILIKE $1)" : ''}`,
      searchPattern ? [searchPattern] : []
    ),
    pool.query(
      `SELECT COUNT(*)::int as count FROM admin_notifications WHERE status = 'scheduled' ${searchPattern ? "AND (subject ILIKE $1 OR message ILIKE $1)" : ''}`,
      searchPattern ? [searchPattern] : []
    ),
    pool.query(
      `SELECT COUNT(*)::int as count FROM notification_templates ${searchPattern ? "WHERE (name ILIKE $1 OR subject ILIKE $1 OR body ILIKE $1)" : ''}`,
      searchPattern ? [searchPattern] : []
    ),
  ]);

  const counts = {
    inbox: inboxCountRes.rows[0]?.count || 0,
    sent: sentCountRes.rows[0]?.count || 0,
    scheduled: scheduledCountRes.rows[0]?.count || 0,
    templates: templateCountRes.rows[0]?.count || 0,
  };

  let rows = [];
  let total = 0;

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
          an.created_at,
          COALESCE(NULLIF(TRIM(su.full_name), ''), su.email, 'Admin') AS sender_name,
          su.email AS sender_email,
          COALESCE(LOWER(su.role), 'admin') AS sender_role,
          NULL::text AS link_url,
          NULL::int AS related_request_id,
          (nd.delivery_status = 'read') AS is_read
        FROM admin_notifications an
        JOIN notification_deliveries nd ON nd.notification_id = an.id
        LEFT JOIN users su ON su.id = an.created_by
        WHERE $1::int IS NOT NULL AND nd.user_id = $1::int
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
          n.created_at,
          COALESCE(NULLIF(TRIM(snu.full_name), ''), snu.email, 'System') AS sender_name,
          snu.email AS sender_email,
          LOWER(snu.role) AS sender_role,
          n.link_url,
          n.related_request_id,
          n.is_read
        FROM notifications n
        LEFT JOIN users snu ON snu.id = n.sender_id
        WHERE $1::int IS NOT NULL AND n.user_id = $1::int
          AND NOT EXISTS (
            SELECT 1 FROM notification_deliveries nd2
            JOIN admin_notifications an2 ON an2.id = nd2.notification_id
            WHERE nd2.user_id = n.user_id
              AND an2.subject = n.title
              AND an2.message = n.message
              AND ABS(EXTRACT(EPOCH FROM (an2.created_at - n.created_at))) < 10
          )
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
        WHERE $1::int IS NOT NULL AND nd.user_id = $1::int
        UNION ALL
        SELECT
          n.id,
          n.title AS subject,
          n.message
        FROM notifications n
        WHERE $1::int IS NOT NULL AND n.user_id = $1::int
          AND NOT EXISTS (
            SELECT 1 FROM notification_deliveries nd2
            JOIN admin_notifications an2 ON an2.id = nd2.notification_id
            WHERE nd2.user_id = n.user_id
              AND an2.subject = n.title
              AND an2.message = n.message
              AND ABS(EXTRACT(EPOCH FROM (an2.created_at - n.created_at))) < 10
          )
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
      `SELECT id, subject, recipient_group, channels, recipient_count, status, scheduled_at as sent_at, scheduled_at, message, created_at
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
      scheduledAt: n.scheduled_at || null,
      message: n.message,
      sender_name: n.sender_name || null,
      sender_email: n.sender_email || null,
      senderRole: n.sender_role || null,
      linkUrl: n.link_url || null,
      relatedRequestId: n.related_request_id || null,
      isRead: n.is_read ?? null,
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
    if (Number.isInteger(numericId) && numericId < 0) {
      const studentRes = await pool.query(
        `SELECT id, user_id, COALESCE(NULLIF(TRIM(full_name), ''), NULLIF(TRIM(name), ''), email) AS full_name, email
         FROM students WHERE id = ABS($1) LIMIT 1`,
        [numericId]
      );
      if (studentRes.rows.length === 0) {
        return { groupLabel: 'individual', specificUserId: null, users: [] };
      }
      const st = studentRes.rows[0];
      if (st.user_id) {
        const uRes = await pool.query(`SELECT id, role FROM users WHERE id = $1`, [st.user_id]);
        return { groupLabel: 'individual', specificUserId: st.user_id, users: uRes.rows };
      }
      const existingUser = st.email
        ? await pool.query(`SELECT id, role FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`, [st.email])
        : { rows: [] };
      let resolvedUserId = existingUser.rows[0]?.id;
      if (!resolvedUserId) {
        const inserted = await pool.query(
          `INSERT INTO users (full_name, email, role, password_hash)
           VALUES ($1, $2, 'student', 'unprovisioned_placeholder')
           RETURNING id`,
          [st.full_name || st.email || `Student ${st.id}`, st.email || `student_${st.id}@pragati.local`]
        );
        resolvedUserId = inserted.rows[0].id;
      }
      await pool.query(`UPDATE students SET user_id = $1 WHERE id = $2 AND user_id IS NULL`, [resolvedUserId, st.id]);
      return {
        groupLabel: 'individual',
        specificUserId: resolvedUserId,
        users: [{ id: resolvedUserId, role: 'student' }],
      };
    }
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
    `INSERT INTO admin_notifications (recipient_group, specific_user_id, channels, subject, message, status, recipient_count, sent_at, created_by)
     VALUES ($1, $2, $3, $4, $5, 'sent', $6, NOW(), $7) RETURNING id`,
    [groupLabel, specificUserId, channels, subject, message, recipientCount, senderId || null]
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

const resolveScheduledTargetUsers = async (recipientGroup, specificUserId) => {
  if (recipientGroup === 'individual' || specificUserId) {
    return resolveTargetUsers({ specificUserId });
  }
  const groups = String(recipientGroup || 'all')
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);
  return resolveTargetUsers({ groups: groups.length ? groups : ['all'] });
};

export const processDueScheduledNotifications = async () => {
  const due = await pool.query(
    `SELECT id, recipient_group, specific_user_id, channels, subject, message, created_by
     FROM admin_notifications
     WHERE status = 'scheduled'
       AND scheduled_at IS NOT NULL
       AND scheduled_at <= NOW()
     ORDER BY scheduled_at ASC
     LIMIT 20`
  );

  for (const n of due.rows) {
    try {
      const channels = Array.isArray(n.channels) ? n.channels : [];
      const { users: targetUsers } = await resolveScheduledTargetUsers(
        n.recipient_group,
        n.specific_user_id
      );

      if (channels.includes('in-app') && targetUsers.length > 0) {
        for (const user of targetUsers) {
          await pool.query(
            `INSERT INTO notification_deliveries (notification_id, user_id, channel, delivery_status, delivered_at)
             VALUES ($1, $2, 'in-app', 'delivered', NOW())`,
            [n.id, user.id]
          );
        }

        try {
          await notificationService.sendNotification({
            userIds: targetUsers.map((u) => u.id),
            title: n.subject,
            message: n.message,
            type: notificationService.NOTIFICATION_TYPES.PLATFORM_ANNOUNCEMENT,
            linkUrl: null,
            sendEmail: channels.includes('email'),
            sendPush: channels.includes('push'),
            senderId: n.created_by || null,
          });
        } catch (error) {
          console.error('[admin.notification] Scheduled in-app bridge failed for id', n.id, ':', error.message);
        }
      }

      await pool.query(
        `UPDATE admin_notifications SET status = 'sent', sent_at = NOW(), recipient_count = $2 WHERE id = $1`,
        [n.id, targetUsers.length]
      );
    } catch (err) {
      console.error('[admin.notification] Failed to dispatch scheduled notification id', n.id, ':', err.message);
    }
  }

  return due.rows.length;
};

const runWeeklyDigest = async () => {
  const admins = await getAdminsWithPreference('weeklyDigest');
  if (admins.length === 0) return;

  const [pendingCompanies, activeDrives, totalStudents] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS c FROM companies WHERE status = 'pending'`),
    pool.query(`SELECT COUNT(*)::int AS c FROM recruitment_drives WHERE LOWER(COALESCE(status, '')) = 'active' AND COALESCE(frozen, false) = false`),
    pool.query(`SELECT COUNT(*)::int AS c FROM users WHERE role = 'student'`),
  ]);

  const message =
    `Pending company approvals: ${pendingCompanies.rows[0].c}\n` +
    `Active recruitment drives: ${activeDrives.rows[0].c}\n` +
    `Registered students: ${totalStudents.rows[0].c}`;

  await notificationService.sendNotification({
    userIds: admins.map((a) => a.id),
    title: 'Weekly Placement Analytics Digest',
    message,
    type: notificationService.NOTIFICATION_TYPES.PLATFORM_ANNOUNCEMENT,
    sendEmail: false,
    sendPush: false,
  });
};

const runAutoArchive = async () => {
  const enabled = await getAdminsWithPreference('autoArchive');
  if (enabled.length === 0) return;
  await pool.query(
    `UPDATE recruitment_drives
     SET status = 'archived', updated_at = NOW()
     WHERE status IN ('completed', 'closed')
       AND updated_at < NOW() - INTERVAL '30 days'`
  );
};

let lastDigestWeek = null;
let lastAutoArchiveDay = null;

export const startScheduledNotificationDispatcher = () => {
  const run = async () => {
    try {
      await processDueScheduledNotifications();
    } catch (err) {
      console.error('[admin.notification] Scheduled dispatcher error:', err.message);
    }

    const now = new Date();
    const weekKey = `${now.getFullYear()}-W${Math.ceil(((now - new Date(now.getFullYear(), 0, 1)) / 86400000 + new Date(now.getFullYear(), 0, 1).getDay() + 1) / 7)}`;
    const dayKey = now.toISOString().slice(0, 10);

    if (now.getDay() === 1 && now.getHours() === 9 && lastDigestWeek !== weekKey) {
      lastDigestWeek = weekKey;
      runWeeklyDigest().catch((err) => console.error('[admin.notification] Weekly digest failed:', err.message));
    }
    if (lastAutoArchiveDay !== dayKey) {
      lastAutoArchiveDay = dayKey;
      runAutoArchive().catch((err) => console.error('[admin.notification] Auto-archive failed:', err.message));
    }
  };
  run();
  setInterval(run, 15 * 1000);
};

export const scheduleNotification = async ({ to, channel, subject, message, scheduledAt }) => {
  const group = to?.group || 'all';
  const specificUserId = to?.specificUserId || null;

  const { users } = await resolveScheduledTargetUsers(group, specificUserId);
  const recipientCount = users.length;

  const res = await pool.query(
    `INSERT INTO admin_notifications (recipient_group, specific_user_id, channels, subject, message, status, scheduled_at, recipient_count)
     VALUES ($1, $2, $3, $4, $5, 'scheduled', $6, $7) RETURNING id`,
    [group, specificUserId, channel, subject, message, scheduledAt, recipientCount]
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

export const getNotificationRecipients = async (id) => {
  const realId = String(id).replace('notif_', '');
  const res = await pool.query(
    `SELECT u.id, COALESCE(NULLIF(TRIM(u.full_name), ''), u.email) AS name, u.email, u.role,
            nd.channel, nd.delivery_status, nd.delivered_at
     FROM notification_deliveries nd
     JOIN users u ON u.id = nd.user_id
     WHERE nd.notification_id = $1
     ORDER BY u.full_name ASC NULLS LAST, u.id ASC`,
    [realId]
  );
  if (res.rows.length > 0) return res.rows;

  // Scheduled notifications have no deliveries yet — resolve targets live
  const n = await pool.query(
    `SELECT recipient_group, specific_user_id, status FROM admin_notifications WHERE id = $1`,
    [realId]
  );
  if (n.rows.length === 0) return [];
  const row = n.rows[0];
  const { users } = await resolveScheduledTargetUsers(row.recipient_group, row.specific_user_id);
  if (users.length === 0) return [];

  const ids = users.map((u) => u.id);
  const details = await pool.query(
    `SELECT id, COALESCE(NULLIF(TRIM(full_name), ''), email) AS name, email, role
     FROM users WHERE id = ANY($1::int[]) ORDER BY full_name ASC NULLS LAST, id ASC`,
    [ids]
  );
  return details.rows.map((u) => ({
    ...u,
    channel: null,
    delivery_status: row.status === 'scheduled' ? 'scheduled' : 'pending',
    delivered_at: null,
  }));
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
  const displayNameExpr = `COALESCE(NULLIF(TRIM(u.full_name), ''), NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), NULLIF(TRIM(m.name), ''), NULLIF(TRIM(col.name), ''), NULLIF(TRIM(comp.name), ''), u.email)`;
  const baseFrom = `
    FROM users u
    LEFT JOIN students s ON s.user_id = u.id
    LEFT JOIN mentors m ON m.user_id = u.id
    LEFT JOIN colleges col ON col.user_id = u.id
    LEFT JOIN companies comp ON comp.user_id = u.id
  `;

  if (normalizedRole && normalizedRole !== 'all') {
    if (normalizedRole === 'student') {
      const res = await pool.query(
        `SELECT id, name, email, role FROM (
           SELECT u.id, ${displayNameExpr} AS name, u.email, u.role, COALESCE(s.created_at, u.created_at) AS sort_ts
           ${baseFrom}
           WHERE u.role = 'student' AND (${displayNameExpr} ILIKE $1 OR u.email ILIKE $1)
           UNION ALL
           SELECT -s.id AS id, COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), s.email) AS name, s.email, 'student' AS role, s.created_at AS sort_ts
           FROM students s
           WHERE s.user_id IS NULL
             AND (COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), s.email) ILIKE $1 OR s.email ILIKE $1)
         ) combined
         ORDER BY sort_ts DESC NULLS LAST, ABS(id) DESC
         LIMIT 50`,
        [pattern]
      );
      return res.rows;
    }

    const res = await pool.query(
      `SELECT u.id, ${displayNameExpr} AS name, u.email, u.role
       ${baseFrom}
       WHERE u.role = $1 AND (${displayNameExpr} ILIKE $2 OR u.email ILIKE $2)
       ORDER BY u.id DESC
       LIMIT 50`,
      [normalizedRole, pattern]
    );
    return res.rows;
  }

  const res = await pool.query(
    `SELECT id, name, email, role FROM (
       SELECT u.id, ${displayNameExpr} AS name, u.email, u.role, COALESCE(s.created_at, u.created_at) AS sort_ts
       ${baseFrom}
       WHERE ${displayNameExpr} ILIKE $1 OR u.email ILIKE $1
       UNION ALL
       SELECT -s.id AS id, COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), s.email) AS name, s.email, 'student' AS role, s.created_at AS sort_ts
       FROM students s
       WHERE s.user_id IS NULL
         AND (COALESCE(NULLIF(TRIM(s.full_name), ''), NULLIF(TRIM(s.name), ''), s.email) ILIKE $1 OR s.email ILIKE $1)
     ) combined
     ORDER BY sort_ts DESC NULLS LAST, ABS(id) DESC
     LIMIT 50`,
    [pattern]
  );
  return res.rows;
};
