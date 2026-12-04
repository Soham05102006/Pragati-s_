import { pool } from '../config/db.js';
import { verifyPassword } from '../utils/authPassword.js';
import { generateEmailChangeOtp, verifyEmailChangeOtp } from '../services/twoFactor.service.js';
import { sendTwoFactorCodeEmail } from '../services/mail.service.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Normalizes user ID from request JWT auth token
 */
const getUserId = (req) => {
  return req.user?.id ?? req.user?.userId ?? req.user?.uid ?? null;
};

/**
 * Helper to shape the user database row into the standardized Admin Profile payload
 */
const shapeAdminProfile = (user) => {
  const settings = user.settings && typeof user.settings === 'object' ? user.settings : {};
  const preferences = user.preferences && typeof user.preferences === 'object' ? user.preferences : settings;

  const timezone = preferences.timezone || settings.timezone || "Asia/Kolkata";
  const phone = user.phone || "";

  return {
    id: user.id,
    adminId: `adm_${user.id}`,
    fullName: user.full_name || user.username || "Master System Admin",
    name: user.full_name || user.username || "Master System Admin",
    email: user.email || "",
    role: user.role || "admin",
    phone: phone,
    bio: user.bio || "",
    avatarUrl: user.avatar_url || "",
    department: user.department || "Enterprise Administration",
    designation: user.designation || "Super Administrator",
    verified: true,
    permissions: [
      "manage_colleges",
      "manage_companies",
      "manage_students",
      "manage_mentors",
      "manage_drives",
      "manage_assessments",
      "view_reports"
    ],
    contactInfo: {
      phone: phone,
      timezone: timezone
    },
    settings: {
      ...settings,
      timezone: timezone
    },
    preferences: {
      ...preferences,
      timezone: timezone
    },
    createdAt: user.created_at,
    updatedAt: user.updated_at
  };
};

/**
 * GET /api/v1/admin/profile
 * Retrieves current admin profile and settings from PostgreSQL users
 */
export const getAdminProfile = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ success: false, error: 'Unauthorized: missing user identity' });
    }

    const { rows } = await pool.query(
      `SELECT id, full_name, email, role, username, phone, bio, avatar_url, department, designation, settings, preferences, created_at, updated_at
       FROM users
       WHERE id = $1`,
      [userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Admin user not found' });
    }

    const profile = shapeAdminProfile(rows[0]);

    // Return root-level properties as well as profile sub-object for flexible frontend access
    res.status(200).json({
      success: true,
      profile,
      ...profile
    });
  } catch (err) {
    console.error('[getAdminProfile] Error:', err);
    res.status(500).json({ success: false, error: 'Failed to retrieve admin profile' });
  }
};

/**
 * PUT /api/v1/admin/profile
 * Updates admin profile fields and settings JSON in PostgreSQL
 */
export const updateAdminProfile = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ success: false, error: 'Unauthorized: missing user identity' });
    }

    // Fetch existing user to merge preferences & settings
    const existingRes = await pool.query(
      `SELECT id, auth_user_id, full_name, email, role, phone, bio, avatar_url, department, designation, settings, preferences
       FROM users
       WHERE id = $1`,
      [userId]
    );

    if (existingRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Admin user not found' });
    }

    const existing = existingRes.rows[0];
    const body = req.body || {};

    // Support both fullName and name
    const newFullName = body.fullName !== undefined ? body.fullName : (body.name !== undefined ? body.name : existing.full_name);
    // Support phone in root or inside contactInfo
    const newPhone = body.contactInfo?.phone !== undefined ? body.contactInfo.phone : (body.phone !== undefined ? body.phone : existing.phone);
    const newBio = body.bio !== undefined ? body.bio : existing.bio;
    const newAvatarUrl = body.avatarUrl !== undefined ? body.avatarUrl : (body.avatar_url !== undefined ? body.avatar_url : existing.avatar_url);
    const newDept = body.department !== undefined ? body.department : existing.department;
    const newDesig = body.designation !== undefined ? body.designation : existing.designation;
    const newEmail = body.email !== undefined && body.email !== null && String(body.email).trim() !== ''
      ? String(body.email).trim().toLowerCase()
      : existing.email;

    const isEmailChanging = Boolean(
      newEmail &&
      existing.email &&
      newEmail.toLowerCase() !== String(existing.email).toLowerCase()
    );

    if (isEmailChanging) {
      if (!EMAIL_REGEX.test(newEmail)) {
        return res.status(400).json({ success: false, error: 'Please provide a valid email address' });
      }
      const currentPassword = body.currentPassword;
      const emailChangeOtp = body.emailChangeOtp;
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          error: 'Current password is required to change your login email',
        });
      }
      if (!existing.auth_user_id) {
        return res.status(400).json({
          success: false,
          error: 'Admin account does not have an associated authentication record',
        });
      }
      const authRes = await pool.query(
        `SELECT password_hash FROM auth_users WHERE id = $1 LIMIT 1`,
        [existing.auth_user_id]
      );
      const passwordHash = authRes.rows[0]?.password_hash;
      if (!passwordHash || !(await verifyPassword(currentPassword, passwordHash))) {
        return res.status(401).json({
          success: false,
          error: 'Current password is incorrect',
        });
      }
      if (!emailChangeOtp) {
        return res.status(400).json({
          success: false,
          error: 'Verification code sent to the new email address is required',
        });
      }
      const otpCheck = await verifyEmailChangeOtp(userId, newEmail, emailChangeOtp);
      if (!otpCheck.ok) {
        return res.status(400).json({
          success: false,
          error: otpCheck.message || 'Invalid or expired verification code for the new email',
        });
      }
    }

    // Merge settings and preferences
    const existingSettings = existing.settings && typeof existing.settings === 'object' ? existing.settings : {};
    const existingPrefs = existing.preferences && typeof existing.preferences === 'object' ? existing.preferences : {};

    const incomingSettings = body.settings && typeof body.settings === 'object' ? body.settings : {};
    const incomingPrefs = body.preferences && typeof body.preferences === 'object' ? body.preferences : {};

    // If timezone provided in contactInfo, incorporate into settings/preferences
    const timezone = body.contactInfo?.timezone || incomingPrefs.timezone || incomingSettings.timezone;

    const mergedSettings = {
      ...existingSettings,
      ...incomingSettings,
      ...(timezone ? { timezone } : {})
    };

    const mergedPrefs = {
      ...existingPrefs,
      ...incomingPrefs,
      ...mergedSettings
    };

    const client = await pool.connect();
    let updatedUser;
    try {
      await client.query('BEGIN');
      const updateRes = await client.query(
        `UPDATE users
         SET full_name = $1,
             phone = $2,
             bio = $3,
             avatar_url = $4,
             department = $5,
             designation = $6,
             email = $10,
             settings = $7::jsonb,
             preferences = $8::jsonb,
             updated_at = NOW()
         WHERE id = $9
         RETURNING id, full_name, email, role, username, phone, bio, avatar_url, department, designation, settings, preferences, created_at, updated_at`,
        [
          newFullName,
          newPhone,
          newBio,
          newAvatarUrl,
          newDept,
          newDesig,
          JSON.stringify(mergedSettings),
          JSON.stringify(mergedPrefs),
          userId,
          newEmail
        ]
      );
      updatedUser = updateRes.rows[0];

      if (newEmail && existing.email && newEmail.toLowerCase() !== String(existing.email).toLowerCase()) {
        if (existing.auth_user_id) {
          await client.query(
            `UPDATE auth_users SET email = $1 WHERE id = $2`,
            [newEmail.toLowerCase(), existing.auth_user_id]
          );
        }
        await client.query(
          `DELETE FROM auth_otp_codes WHERE LOWER(email) = LOWER($1)`,
          [existing.email]
        );
      }

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }
    const profile = shapeAdminProfile(updatedUser);

    res.status(200).json({
      success: true,
      message: 'Admin profile updated successfully',
      profile,
      ...profile
    });
  } catch (err) {
    console.error('[updateAdminProfile] Error:', err);
    if (err.code === '23505') {
      return res.status(409).json({ success: false, error: 'Email is already in use by another account' });
    }
    res.status(500).json({ success: false, error: 'Failed to update admin profile' });
  }
};

/**
 * POST /api/v1/admin/profile/email-otp
 * Re-authenticates admin and sends a verification OTP to the proposed new email address
 */
export const requestAdminEmailChangeOtp = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ success: false, error: 'Unauthorized: missing user identity' });
    }

    const newEmail = String(req.body?.newEmail || '').trim().toLowerCase();
    const currentPassword = req.body?.currentPassword;

    if (!EMAIL_REGEX.test(newEmail)) {
      return res.status(400).json({ success: false, error: 'Valid newEmail is required' });
    }
    if (!currentPassword) {
      return res.status(400).json({ success: false, error: 'currentPassword is required' });
    }

    const userRes = await pool.query(
      `SELECT u.id, u.email, u.auth_user_id, a.password_hash
       FROM users u
       JOIN auth_users a ON a.id = u.auth_user_id
       WHERE u.id = $1 AND u.role = 'admin'
       LIMIT 1`,
      [userId]
    );
    const adminRow = userRes.rows[0];
    if (!adminRow) {
      return res.status(404).json({ success: false, error: 'Admin user not found' });
    }

    if (newEmail === String(adminRow.email || '').toLowerCase()) {
      return res.status(400).json({ success: false, error: 'New email must differ from current email' });
    }

    const validPassword = await verifyPassword(currentPassword, adminRow.password_hash);
    if (!validPassword) {
      return res.status(401).json({ success: false, error: 'Current password is incorrect' });
    }

    const conflict = await pool.query(
      `SELECT 1 FROM auth_users WHERE LOWER(email) = LOWER($1)
       UNION ALL
       SELECT 1 FROM users WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [newEmail]
    );
    if (conflict.rows.length > 0) {
      return res.status(409).json({ success: false, error: 'Email is already in use by another account' });
    }

    const code = await generateEmailChangeOtp(userId, newEmail);
    await sendTwoFactorCodeEmail({ toEmail: newEmail, code });

    return res.status(200).json({
      success: true,
      message: 'Verification code sent to the new email address',
    });
  } catch (err) {
    if (err.statusCode === 429) {
      return res.status(429).json({ success: false, error: err.message });
    }
    console.error('[requestAdminEmailChangeOtp] Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to send verification code' });
  }
};

