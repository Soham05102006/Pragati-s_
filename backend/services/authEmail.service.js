import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { pool } from '../config/db.js';
import { getResendConfig, sendTemplatedEmail, isValidEmail } from './emailService.js';
import { renderWelcomeEmail } from '../templates/welcomeEmail.js';
import { renderVerificationEmail } from '../templates/verificationEmail.js';
import {
  renderPasswordResetEmail,
  renderPasswordResetConfirmationEmail,
} from '../templates/passwordResetEmail.js';

const RESET_TOKEN_TTL_MINUTES = 60;
const VERIFY_TOKEN_TTL_HOURS = 24;

const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token || '')).digest('hex');

const createRawToken = () => crypto.randomBytes(32).toString('hex');

export const issueEmailVerificationToken = async (authUserId) => {
  const rawToken = createRawToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + VERIFY_TOKEN_TTL_HOURS * 60 * 60 * 1000);

  await pool.query(
    `DELETE FROM email_verification_tokens WHERE auth_user_id = $1 AND verified_at IS NULL`,
    [authUserId]
  );
  await pool.query(
    `INSERT INTO email_verification_tokens (auth_user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [authUserId, tokenHash, expiresAt]
  );

  return { rawToken, expiresAt };
};

export const sendWelcomeAndVerificationEmail = async ({
  authUserId,
  userId = null,
  email,
  name,
  role = 'student',
  collegeName = '',
}) => {
  try {
    const { frontendUrl } = getResendConfig();
    let verificationUrl = '';
    if (authUserId) {
      const { rawToken } = await issueEmailVerificationToken(authUserId);
      verificationUrl = `${frontendUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
    }

    const template = renderWelcomeEmail({
      name: name || String(email || '').split('@')[0] || 'User',
      role,
      collegeName,
      loginUrl: `${frontendUrl}${role === 'student' ? '/student/login' : '/login'}`,
      verificationUrl,
    });

    return await sendTemplatedEmail({
      to: email,
      template,
      module: 'auth',
      eventType: 'welcome_verification',
      userId,
      idempotencyKey: authUserId ? `welcome:${authUserId}` : null,
    });
  } catch (error) {
    console.warn('[authEmail] Welcome/verification email skipped:', error.message);
    return { success: false, error: error.message };
  }
};

export const verifyEmailToken = async (rawToken) => {
  const cleanToken = String(rawToken || '').trim();
  if (!cleanToken) {
    const err = new Error('Verification token is required');
    err.statusCode = 400;
    throw err;
  }

  const tokenHash = hashToken(cleanToken);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const res = await client.query(
      `SELECT id, auth_user_id, expires_at, verified_at
       FROM email_verification_tokens
       WHERE token_hash = $1
       LIMIT 1
       FOR UPDATE`,
      [tokenHash]
    );
    const row = res.rows[0];
    if (!row || row.verified_at || new Date(row.expires_at).getTime() <= Date.now()) {
      await client.query('ROLLBACK');
      const err = new Error('Verification link is invalid or has expired');
      err.statusCode = 400;
      throw err;
    }

    await client.query(
      `UPDATE email_verification_tokens SET verified_at = NOW() WHERE id = $1`,
      [row.id]
    );
    await client.query(
      `UPDATE auth_users
       SET email_verified = TRUE,
           email_verified_at = COALESCE(email_verified_at, NOW())
       WHERE id = $1`,
      [row.auth_user_id]
    );
    await client.query('COMMIT');

    return { success: true, message: 'Email address verified successfully.' };
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback errors
    }
    throw error;
  } finally {
    client.release();
  }
};

export const requestVerificationResend = async (rawEmail) => {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!isValidEmail(email)) {
    const err = new Error('Please provide a valid email address');
    err.statusCode = 400;
    throw err;
  }

  const genericResponse = {
    success: true,
    message: 'If an unverified account exists for that email, a verification link has been sent.',
  };

  const userRes = await pool.query(
    `SELECT a.id AS auth_user_id, a.email, a.email_verified,
            u.id AS user_id, COALESCE(NULLIF(TRIM(u.full_name), ''), u.username, a.email) AS name
     FROM auth_users a
     LEFT JOIN users u ON u.auth_user_id = a.id
     WHERE LOWER(a.email) = LOWER($1)
     LIMIT 1`,
    [email]
  );

  const account = userRes.rows[0];
  if (!account || account.email_verified) {
    return genericResponse;
  }

  const { frontendUrl } = getResendConfig();
  const { rawToken } = await issueEmailVerificationToken(account.auth_user_id);
  const verificationUrl = `${frontendUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;

  await sendTemplatedEmail({
    to: account.email,
    template: renderVerificationEmail({
      name: account.name,
      verificationUrl,
      expiresHours: VERIFY_TOKEN_TTL_HOURS,
    }),
    module: 'auth',
    eventType: 'email_verification',
    userId: account.user_id,
  });

  return genericResponse;
};

export const requestPasswordReset = async (rawEmail) => {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!isValidEmail(email)) {
    const err = new Error('Please provide a valid email address');
    err.statusCode = 400;
    throw err;
  }

  // Non-enumerating response: never disclose whether the email is registered
  const genericResponse = {
    success: true,
    message: 'If an account with that email exists, a password reset link has been sent.',
  };

  const userRes = await pool.query(
    `SELECT a.id AS auth_user_id, a.email,
            u.id AS user_id, COALESCE(NULLIF(TRIM(u.full_name), ''), u.username, a.email) AS name
     FROM auth_users a
     LEFT JOIN users u ON u.auth_user_id = a.id
     WHERE LOWER(a.email) = LOWER($1)
     LIMIT 1`,
    [email]
  );

  const account = userRes.rows[0];
  if (!account) {
    return genericResponse;
  }

  const rawToken = createRawToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);

  await pool.query(
    `DELETE FROM password_reset_tokens WHERE auth_user_id = $1 AND used_at IS NULL`,
    [account.auth_user_id]
  );
  await pool.query(
    `INSERT INTO password_reset_tokens (auth_user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [account.auth_user_id, tokenHash, expiresAt]
  );

  const { frontendUrl } = getResendConfig();
  const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

  await sendTemplatedEmail({
    to: account.email,
    template: renderPasswordResetEmail({
      name: account.name,
      resetUrl,
      expiresMinutes: RESET_TOKEN_TTL_MINUTES,
    }),
    module: 'auth',
    eventType: 'password_reset',
    userId: account.user_id,
  });

  return genericResponse;
};

export const resetPasswordWithToken = async ({ token, newPassword, confirmPassword }) => {
  const rawToken = String(token || '').trim();
  const password = String(newPassword || '');

  if (!rawToken) {
    const err = new Error('Reset token is required');
    err.statusCode = 400;
    throw err;
  }

  if (password.length < 8) {
    const err = new Error('Password must be at least 8 characters long');
    err.statusCode = 400;
    throw err;
  }

  if (confirmPassword !== undefined && password !== String(confirmPassword)) {
    const err = new Error('Passwords do not match');
    err.statusCode = 400;
    throw err;
  }

  const tokenHash = hashToken(rawToken);
  const client = await pool.connect();
  let updatedAccount = null;

  try {
    await client.query('BEGIN');
    const tokenRes = await client.query(
      `SELECT prt.id, prt.auth_user_id, prt.expires_at, prt.used_at,
              a.email, a.role, u.id AS user_id,
              COALESCE(NULLIF(TRIM(u.full_name), ''), u.username, a.email) AS name
       FROM password_reset_tokens prt
       JOIN auth_users a ON a.id = prt.auth_user_id
       LEFT JOIN users u ON u.auth_user_id = a.id
       WHERE prt.token_hash = $1
       LIMIT 1
       FOR UPDATE OF prt`,
      [tokenHash]
    );

    const row = tokenRes.rows[0];
    if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
      await client.query('ROLLBACK');
      const err = new Error('Password reset link is invalid or has expired');
      err.statusCode = 400;
      throw err;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await client.query(
      `UPDATE auth_users SET password_hash = $1 WHERE id = $2`,
      [passwordHash, row.auth_user_id]
    );
    await client.query(
      `UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1`,
      [row.id]
    );

    if (row.user_id) {
      await client.query(
        `UPDATE student_sessions ss
         SET revoked_at = NOW()
         FROM students s
         WHERE ss.student_id = s.id
           AND s.user_id = $1
           AND ss.revoked_at IS NULL`,
        [row.user_id]
      );
    }

    await client.query('COMMIT');
    updatedAccount = row;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback errors
    }
    throw error;
  } finally {
    client.release();
  }

  try {
    const { frontendUrl } = getResendConfig();
    await sendTemplatedEmail({
      to: updatedAccount.email,
      template: renderPasswordResetConfirmationEmail({
        name: updatedAccount.name,
        actionType: 'reset',
        loginUrl: `${frontendUrl}${updatedAccount.role === 'student' ? '/student/login' : '/login'}`,
      }),
      module: 'auth',
      eventType: 'password_reset_confirmation',
      userId: updatedAccount.user_id,
    });
  } catch (emailErr) {
    console.warn('[authEmail] Reset confirmation email failed:', emailErr.message);
  }

  return {
    success: true,
    message: 'Password has been reset successfully. You can now sign in with your new password.',
  };
};

export const sendPasswordChangedConfirmation = async ({ userId = null, email, name }) => {
  if (!email) return { success: false, skipped: true };
  try {
    const { frontendUrl } = getResendConfig();
    return await sendTemplatedEmail({
      to: email,
      template: renderPasswordResetConfirmationEmail({
        name: name || String(email).split('@')[0] || 'User',
        actionType: 'changed',
        loginUrl: `${frontendUrl}/login`,
      }),
      module: 'auth',
      eventType: 'password_changed_confirmation',
      userId,
    });
  } catch (error) {
    console.warn('[authEmail] Password changed confirmation failed:', error.message);
    return { success: false, error: error.message };
  }
};

