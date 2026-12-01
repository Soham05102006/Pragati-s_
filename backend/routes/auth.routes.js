import express from "express";
import { login, register, changePassword, verifyTwoFactor } from "../controllers/auth.controller.js";
import studentAuthController from "../controllers/studentAuth.controller.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Legacy/shared authentication routes retained for existing platform roles.
router.post("/login", login);
router.post("/verify-2fa", verifyTwoFactor);
router.post("/register", register);
router.post("/change-password", authMiddleware, changePassword);
router.put("/change-password", authMiddleware, changePassword);

// PRD SM-01 student-specific Firebase/JWT lifecycle.
router.post("/student/register", studentAuthController.register);
router.post("/student/login", studentAuthController.login);
router.post("/student/google", studentAuthController.googleLogin);
router.post("/student/refresh", studentAuthController.refresh);
router.post("/student/logout", studentAuthController.logout);

export default router;
