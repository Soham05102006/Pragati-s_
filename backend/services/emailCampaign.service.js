import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import {
  getConnectionStatus,
  recordEmailAudit,
} from './gmailOAuth.service.js';
import {
  htmlToPlainText,
  sanitizeEmailHtml,
  sendViaGmailApi,
} from './gmailSend.service.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BATCH_SIZE = 5;
const BATCH_DELAY_MS = 120;

function createHttpError(status, message, extra = {}) {
  const err = new Error(message);
  err.status = status;
  Object.assign(err, extra);
  return err;
}

function interpolateTemplate(str, vars) {
  if (!str) return '';
  return String(str).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(vars, key) && vars[key] !== undefined && vars[key] !== null) {
      return String(vars[key]);
    }
    return match;
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function resolveEmailActor(reqUser) {
  if (!reqUser) {
    throw createHttpError(401, 'Authentication required');
  }
  const userId = Number(reqUser.id || reqUser.userId);
  const role = String(reqUser.role || '').toLowerCase();

  if (!userId || !['admin', 'company'].includes(role)) {
    throw createHttpError(403, 'Only Admin and Company users can access Email Management');
  }

  let companyId = reqUser.companyId ? Number(reqUser.companyId) : null;
  let companyName = null;

  if (role === 'company') {
    const res = companyId
      ? await pool.query('SELECT id, name FROM companies WHERE id = $1 LIMIT 1', [companyId])
      : await pool.query('SELECT id, name FROM companies WHERE user_id = $1 LIMIT 1', [userId]);

    if (!res.rows[0]) {
      throw createHttpError(403, 'No company profile is linked to this account');
    }
    companyId = Number(res.rows[0].id);
    companyName = res.rows[0].name || null;
  }

  return {
    userId,
    role,
    email: reqUser.email || null,
    name: reqUser.name || (role === 'company' ? companyName || 'Hiring Team' : 'UpToSkills Admin'),
    companyId,
    companyName,
  };
}

export async function listScopedRecipients(actor, filters = {}) {
  const search = String(filters.search || '').trim();
  const limit = Math.min(Math.max(parseInt(filters.limit, 10) || 100, 1), 500);

  if (actor.role === 'company') {
    if (filters.companyId && Number(filters.companyId) !== actor.companyId) {
      throw createHttpError(403, 'Cross-company recipient access is forbidden');
    }

    const jobId = filters.jobId ? Number(filters.jobId) : null;
    if (jobId) {
      const jobCheck = await pool.query(
        'SELECT id, company_id FROM recruitment_drives WHERE id = $1 LIMIT 1',
        [jobId]
      );
      if (!jobCheck.rows[0]) {
        throw createHttpError(404, 'Selected job/drive not found');
      }
      if (Number(jobCheck.rows[0].company_id) !== actor.companyId) {
        throw createHttpError(403, 'You do not have access to candidates for this job/drive');
      }
    }

    const params = [actor.companyId];
    const where = ['sdp.company_id = $1', "s.email IS NOT NULL AND TRIM(s.email) <> ''"];

    if (jobId) {
      params.push(jobId);
      where.push(`sdp.drive_id = $${params.length}`);
    }
    if (filters.stage) {
      params.push(String(filters.stage).trim());
      where.push(`LOWER(sdp.stage) = LOWER($${params.length})`);
    }
    if (search) {
      params.push(`%${search}%`);
      where.push(
        `(s.name ILIKE $${params.length} OR s.email ILIKE $${params.length} OR COALESCE(rd.job_title, rd.title, '') ILIKE $${params.length})`
      );
    }

    params.push(limit);
    const candidatesRes = await pool.query(
      `SELECT DISTINCT ON (LOWER(s.email))
         s.id AS recipient_id,
         s.user_id,
         s.name,
         s.email,
         'student' AS category,
         sdp.stage,
         sdp.drive_id AS job_id,
         COALESCE(rd.job_title, rd.title) AS job_title,
         c.name AS college_name
       FROM student_drive_progress sdp
       JOIN students s ON s.id = sdp.student_id
       LEFT JOIN colleges c ON c.id = s.college_id
       JOIN recruitment_drives rd ON rd.id = sdp.drive_id
       WHERE ${where.join(' AND ')}
       ORDER BY LOWER(s.email), sdp.updated_at DESC
       LIMIT $${params.length}`,
      params
    );

    const jobsRes = await pool.query(
      `SELECT id, COALESCE(job_title, title) AS title, status
       FROM recruitment_drives
       WHERE company_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [actor.companyId]
    );

    return {
      recipients: candidatesRes.rows,
      jobs: jobsRes.rows,
      categories: ['candidates'],
    };
  }

  // Admin role: can query students, mentors, colleges, companies
  const category = String(filters.category || 'all').toLowerCase();
  const categoriesToQuery =
    category === 'all'
      ? ['students', 'mentors', 'colleges', 'companies']
      : [category];

  const results = [];
  const seenEmails = new Set();

  const pushUnique = (rows) => {
    for (const row of rows) {
      const normalized = String(row.email || '').trim().toLowerCase();
      if (!EMAIL_REGEX.test(normalized) || seenEmails.has(normalized)) continue;
      seenEmails.add(normalized);
      results.push({ ...row, email: normalized });
    }
  };

  const searchClause = (cols, params) => {
    if (!search) return '';
    params.push(`%${search}%`);
    const idx = params.length;
    return `AND (${cols.map((c) => `${c} ILIKE $${idx}`).join(' OR ')})`;
  };

  if (categoriesToQuery.includes('students')) {
    const params = [];
    const clause = searchClause(['s.name', 's.email'], params);
    params.push(limit);
    const r = await pool.query(
      `SELECT s.id AS recipient_id, s.user_id, s.name, s.email, 'student' AS category, c.name AS subtitle
       FROM students s
       LEFT JOIN colleges c ON c.id = s.college_id
       WHERE s.email IS NOT NULL AND TRIM(s.email) <> '' ${clause}
       ORDER BY s.id DESC
       LIMIT $${params.length}`,
      params
    );
    pushUnique(r.rows);
  }

  if (categoriesToQuery.includes('mentors')) {
    const params = [];
    const clause = searchClause(['m.name', 'm.email'], params);
    params.push(limit);
    const r = await pool.query(
      `SELECT m.id AS recipient_id, m.user_id, m.name, m.email, 'mentor' AS category, m.expertise AS subtitle
       FROM mentors m
       WHERE m.email IS NOT NULL AND TRIM(m.email) <> '' ${clause}
       ORDER BY m.id DESC
       LIMIT $${params.length}`,
      params
    );
    pushUnique(r.rows);
  }

  if (categoriesToQuery.includes('colleges')) {
    const params = [];
    const clause = searchClause(['c.name', 'c.email'], params);
    params.push(limit);
    const r = await pool.query(
      `SELECT c.id AS recipient_id, c.user_id, c.name, c.email, 'college' AS category, c.profile_code AS subtitle
       FROM colleges c
       WHERE c.email IS NOT NULL AND TRIM(c.email) <> '' ${clause}
       ORDER BY c.id DESC
       LIMIT $${params.length}`,
      params
    );
    pushUnique(r.rows);
  }

  if (categoriesToQuery.includes('companies')) {
    const params = [];
    const clause = searchClause(['co.name', 'co.email'], params);
    params.push(limit);
    const r = await pool.query(
      `SELECT co.id AS recipient_id, co.user_id, co.name, co.email, 'company' AS category, co.industry AS subtitle
       FROM companies co
       WHERE co.email IS NOT NULL AND TRIM(co.email) <> '' ${clause}
       ORDER BY co.id DESC
       LIMIT $${params.length}`,
      params
    );
    pushUnique(r.rows);
  }

  return {
    recipients: results.slice(0, limit),
    jobs: [],
    categories: ['all', 'students', 'mentors', 'colleges', 'companies'],
  };
}

function normalizeAndDedupeRecipients(rawRecipients = []) {
  const deduped = [];
  const seen = new Set();
  let skippedInvalid = 0;
  let skippedDuplicate = 0;

  for (const item of rawRecipients) {
    const rawEmail = typeof item === 'string' ? item : item?.email;
    const email = String(rawEmail || '').trim().toLowerCase();
    if (!EMAIL_REGEX.test(email)) {
      skippedInvalid++;
      continue;
    }
    if (seen.has(email)) {
      skippedDuplicate++;
      continue;
    }
    seen.add(email);
    deduped.push({
      email,
      name: typeof item === 'object' && item?.name ? String(item.name).trim() : '',
      userId: typeof item === 'object' && item?.userId ? Number(item.userId) : null,
      jobId: typeof item === 'object' && item?.jobId ? Number(item.jobId) : null,
      jobTitle: typeof item === 'object' && item?.jobTitle ? String(item.jobTitle) : '',
    });
  }

  return { deduped, skippedInvalid, skippedDuplicate };
}

async function assertCompanyOwnsRecipients(actor, recipients, jobId) {
  if (jobId) {
    const jobRes = await pool.query(
      'SELECT id, company_id FROM recruitment_drives WHERE id = $1 LIMIT 1',
      [jobId]
    );
    if (!jobRes.rows[0]) {
      throw createHttpError(404, 'Selected job/drive not found');
    }
    if (Number(jobRes.rows[0].company_id) !== actor.companyId) {
      throw createHttpError(403, 'Unauthorized job/drive access');
    }
  }

  const emails = recipients.map((r) => r.email);
  if (!emails.length) return;

  const allowedRes = await pool.query(
    `SELECT DISTINCT LOWER(s.email) AS email
     FROM student_drive_progress sdp
     JOIN students s ON s.id = sdp.student_id
     WHERE sdp.company_id = $1
       AND LOWER(s.email) = ANY($2::text[])`,
    [actor.companyId, emails]
  );

  const allowedSet = new Set(allowedRes.rows.map((r) => r.email));
  const unauthorized = emails.filter((e) => !allowedSet.has(e));
  if (unauthorized.length > 0) {
    throw createHttpError(
      403,
      `Forbidden: ${unauthorized.length} recipient(s) are not candidates associated with your company`
    );
  }
}

export async function sendEmailCampaign({
  actor,
  recipients,
  subject,
  bodyHtml,
  jobId = null,
  draftId = null,
}) {
  const cleanSubject = String(subject || '').trim();
  const cleanHtml = sanitizeEmailHtml(bodyHtml || '');

  if (!cleanSubject) {
    throw createHttpError(400, 'Email subject is required');
  }
  if (!cleanHtml || !htmlToPlainText(cleanHtml)) {
    throw createHttpError(400, 'Email body content is required');
  }
  if (!Array.isArray(recipients) || recipients.length === 0) {
    throw createHttpError(400, 'At least one valid recipient is required');
  }

  const { deduped, skippedInvalid, skippedDuplicate } = normalizeAndDedupeRecipients(recipients);
  if (deduped.length === 0) {
    throw createHttpError(400, 'No valid email addresses found in recipient list');
  }

  if (actor.role === 'company') {
    await assertCompanyOwnsRecipients(actor, deduped, jobId ? Number(jobId) : null);
  }

  const connStatus = await getConnectionStatus(actor);
  if (!connStatus.connected && !process.env.GMAIL_REFRESH_TOKEN) {
    throw createHttpError(400, 'Gmail account is not connected. Please connect your Gmail account first.');
  }

  const campaignId = crypto.randomUUID();
  const senderEmailFallback = connStatus.senderEmail || connStatus.gmailEmail || process.env.GMAIL_SENDER_EMAIL || actor.email || 'unknown@gmail.com';
  const results = [];
  let sentCount = 0;
  let failedCount = 0;
  let retryScheduledCount = 0;

  for (let i = 0; i < deduped.length; i += MAX_BATCH_SIZE) {
    const batch = deduped.slice(i, i + MAX_BATCH_SIZE);

    await Promise.all(
      batch.map(async (recipient) => {
        const vars = {
          recipient_name: recipient.name || recipient.email.split('@')[0],
          sender_name: actor.name,
          company_name: actor.companyName || 'UpToSkills Partner',
          job_title: recipient.jobTitle || 'Open Position',
        };
        const finalSubject = interpolateTemplate(cleanSubject, vars);
        const finalHtml = sanitizeEmailHtml(interpolateTemplate(cleanHtml, vars));
        const finalText = htmlToPlainText(finalHtml);

        const insertRes = await pool.query(
          `INSERT INTO email_logs (
             provider, sender_user_id, sender_role, sender_email,
             recipient_email, recipient_name, subject, body_html, body_text,
             module, event_type, status, attempts, user_id, company_id, job_id, campaign_id
           )
           VALUES (
             'gmail', $1, $2, $3,
             $4, $5, $6, $7, $8,
             $9, $10, 'processing', 1, $11, $12, $13, $14
           )
           RETURNING id`,
          [
            actor.userId,
            actor.role,
            senderEmailFallback,
            recipient.email,
            recipient.name || null,
            finalSubject,
            finalHtml,
            finalText,
            actor.role === 'company' ? 'company_email' : 'admin_email',
            deduped.length > 1 ? 'bulk_campaign' : 'single_email',
            recipient.userId,
            actor.companyId,
            jobId ? Number(jobId) : recipient.jobId,
            campaignId,
          ]
        );
        const logId = insertRes.rows[0].id;

        try {
          const sendRes = await sendViaGmailApi({
            actor,
            to: recipient.email,
            subject: finalSubject,
            html: finalHtml,
            text: finalText,
          });

          if (!sendRes.accepted) {
            const failure = new Error(sendRes.error || 'Gmail send failed');
            failure.retryable = Boolean(sendRes.retryable);
            throw failure;
          }

          await pool.query(
            `UPDATE email_logs
             SET status = 'accepted_by_gmail',
                 gmail_message_id = $1,
                 gmail_thread_id = $2,
                 sender_email = $3,
                 error_message = NULL,
                 updated_at = NOW()
             WHERE id = $4`,
            [sendRes.gmailMessageId, sendRes.gmailThreadId, sendRes.senderEmail, logId]
          );

          sentCount++;
          results.push({
            logId,
            email: recipient.email,
            status: 'accepted_by_gmail',
            gmailMessageId: sendRes.gmailMessageId,
          });
        } catch (err) {
          const retryable = Boolean(err.retryable);
          const nextStatus = retryable ? 'retry_scheduled' : 'failed';
          const nextRetryAt = retryable ? new Date(Date.now() + 5 * 60 * 1000) : null;

          await pool.query(
            `UPDATE email_logs
             SET status = $1,
                 error_message = $2,
                 next_retry_at = $3,
                 updated_at = NOW()
             WHERE id = $4`,
            [nextStatus, err.message || 'Gmail send failed', nextRetryAt, logId]
          );

          if (retryable) retryScheduledCount++;
          else failedCount++;

          results.push({
            logId,
            email: recipient.email,
            status: nextStatus,
            error: err.message,
          });
        }
      })
    );

    if (i + MAX_BATCH_SIZE < deduped.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }

  if (draftId) {
    await pool.query(
      'DELETE FROM email_drafts WHERE id = $1 AND user_id = $2',
      [Number(draftId), actor.userId]
    );
  }

  await recordEmailAudit({
    actorUserId: actor.userId,
    actorRole: actor.role,
    companyId: actor.companyId,
    action: deduped.length > 1 ? 'bulk_email_sent' : 'single_email_sent',
    details: {
      campaignId,
      totalRequested: recipients.length,
      processed: deduped.length,
      sentCount,
      failedCount,
      retryScheduledCount,
      skippedInvalid,
      skippedDuplicate,
    },
  });

  return {
    campaignId,
    totalRequested: recipients.length,
    processedCount: deduped.length,
    sentCount,
    failedCount,
    retryScheduledCount,
    skippedInvalid,
    skippedDuplicate,
    results,
  };
}

export async function listEmailHistory(actor, filters = {}) {
  const page = Math.max(parseInt(filters.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(filters.limit, 10) || 20, 1), 100);
  const offset = (page - 1) * limit;

  const where = ["provider = 'gmail'"];
  const params = [];

  if (actor.role === 'company') {
    if (filters.companyId && Number(filters.companyId) !== actor.companyId) {
      throw createHttpError(403, 'Cross-company email history access is forbidden');
    }
    params.push(actor.companyId);
    where.push(`company_id = $${params.length}`);
  } else if (filters.companyId) {
    params.push(Number(filters.companyId));
    where.push(`company_id = $${params.length}`);
  }

  if (filters.status && filters.status !== 'all') {
    params.push(String(filters.status).trim());
    where.push(`status = $${params.length}`);
  }

  if (filters.campaignId) {
    params.push(String(filters.campaignId).trim());
    where.push(`campaign_id = $${params.length}`);
  }

  if (filters.search) {
    params.push(`%${String(filters.search).trim()}%`);
    where.push(
      `(recipient_email ILIKE $${params.length} OR COALESCE(recipient_name, '') ILIKE $${params.length} OR subject ILIKE $${params.length})`
    );
  }

  const whereSql = where.join(' AND ');
  const countRes = await pool.query(
    `SELECT COUNT(*)::int AS total FROM email_logs WHERE ${whereSql}`,
    params
  );

  const listRes = await pool.query(
    `SELECT id, provider, sender_user_id, sender_role, sender_email,
            recipient_email, recipient_name, subject, status, error_message,
            attempts, gmail_message_id, gmail_thread_id, company_id, job_id,
            campaign_id, next_retry_at, created_at, updated_at
     FROM email_logs
     WHERE ${whereSql}
     ORDER BY created_at DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );

  const total = countRes.rows[0]?.total || 0;
  return {
    items: listRes.rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getEmailHistoryDetail(actor, logId) {
  const res = await pool.query(
    `SELECT * FROM email_logs WHERE id = $1 AND provider = 'gmail' LIMIT 1`,
    [Number(logId)]
  );
  const row = res.rows[0];
  if (!row) {
    throw createHttpError(404, 'Email log record not found');
  }
  if (actor.role === 'company' && Number(row.company_id) !== actor.companyId) {
    throw createHttpError(403, 'You do not have permission to view this email log');
  }
  return row;
}

export async function retryFailedEmail(actor, logId) {
  const existing = await getEmailHistoryDetail(actor, logId);
  if (!['failed', 'retry_scheduled'].includes(existing.status)) {
    throw createHttpError(400, `Cannot retry an email with status '${existing.status}'`);
  }

  const nextAttempts = Number(existing.attempts || 1) + 1;
  await pool.query(
    `UPDATE email_logs SET status = 'processing', attempts = $1, updated_at = NOW() WHERE id = $2`,
    [nextAttempts, existing.id]
  );

  try {
    const sendRes = await sendViaGmailApi({
      actor,
      to: existing.recipient_email,
      subject: existing.subject,
      html: existing.body_html || `<p>${existing.body_text || ''}</p>`,
      text: existing.body_text || '',
    });

    if (!sendRes.accepted) {
      const failure = new Error(sendRes.error || 'Retry failed');
      failure.retryable = Boolean(sendRes.retryable);
      throw failure;
    }

    const updated = await pool.query(
      `UPDATE email_logs
       SET status = 'accepted_by_gmail',
           gmail_message_id = $1,
           gmail_thread_id = $2,
           sender_email = $3,
           error_message = NULL,
           next_retry_at = NULL,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [sendRes.gmailMessageId, sendRes.gmailThreadId, sendRes.senderEmail, existing.id]
    );

    await recordEmailAudit({
      actorUserId: actor.userId,
      actorRole: actor.role,
      companyId: actor.companyId,
      action: 'email_retry_succeeded',
      details: { logId: existing.id, attempts: nextAttempts },
    });

    return updated.rows[0];
  } catch (err) {
    const retryable = Boolean(err.retryable);
    const nextStatus = retryable ? 'retry_scheduled' : 'failed';
    const nextRetryAt = retryable ? new Date(Date.now() + 5 * 60 * 1000) : null;

    const updated = await pool.query(
      `UPDATE email_logs
       SET status = $1,
           error_message = $2,
           next_retry_at = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [nextStatus, err.message || 'Retry failed', nextRetryAt, existing.id]
    );

    await recordEmailAudit({
      actorUserId: actor.userId,
      actorRole: actor.role,
      companyId: actor.companyId,
      action: 'email_retry_failed',
      details: { logId: existing.id, attempts: nextAttempts, error: err.message },
    });

    return updated.rows[0];
  }
}

export async function listDrafts(actor) {
  const res = await pool.query(
    `SELECT id, user_id, role, company_id, job_id, subject, body_html, recipients_json, tone, created_at, updated_at
     FROM email_drafts
     WHERE user_id = $1
     ORDER BY updated_at DESC
     LIMIT 50`,
    [actor.userId]
  );
  return res.rows;
}

export async function saveDraft(actor, { id = null, subject = '', bodyHtml = '', recipients = [], jobId = null, tone = null }) {
  const cleanHtml = sanitizeEmailHtml(bodyHtml || '');
  const recipientsJson = JSON.stringify(Array.isArray(recipients) ? recipients : []);

  if (id) {
    const res = await pool.query(
      `UPDATE email_drafts
       SET subject = $1,
           body_html = $2,
           recipients_json = $3::jsonb,
           job_id = $4,
           tone = $5,
           updated_at = NOW()
       WHERE id = $6 AND user_id = $7
       RETURNING *`,
      [String(subject || ''), cleanHtml, recipientsJson, jobId ? Number(jobId) : null, tone, Number(id), actor.userId]
    );
    if (!res.rows[0]) {
      throw createHttpError(404, 'Draft not found');
    }
    return res.rows[0];
  }

  const res = await pool.query(
    `INSERT INTO email_drafts (user_id, role, company_id, job_id, subject, body_html, recipients_json, tone)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
     RETURNING *`,
    [actor.userId, actor.role, actor.companyId, jobId ? Number(jobId) : null, String(subject || ''), cleanHtml, recipientsJson, tone]
  );
  return res.rows[0];
}

export async function deleteDraft(actor, draftId) {
  const res = await pool.query(
    'DELETE FROM email_drafts WHERE id = $1 AND user_id = $2 RETURNING id',
    [Number(draftId), actor.userId]
  );
  if (!res.rows[0]) {
    throw createHttpError(404, 'Draft not found');
  }
  return { deleted: true, id: Number(draftId) };
}
