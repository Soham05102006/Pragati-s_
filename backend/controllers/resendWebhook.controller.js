import crypto from 'node:crypto';
import { pool } from '../config/db.js';

const WEBHOOK_TOLERANCE_SECONDS = 300;

export const decodeWebhookSecret = (secret) => {
  const raw = String(secret || '').trim();
  if (!raw) return null;
  if (raw.startsWith('whsec_')) {
    return Buffer.from(raw.slice('whsec_'.length), 'base64');
  }
  return Buffer.from(raw, 'utf8');
};

export const verifyResendWebhookSignature = ({
  rawBody,
  headers = {},
  secret = process.env.RESEND_WEBHOOK_SECRET,
  nowSeconds = Math.floor(Date.now() / 1000),
}) => {
  const key = decodeWebhookSecret(secret);
  if (!key || key.length === 0) {
    return { valid: false, reason: 'RESEND_WEBHOOK_SECRET is not configured' };
  }

  const svixId = headers['svix-id'] || headers['Svix-Id'];
  const svixTimestamp = headers['svix-timestamp'] || headers['Svix-Timestamp'];
  const svixSignature = headers['svix-signature'] || headers['Svix-Signature'];

  if (!svixId || !svixTimestamp || !svixSignature) {
    return { valid: false, reason: 'Missing Svix signature headers' };
  }

  const tsNum = Number(svixTimestamp);
  if (!Number.isFinite(tsNum) || Math.abs(nowSeconds - tsNum) > WEBHOOK_TOLERANCE_SECONDS) {
    return { valid: false, reason: 'Webhook timestamp outside tolerance window' };
  }

  const bodyText = Buffer.isBuffer(rawBody)
    ? rawBody.toString('utf8')
    : typeof rawBody === 'string'
      ? rawBody
      : JSON.stringify(rawBody || {});

  const signedContent = `${svixId}.${svixTimestamp}.${bodyText}`;
  const expectedSig = crypto
    .createHmac('sha256', key)
    .update(signedContent)
    .digest('base64');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  const signatures = String(svixSignature)
    .split(/\s+/)
    .map((entry) => entry.trim())
    .filter(Boolean);

  for (const sigEntry of signatures) {
    const [version, signature] = sigEntry.split(',');
    if (version !== 'v1' || !signature) continue;
    const candidateBuf = Buffer.from(signature, 'utf8');
    if (
      candidateBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(candidateBuf, expectedBuf)
    ) {
      return { valid: true };
    }
  }

  return { valid: false, reason: 'Invalid webhook signature' };
};

const EVENT_STATUS_MAP = {
  'email.sent': 'sent',
  'email.delivered': 'delivered',
  'email.delivery_delayed': 'delivery_delayed',
  'email.bounced': 'bounced',
  'email.complained': 'complained',
  'email.failed': 'failed',
};

export const handleResendWebhook = async (req, res) => {
  try {
    const verification = verifyResendWebhookSignature({
      rawBody: req.body,
      headers: req.headers,
    });

    if (!verification.valid) {
      return res.status(401).json({
        success: false,
        message: verification.reason || 'Unauthorized webhook',
      });
    }

    const payload = Buffer.isBuffer(req.body)
      ? JSON.parse(req.body.toString('utf8') || '{}')
      : typeof req.body === 'string'
        ? JSON.parse(req.body || '{}')
        : req.body || {};

    const eventType = String(payload.type || '').trim();
    const mappedStatus = EVENT_STATUS_MAP[eventType];
    const emailId = payload.data?.email_id || payload.data?.id || null;

    if (mappedStatus && emailId) {
      const errorDetail =
        payload.data?.bounce?.message ||
        payload.data?.failed?.reason ||
        payload.data?.error?.message ||
        null;

      await pool.query(
        `UPDATE email_logs
         SET status = $1,
             error_message = COALESCE($2, error_message),
             delivered_at = CASE WHEN $1 = 'delivered' THEN NOW() ELSE delivered_at END,
             metadata = COALESCE(metadata, '{}'::jsonb) || $3::jsonb,
             updated_at = NOW()
         WHERE resend_email_id = $4`,
        [
          mappedStatus,
          errorDetail ? String(errorDetail).slice(0, 1000) : null,
          JSON.stringify({ lastWebhookEvent: eventType, webhookAt: new Date().toISOString() }),
          String(emailId),
        ]
      );
    }

    return res.status(200).json({ received: true, eventType: eventType || null });
  } catch (error) {
    console.error('[resendWebhook] Error handling webhook:', error.message);
    return res.status(400).json({ success: false, message: 'Invalid webhook payload' });
  }
};

