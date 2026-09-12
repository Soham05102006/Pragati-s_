const express = require("express");
const mentorAuth = require("../middleware/mentorAuth.middleware");
const { getProfile, updateProfile, getActivities } = require("../controllers/mentor.controller");
const { getDashboard } = require("../controllers/dashboardController");
const { validateUpdateProfile } = require("../validators/mentor.validator");

const router = express.Router();

router.get("/profile", mentorAuth, getProfile);
router.put("/profile", mentorAuth, validateUpdateProfile, updateProfile);
router.get("/dashboard", mentorAuth, getDashboard);
router.get("/activities", mentorAuth, getActivities);

module.exports = router;