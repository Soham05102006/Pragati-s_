// college.department.route.js

import express from "express";

import authMiddleware, { optionalAuthMiddleware } from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import * as validator from "../validators/college.department.validator.js";
import * as controller from "../controllers/college.department.controller.js";
import * as courseController from "../controllers/college.course.controller.js";

const router = express.Router();

// ------------------------------------------------------------
// Read endpoints (optional auth attaches college context when available)
// NOTE: '/search' is declared BEFORE '/:id' so Express doesn't
// mistake "search" for a department id.
// ------------------------------------------------------------
router.get("/search", optionalAuthMiddleware, controller.searchDepartments);
router.get("/", optionalAuthMiddleware, controller.getDepartments);
router.get("/:id", optionalAuthMiddleware, controller.getDepartmentById);
router.get("/:id/courses", optionalAuthMiddleware, courseController.getCoursesByDepartment);

// ------------------------------------------------------------
// Protected write endpoints
// ------------------------------------------------------------
router.post(
  "/",
  authMiddleware,
  roleMiddleware("admin", "hod", "college"),
  validator.sanitizeInput,
  validator.validateRequestBody,
  validator.validateDepartment,
  controller.createDepartment
);

router.put(
  "/:id",
  authMiddleware,
  roleMiddleware("admin", "hod", "college"),
  validator.sanitizeInput,
  validator.validateRequestBody,
  validator.validateDepartmentUpdate,
  controller.updateDepartment
);

router.delete("/:id", authMiddleware, roleMiddleware("admin", "college"), controller.deleteDepartment);

export default router;