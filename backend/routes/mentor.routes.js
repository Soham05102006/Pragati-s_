import express from 'express';
import mentorAuth from '../middleware/mentorAuth.middleware.js';
import { getProfile, updateProfile, getDashboard, getActivities } from '../controllers/mentor.controller.js';
import { getMentorSettings, updateMentorSettings } from '../controllers/mentor.settings.controller.js';
import { validateUpdateProfile } from '../validators/mentor.validator.js';

import { getMentorAnalytics, getAnalyticsEntities } from '../controllers/mentor.analytics.controller.js';
import { getMentorReport } from '../controllers/mentor.reports.controller.js';
import { getLearningSubmissions, gradeLearningSubmission } from '../controllers/mentor.learningSubmissions.controller.js';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';

const router = express.Router();

router.get("/profile", mentorAuth, getProfile);
router.get("/settings", mentorAuth, getMentorSettings);
router.patch("/settings", mentorAuth, updateMentorSettings);
router.put("/profile", mentorAuth, validateUpdateProfile, updateProfile);
router.get("/dashboard", mentorAuth, getDashboard);
router.get("/activities", mentorAuth, getActivities);
router.get("/analytics", authMiddleware, roleMiddleware("mentor", "admin"), getMentorAnalytics);
router.get("/analytics/entities", authMiddleware, roleMiddleware("mentor", "admin"), getAnalyticsEntities);
router.get("/reports", authMiddleware, roleMiddleware("mentor", "admin"), getMentorReport);
router.get("/learning-submissions", authMiddleware, roleMiddleware("mentor", "admin"), getLearningSubmissions);
router.patch("/learning-submissions/:source/:id/grade", authMiddleware, roleMiddleware("mentor", "admin"), gradeLearningSubmission);

export default router;
