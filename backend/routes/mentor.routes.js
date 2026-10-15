import express from 'express';
import mentorAuth from '../middleware/mentorAuth.middleware.js';
import { getProfile, updateProfile, getDashboard, getActivities } from '../controllers/mentor.controller.js';
import { validateUpdateProfile } from '../validators/mentor.validator.js';

const router = express.Router();

router.get("/profile", mentorAuth, getProfile);
router.put("/profile", mentorAuth, validateUpdateProfile, updateProfile);
router.get("/dashboard", mentorAuth, getDashboard);
router.get("/activities", mentorAuth, getActivities);

export default router;
