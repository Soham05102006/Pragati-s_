import { getValidAccessToken } from './gmailOAuth.service.js';

const GMAIL_SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const TRANSIENT_HTTP_CODES = new Set([429, 500, 502, 503, 504]);

let customSendFetch = null;
export const setGmailSendFetch = (fn) => {
  customSendFetch = typeof fn === 'function' ? fn : null;
};
const doFetch = (...args) => (customSendFetch ? customSendFetch(...args) : fetch(...args));

export const sanitizeEmailHtml = (html) => {
  if (!html) return '';
  return String(html)
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?>[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/href\s*=\s*(['"])\s*javascript:[^'"]*\1/gi, 'href="#"');
};

export const htmlToPlainText = (html) =>
  String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const encodeSubjectHeader = (subject) =>
  `=?UTF-8?B?${Buffer.from(String(subject || '(No Subject)').trim(), 'utf8').toString('base64')}?=`;

export const buildRawMimeMessage = ({ from, to, subject, html, text }) => {
  const safeHtml = sanitizeEmailHtml(html);
  const safeText = text || htmlToPlainText(safeHtml);
  const boundary = `pragati_${Date.now()}_${Math.random().toString(16).slice(2)}`;

  const mime = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${encodeSubjectHeader(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(safeText, 'utf8').toString('base64'),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(safeHtml || `<p>${safeText}</p>`, 'utf8').toString('base64'),
    '',
    `--${boundary}--`,
  ].join('\r\n');

  return Buffer.from(mime, 'utf8').toString('base64url');
};

export const classifyGmailError = (statusCode, errorPayload = {}) => {
  const apiError = errorPayload?.error || {};
  const reason = apiError?.errors?.[0]?.reason || '';
  const message =
    apiError?.message || errorPayload?.message || `Gmail API request failed (${statusCode || 'network'})`;

  const isQuotaOrRate =
    statusCode === 429 ||
    ['rateLimitExceeded', 'userRateLimitExceeded', 'quotaExceeded'].includes(reason);
  const isTransient = isQuotaOrRate || TRANSIENT_HTTP_CODES.has(Number(statusCode));

  return {
    message: String(message).slice(0, 500),
    reason,
    retryable: isTransient,
    status: isTransient ? 'retry_scheduled' : 'failed',
  };
};

export const sendViaGmailApi = async ({ actor, to, subject, html, text }) => {
  const { accessToken, senderEmail } = await getValidAccessToken(actor);
  const raw = buildRawMimeMessage({
    from: senderEmail,
    to,
    subject,
    html,
    text,
  });

  let response;
  try {
    response = await doFetch(GMAIL_SEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    });
  } catch (networkErr) {
    return {
      accepted: false,
      status: 'retry_scheduled',
      retryable: true,
      senderEmail,
      error: `Network error reaching Gmail API: ${networkErr.message}`,
    };
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const classified = classifyGmailError(response.status, payload);
    return {
      accepted: false,
      status: classified.status,
      retryable: classified.retryable,
      senderEmail,
      error: classified.message,
    };
  }

  return {
    accepted: true,
    status: 'accepted_by_gmail',
    retryable: false,
    senderEmail,
    gmailMessageId: payload.id || null,
    gmailThreadId: payload.threadId || null,
  };
};

