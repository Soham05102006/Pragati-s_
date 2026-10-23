import express from 'express';
import mentorAuth from '../middleware/mentorAuth.middleware.js';
import { getProfile, updateProfile, getDashboard, getActivities } from '../controllers/mentor.controller.js';
import { validateUpdateProfile } from '../validators/mentor.validator.js';

import { getMentorAnalytics, getAnalyticsEntities } from '../controllers/mentor.analytics.controller.js';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';

const router = express.Router();

router.get("/profile", mentorAuth, getProfile);
router.put("/profile", mentorAuth, validateUpdateProfile, updateProfile);
router.get("/dashboard", mentorAuth, getDashboard);
router.get("/activities", mentorAuth, getActivities);
router.get("/analytics", authMiddleware, roleMiddleware("mentor", "admin"), getMentorAnalytics);
router.get("/analytics/entities", authMiddleware, roleMiddleware("mentor", "admin"), getAnalyticsEntities);

export default router;
