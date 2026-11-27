import express from "express";
const router = express.Router();

import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

import {
  getCollegeProfile,
  updateCollegeProfile,
  createCollegeProfile
} from "../controllers/college.profile.controller.js";

router.get(
  "/",
  authMiddleware,
  roleMiddleware("college", "admin"),
  getCollegeProfile
);

router.put(
  "/",
  authMiddleware,
  roleMiddleware("college", "admin"),
  updateCollegeProfile
);

router.post(
  "/",
  authMiddleware,
  roleMiddleware("college", "admin"),
  createCollegeProfile
);

export default router;
