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
  roleMiddleware("college"),
  getCollegeProfile
);

router.put(
  "/",
  authMiddleware,
  roleMiddleware("college"),
  updateCollegeProfile
);

router.post(
  "/",
  authMiddleware,
  roleMiddleware("college"),
  createCollegeProfile
);

export default router;
