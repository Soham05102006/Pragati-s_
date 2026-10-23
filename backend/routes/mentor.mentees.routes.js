import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import {
  getMentees,
  getMenteeProfile,
  updateMenteeNotes,
  getDirectMessages,
  sendDirectMessage,
  searchMentorEntities,
} from "../controllers/mentor.mentees.controller.js";

const router = express.Router();

// Global Mentor Search across mentees, projects, and activities
router.get("/search", authMiddleware, roleMiddleware("mentor", "admin"), searchMentorEntities);

// Fetch all mentees, stats, and progress
router.get("/mentees", authMiddleware, roleMiddleware("mentor", "admin"), getMentees);

// Fetch detailed profile for the slide drawer
router.get(
  "/mentees/:id/profile",
  authMiddleware,
  roleMiddleware("mentor", "admin"),
  getMenteeProfile
);

// Save updated mentor notes in the drawer
router.put(
  "/mentees/:id/notes",
  authMiddleware,
  roleMiddleware("mentor", "admin"),
  updateMenteeNotes
);

// Direct Messages endpoints for 1-on-1 mentor-student communication
router.get(
  "/messages/:studentId",
  authMiddleware,
  roleMiddleware("mentor", "admin"),
  getDirectMessages
);

router.post(
  "/messages/:studentId",
  authMiddleware,
  roleMiddleware("mentor", "admin"),
  sendDirectMessage
);

export default router;
