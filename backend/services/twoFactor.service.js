import crypto from "crypto";
import { pool } from "../config/db.js";

const OTP_TTL_MINUTES = 10;
const MAX_ATTEMPTS = 5;

let schemaReady = false;

export const ensureTwoFactorSchema = async () => {
  if (schemaReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS auth_otp_codes (
      email TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      purpose TEXT NOT NULL DEFAULT 'login',
      user_id INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`ALTER TABLE auth_otp_codes ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'login'`);
  await pool.query(`ALTER TABLE auth_otp_codes ADD COLUMN IF NOT EXISTS user_id INTEGER`);
  schemaReady = true;
};

const hashCode = (scopeKey, code) =>
  crypto
    .createHash("sha256")
    .update(`${String(scopeKey).toLowerCase()}:${String(code).trim()}`)
    .digest("hex");

const emailChangeKey = (userId, newEmail) =>
  `email_change:${Number(userId)}:${String(newEmail).trim().toLowerCase()}`;

export const isTwoFactorEnabled = async (userId) => {
  if (!userId) return false;
  try {
    const res = await pool.query(
      `SELECT settings, preferences
       FROM users
       WHERE id = $1 AND role = 'admin'
       LIMIT 1`,
      [userId],
    );
    const row = res.rows[0];
    if (!row) return false;
    const s = row.settings || {};
    const p = row.preferences || {};
    return Boolean(s.twoFactorAuth || p.twoFactorAuth);
  } catch (error) {
    console.warn("[2fa] Preference lookup failed:", error.message);
    return false;
  }
};

export const generateLoginOtp = async (email) => {
  await ensureTwoFactorSchema();
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await pool.query(
    `INSERT INTO auth_otp_codes (email, code_hash, expires_at, attempts, purpose, user_id)
     VALUES ($1, $2, $3, 0, 'login', NULL)
     ON CONFLICT (email) DO UPDATE
       SET code_hash = EXCLUDED.code_hash,
           expires_at = EXCLUDED.expires_at,
           attempts = 0,
           purpose = 'login',
           user_id = NULL,
           created_at = NOW()`,
    [String(email).toLowerCase(), hashCode(email, code), expiresAt],
  );

  return code;
};

export const verifyLoginOtp = async (email, code) => {
  await ensureTwoFactorSchema();
  const normalizedEmail = String(email).toLowerCase();

  const res = await pool.query(
    `SELECT code_hash, expires_at, attempts
     FROM auth_otp_codes
     WHERE email = $1 AND COALESCE(purpose, 'login') = 'login'
     LIMIT 1`,
    [normalizedEmail],
  );

  const row = res.rows[0];
  if (!row) return { ok: false, message: "No verification code found. Please log in again." };

  if (new Date(row.expires_at).getTime() < Date.now()) {
    await pool.query(`DELETE FROM auth_otp_codes WHERE email = $1`, [normalizedEmail]);
    return { ok: false, message: "Verification code has expired. Please log in again." };
  }

  if (row.attempts >= MAX_ATTEMPTS) {
    await pool.query(`DELETE FROM auth_otp_codes WHERE email = $1`, [normalizedEmail]);
    return { ok: false, message: "Too many attempts. Please log in again." };
  }

  if (hashCode(normalizedEmail, code) !== row.code_hash) {
    await pool.query(
      `UPDATE auth_otp_codes SET attempts = attempts + 1 WHERE email = $1`,
      [normalizedEmail],
    );
    return { ok: false, message: "Invalid verification code." };
  }

  await pool.query(`DELETE FROM auth_otp_codes WHERE email = $1`, [normalizedEmail]);
  return { ok: true };
};

export const generateEmailChangeOtp = async (userId, newEmail) => {
  await ensureTwoFactorSchema();
  const parsedUserId = Number(userId);
  const normalizedNewEmail = String(newEmail || "").trim().toLowerCase();
  const key = emailChangeKey(parsedUserId, normalizedNewEmail);

  const recentRes = await pool.query(
    `SELECT created_at
     FROM auth_otp_codes
     WHERE email = $1 AND purpose = 'email_change' AND user_id = $2
       AND created_at > NOW() - INTERVAL '60 seconds'
     LIMIT 1`,
    [key, parsedUserId],
  );
  if (recentRes.rows.length > 0) {
    const err = new Error("Please wait 60 seconds before requesting another verification code.");
    err.statusCode = 429;
    throw err;
  }

  const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await pool.query(
    `INSERT INTO auth_otp_codes (email, code_hash, expires_at, attempts, purpose, user_id)
     VALUES ($1, $2, $3, 0, 'email_change', $4)
     ON CONFLICT (email) DO UPDATE
       SET code_hash = EXCLUDED.code_hash,
           expires_at = EXCLUDED.expires_at,
           attempts = 0,
           purpose = 'email_change',
           user_id = EXCLUDED.user_id,
           created_at = NOW()`,
    [key, hashCode(key, code), expiresAt, parsedUserId],
  );

  return code;
};

export const verifyEmailChangeOtp = async (userId, newEmail, code) => {
  await ensureTwoFactorSchema();
  const parsedUserId = Number(userId);
  const normalizedNewEmail = String(newEmail || "").trim().toLowerCase();
  const key = emailChangeKey(parsedUserId, normalizedNewEmail);

  const res = await pool.query(
    `SELECT code_hash, expires_at, attempts
     FROM auth_otp_codes
     WHERE email = $1 AND purpose = 'email_change' AND user_id = $2
     LIMIT 1`,
    [key, parsedUserId],
  );

  const row = res.rows[0];
  if (!row) return { ok: false, message: "No email-change verification code found. Please request a new code." };

  if (new Date(row.expires_at).getTime() < Date.now()) {
    await pool.query(`DELETE FROM auth_otp_codes WHERE email = $1`, [key]);
    return { ok: false, message: "Verification code has expired. Please request a new code." };
  }

  if (row.attempts >= MAX_ATTEMPTS) {
    await pool.query(`DELETE FROM auth_otp_codes WHERE email = $1`, [key]);
    return { ok: false, message: "Too many invalid attempts. Please request a new verification code." };
  }

  if (hashCode(key, code) !== row.code_hash) {
    await pool.query(
      `UPDATE auth_otp_codes SET attempts = attempts + 1 WHERE email = $1`,
      [key],
    );
    return { ok: false, message: "Invalid verification code." };
  }

  await pool.query(`DELETE FROM auth_otp_codes WHERE email = $1`, [key]);
  return { ok: true };
};
