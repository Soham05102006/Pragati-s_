import jwt from "jsonwebtoken";
import {
  ensureStudentAuthSchema,
  registerStudent,
  loginStudentWithFirebase,
  refreshStudentSession,
  logoutStudent,
} from "../services/studentAuth.service.js";
import { provisionStudentFromGoogle } from "../services/studentGoogleAuth.service.js";

const REFRESH_COOKIE = "pragati_student_refresh";

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/api/auth/student",
  maxAge: Number(process.env.STUDENT_REFRESH_TTL_DAYS || 7) * 24 * 60 * 60 * 1000,
});

const clearCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/api/auth/student",
});

const getRefreshToken = (req) => {
  const cookieHeader = req.headers.cookie || "";
  const match = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${REFRESH_COOKIE}=`));
  return match ? decodeURIComponent(match.slice(REFRESH_COOKIE.length + 1)) : null;
};

const handleError = (res, error) => {
  const status = Number(error?.statusCode) || (error?.code === "auth/email-already-exists" ? 409 : 500);
  const message = status === 500 && process.env.NODE_ENV === "production"
    ? "Authentication service failed"
    : (error?.message || "Authentication service failed");
  return res.status(status).json({
    success: false,
    message,
    ...(process.env.NODE_ENV !== "production" && error?.code ? { code: error.code } : {}),
  });
};

export const register = async (req, res) => {
  try {
    await ensureStudentAuthSchema();
    const student = await registerStudent(req.body || {});
    return res.status(201).json({
      success: true,
      message: "Registration successful. Your student account is now active.", studentCode: student.studentCode, collegeId: student.collegeId, collegeCode: student.collegeCode, userId: student.userId,
      studentId: student.studentId,
      onboardingStep: student.onboardingStep,
    });
  } catch (error) {
    console.error("[student-auth] register:", error);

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
        message: "Registration service temporarily unavailable. Please try again later.",
      });
    }

    return handleError(res, error);
  }
};

export const login = async (req, res) => {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    return res.status(500).json({
      success: false,
      message: "Authentication configuration error",
    });
  }

  const idToken = req.body?.idToken;
  if (!idToken) {
    return res.status(400).json({
      success: false,
      message: "Firebase ID token is required",
    });
  }

  try {
    await ensureStudentAuthSchema();
    const result = await loginStudentWithFirebase(idToken);

    res.cookie(REFRESH_COOKIE, result.refreshToken, cookieOptions());

    return res.status(200).json({
      success: true,
      accessToken: result.accessToken,
      student: {
        id: result.student.studentId,
        userId: result.student.userId,
        fullName: result.student.name,
        email: result.student.email,
        onboardingStep: result.student.onboardingStep,
        profileComplete: result.student.profileCompleteness,
      },
    });
  } catch (error) {
    console.error("[student-auth] login:", error);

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

    if (
      error.code?.startsWith('auth/') ||
      error.message?.includes('Firebase ID token') ||
      error.message?.includes('decoding Firebase ID token')
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication credentials",
      });
    }

    return handleError(res, error);
  }
};

export const googleLogin = async (req, res) => {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    return res.status(500).json({
      success: false,
      message: "Authentication configuration error",
    });
  }

  try {
    await ensureStudentAuthSchema();
    const provisioned = await provisionStudentFromGoogle({
      idToken: req.body?.idToken,
      collegeId: req.body?.collegeId,
    });

    const result = await loginStudentWithFirebase(req.body?.idToken);
    res.cookie(REFRESH_COOKIE, result.refreshToken, cookieOptions());

    return res.status(provisioned ? 201 : 200).json({
      success: true,
      accessToken: result.accessToken,
      student: {
        id: result.student.studentId,
        userId: result.student.userId,
        fullName: result.student.name,
        email: result.student.email,
        onboardingStep: result.student.onboardingStep,
        profileComplete: result.student.profileCompleteness,
      },
      provisioned: Boolean(provisioned),
    });
  } catch (error) {
    console.error("[student-auth] google login:", error);
    return handleError(res, error);
  }
};

export const refresh = async (req, res) => {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    return res.status(500).json({
      success: false,
      message: "Authentication configuration error",
    });
  }

  try {
    await ensureStudentAuthSchema();
    const result = await refreshStudentSession(getRefreshToken(req));
    return res.status(200).json({
      success: true,
      accessToken: result.accessToken,
      student: {
        id: result.student.studentId,
        userId: result.student.userId,
        fullName: result.student.name,
        email: result.student.email,
        onboardingStep: result.student.onboardingStep,
        profileComplete: result.student.profileCompleteness,
      },
    });
  } catch (error) {
    console.error("[student-auth] refresh:", error);
    return handleError(res, error);
  }
};

export const logout = async (req, res) => {
  try {
    await ensureStudentAuthSchema();
    await logoutStudent(getRefreshToken(req));
    res.clearCookie(REFRESH_COOKIE, clearCookieOptions());
    return res.status(200).json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    console.error("[student-auth] logout:", error);
    return handleError(res, error);
  }
};

export default { register, login, googleLogin, refresh, logout };
