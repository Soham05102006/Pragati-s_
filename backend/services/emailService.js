import { Resend } from 'resend';
import dotenv from 'dotenv';
import { pool } from '../config/db.js';
import { renderEmailLayout, formatMultilineHtml } from '../templates/baseLayout.js';

dotenv.config();

const DEFAULT_FROM = 'Pragati <onboarding@resend.dev>';
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
const TRANSIENT_STATUS_CODES = new Set([429, 500, 502, 503, 504]);
const TRANSIENT_NETWORK_CODES = new Set([
  'ETIMEDOUT',
  'ECONNRESET',
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT',
]);

let customClientFactory = null;
let cachedClient = null;
let cachedApiKey = null;

export const setResendClientFactory = (factory) => {
  customClientFactory = typeof factory === 'function' ? factory : null;
  cachedClient = null;
  cachedApiKey = null;
};

export const getResendConfig = () => {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(
    process.env.EMAIL_FROM || process.env.RESEND_FROM_EMAIL || DEFAULT_FROM
  ).trim() || DEFAULT_FROM;
  const frontendUrl = String(
    process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173'
  )
    .trim()
    .replace(/\/$/, '');
  const webhookSecret = String(process.env.RESEND_WEBHOOK_SECRET || '').trim();
  const isTestingSender = /onboarding@resend\.dev/i.test(from);

  return {
    apiKey,
    hasApiKey: Boolean(apiKey),
    from,
    frontendUrl,
    webhookSecret,
    hasWebhookSecret: Boolean(webhookSecret),
    isTestingSender,
  };
};

export const getResendClient = () => {
  if (customClientFactory) {
    return customClientFactory();
  }
  const { apiKey } = getResendConfig();
  if (!apiKey) return null;
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new Resend(apiKey);
    cachedApiKey = apiKey;
  }
  return cachedClient;
};

export const isValidEmail = (email) => {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 320) return false;
  if (/[\r\n,;<>]/.test(trimmed)) return false;
  return EMAIL_REGEX.test(trimmed);
};

export const normalizeRecipients = (to) => {
  const list = Array.isArray(to) ? to : [to];
  const valid = [];
  const invalid = [];
  const seen = new Set();

  for (const item of list) {
    const email = String(item || '').trim().toLowerCase();
    if (!email) continue;
    if (!isValidEmail(email)) {
      invalid.push(String(item || ''));
      continue;
    }
    if (!seen.has(email)) {
      seen.add(email);
      valid.push(email);
    }
  }

  return { valid, invalid };
};

export const sanitizeProviderError = (error) => {
  if (!error) return 'Unknown email provider error';
  const rawMessage =
    typeof error === 'string'
      ? error
      : error.message || error.name || 'Email provider request failed';
  return String(rawMessage)
    .replace(/re_[a-zA-Z0-9_-]{8,}/g, 're_***')
    .slice(0, 500);
};

export const isTransientEmailError = (error) => {
  if (!error) return false;
  const statusCode = Number(error.statusCode ?? error.status ?? 0);
  if (TRANSIENT_STATUS_CODES.has(statusCode)) return true;
  if (TRANSIENT_NETWORK_CODES.has(error.code)) return true;
  const name = String(error.name || '').toLowerCase();
  if (
    name === 'rate_limit_exceeded' ||
    name === 'application_error' ||
    name === 'internal_server_error'
  ) {
    return true;
  }
  const message = String(error.message || '').toLowerCase();
  if (message.includes('rate limit') || message.includes('too many requests')) {
    return true;
  }
  return false;
};

export const isTestingRestrictionError = (error) => {
  const msg = String(error?.message || error || '').toLowerCase();
  return (
    msg.includes('only send testing emails') ||
    msg.includes('verify a domain') ||
    msg.includes('testing emails to your own email address')
  );
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const checkDuplicateIdempotency = async (idempotencyKey, dbPool = pool) => {
  if (!idempotencyKey || !dbPool) return null;
  try {
    const res = await dbPool.query(
      `SELECT id, resend_email_id, status
       FROM email_logs
       WHERE idempotency_key = $1
         AND status IN ('accepted', 'sent', 'delivered')
         AND created_at >= NOW() - INTERVAL '24 hours'
       ORDER BY created_at DESC
       LIMIT 1`,
      [idempotencyKey]
    );
    return res.rows[0] || null;
  } catch {
    return null;
  }
};

const writeEmailLog = async (
  {
    resendEmailId = null,
    recipientEmail,
    senderEmail,
    subject,
    module = 'general',
    eventType = 'transactional',
    status = 'pending',
    errorMessage = null,
    attempts = 1,
    idempotencyKey = null,
    userId = null,
    metadata = {},
  },
  dbPool = pool
) => {
  if (!dbPool) return null;
  try {
    const safeMeta = { ...(metadata || {}) };
    delete safeMeta.token;
    delete safeMeta.resetUrl;
    delete safeMeta.verificationUrl;
    delete safeMeta.password;
    delete safeMeta.code;

    const res = await dbPool.query(
      `INSERT INTO email_logs (
         resend_email_id, recipient_email, sender_email, subject,
         module, event_type, status, error_message, attempts,
         idempotency_key, user_id, metadata
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
       RETURNING id`,
      [
        resendEmailId,
        String(recipientEmail || '').slice(0, 320),
        String(senderEmail || '').slice(0, 320),
        String(subject || '').slice(0, 500),
        String(module || 'general').slice(0, 100),
        String(eventType || 'transactional').slice(0, 100),
        String(status || 'pending').slice(0, 50),
        errorMessage ? String(errorMessage).slice(0, 1000) : null,
        attempts,
        idempotencyKey ? String(idempotencyKey).slice(0, 255) : null,
        Number.isInteger(Number(userId)) && Number(userId) > 0 ? Number(userId) : null,
        JSON.stringify(safeMeta),
      ]
    );
    return res.rows[0]?.id || null;
  } catch (err) {
    console.warn('[emailService] Could not persist email_logs record:', err.message);
    return null;
  }
};

/**
 * Send a transactional or notification email via Resend.
 * Never throws unhandled provider errors — always returns a structured result object.
 * Does NOT mark accepted requests as "delivered"; API acceptance sets status="accepted",
 * and delivery is confirmed asynchronously via Resend webhooks.
 */
export const sendEmail = async ({
  to,
  subject,
  html,
  text,
  replyTo,
  attachments,
  tags,
  module = 'general',
  eventType = 'transactional',
  idempotencyKey = null,
  userId = null,
  metadata = {},
  maxAttempts = 3,
  retryDelayMs = 250,
  dbPool = pool,
}) => {
  const config = getResendConfig();
  const { valid, invalid } = normalizeRecipients(to);
  const cleanSubject = String(subject || '').replace(/[\r\n]+/g, ' ').trim();

  if (invalid.length > 0 && valid.length === 0) {
    const reason = `Invalid recipient email address: ${invalid.join(', ')}`;
    await writeEmailLog(
      {
        recipientEmail: invalid.join(', '),
        senderEmail: config.from,
        subject: cleanSubject || '(no subject)',
        module,
        eventType,
        status: 'failed',
        errorMessage: reason,
        attempts: 0,
        idempotencyKey,
        userId,
        metadata,
      },
      dbPool
    );
    return {
      success: false,
      accepted: false,
      delivered: false,
      status: 'failed',
      error: reason,
      invalidRecipients: invalid,
    };
  }

  if (valid.length === 0) {
    const reason = 'Recipient email address is required';
    return {
      success: false,
      accepted: false,
      delivered: false,
      status: 'failed',
      error: reason,
    };
  }

  if (!cleanSubject) {
    return {
      success: false,
      accepted: false,
      delivered: false,
      status: 'failed',
      error: 'Email subject is required',
    };
  }

  if (!html && !text) {
    return {
      success: false,
      accepted: false,
      delivered: false,
      status: 'failed',
      error: 'Email html or text content is required',
    };
  }

  if (idempotencyKey) {
    const existing = await checkDuplicateIdempotency(idempotencyKey, dbPool);
    if (existing) {
      return {
        success: true,
        accepted: true,
        delivered: existing.status === 'delivered',
        duplicate: true,
        skipped: true,
        id: existing.resend_email_id,
        status: existing.status,
      };
    }
  }

  const client = getResendClient();
  if (!client) {
    const reason = 'RESEND_API_KEY is not configured';
    console.warn(`[emailService] Skipping email (${module}/${eventType}) to ${valid.join(', ')}: ${reason}`);
    await writeEmailLog(
      {
        recipientEmail: valid.join(', '),
        senderEmail: config.from,
        subject: cleanSubject,
        module,
        eventType,
        status: 'skipped',
        errorMessage: reason,
        attempts: 0,
        idempotencyKey,
        userId,
        metadata,
      },
      dbPool
    );
    return {
      success: false,
      accepted: false,
      delivered: false,
      skipped: true,
      status: 'skipped',
      error: reason,
    };
  }

  const payload = {
    from: config.from,
    to: valid.length === 1 ? valid[0] : valid,
    subject: cleanSubject,
  };
  if (html) payload.html = html;
  if (text) payload.text = text;
  if (replyTo && isValidEmail(replyTo)) payload.replyTo = replyTo.trim();
  if (Array.isArray(attachments) && attachments.length > 0) payload.attachments = attachments;
  if (Array.isArray(tags) && tags.length > 0) payload.tags = tags;

  const allowedAttempts = Math.max(1, Math.min(Number(maxAttempts) || 1, 5));
  let lastError = null;
  let attemptsUsed = 0;

  for (let attempt = 1; attempt <= allowedAttempts; attempt += 1) {
    attemptsUsed = attempt;
    try {
      const response = await client.emails.send(payload);
      if (response?.error) {
        lastError = response.error;
        if (attempt < allowedAttempts && isTransientEmailError(response.error)) {
          await sleep(retryDelayMs * 2 ** (attempt - 1));
          continue;
        }
        break;
      }

      const resendEmailId = response?.data?.id || null;
      await writeEmailLog(
        {
          resendEmailId,
          recipientEmail: valid.join(', '),
          senderEmail: config.from,
          subject: cleanSubject,
          module,
          eventType,
          status: 'accepted',
          attempts: attempt,
          idempotencyKey,
          userId,
          metadata: {
            ...metadata,
            testingSender: config.isTestingSender,
            invalidRecipientsIgnored: invalid,
          },
        },
        dbPool
      );

      console.log(
        `[emailService] Accepted by Resend (${module}/${eventType}) -> ${valid.join(', ')} | id: ${resendEmailId}`
      );

      return {
        success: true,
        accepted: true,
        delivered: false,
        id: resendEmailId,
        status: 'accepted',
        attempts: attempt,
        testingSender: config.isTestingSender,
        invalidRecipients: invalid,
      };
    } catch (err) {
      lastError = err;
      if (attempt < allowedAttempts && isTransientEmailError(err)) {
        await sleep(retryDelayMs * 2 ** (attempt - 1));
        continue;
      }
      break;
    }
  }

  const sanitizedError = sanitizeProviderError(lastError);
  const testingRestricted = isTestingRestrictionError(lastError);

  await writeEmailLog(
    {
      recipientEmail: valid.join(', '),
      senderEmail: config.from,
      subject: cleanSubject,
      module,
      eventType,
      status: 'failed',
      errorMessage: sanitizedError,
      attempts: attemptsUsed,
      idempotencyKey,
      userId,
      metadata: {
        ...metadata,
        testingSender: config.isTestingSender,
        testingRestricted,
      },
    },
    dbPool
  );

  console.error(
    `[emailService] Failed (${module}/${eventType}) -> ${valid.join(', ')} after ${attemptsUsed} attempt(s): ${sanitizedError}`
  );

  return {
    success: false,
    accepted: false,
    delivered: false,
    status: 'failed',
    error: sanitizedError,
    testingRestricted,
    attempts: attemptsUsed,
    invalidRecipients: invalid,
  };
};

export const sendTemplatedEmail = async ({
  to,
  template,
  replyTo,
  attachments,
  module,
  eventType,
  idempotencyKey,
  userId,
  metadata,
  maxAttempts,
  retryDelayMs,
  dbPool,
}) => {
  if (!template || !template.subject || !template.html) {
    return {
      success: false,
      accepted: false,
      delivered: false,
      status: 'failed',
      error: 'Invalid email template output',
    };
  }
  return sendEmail({
    to,
    subject: template.subject,
    html: template.html,
    text: template.text,
    replyTo,
    attachments,
    module,
    eventType,
    idempotencyKey,
    userId,
    metadata,
    maxAttempts,
    retryDelayMs,
    dbPool,
  });
};

export const sendNotificationEmail = async ({
  to,
  recipientName = 'Member',
  title,
  message,
  actionUrl = '',
  eyebrow = 'Pragati Notification',
  module = 'notifications',
  eventType = 'notification',
  userId = null,
  idempotencyKey = null,
}) => {
  const html = renderEmailLayout({
    title,
    preheader: title,
    eyebrow,
    heading: title,
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${recipientName ? String(recipientName).replace(/[<>&"']/g, '') : 'Member'}</strong>,</p>
      <div style="font-size:14px;line-height:1.65;color:#1e293b;">${formatMultilineHtml(message)}</div>
    `,
    ctaLabel: actionUrl ? 'View on Pragati' : '',
    ctaUrl: actionUrl,
  });
  return sendEmail({
    to,
    subject: `${title} — Pragati`,
    html,
    module,
    eventType,
    userId,
    idempotencyKey,
  });
};

export const sendBulkEmails = async (items = []) => {
  const results = [];
  let accepted = 0;
  let failed = 0;
  let skipped = 0;
  let duplicates = 0;

  for (const item of items) {
    const res = await sendEmail(item);
    results.push({ to: item.to, ...res });
    if (res.duplicate) duplicates += 1;
    else if (res.skipped) skipped += 1;
    else if (res.accepted) accepted += 1;
    else failed += 1;
  }

  return {
    total: items.length,
    accepted,
    failed,
    skipped,
    duplicates,
    results,
  };
};

export const getEmailLogs = async ({ page = 1, limit = 25, status = '', module = '', search = '' } = {}) => {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
  const offset = (safePage - 1) * safeLimit;

  const conditions = [];
  const params = [];

  if (status && status !== 'all') {
    params.push(String(status).trim().toLowerCase());
    conditions.push(`LOWER(status) = $${params.length}`);
  }
  if (module && module !== 'all') {
    params.push(String(module).trim().toLowerCase());
    conditions.push(`LOWER(module) = $${params.length}`);
  }
  if (search && String(search).trim()) {
    params.push(`%${String(search).trim()}%`);
    conditions.push(
      `(recipient_email ILIKE $${params.length} OR subject ILIKE $${params.length} OR COALESCE(resend_email_id, '') ILIKE $${params.length})`
    );
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rowsRes, countRes, summaryRes] = await Promise.all([
    pool.query(
      `SELECT id, resend_email_id AS "resendEmailId", recipient_email AS "recipientEmail",
              sender_email AS "senderEmail", subject, module, event_type AS "eventType",
              status, error_message AS "errorMessage", attempts, user_id AS "userId",
              delivered_at AS "deliveredAt", created_at AS "createdAt", updated_at AS "updatedAt"
       FROM email_logs
       ${whereSql}
       ORDER BY created_at DESC, id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, safeLimit, offset]
    ),
    pool.query(`SELECT COUNT(*)::int AS total FROM email_logs ${whereSql}`, params),
    pool.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status = 'accepted')::int AS accepted,
         COUNT(*) FILTER (WHERE status = 'delivered')::int AS delivered,
         COUNT(*) FILTER (WHERE status IN ('failed', 'bounced', 'complained'))::int AS failed,
         COUNT(*) FILTER (WHERE status = 'skipped')::int AS skipped
       FROM email_logs`
    ),
  ]);

  const total = Number(countRes.rows[0]?.total || 0);
  return {
    logs: rowsRes.rows,
    summary: summaryRes.rows[0] || { total: 0, accepted: 0, delivered: 0, failed: 0, skipped: 0 },
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
    config: {
      from: getResendConfig().from,
      isTestingSender: getResendConfig().isTestingSender,
      hasApiKey: getResendConfig().hasApiKey,
      hasWebhookSecret: getResendConfig().hasWebhookSecret,
    },
  };
};

export default {
  sendEmail,
  sendTemplatedEmail,
  sendNotificationEmail,
  sendBulkEmails,
  getEmailLogs,
  getResendConfig,
  getResendClient,
  setResendClientFactory,
  isValidEmail,
  normalizeRecipients,
  sanitizeProviderError,
  isTransientEmailError,
  isTestingRestrictionError,
};

