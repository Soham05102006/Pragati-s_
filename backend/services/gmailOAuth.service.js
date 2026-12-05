import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';
const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';
const OAUTH_SCOPES = `${GMAIL_SEND_SCOPE} https://www.googleapis.com/auth/userinfo.email`;

let customFetch = null;
export const setGmailOAuthFetch = (fn) => {
  customFetch = typeof fn === 'function' ? fn : null;
};
const doFetch = (...args) => (customFetch ? customFetch(...args) : fetch(...args));

const getEncryptionKey = () => {
  const secret =
    process.env.GMAIL_TOKEN_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'pragati_dev_fallback_secret_change_me';
  return crypto.createHash('sha256').update(String(secret)).digest();
};

export const encryptToken = (plainText) => {
  if (!plainText) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
};

export const decryptToken = (payload) => {
  if (!payload || !String(payload).includes(':')) return '';
  const [ivHex, tagHex, dataHex] = String(payload).split(':');
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
};

export const getGmailEnvConfig = () => {
  const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const apiBase = String(process.env.PUBLIC_API_URL || 'http://localhost:5000').trim().replace(/\/$/, '');
  const redirectUri =
    String(process.env.GOOGLE_REDIRECT_URI || '').trim() ||
    `${apiBase}/api/v1/email/gmail/callback`;
  const envSenderEmail = String(process.env.GMAIL_SENDER_EMAIL || '').trim();
  const envRefreshToken = String(process.env.GMAIL_REFRESH_TOKEN || '').trim();
  const frontendUrl = String(process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173')
    .trim()
    .replace(/\/$/, '');

  return {
    clientId,
    clientSecret,
    redirectUri,
    envSenderEmail,
    envRefreshToken,
    frontendUrl,
    oauthConfigured: Boolean(clientId && clientSecret),
    envTokenConfigured: Boolean(clientId && clientSecret && envRefreshToken && envSenderEmail),
  };
};

export const recordEmailAudit = async ({ actorUserId, actorRole, companyId = null, action, details = {} }) => {
  try {
    await pool.query(
      `INSERT INTO email_audit_logs (actor_user_id, actor_role, company_id, action, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [actorUserId || null, actorRole || 'system', companyId || null, action, JSON.stringify(details)]
    );
  } catch (err) {
    console.warn('[emailAudit] Failed to record audit:', err.message);
  }
};

const findActiveDbConnection = async (actor) => {
  if (!actor?.userId) return null;
  const res = await pool.query(
    `SELECT *
     FROM gmail_connections
     WHERE is_active = TRUE
       AND (
         user_id = $1
         OR ($2::int IS NOT NULL AND company_id = $2::int)
         OR ($3::text = 'admin' AND role = 'admin')
       )
     ORDER BY CASE WHEN user_id = $1 THEN 0 ELSE 1 END, updated_at DESC
     LIMIT 1`,
    [Number(actor.userId), actor.companyId ? Number(actor.companyId) : null, actor.role || '']
  );
  return res.rows[0] || null;
};

export const getConnectionStatus = async (actor) => {
  const cfg = getGmailEnvConfig();
  const dbConn = await findActiveDbConnection(actor);

  if (dbConn) {
    return {
      connected: true,
      source: 'oauth_db',
      oauthConfigured: cfg.oauthConfigured,
      senderEmail: dbConn.gmail_email,
      scope: dbConn.scope,
      connectedAt: dbConn.connected_at,
      lastError: dbConn.last_error || null,
      redirectUri: cfg.redirectUri,
    };
  }

  if (cfg.envTokenConfigured) {
    return {
      connected: true,
      source: 'environment',
      oauthConfigured: cfg.oauthConfigured,
      senderEmail: cfg.envSenderEmail,
      scope: GMAIL_SEND_SCOPE,
      connectedAt: null,
      lastError: null,
      redirectUri: cfg.redirectUri,
    };
  }

  return {
    connected: false,
    source: null,
    oauthConfigured: cfg.oauthConfigured,
    senderEmail: cfg.envSenderEmail || null,
    scope: GMAIL_SEND_SCOPE,
    connectedAt: null,
    lastError: null,
    redirectUri: cfg.redirectUri,
    missingEnv: [
      !cfg.clientId && 'GOOGLE_CLIENT_ID',
      !cfg.clientSecret && 'GOOGLE_CLIENT_SECRET',
    ].filter(Boolean),
  };
};

export const buildOAuthAuthUrl = (actor) => {
  const cfg = getGmailEnvConfig();
  if (!cfg.oauthConfigured) {
    const err = new Error(
      'Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.'
    );
    err.statusCode = 400;
    throw err;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    const err = new Error('JWT_SECRET is required to sign OAuth state');
    err.statusCode = 500;
    throw err;
  }

  const state = jwt.sign(
    {
      userId: Number(actor.userId),
      role: actor.role,
      companyId: actor.companyId ? Number(actor.companyId) : null,
      nonce: crypto.randomBytes(12).toString('hex'),
    },
    secret,
    { expiresIn: '15m' }
  );

  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: 'code',
    scope: OAUTH_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });

  return {
    authUrl: `${GOOGLE_AUTH_URL}?${params.toString()}`,
    redirectUri: cfg.redirectUri,
  };
};

export const handleOAuthCallback = async ({ code, state }) => {
  const cfg = getGmailEnvConfig();
  if (!code || !state) {
    const err = new Error('Missing OAuth authorization code or state');
    err.statusCode = 400;
    throw err;
  }

  let decoded;
  try {
    decoded = jwt.verify(state, process.env.JWT_SECRET);
  } catch {
    const err = new Error('Invalid or expired OAuth state parameter');
    err.statusCode = 400;
    throw err;
  }

  const tokenRes = await doFetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: String(code),
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: cfg.redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const tokenJson = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenJson.access_token) {
    const err = new Error(tokenJson.error_description || tokenJson.error || 'Failed to exchange OAuth code');
    err.statusCode = 401;
    throw err;
  }

  let gmailEmail = cfg.envSenderEmail || '';
  try {
    const profileRes = await doFetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const profileJson = await profileRes.json().catch(() => ({}));
    if (profileJson?.email) {
      gmailEmail = String(profileJson.email).trim().toLowerCase();
    }
  } catch {
    // Fallback to configured sender email or user record
  }

  if (!gmailEmail) {
    const userRes = await pool.query(`SELECT email FROM users WHERE id = $1 LIMIT 1`, [decoded.userId]);
    gmailEmail = userRes.rows[0]?.email || 'connected-gmail@gmail.com';
  }

  const refreshToStore = tokenJson.refresh_token || '';
  if (!refreshToStore) {
    const existing = await pool.query(
      `SELECT refresh_token_encrypted FROM gmail_connections WHERE user_id = $1 AND is_active = TRUE LIMIT 1`,
      [decoded.userId]
    );
    if (!existing.rows[0]?.refresh_token_encrypted) {
      const err = new Error(
        'Google did not return a refresh token. Revoke app access in your Google Account and reconnect with consent.'
      );
      err.statusCode = 400;
      throw err;
    }
  }

  const expiry = tokenJson.expires_in
    ? new Date(Date.now() + Number(tokenJson.expires_in) * 1000)
    : null;

  await pool.query(
    `UPDATE gmail_connections SET is_active = FALSE, updated_at = NOW() WHERE user_id = $1 AND is_active = TRUE`,
    [decoded.userId]
  );

  const encryptedRefresh = refreshToStore
    ? encryptToken(refreshToStore)
    : (
        await pool.query(
          `SELECT refresh_token_encrypted FROM gmail_connections WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`,
          [decoded.userId]
        )
      ).rows[0].refresh_token_encrypted;

  await pool.query(
    `INSERT INTO gmail_connections (
       user_id, role, company_id, gmail_email, access_token, refresh_token_encrypted,
       token_expiry, scope, is_active, last_error, connected_at, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, NULL, NOW(), NOW())`,
    [
      decoded.userId,
      decoded.role,
      decoded.companyId || null,
      gmailEmail,
      tokenJson.access_token,
      encryptedRefresh,
      expiry,
      tokenJson.scope || GMAIL_SEND_SCOPE,
    ]
  );

  await recordEmailAudit({
    actorUserId: decoded.userId,
    actorRole: decoded.role,
    companyId: decoded.companyId,
    action: 'GMAIL_CONNECTED',
    details: { gmailEmail },
  });

  return {
    role: decoded.role,
    gmailEmail,
    redirectTarget: `${cfg.frontendUrl}/${decoded.role === 'company' ? 'company' : 'admin'}/email?gmail=connected`,
  };
};

export const disconnectGmail = async (actor) => {
  await pool.query(
    `UPDATE gmail_connections
     SET is_active = FALSE, updated_at = NOW()
     WHERE is_active = TRUE
       AND (user_id = $1 OR ($2::int IS NOT NULL AND company_id = $2::int))`,
    [Number(actor.userId), actor.companyId ? Number(actor.companyId) : null]
  );
  await recordEmailAudit({
    actorUserId: actor.userId,
    actorRole: actor.role,
    companyId: actor.companyId,
    action: 'GMAIL_DISCONNECTED',
  });
  return { disconnected: true };
};

export const getValidAccessToken = async (actor) => {
  const cfg = getGmailEnvConfig();
  if (!cfg.oauthConfigured) {
    const err = new Error(
      'Gmail OAuth credentials (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) are not configured on the server.'
    );
    err.statusCode = 400;
    err.permanent = true;
    throw err;
  }

  const dbConn = await findActiveDbConnection(actor);
  let refreshToken = '';
  let senderEmail = '';
  let cachedAccess = null;
  let tokenExpiry = null;

  if (dbConn) {
    senderEmail = dbConn.gmail_email;
    cachedAccess = dbConn.access_token;
    tokenExpiry = dbConn.token_expiry ? new Date(dbConn.token_expiry) : null;
    refreshToken = decryptToken(dbConn.refresh_token_encrypted);
  } else if (cfg.envTokenConfigured) {
    senderEmail = cfg.envSenderEmail;
    refreshToken = cfg.envRefreshToken;
  } else {
    const err = new Error('No Gmail account connected. Please connect your Gmail account first.');
    err.statusCode = 400;
    err.permanent = true;
    throw err;
  }

  // Use cached access token if still valid for > 60 seconds
  if (cachedAccess && tokenExpiry && tokenExpiry.getTime() - Date.now() > 60_000) {
    return { accessToken: cachedAccess, senderEmail, connectionId: dbConn?.id || null };
  }

  const refreshRes = await doFetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const refreshJson = await refreshRes.json().catch(() => ({}));

  if (!refreshRes.ok || !refreshJson.access_token) {
    const errCode = refreshJson.error || 'token_refresh_failed';
    const msg =
      errCode === 'invalid_grant'
        ? 'Gmail refresh token was expired or revoked. Please reconnect your Gmail account.'
        : refreshJson.error_description || 'Failed to refresh Gmail access token.';

    if (dbConn?.id) {
      await pool.query(
        `UPDATE gmail_connections
         SET last_error = $1,
             is_active = CASE WHEN $2 = 'invalid_grant' THEN FALSE ELSE is_active END,
             updated_at = NOW()
         WHERE id = $3`,
        [msg, errCode, dbConn.id]
      );
    }

    const err = new Error(msg);
    err.statusCode = 401;
    err.permanent = errCode === 'invalid_grant' || errCode === 'invalid_client';
    throw err;
  }

  const newExpiry = refreshJson.expires_in
    ? new Date(Date.now() + Number(refreshJson.expires_in) * 1000)
    : new Date(Date.now() + 3500 * 1000);

  if (dbConn?.id) {
    await pool.query(
      `UPDATE gmail_connections
       SET access_token = $1, token_expiry = $2, last_error = NULL, updated_at = NOW()
       WHERE id = $3`,
      [refreshJson.access_token, newExpiry, dbConn.id]
    );
  }

  return {
    accessToken: refreshJson.access_token,
    senderEmail,
    connectionId: dbConn?.id || null,
  };
};

