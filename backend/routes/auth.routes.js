import express from "express";
import {
  login,
  register,
  registerMentor,
  changePassword,
  verifyTwoFactor,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification,
} from "../controllers/auth.controller.js";
import studentAuthController from "../controllers/studentAuth.controller.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { authEmailRateLimiter } from "../middleware/rateLimit.middleware.js";

const router = express.Router();

// Legacy/shared authentication routes retained for existing platform roles.
router.post("/login", login);
router.post("/verify-2fa", verifyTwoFactor);
router.post("/register", authEmailRateLimiter, register);
router.post("/mentor/register", authEmailRateLimiter, registerMentor);
router.post("/change-password", authMiddleware, changePassword);
router.put("/change-password", authMiddleware, changePassword);
router.post("/forgot-password", authEmailRateLimiter, forgotPassword);
router.post("/reset-password", authEmailRateLimiter, resetPassword);
router.post("/verify-email", verifyEmail);
router.get("/verify-email", verifyEmail);
router.post("/resend-verification", authEmailRateLimiter, resendVerification);

// PRD SM-01 student-specific Firebase/JWT lifecycle.
router.post("/student/register", authEmailRateLimiter, studentAuthController.register);
router.post("/student/login", studentAuthController.login);
router.post("/student/google", studentAuthController.googleLogin);
router.post("/student/refresh", studentAuthController.refresh);
router.post("/student/logout", studentAuthController.logout);

export default router;
