import express from "express";
const router = express.Router();

import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import { getDashboardData } from "../controllers/college.dashboard.controller.js";

router.get("/", authMiddleware, roleMiddleware("college", "admin"), getDashboardData);

export default router;