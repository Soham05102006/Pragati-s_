// backend/services/admin.dispute.service.js

import { pool } from '../config/db.js';
import { notifyAdminsWithPreference } from './admin.preferences.service.js';

const buildTimeline = (dispute, notes = []) => {
  const events = [];

  events.push({
    title: 'Dispute Raised',
    description: `Dispute filed by ${dispute.filed_by_name || 'User'} (${dispute.filed_by_role || 'user'}).`,
    event: 'created',
    status: 'open',
    actor: dispute.filed_by_name || `User #${dispute.filed_by_id}`,
    date: dispute.created_at,
    timestamp: dispute.created_at,
  });

  if (dispute.review_started_at) {
    events.push({
      title: 'Review Started',
      description: `Admin ${dispute.reviewed_by_name || dispute.reviewed_by || ''} began reviewing this dispute.`,
      event: 'review_started',
      status: 'in_review',
      actor: dispute.reviewed_by_name || `Admin #${dispute.reviewed_by}`,
      date: dispute.review_started_at,
      timestamp: dispute.review_started_at,
    });
  }

  notes.forEach((n) => {
    events.push({
      title: 'Internal Note Added',
      description: n.note,
      event: 'note_added',
      actor: n.author_name || n.author || `Admin #${n.added_by}`,
      note: n.note,
      date: n.created_at,
      timestamp: n.created_at,
    });
  });

  if (dispute.escalated_at) {
    events.push({
      title: 'Dispute Escalated',
      description: `Dispute escalated to urgent priority by ${dispute.escalated_by_name || dispute.escalated_by || 'Admin'}.`,
      event: 'escalated',
      status: 'escalated',
      actor: dispute.escalated_by_name || `Admin #${dispute.escalated_by}`,
      date: dispute.escalated_at,
      timestamp: dispute.escalated_at,
    });
  }

  if (dispute.resolved_at) {
    events.push({
      title: 'Dispute Resolved',
      description: dispute.resolution || 'Resolution finalized by admin.',
      event: 'resolved',
      status: 'resolved',
      actor: dispute.resolved_by_name || `Admin #${dispute.resolved_by}`,
      resolution: dispute.resolution,
      date: dispute.resolved_at,
      timestamp: dispute.resolved_at,
    });
  }

  return events.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
};

const formatDisputeRecord = (row) => {
  if (!row) return null;
  return {
    ...row,
    filedBy: {
      id: row.filed_by_id,
      name: row.filed_by_name || `User #${row.filed_by_id}`,
      email: row.filed_by_email || '',
      role: row.filed_by_role || 'user',
    },
    against: {
      id: row.against_id,
      name: row.against_name || `User #${row.against_id}`,
      email: row.against_email || '',
      role: row.against_role || 'user',
    },
  };
};

const listDisputes = async ({ type, status, priority, search, page = 1, limit = 20 }) => {
  const sanitizedPage = Math.max(1, parseInt(page, 10) || 1);
  const sanitizedLimit = Math.min(Math.max(1, parseInt(limit, 10) || 20), 100);
  const offset = (sanitizedPage - 1) * sanitizedLimit;

  let whereClauses = ['1=1'];
  let values = [];

  if (type && type.trim()) {
    values.push(type.trim().toLowerCase());
    whereClauses.push(`LOWER(d.dispute_type) = $${values.length}`);
  }

  if (status && status.trim()) {
    const normalizedStatus = status.trim().toLowerCase().replace(/\s+/g, '_');
    values.push(normalizedStatus);
    whereClauses.push(`d.status = $${values.length}`);
  }

  if (priority && priority.trim()) {
    values.push(priority.trim().toLowerCase());
    whereClauses.push(`LOWER(d.priority) = $${values.length}`);
  }

  if (search && search.trim()) {
    values.push(`%${search.trim()}%`);
    const sIndex = values.length;
    whereClauses.push(`(
      d.description ILIKE $${sIndex} OR 
      u1.full_name ILIKE $${sIndex} OR 
      u2.full_name ILIKE $${sIndex} OR 
      COALESCE(d.resolution, '') ILIKE $${sIndex} OR 
      CAST(d.id AS TEXT) ILIKE $${sIndex}
    )`);
  }

  const whereSql = whereClauses.join(' AND ');

  const countQuery = `
    SELECT COUNT(*)::int AS total 
    FROM disputes d
    LEFT JOIN users u1 ON d.filed_by_id = u1.id
    LEFT JOIN users u2 ON d.against_id = u2.id
    WHERE ${whereSql}
  `;
  const countResult = await pool.query(countQuery, values);
  const total = countResult.rows[0]?.total || 0;

  const dataValues = [...values, sanitizedLimit, offset];
  const dataQuery = `
    SELECT 
      d.*,
      COALESCE(u1.full_name, 'Unknown User') AS filed_by_name,
      u1.email AS filed_by_email,
      COALESCE(u2.full_name, 'Unknown Party') AS against_name,
      u2.email AS against_email
    FROM disputes d
    LEFT JOIN users u1 ON d.filed_by_id = u1.id
    LEFT JOIN users u2 ON d.against_id = u2.id
    WHERE ${whereSql}
    ORDER BY d.created_at DESC
    LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}
  `;

  const result = await pool.query(dataQuery, dataValues);
  const formattedDisputes = result.rows.map(formatDisputeRecord);

  return {
    disputes: formattedDisputes,
    total,
    page: sanitizedPage,
    limit: sanitizedLimit,
  };
};

const getDisputeById = async (id, { includeNotes = true } = {}) => {
  const query = `
    SELECT 
      d.*,
      COALESCE(u1.full_name, 'Unknown User') AS filed_by_name,
      u1.email AS filed_by_email,
      COALESCE(u2.full_name, 'Unknown Party') AS against_name,
      u2.email AS against_email,
      u_rev.full_name AS reviewed_by_name,
      u_res.full_name AS resolved_by_name,
      u_esc.full_name AS escalated_by_name
    FROM disputes d
    LEFT JOIN users u1 ON d.filed_by_id = u1.id
    LEFT JOIN users u2 ON d.against_id = u2.id
    LEFT JOIN users u_rev ON d.reviewed_by = u_rev.id
    LEFT JOIN users u_res ON d.resolved_by = u_res.id
    LEFT JOIN users u_esc ON d.escalated_by = u_esc.id
    WHERE d.id = $1
  `;
  const disputeResult = await pool.query(query, [id]);
  if (disputeResult.rows.length === 0) return null;

  const rawDispute = disputeResult.rows[0];
  const dispute = formatDisputeRecord(rawDispute);

  const notesQuery = `
    SELECT 
      dn.*,
      COALESCE(u.full_name, 'Admin') AS author_name,
      u.email AS author_email,
      u.role AS author_role
    FROM dispute_notes dn
    LEFT JOIN users u ON dn.added_by = u.id
    WHERE dn.dispute_id = $1
    ORDER BY dn.created_at ASC
  `;
  const notesResult = await pool.query(notesQuery, [id]);
  const formattedNotes = notesResult.rows.map((n) => ({
    ...n,
    author: n.author_name || 'Admin',
    createdAt: n.created_at,
  }));

  const activeNotes = includeNotes ? formattedNotes : [];

  return {
    ...dispute,
    notes: activeNotes,
    adminNotes: activeNotes,
    timeline: buildTimeline(dispute, activeNotes),
  };
};

const markInReview = async (id, reviewerId) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query(
      `SELECT * FROM disputes WHERE id = $1 FOR UPDATE`,
      [id]
    );

    if (existing.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }

    const dispute = existing.rows[0];
    if (dispute.status !== 'open') {
      await client.query('ROLLBACK');
      return { invalidTransition: true, currentStatus: dispute.status };
    }

    const result = await client.query(
      `UPDATE disputes 
       SET status = 'in_review', reviewed_by = $1, review_started_at = NOW(), updated_at = NOW() 
       WHERE id = $2 
       RETURNING *`,
      [reviewerId, id]
    );

    await client.query(
      `INSERT INTO dispute_admin_audit_logs 
         (dispute_id, actor_id, action, previous_status, new_status, notes)
       VALUES ($1, $2, 'MARK_IN_REVIEW', 'open', 'in_review', 'Dispute marked in_review by admin')`,
      [id, reviewerId]
    );

    await client.query('COMMIT');
    return formatDisputeRecord(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const resolveDispute = async (id, resolution, resolverId) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query(
      `SELECT * FROM disputes WHERE id = $1 FOR UPDATE`,
      [id]
    );

    if (existing.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }

    const dispute = existing.rows[0];
    if (dispute.status !== 'in_review' && dispute.status !== 'escalated') {
      await client.query('ROLLBACK');
      return { invalidTransition: true, currentStatus: dispute.status };
    }

    const result = await client.query(
      `UPDATE disputes 
       SET status = 'resolved', resolution = $1, resolved_by = $2, resolved_at = NOW(), updated_at = NOW() 
       WHERE id = $3 
       RETURNING *`,
      [resolution, resolverId, id]
    );

    await client.query(
      `INSERT INTO dispute_admin_audit_logs 
         (dispute_id, actor_id, action, previous_status, new_status, notes)
       VALUES ($1, $2, 'RESOLVE', $3, 'resolved', $4)`,
      [id, resolverId, dispute.status, resolution]
    );

    await client.query('COMMIT');
    return formatDisputeRecord(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const escalateDispute = async (id, reason, escalatorId) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query(
      `SELECT * FROM disputes WHERE id = $1 FOR UPDATE`,
      [id]
    );

    if (existing.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }

    const dispute = existing.rows[0];
    if (dispute.status === 'resolved' || dispute.status === 'escalated') {
      await client.query('ROLLBACK');
      return { invalidTransition: true, currentStatus: dispute.status };
    }

    const result = await client.query(
      `UPDATE disputes 
       SET status = 'escalated', priority = 'urgent', escalated_by = $1, escalated_at = NOW(), updated_at = NOW() 
       WHERE id = $2 
       RETURNING *`,
      [escalatorId, id]
    );

    await client.query(
      `INSERT INTO dispute_notes (dispute_id, note, added_by) VALUES ($1, $2, $3)`,
      [id, `Escalated: ${reason}`, escalatorId]
    );

    await client.query(
      `INSERT INTO dispute_admin_audit_logs 
         (dispute_id, actor_id, action, previous_status, new_status, notes)
       VALUES ($1, $2, 'ESCALATE', $3, 'escalated', $4)`,
      [id, escalatorId, dispute.status, reason]
    );

    await client.query('COMMIT');
    notifyAdminsWithPreference('emailNotifications', {
      title: 'Dispute Escalated',
      message: `Dispute #${id} was escalated to urgent priority. Reason: ${reason}`,
    }).catch(() => {});
    return formatDisputeRecord(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const addInternalNote = async (id, note, adminId) => {
  const existing = await pool.query(`SELECT id FROM disputes WHERE id = $1`, [id]);
  if (existing.rows.length === 0) return null;

  const result = await pool.query(
    `INSERT INTO dispute_notes (dispute_id, note, added_by) VALUES ($1, $2, $3) RETURNING *`,
    [id, note, adminId]
  );

  await pool.query(
    `INSERT INTO dispute_admin_audit_logs 
       (dispute_id, actor_id, action, previous_status, new_status, notes)
     VALUES ($1, $2, 'ADD_NOTE', NULL, NULL, $3)`,
    [id, adminId, note]
  );

  return result.rows[0];
};

export {
  listDisputes,
  getDisputeById,
  markInReview,
  resolveDispute,
  escalateDispute,
  addInternalNote,
};

