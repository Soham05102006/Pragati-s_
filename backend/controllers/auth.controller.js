import { registerMentorAccount } from "../services/mentorIdentity.service.js";
import { registerStudent } from "../services/studentAuth.service.js";
import { pool } from "../config/db.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { verifyPassword } from "../utils/authPassword.js";
import {
  generateLoginOtp,
  isTwoFactorEnabled,
  verifyLoginOtp,
} from "../services/twoFactor.service.js";
import { sendTwoFactorCodeEmail } from "../services/mail.service.js";
import { checkAccountAccessStatus } from "../utils/accountStatus.js";
import {
  sendWelcomeAndVerificationEmail,
  sendPasswordChangedConfirmation,
  requestPasswordReset,
  resetPasswordWithToken,
  verifyEmailToken,
  requestVerificationResend,
} from "../services/authEmail.service.js";

// Public self-registration must never mint privileged 'admin' accounts
const ALLOWED_ROLES = ["student", "mentor", "college", "company"];

export const DUMMY_USERS = {
  // Demo Student
  "student@demo.edu": { role: "student", password: "Pragati123", name: "Demo Student", id: 1, studentId: 1 },
  "student@pragati.com": { role: "student", password: "student123", name: "Demo Student", id: 1, studentId: 1 },
  "student@example.com": { role: "student", password: "password123", name: "Demo Student", id: 1, studentId: 1 },

  // Demo College
  "college@demo.edu": { role: "college", password: "Pragati123", name: "Demo College Admin", id: 13, studentId: null },
  "college@pragati.com": { role: "college", password: "college123", name: "Demo College Admin", id: 13, studentId: null },
  "college@example.com": { role: "college", password: "password123", name: "Demo College Admin", id: 13, studentId: null },

  // Demo Recruiter / Company
  "recruiter@techcorp.com": { role: "company", password: "Pragati123", name: "Demo Company Recruiter", id: 15, studentId: null },
  "company@pragati.com": { role: "company", password: "company123", name: "Demo Company Recruiter", id: 15, studentId: null },
  "company@gmail.com": { role: "company", password: "password123", name: "Demo Company Recruiter", id: 15, studentId: null },

  // Demo Mentor
  "mentor@demo.edu": { role: "mentor", password: "Pragati123", name: "Dr. Ramesh Sharma", id: 18, studentId: null },
  "mentor@pragati.com": { role: "mentor", password: "mentor123", name: "Demo Mentor", id: 18, studentId: null },
  "mentor@example.com": { role: "mentor", password: "password123", name: "Demo Mentor", id: 18, studentId: null },

  // Demo Admin
  "admin@pragati.edu": { role: "admin", password: "Pragati123", name: "Master System Admin", id: 17, studentId: null },
  "admin@pragati.com": { role: "admin", password: "admin123", name: "Demo Administrator", id: 17, studentId: null },
  "admin@example.com": { role: "admin", password: "password123", name: "Demo Administrator", id: 17, studentId: null },
  "demo@pragati.com": { role: "admin", password: "Pragati123!", name: "Demo Administrator", id: 17, studentId: null },
};

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();
const normalizeRole = (role) => String(role || "").trim().toLowerCase();

export const login = async (req, res) => {
  try {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      return res.status(500).json({
        success: false,
        message: "Authentication configuration error",
      });
    }

    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const result = await pool.query(
      `SELECT
         a.id AS auth_user_id,
         a.uuid_id,
         a.email,
         a.role,
         a.password_hash,
         u.id AS user_id,
         u.full_name,
         s.id AS student_id
       FROM auth_users a
       LEFT JOIN users u ON u.auth_user_id = a.id
       LEFT JOIN students s ON s.user_id = u.id
       WHERE LOWER(a.email) = LOWER($1::text)`,
      [email],
    );

    if (!result.rows.length) {
      const isDemoAuthEnabled =
        process.env.NODE_ENV === "development" &&
        process.env.DEMO_AUTH_ENABLED === "true";

      if (isDemoAuthEnabled) {
        // Check dummy credentials fallback (requires exact matching password for configured demo account in development)
        const dummy = DUMMY_USERS[email];
        if (dummy && dummy.password === password) {
          const token = jwt.sign(
            {
              id: dummy.id,
              uid: dummy.id,
              userId: dummy.id,
              authUserId: dummy.id,
              email,
              role: dummy.role,
              studentId: dummy.studentId || (dummy.role === "student" ? 5 : null),
              name: dummy.name,
            },
            jwtSecret,
            { expiresIn: "7d" }
          );
          return res.status(200).json({
            success: true,
            token,
            userId: dummy.id,
            role: dummy.role,
            studentId: dummy.studentId || (dummy.role === "student" ? 5 : null),
            message: "Login successful",
          });
        }
      }

      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const user = result.rows[0];

    const isMatch = await verifyPassword(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const effectiveUserId = user.user_id || user.auth_user_id;

    const accessCheck = await checkAccountAccessStatus({
      role: user.role,
      userId: effectiveUserId,
      authUserId: user.auth_user_id,
    });
    if (!accessCheck.allowed) {
      return res.status(accessCheck.statusCode).json({
        success: false,
        message: accessCheck.message,
      });
    }

    if (await isTwoFactorEnabled(user.user_id)) {
      try {
        const code = await generateLoginOtp(user.email);
        if (process.env.NODE_ENV === "development") {
          console.log(`🔐 [2FA DEV] Verification code generated for ${user.email}`);
        }
        await sendTwoFactorCodeEmail({ toEmail: user.email, code });
      } catch (otpError) {
        console.error("2FA OTP dispatch failed:", otpError.message);
        return res.status(503).json({
          success: false,
          message: "Could not send verification code. Please try again.",
        });
      }

      const twoFactorToken = jwt.sign(
        {
          purpose: "2fa",
          email: user.email,
          authUserId: user.auth_user_id,
          userId: user.uuid_id || effectiveUserId,
          userPk: effectiveUserId,
          role: user.role,
          studentId: user.student_id || null,
          name: user.full_name || user.email.split("@")[0],
        },
        jwtSecret,
        { expiresIn: "10m" },
      );

      return res.status(200).json({
        success: true,
        requiresTwoFactor: true,
        twoFactorToken,
        message: "Verification code sent to your email",
      });
    }

    let effectiveStudentId = user.student_id;

    if (user.role === 'student' && !effectiveStudentId) {
      try {
        const sRes = await pool.query(
          `SELECT id FROM students WHERE user_id = $1 OR LOWER(email) = LOWER($2) LIMIT 1`,
          [effectiveUserId, email]
        );
        effectiveStudentId = sRes.rows[0]?.id ?? null;
      } catch (e) {
        effectiveStudentId = null;
      }
    }

    const token = jwt.sign(
      {
        id: effectiveUserId,
        uid: effectiveUserId,
        userId: user.uuid_id || effectiveUserId,
        authUserId: user.auth_user_id,
        email: user.email,
        role: user.role,
        studentId: effectiveStudentId || null,
        name: user.full_name || user.email.split('@')[0],
      },
      jwtSecret,
      { expiresIn: "7d" },
    );

    return res.status(200).json({
      success: true,
      token,
      userId: user.uuid_id || effectiveUserId,
      role: user.role,
      studentId: effectiveStudentId || null,
      message: "Login successful",
    });
  } catch (error) {
    console.error("Login Error:", error.message || error);
    const isDbError =
      error.code === '28P01' ||
      error.code === 'ECONNREFUSED' ||
      error.code === 'ETIMEDOUT' ||
      error.message?.includes('postgres') ||
      error.message?.includes('password authentication') ||
      error.message?.includes('connect') ||
      error.message?.includes('timeout');

    if (isDbError) {
      return res.status(503).json({
        success: false,
        message: "Authentication service temporarily unavailable. Please try again later.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Login failed due to an internal server error",
    });
  }
};

export const verifyTwoFactor = async (req, res) => {
  try {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      return res.status(500).json({
        success: false,
        message: "Authentication configuration error",
      });
    }

    const { twoFactorToken, code } = req.body || {};
    if (!twoFactorToken || !code) {
      return res.status(400).json({
        success: false,
        message: "Verification token and code are required",
      });
    }

    let payload;
    try {
      payload = jwt.verify(twoFactorToken, jwtSecret);
    } catch {
      return res.status(401).json({
        success: false,
        message: "Verification session expired. Please log in again.",
      });
    }

    if (payload.purpose !== "2fa" || !payload.email) {
      return res.status(401).json({
        success: false,
        message: "Invalid verification session",
      });
    }

    const otpResult = await verifyLoginOtp(payload.email, code);
    if (!otpResult.ok) {
      return res.status(401).json({ success: false, message: otpResult.message });
    }

    const token = jwt.sign(
      {
        id: payload.userPk,
        uid: payload.userPk,
        userId: payload.userId,
        authUserId: payload.authUserId,
        email: payload.email,
        role: payload.role,
        studentId: payload.studentId || null,
        name: payload.name,
      },
      jwtSecret,
      { expiresIn: "7d" },
    );

    return res.status(200).json({
      success: true,
      token,
      userId: payload.userId,
      role: payload.role,
      studentId: payload.studentId || null,
      message: "Login successful",
    });
  } catch (error) {
    console.error("verifyTwoFactor Error:", error.message || error);
    return res.status(500).json({
      success: false,
      message: "Verification failed due to an internal server error",
    });
  }
};

export const registerMentor = async (req, res) => {
  try {
    const result = await registerMentorAccount(req.body || {});
    return res.status(201).json({
      success: true,
      message: "Mentor account activated successfully",
      token: result.token,
      user: result.user,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Mentor registration failed",
    });
  }
};

export const register = async (req, res) => {
  let client;

  try {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      return res.status(500).json({
        success: false,
        message: "Authentication configuration error",
      });
    }

    const normalizedEmail = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || "");
    const role = normalizeRole(req.body?.role);

    if (!normalizedEmail || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "Email, password, and role are required",
      });
    }

    if (!ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role selected",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    if (role === "student") {
      try {
        const student = await registerStudent(req.body || {});
        return res.status(201).json({
          success: true,
          message: "Student account activated successfully",
          studentId: student.studentId,
          studentCode: student.studentCode,
          collegeId: student.collegeId,
          collegeCode: student.collegeCode,
          userId: student.userId,
        });
      } catch (err) {
        return res.status(err.statusCode || 400).json({ success: false, message: err.message });
      }
    }

    if (role === "mentor") {
      try {
        const mentorAuth = await registerMentorAccount(req.body || {});
        return res.status(201).json({
          success: true,
          message: "Mentor account activated successfully",
          token: mentorAuth.token,
          user: mentorAuth.user,
        });
      } catch (err) {
        return res.status(err.statusCode || 400).json({ success: false, message: err.message });
      }
    }

    client = await pool.connect();
    await client.query("BEGIN");

    const existingAuth = await client.query(
      `SELECT id FROM auth_users WHERE LOWER(email) = LOWER($1) FOR UPDATE`,
      [normalizedEmail],
    );

    if (existingAuth.rows.length) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "An account already exists for this email. Please log in instead.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const uuid = randomUUID();

    const authUserResult = await client.query(
      `INSERT INTO auth_users (email, password_hash, role, uuid_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, uuid_id`,
      [normalizedEmail, passwordHash, role, uuid],
    );
    const authUserId = authUserResult.rows[0].id;

    const userResult = await client.query(
      `INSERT INTO users (auth_user_id, email, role, created_at, phone, username)
       VALUES ($1, $2, $3, NOW(), NULL, $4)
       RETURNING id`,
      [authUserId, normalizedEmail, role, normalizedEmail.split("@")[0]],
    );
    const userId = userResult.rows[0].id;

    let studentId = null;
    let companyId = null;

    if (role === "student") {
      const existingStudent = await client.query(
        `SELECT id, user_id
         FROM students
         WHERE LOWER(email) = LOWER($1)
         LIMIT 1
         FOR UPDATE`,
        [normalizedEmail],
      );

      if (existingStudent.rows[0]) {
        if (existingStudent.rows[0].user_id && Number(existingStudent.rows[0].user_id) !== Number(userId)) {
          await client.query("ROLLBACK");
          return res.status(409).json({
            success: false,
            message: "A student profile with this email is already linked to another account.",
          });
        }

        const linked = await client.query(
          `UPDATE students
           SET user_id = $1,
               updated_at = COALESCE(updated_at, NOW())
           WHERE id = $2
           RETURNING id`,
          [userId, existingStudent.rows[0].id],
        );
        studentId = linked.rows[0].id;
      } else {
        const created = await client.query(
          `INSERT INTO students (user_id, name, email, status)
           VALUES ($1, $2, $3, 'pending')
           RETURNING id`,
          [userId, normalizedEmail.split("@")[0], normalizedEmail],
        );
        studentId = created.rows[0].id;
      }
    } else if (role === "mentor") {
      await client.query(`INSERT INTO mentors (user_id) VALUES ($1)`, [userId]);
    } else if (role === "company") {
      const companyResult = await client.query(
        `INSERT INTO companies (user_id, name, email)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [userId, `${normalizedEmail.split("@")[0]} Corporate`, normalizedEmail],
      );
      companyId = companyResult.rows[0].id;
    }

    await client.query("COMMIT");

    sendWelcomeAndVerificationEmail({
      authUserId,
      userId,
      email: normalizedEmail,
      name: normalizedEmail.split("@")[0],
      role,
    }).catch((err) => console.warn("Welcome email deferred:", err.message));

    const token = jwt.sign(
      {
        id: userId,
        uid: userId,
        userId: uuid,
        authUserId,
        email: normalizedEmail,
        role,
        studentId,
        companyId,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" },
    );

    return res.status(201).json({
      success: true,
      userId: uuid,
      role,
      studentId,
      token,
      message: "User registered successfully",
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // The transaction may already have been rolled back or committed.
      }
    }

    console.error("Registration Error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "An account or profile with this email already exists.",
      });
    }

    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Unable to link the account to its required profile.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Registration failed due to an internal server error",
    });
  } finally {
    client?.release();
  }
};

export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};

    if (!currentPassword || typeof currentPassword !== 'string') {
      return res.status(400).json({
        success: false,
        message: "Current password is required",
      });
    }

    if (!newPassword || typeof newPassword !== 'string') {
      return res.status(400).json({
        success: false,
        message: "New password is required",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 8 characters long",
      });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "New passwords do not match",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "New password cannot be the same as current password",
      });
    }

    // Resolve auth_user record
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    let authUser = null;

    // 1. If authUserId is present
    if (user.authUserId) {
      const auRes = await pool.query(
        `SELECT id, email, password_hash FROM auth_users WHERE id = $1 LIMIT 1`,
        [user.authUserId]
      );
      if (auRes.rows.length) authUser = auRes.rows[0];
    }

    // 2. Fall back to email
    if (!authUser && user.email) {
      const emailRes = await pool.query(
        `SELECT id, email, password_hash FROM auth_users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
        [user.email]
      );
      if (emailRes.rows.length) authUser = emailRes.rows[0];
    }

    // 3. Fall back to users.id -> users.auth_user_id
    if (!authUser && user.id) {
      const uRes = await pool.query(
        `SELECT a.id, a.email, a.password_hash 
         FROM auth_users a 
         JOIN users u ON u.auth_user_id = a.id 
         WHERE u.id = $1 LIMIT 1`,
        [user.id]
      );
      if (uRes.rows.length) authUser = uRes.rows[0];
    }

    // 4. Fall back to direct ID match against auth_users
    if (!authUser && user.id) {
      const directAuRes = await pool.query(
        `SELECT id, email, password_hash FROM auth_users WHERE id = $1 LIMIT 1`,
        [user.id]
      );
      if (directAuRes.rows.length) authUser = directAuRes.rows[0];
    }

    if (!authUser) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    // Verify current password
    const isCurrentValid = await verifyPassword(currentPassword, authUser.password_hash);
    if (!isCurrentValid) {
      return res.status(401).json({
        success: false,
        message: "Incorrect current password",
      });
    }

    // Hash new password and update
    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.query(
      `UPDATE auth_users SET password_hash = $1 WHERE id = $2`,
      [newHash, authUser.id]
    );

    sendPasswordChangedConfirmation({
      userId: user.id,
      email: authUser.email,
      name: user.name,
    }).catch((err) => console.warn("Password change email deferred:", err.message));

    return res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    console.error("changePassword Error:", error.message || error);
    return res.status(500).json({
      success: false,
      message: "Failed to change password due to an internal server error",
    });
  }
};


export const forgotPassword = async (req, res) => {
  try {
    const result = await requestPasswordReset(req.body?.email);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : "Failed to process password reset request",
    });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token, newPassword, password, confirmPassword } = req.body || {};
    const result = await resetPasswordWithToken({
      token,
      newPassword: newPassword ?? password,
      confirmPassword,
    });
    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : "Failed to reset password",
    });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const token = req.body?.token || req.query?.token;
    const result = await verifyEmailToken(token);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : "Failed to verify email",
    });
  }
};

export const resendVerification = async (req, res) => {
  try {
    const result = await requestVerificationResend(req.body?.email);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : "Failed to resend verification email",
    });
  }
};
