import fs from 'fs';
import path from 'path';
import { pool } from '../config/db.js';
import {
  buildRequestNotificationUrl,
  REQUEST_PRIORITIES,
  REQUEST_STATUSES,
  ROLE_ALLOWED_TARGET_ROLES,
  ROLE_REQUEST_CATEGORIES,
} from '../constants/requestCategories.js';
import { REQUEST_UPLOAD_DIR } from '../middleware/requestAttachmentUpload.js';
import {
  assertAuthorizedRecipients,
  listAuthorizedRecipients,
  resolveActorIdentity,
} from './requestRelationship.service.js';

const USER_DISPLAY_NAME_SQL = (alias) => `COALESCE(
  NULLIF(BTRIM((SELECT col.name FROM colleges col WHERE col.user_id = ${alias}.id LIMIT 1)), ''),
  NULLIF(BTRIM((SELECT co.name FROM companies co WHERE co.user_id = ${alias}.id LIMIT 1)), ''),
  NULLIF(BTRIM((SELECT m.name FROM mentors m WHERE m.user_id = ${alias}.id LIMIT 1)), ''),
  NULLIF(BTRIM((SELECT COALESCE(NULLIF(BTRIM(s.full_name), ''), s.name) FROM students s WHERE s.user_id = ${alias}.id LIMIT 1)), ''),
  NULLIF(BTRIM(${alias}.full_name), ''),
  ${alias}.email
)`;

const formatRequestRow = (row, currentUserId, currentUserRole) => {
  const isSender = Number(row.sender_user_id) === currentUserId;
  const isRecipient = Boolean(row.is_recipient) || Number(row.receiver_user_id) === currentUserId;
  const myReadAt = row.my_read_at || null;
  const unreadAsRecipient = isRecipient && !myReadAt;
  const unreadAsSender =
    isSender &&
    row.last_message_by &&
    Number(row.last_message_by) !== currentUserId &&
    row.last_message_at &&
    (!row.sender_last_read_at || new Date(row.last_message_at) > new Date(row.sender_last_read_at));

  const seenByReceiver = Boolean(row.seen_at) || Number(row.read_recipient_count || 0) > 0;
  const deliveryState = seenByReceiver ? 'Seen' : 'Delivered';

  return {
    id: Number(row.id),
    requestCode: row.request_code || `REQ-${row.id}`,
    senderUserId: Number(row.sender_user_id),
    senderRole: row.sender_role,
    senderName: row.sender_name || 'User',
    senderEmail: row.sender_email || '',
    receiverUserId: row.receiver_user_id ? Number(row.receiver_user_id) : null,
    receiverRole: row.receiver_role,
    receiverName:
      row.is_group_notice && !row.receiver_user_id
        ? row.receiver_role === 'multiple'
          ? `Multiple Recipients (${Number(row.recipient_count || 0)})`
          : `All ${String(row.receiver_role || '').toUpperCase()} (${Number(row.recipient_count || 0)})`
        : row.receiver_name || 'Recipient',
    receiverEmail: row.receiver_email || '',
    isGroupNotice: Boolean(row.is_group_notice),
    title: row.title,
    category: row.category,
    subject: row.subject,
    description: row.description,
    priority: row.priority,
    status: row.status,
    hasAttachment: Boolean(row.attachment_path),
    attachmentName: row.attachment_name || null,
    attachmentMime: row.attachment_mime || null,
    attachmentSize: row.attachment_size ? Number(row.attachment_size) : null,
    attachmentUrl: row.attachment_path ? `/api/requests/${row.id}/attachment` : null,
    deliveredAt: row.delivered_at,
    seenAt: row.seen_at,
    respondedAt: row.responded_at,
    resolvedAt: row.resolved_at,
    closedAt: row.closed_at,
    lastMessageAt: row.last_message_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isSender,
    isRecipient,
    canUpdateStatus: isSender || isRecipient || currentUserRole === 'admin',
    canReply: row.status !== 'Closed' && (isSender || isRecipient || currentUserRole === 'admin'),
    isUnread: Boolean(unreadAsRecipient || unreadAsSender),
    myReadAt,
    deliveryState,
    recipientCount: Number(row.recipient_count || (row.receiver_user_id ? 1 : 0)),
    readRecipientCount: Number(row.read_recipient_count || 0),
    messageCount: Number(row.message_count || 0),
    viewCount: Number(row.view_count || 0),
  };
};

const cleanupUploadedFile = (file) => {
  if (!file?.filename) return;
  const fullPath = path.join(REQUEST_UPLOAD_DIR, file.filename);
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => { });
  }
};

export const getMetadataForActor = async (authUser, targetRole = null, { includeRecipients = true } = {}) => {
  const actor = await resolveActorIdentity(authUser);
  const recipientData = includeRecipients
    ? await listAuthorizedRecipients(actor, targetRole)
    : { recipients: [], groupedByRole: {} };
  return {
    actor: {
      userId: actor.userId,
      role: actor.role,
      fullName: actor.fullName,
      email: actor.email,
      collegeId: actor.collegeId,
      companyId: actor.companyId,
      mentorId: actor.mentorId,
      studentId: actor.studentId,
    },
    categories: ROLE_REQUEST_CATEGORIES[actor.role] || [],
    priorities: REQUEST_PRIORITIES,
    statuses: REQUEST_STATUSES,
    allowedTargetRoles: ROLE_ALLOWED_TARGET_ROLES[actor.role] || [],
    recipients: recipientData.recipients,
    groupedRecipients: recipientData.groupedByRole,
  };
};

export const createRequest = async (authUser, payload, file = null) => {
  let actor;
  let recipients;
  try {
    actor = await resolveActorIdentity(authUser);
    recipients = await assertAuthorizedRecipients(actor, payload);
  } catch (err) {
    cleanupUploadedFile(file);
    throw err;
  }

  const isGroupNotice =
    recipients.length > 1 ||
    (Boolean(payload.isGroupNotice) && ['admin', 'college'].includes(actor.role));
  const uniqueTargetRoles = [...new Set(recipients.map((r) => r.role))];
  const receiverRole = uniqueTargetRoles.length === 1 ? uniqueTargetRoles[0] : 'multiple';
  const receiverUserId = recipients.length === 1 ? recipients[0].userId : null;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const insertRes = await client.query(
      `INSERT INTO requests (
         sender_user_id, sender_role, receiver_user_id, receiver_role, is_group_notice,
         title, category, subject, description, priority, status,
         attachment_path, attachment_name, attachment_mime, attachment_size,
         college_id, company_id
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'Submitted',$11,$12,$13,$14,$15,$16)
       RETURNING id, created_at`,
      [
        actor.userId,
        actor.role,
        receiverUserId,
        receiverRole,
        isGroupNotice,
        payload.title.trim(),
        payload.category.trim(),
        payload.subject.trim(),
        payload.description.trim(),
        payload.priority || 'Medium',
        file ? file.filename : null,
        file ? String(file.originalname || file.filename).slice(0, 250) : null,
        file ? file.mimetype : null,
        file ? file.size : null,
        actor.collegeId || null,
        actor.companyId || null,
      ]
    );

    const requestId = Number(insertRes.rows[0].id);
    const year = new Date(insertRes.rows[0].created_at).getUTCFullYear();
    const requestCode = `REQ-${year}-${String(requestId).padStart(5, '0')}`;

    await client.query(`UPDATE requests SET request_code = $1 WHERE id = $2`, [requestCode, requestId]);

    for (const recipient of recipients) {
      await client.query(
        `INSERT INTO request_recipients (request_id, recipient_user_id, recipient_role)
         VALUES ($1, $2, $3)
         ON CONFLICT (request_id, recipient_user_id) DO NOTHING`,
        [requestId, recipient.userId, recipient.role]
      );

      await client.query(
        `INSERT INTO notifications (
           user_id, title, message, type, link_url, is_read, sender_id,
           recipient_name, recipient_email, related_request_id
         )
         VALUES ($1, $2, $3, $4, $5, FALSE, $6, $7, $8, $9)`,
        [
          recipient.userId,
          `New ${payload.priority || 'Medium'} Request: ${payload.subject.trim()}`,
          `${actor.fullName} (${actor.role}) sent you a request [${requestCode}]: ${payload.title.trim()}`,
          payload.priority === 'High' ? 'alert' : 'info',
          buildRequestNotificationUrl(recipient.role, requestId),
          actor.userId,
          recipient.name || recipient.email || null,
          recipient.email || null,
          requestId,
        ]
      );
    }

    await client.query('COMMIT');
    return await getRequestByIdInternal(actor, requestId, { markSeenOnOpen: false });
  } catch (err) {
    await client.query('ROLLBACK');
    cleanupUploadedFile(file);
    throw err;
  } finally {
    client.release();
  }
};

const buildScopeAndFilterClauses = (actor, query = {}) => {
  const params = [actor.userId];
  const conditions = [];

  const tab = String(query.tab || 'all').trim().toLowerCase();
  const isAdmin = actor.role === 'admin';

  if (isAdmin) {
    conditions.push(`$1::int IS NOT NULL`);
  } else {
    conditions.push(`(
      r.sender_user_id = $1
      OR r.receiver_user_id = $1
      OR EXISTS (SELECT 1 FROM request_recipients rr0 WHERE rr0.request_id = r.id AND rr0.recipient_user_id = $1)
    )`);
  }

  if (tab === 'received') {
    conditions.push(`(
      r.receiver_user_id = $1
      OR EXISTS (SELECT 1 FROM request_recipients rr1 WHERE rr1.request_id = r.id AND rr1.recipient_user_id = $1)
    )`);
  } else if (tab === 'sent') {
    conditions.push(`r.sender_user_id = $1`);
  } else if (tab === 'unread') {
    if (isAdmin && String(query.monitorAll || '').toLowerCase() === 'true') {
      conditions.push(`r.seen_at IS NULL`);
    } else {
      conditions.push(`(
        EXISTS (
          SELECT 1 FROM request_recipients rr2
          WHERE rr2.request_id = r.id AND rr2.recipient_user_id = $1 AND rr2.read_at IS NULL
        )
        OR (
          r.sender_user_id = $1
          AND r.last_message_by IS NOT NULL
          AND r.last_message_by <> $1
          AND r.last_message_at > r.sender_last_read_at
        )
      )`);
    }
  } else if (tab === 'resolved') {
    conditions.push(`r.status IN ('Resolved', 'Closed')`);
  }

  if (query.status && query.status !== 'all') {
    if (query.status === 'Pending') {
      conditions.push(`r.status NOT IN ('Resolved', 'Closed')`);
    } else if (REQUEST_STATUSES.includes(query.status)) {
      params.push(query.status);
      conditions.push(`r.status = $${params.length}`);
    }
  }

  if (query.priority && query.priority !== 'all' && REQUEST_PRIORITIES.includes(query.priority)) {
    params.push(query.priority);
    conditions.push(`r.priority = $${params.length}`);
  }

  if (query.category && query.category !== 'all') {
    params.push(String(query.category).trim());
    conditions.push(`r.category = $${params.length}`);
  }

  if (query.senderRole && query.senderRole !== 'all') {
    params.push(String(query.senderRole).trim().toLowerCase());
    conditions.push(`r.sender_role = $${params.length}`);
  }

  if (query.receiverRole && query.receiverRole !== 'all') {
    params.push(String(query.receiverRole).trim().toLowerCase());
    conditions.push(`r.receiver_role = $${params.length}`);
  }

  if (query.dateFrom) {
    params.push(query.dateFrom);
    conditions.push(`r.created_at >= $${params.length}::date`);
  }

  if (query.dateTo) {
    params.push(query.dateTo);
    conditions.push(`r.created_at < ($${params.length}::date + INTERVAL '1 day')`);
  }

  if (query.search && String(query.search).trim()) {
    params.push(`%${String(query.search).trim()}%`);
    const pIdx = `$${params.length}`;
    conditions.push(`(
      r.request_code ILIKE ${pIdx}
      OR r.title ILIKE ${pIdx}
      OR r.subject ILIKE ${pIdx}
      OR r.description ILIKE ${pIdx}
      OR r.category ILIKE ${pIdx}
      OR EXISTS (SELECT 1 FROM users su WHERE su.id = r.sender_user_id AND (su.full_name ILIKE ${pIdx} OR su.email ILIKE ${pIdx}))
      OR EXISTS (SELECT 1 FROM users ru WHERE ru.id = r.receiver_user_id AND (ru.full_name ILIKE ${pIdx} OR ru.email ILIKE ${pIdx}))
    )`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return { whereClause, params };
};

const ORDER_BY_MAP = {
  newest: 'r.created_at DESC, r.id DESC',
  oldest: 'r.created_at ASC, r.id ASC',
  updated: 'r.last_message_at DESC, r.id DESC',
  priority: "CASE r.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END ASC, r.created_at DESC",
  status: 'r.status ASC, r.created_at DESC',
};

const queryRequestStatsForActor = async (actor) => {
  const isAdmin = actor.role === 'admin';
  const visibilitySql = isAdmin
    ? 'TRUE'
    : `(r.sender_user_id = $1 OR r.receiver_user_id = $1 OR EXISTS (SELECT 1 FROM request_recipients rr WHERE rr.request_id = r.id AND rr.recipient_user_id = $1))`;

  const { rows } = await pool.query(
    `SELECT
       COUNT(*)::int AS total,
       COUNT(*) FILTER (WHERE r.status IN ('Submitted', 'Seen', 'In Progress', 'Responded'))::int AS pending,
       COUNT(*) FILTER (WHERE r.status = 'Submitted')::int AS submitted,
       COUNT(*) FILTER (WHERE r.status = 'Seen')::int AS seen,
       COUNT(*) FILTER (WHERE r.status = 'In Progress')::int AS "inProgress",
       COUNT(*) FILTER (WHERE r.status = 'Responded')::int AS responded,
       COUNT(*) FILTER (WHERE r.status IN ('Resolved', 'Closed'))::int AS resolved,
       COUNT(*) FILTER (WHERE r.status = 'Closed')::int AS closed,
       COUNT(*) FILTER (WHERE r.priority = 'High')::int AS "highPriority",
       COUNT(*) FILTER (WHERE r.sender_user_id = $1)::int AS "sentCount",
       COUNT(*) FILTER (WHERE r.receiver_user_id = $1 OR EXISTS (SELECT 1 FROM request_recipients rr WHERE rr.request_id = r.id AND rr.recipient_user_id = $1))::int AS "receivedCount",
       COUNT(*) FILTER (WHERE
         EXISTS (
           SELECT 1 FROM request_recipients rr WHERE rr.request_id = r.id AND rr.recipient_user_id = $1 AND rr.read_at IS NULL
         )
         OR (
           r.sender_user_id = $1
           AND r.last_message_by IS NOT NULL
           AND r.last_message_by <> $1
           AND r.last_message_at > r.sender_last_read_at
         )
       )::int AS unread,
       COUNT(*) FILTER (WHERE r.seen_at IS NULL)::int AS "platformUnread"
     FROM requests r
     WHERE ${visibilitySql}`,
    [actor.userId]
  );

  const stats = rows[0] || {};
  return {
    total: Number(stats.total || 0),
    pending: Number(stats.pending || 0),
    submitted: Number(stats.submitted || 0),
    seen: Number(stats.seen || 0),
    inProgress: Number(stats.inProgress || 0),
    responded: Number(stats.responded || 0),
    resolved: Number(stats.resolved || 0),
    closed: Number(stats.closed || 0),
    highPriority: Number(stats.highPriority || 0),
    sentCount: Number(stats.sentCount || 0),
    receivedCount: Number(stats.receivedCount || 0),
    unread: Number(stats.unread || 0),
    platformUnread: isAdmin ? Number(stats.platformUnread || 0) : Number(stats.unread || 0),
  };
};

export const listRequests = async (authUser, query = {}) => {
  const actor = await resolveActorIdentity(authUser);
  const { whereClause, params } = buildScopeAndFilterClauses(actor, query);

  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 12, 1), 100);
  const offset = (page - 1) * limit;
  const orderBy = ORDER_BY_MAP[String(query.sortBy || 'newest').toLowerCase()] || ORDER_BY_MAP.newest;
  const includeStats = String(query.includeStats || '').toLowerCase() === 'true';

  const listParams = [...params, limit, offset];
  const [countRes, rowsRes, stats] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS total FROM requests r ${whereClause}`, params),
    pool.query(
      `WITH paged AS (
         SELECT r.id, r.request_code, r.sender_user_id, r.sender_role, r.receiver_user_id, r.receiver_role,
                r.is_group_notice, r.title, r.category, r.subject, r.priority, r.status,
                r.attachment_path, r.attachment_name, r.attachment_mime, r.attachment_size,
                r.delivered_at, r.seen_at, r.responded_at, r.resolved_at, r.closed_at,
                r.sender_last_read_at, r.last_message_by, r.last_message_at, r.created_at, r.updated_at
         FROM requests r
         ${whereClause}
         ORDER BY ${orderBy}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}
       )
       SELECT p.*,
              ''::text AS description,
              COALESCE(
                NULLIF(BTRIM(scol.name), ''),
                NULLIF(BTRIM(sco.name), ''),
                NULLIF(BTRIM(sm.name), ''),
                NULLIF(BTRIM(COALESCE(NULLIF(BTRIM(sst.full_name), ''), sst.name)), ''),
                NULLIF(BTRIM(su.full_name), ''),
                su.email
              ) AS sender_name,
              su.email AS sender_email,
              COALESCE(
                NULLIF(BTRIM(rcol.name), ''),
                NULLIF(BTRIM(rco.name), ''),
                NULLIF(BTRIM(rm_u.name), ''),
                NULLIF(BTRIM(COALESCE(NULLIF(BTRIM(rst.full_name), ''), rst.name)), ''),
                NULLIF(BTRIM(ru.full_name), ''),
                ru.email
              ) AS receiver_name,
              ru.email AS receiver_email,
              (myrr.id IS NOT NULL) AS is_recipient,
              myrr.read_at AS my_read_at,
              COALESCE(rc_agg.recipient_count, 0)::int AS recipient_count,
              COALESCE(rc_agg.read_recipient_count, 0)::int AS read_recipient_count,
              COALESCE(rm_agg.message_count, 0)::int AS message_count,
              COALESCE(rv_agg.view_count, 0)::int AS view_count
       FROM paged p
       JOIN users su ON su.id = p.sender_user_id
       LEFT JOIN LATERAL (SELECT name FROM colleges WHERE user_id = su.id LIMIT 1) scol ON TRUE
       LEFT JOIN LATERAL (SELECT name FROM companies WHERE user_id = su.id LIMIT 1) sco ON TRUE
       LEFT JOIN LATERAL (SELECT name FROM mentors WHERE user_id = su.id LIMIT 1) sm ON TRUE
       LEFT JOIN students sst ON sst.user_id = su.id
       LEFT JOIN users ru ON ru.id = p.receiver_user_id
       LEFT JOIN LATERAL (SELECT name FROM colleges WHERE user_id = ru.id LIMIT 1) rcol ON ru.id IS NOT NULL
       LEFT JOIN LATERAL (SELECT name FROM companies WHERE user_id = ru.id LIMIT 1) rco ON ru.id IS NOT NULL
       LEFT JOIN LATERAL (SELECT name FROM mentors WHERE user_id = ru.id LIMIT 1) rm_u ON ru.id IS NOT NULL
       LEFT JOIN students rst ON rst.user_id = ru.id
       LEFT JOIN request_recipients myrr ON myrr.request_id = p.id AND myrr.recipient_user_id = $1
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS recipient_count,
                COUNT(*) FILTER (WHERE rr.read_at IS NOT NULL)::int AS read_recipient_count
         FROM request_recipients rr
         WHERE rr.request_id = p.id
       ) rc_agg ON TRUE
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS message_count
         FROM request_messages rm
         WHERE rm.request_id = p.id
       ) rm_agg ON TRUE
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS view_count
         FROM request_views rv
         WHERE rv.request_id = p.id
       ) rv_agg ON TRUE
       ORDER BY ${orderBy.replace(/\br\./g, 'p.')}`,
      listParams
    ),
    includeStats ? queryRequestStatsForActor(actor) : Promise.resolve(null),
  ]);

  const total = Number(countRes.rows[0]?.total || 0);
  return {
    requests: rowsRes.rows.map((row) => formatRequestRow(row, actor.userId, actor.role)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
    ...(stats ? { stats } : {}),
  };
};

export const getRequestStats = async (authUser) => {
  const actor = await resolveActorIdentity(authUser);
  return queryRequestStatsForActor(actor);
};

const getRequestRowWithAccess = async (actor, requestId) => {
  const numericId = Number(requestId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    const err = new Error('Invalid request ID');
    err.statusCode = 400;
    throw err;
  }

  const res = await pool.query(
    `SELECT r.*,
            ${USER_DISPLAY_NAME_SQL('su')} AS sender_name,
            su.email AS sender_email,
            ${USER_DISPLAY_NAME_SQL('ru')} AS receiver_name,
            ru.email AS receiver_email,
            (myrr.id IS NOT NULL) AS is_recipient,
            myrr.read_at AS my_read_at,
            (SELECT COUNT(*)::int FROM request_recipients rr WHERE rr.request_id = r.id) AS recipient_count,
            (SELECT COUNT(*)::int FROM request_recipients rr WHERE rr.request_id = r.id AND rr.read_at IS NOT NULL) AS read_recipient_count,
            (SELECT COUNT(*)::int FROM request_messages rm WHERE rm.request_id = r.id) AS message_count,
            (SELECT COUNT(*)::int FROM request_views rv WHERE rv.request_id = r.id) AS view_count
     FROM requests r
     JOIN users su ON su.id = r.sender_user_id
     LEFT JOIN users ru ON ru.id = r.receiver_user_id
     LEFT JOIN request_recipients myrr ON myrr.request_id = r.id AND myrr.recipient_user_id = $2
     WHERE r.id = $1
     LIMIT 1`,
    [numericId, actor.userId]
  );

  const row = res.rows[0];
  if (!row) {
    const err = new Error('Request not found');
    err.statusCode = 404;
    throw err;
  }

  const isSender = Number(row.sender_user_id) === actor.userId;
  const isRecipient = Boolean(row.is_recipient) || Number(row.receiver_user_id) === actor.userId;
  const isAdmin = actor.role === 'admin';

  if (!isSender && !isRecipient && !isAdmin) {
    const err = new Error('Access denied: you are not authorized to view this private request');
    err.statusCode = 403;
    throw err;
  }

  return { row, isSender, isRecipient, isAdmin };
};

const getRequestByIdInternal = async (actor, requestId, { markSeenOnOpen = true } = {}) => {
  const { row, isSender, isRecipient, isAdmin } = await getRequestRowWithAccess(actor, requestId);

  const isAuthorizedRecipientViewer =
    isRecipient || (isAdmin && row.receiver_role === 'admin' && !isSender);

  if (markSeenOnOpen) {
    // STRICT READ RECEIPT & UNIQUE VIEW TRACKING:
    // 1. Mark "Seen" ONLY when an intended recipient opens the request.
    // 2. Record unique recipient view in request_views for intended recipients
    //    (or an Admin opening a request directed to Admin), never for sender/monitoring-only opens.
    if (isRecipient) {
      await pool.query(
        `UPDATE request_recipients
         SET read_at = COALESCE(read_at, NOW())
         WHERE request_id = $1 AND recipient_user_id = $2`,
        [row.id, actor.userId]
      );
      await pool.query(
        `UPDATE requests
         SET seen_at = COALESCE(seen_at, NOW()),
             status = CASE WHEN status = 'Submitted' THEN 'Seen' ELSE status END,
             updated_at = NOW()
         WHERE id = $1`,
        [row.id]
      );
    } else if (isAdmin && row.receiver_role === 'admin' && !isSender) {
      await pool.query(
        `UPDATE requests
         SET seen_at = COALESCE(seen_at, NOW()),
             status = CASE WHEN status = 'Submitted' THEN 'Seen' ELSE status END,
             updated_at = NOW()
         WHERE id = $1`,
        [row.id]
      );
    }

    if (isAuthorizedRecipientViewer) {
      await pool.query(
        `INSERT INTO request_views (request_id, viewer_user_id, viewer_role, first_viewed_at, last_viewed_at)
         VALUES ($1, $2, $3, NOW(), NOW())
         ON CONFLICT (request_id, viewer_user_id)
         DO UPDATE SET last_viewed_at = NOW(), viewer_role = EXCLUDED.viewer_role`,
        [row.id, actor.userId, actor.role]
      );
    }

    if (isSender) {
      await pool.query(
        `UPDATE requests SET sender_last_read_at = NOW() WHERE id = $1`,
        [row.id]
      );
    }
  }

  const refreshed = markSeenOnOpen && (isAuthorizedRecipientViewer || isSender)
    ? (await getRequestRowWithAccess(actor, row.id)).row
    : row;

  const messagesRes = await pool.query(
    `SELECT rm.*, ${USER_DISPLAY_NAME_SQL('u')} AS sender_name, u.email AS sender_email
     FROM request_messages rm
     JOIN users u ON u.id = rm.sender_user_id
     WHERE rm.request_id = $1
     ORDER BY rm.created_at ASC, rm.id ASC`,
    [row.id]
  );

  let recipients = [];
  if (isSender || isAdmin) {
    const recRes = await pool.query(
      `SELECT rr.recipient_user_id AS "userId", rr.recipient_role AS role, rr.delivered_at AS "deliveredAt", rr.read_at AS "readAt",
              ${USER_DISPLAY_NAME_SQL('u')} AS name, u.email
       FROM request_recipients rr
       JOIN users u ON u.id = rr.recipient_user_id
       WHERE rr.request_id = $1
       ORDER BY rr.id ASC`,
      [row.id]
    );
    recipients = recRes.rows;
  } else if (isRecipient) {
    const recRes = await pool.query(
      `SELECT rr.recipient_user_id AS "userId", rr.recipient_role AS role, rr.delivered_at AS "deliveredAt", rr.read_at AS "readAt",
              ${USER_DISPLAY_NAME_SQL('u')} AS name, u.email
       FROM request_recipients rr
       JOIN users u ON u.id = rr.recipient_user_id
       WHERE rr.request_id = $1 AND rr.recipient_user_id = $2`,
      [row.id, actor.userId]
    );
    recipients = recRes.rows;
  }

  return {
    request: formatRequestRow(refreshed, actor.userId, actor.role),
    recipients,
    messages: messagesRes.rows.map((m) => ({
      id: Number(m.id),
      requestId: Number(m.request_id),
      senderUserId: Number(m.sender_user_id),
      senderRole: m.sender_role,
      senderName: m.sender_name || 'User',
      senderEmail: m.sender_email || '',
      message: m.message,
      hasAttachment: Boolean(m.attachment_path),
      attachmentName: m.attachment_name || null,
      attachmentUrl: m.attachment_path ? `/api/requests/${row.id}/messages/${m.id}/attachment` : null,
      createdAt: m.created_at,
      updatedAt: m.updated_at,
      isMine: Number(m.sender_user_id) === actor.userId,
    })),
  };
};

export const getRequestById = async (authUser, requestId) => {
  const actor = await resolveActorIdentity(authUser);
  return getRequestByIdInternal(actor, requestId, { markSeenOnOpen: true });
};

export const addRequestMessage = async (authUser, requestId, payload, file = null) => {
  let actor;
  try {
    actor = await resolveActorIdentity(authUser);
  } catch (err) {
    cleanupUploadedFile(file);
    throw err;
  }

  const { row, isSender, isRecipient } = await getRequestRowWithAccess(actor, requestId).catch((err) => {
    cleanupUploadedFile(file);
    throw err;
  });

  if (row.status === 'Closed') {
    cleanupUploadedFile(file);
    const err = new Error('This request is closed and cannot receive new replies');
    err.statusCode = 400;
    throw err;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO request_messages (
         request_id, sender_user_id, sender_role, message,
         attachment_path, attachment_name, attachment_mime, attachment_size
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        row.id,
        actor.userId,
        actor.role,
        payload.message.trim(),
        file ? file.filename : null,
        file ? String(file.originalname || file.filename).slice(0, 250) : null,
        file ? file.mimetype : null,
        file ? file.size : null,
      ]
    );

    if (isRecipient) {
      await client.query(
        `UPDATE request_recipients
         SET read_at = COALESCE(read_at, NOW())
         WHERE request_id = $1 AND recipient_user_id = $2`,
        [row.id, actor.userId]
      );
      await client.query(
        `UPDATE requests
         SET seen_at = COALESCE(seen_at, NOW()),
             responded_at = COALESCE(responded_at, NOW()),
             status = CASE WHEN status IN ('Submitted', 'Seen', 'In Progress', 'Resolved') THEN 'Responded' ELSE status END,
             last_message_by = $2,
             last_message_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [row.id, actor.userId]
      );
    } else if (isSender) {
      await client.query(
        `UPDATE requests
         SET sender_last_read_at = NOW(),
             last_message_by = $2,
             last_message_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [row.id, actor.userId]
      );
    } else {
      // Admin intervention reply on someone else's request
      await client.query(
        `UPDATE requests
         SET responded_at = COALESCE(responded_at, NOW()),
             status = CASE WHEN status IN ('Submitted', 'Seen', 'In Progress') THEN 'Responded' ELSE status END,
             last_message_by = $2,
             last_message_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [row.id, actor.userId]
      );
    }

    // Notify other participants
    const notifyTargets = [];
    if (Number(row.sender_user_id) !== actor.userId) {
      notifyTargets.push({ userId: Number(row.sender_user_id), role: row.sender_role });
    }
    const recRes = await client.query(
      `SELECT recipient_user_id AS "userId", recipient_role AS role
       FROM request_recipients WHERE request_id = $1 AND recipient_user_id <> $2`,
      [row.id, actor.userId]
    );
    for (const r of recRes.rows) {
      if (!notifyTargets.some((t) => t.userId === Number(r.userId))) {
        notifyTargets.push({ userId: Number(r.userId), role: r.role });
      }
    }

    for (const target of notifyTargets) {
      await client.query(
        `INSERT INTO notifications (user_id, title, message, type, link_url, is_read, sender_id, related_request_id)
         VALUES ($1, $2, $3, 'info', $4, FALSE, $5, $6)`,
        [
          target.userId,
          `New Reply on ${row.request_code || `Request #${row.id}`}`,
          `${actor.fullName} replied: ${payload.message.trim().slice(0, 140)}`,
          buildRequestNotificationUrl(target.role, row.id),
          actor.userId,
          row.id,
        ]
      );
    }

    await client.query('COMMIT');
    return await getRequestByIdInternal(actor, row.id, { markSeenOnOpen: false });
  } catch (err) {
    await client.query('ROLLBACK');
    cleanupUploadedFile(file);
    throw err;
  } finally {
    client.release();
  }
};

export const updateRequestStatus = async (authUser, requestId, newStatus) => {
  const actor = await resolveActorIdentity(authUser);
  const { row, isSender, isRecipient, isAdmin } = await getRequestRowWithAccess(actor, requestId);

  if (!REQUEST_STATUSES.includes(newStatus)) {
    const err = new Error('Invalid status value');
    err.statusCode = 400;
    throw err;
  }

  // Only receivers or admins can advance receiver-side tracking statuses like Seen / In Progress / Responded
  if (!isRecipient && !isAdmin && ['Seen', 'Responded'].includes(newStatus)) {
    const err = new Error(`Only the receiver or an admin can mark a request as '${newStatus}'`);
    err.statusCode = 403;
    throw err;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (isRecipient && ['Seen', 'In Progress', 'Responded', 'Resolved', 'Closed'].includes(newStatus)) {
      await client.query(
        `UPDATE request_recipients SET read_at = COALESCE(read_at, NOW())
         WHERE request_id = $1 AND recipient_user_id = $2`,
        [row.id, actor.userId]
      );
    }

    await client.query(
      `UPDATE requests
       SET status = $2::varchar,
           seen_at = CASE WHEN $3::boolean AND $2::varchar IN ('Seen', 'In Progress', 'Responded', 'Resolved', 'Closed') THEN COALESCE(seen_at, NOW()) ELSE seen_at END,
           responded_at = CASE WHEN $2::varchar = 'Responded' THEN COALESCE(responded_at, NOW()) ELSE responded_at END,
           resolved_at = CASE WHEN $2::varchar IN ('Resolved', 'Closed') THEN COALESCE(resolved_at, NOW()) ELSE resolved_at END,
           closed_at = CASE WHEN $2::varchar = 'Closed' THEN COALESCE(closed_at, NOW()) ELSE closed_at END,
           updated_at = NOW()
       WHERE id = $1`,
      [row.id, newStatus, Boolean(isRecipient)]
    );

    const notifyTargets = [];
    if (row.status !== newStatus) {
      if (Number(row.sender_user_id) !== actor.userId) {
        notifyTargets.push({ userId: Number(row.sender_user_id), role: row.sender_role });
      }
      const recRes = await client.query(
        `SELECT recipient_user_id AS "userId", recipient_role AS role
         FROM request_recipients WHERE request_id = $1 AND recipient_user_id <> $2`,
        [row.id, actor.userId]
      );
      for (const r of recRes.rows) {
        if (!notifyTargets.some((t) => t.userId === Number(r.userId))) {
          notifyTargets.push({ userId: Number(r.userId), role: r.role });
        }
      }
    }

    for (const target of notifyTargets) {
      await client.query(
        `INSERT INTO notifications (user_id, title, message, type, link_url, is_read, sender_id, related_request_id)
         VALUES ($1, $2, $3, $4, $5, FALSE, $6, $7)`,
        [
          target.userId,
          `Request ${row.request_code || `#${row.id}`} Updated: ${newStatus}`,
          `${actor.fullName} updated status of "${row.title}" to ${newStatus}.`,
          newStatus === 'Resolved' ? 'success' : 'info',
          buildRequestNotificationUrl(target.role, row.id),
          actor.userId,
          row.id,
        ]
      );
    }

    await client.query('COMMIT');
    return await getRequestByIdInternal(actor, row.id, { markSeenOnOpen: false });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export const getAttachmentForDownload = async (authUser, requestId, messageId = null) => {
  const actor = await resolveActorIdentity(authUser);
  const { row } = await getRequestRowWithAccess(actor, requestId);

  let storedName = row.attachment_path;
  let originalName = row.attachment_name;
  let mimeType = row.attachment_mime;

  if (messageId) {
    const msgRes = await pool.query(
      `SELECT attachment_path, attachment_name, attachment_mime
       FROM request_messages
       WHERE id = $1 AND request_id = $2
       LIMIT 1`,
      [Number(messageId), row.id]
    );
    if (!msgRes.rows[0] || !msgRes.rows[0].attachment_path) {
      const err = new Error('Attachment not found');
      err.statusCode = 404;
      throw err;
    }
    storedName = msgRes.rows[0].attachment_path;
    originalName = msgRes.rows[0].attachment_name;
    mimeType = msgRes.rows[0].attachment_mime;
  }

  if (!storedName) {
    const err = new Error('Attachment not found');
    err.statusCode = 404;
    throw err;
  }

  const safeBasename = path.basename(storedName);
  const fullPath = path.join(REQUEST_UPLOAD_DIR, safeBasename);
  if (!fs.existsSync(fullPath)) {
    const err = new Error('Attachment file missing on server');
    err.statusCode = 404;
    throw err;
  }

  return {
    fullPath,
    originalName: originalName || safeBasename,
    mimeType: mimeType || 'application/octet-stream',
  };
};

