// college.department.route.js

import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import * as validator from "../validators/college.department.validator.js";
import * as controller from "../controllers/college.department.controller.js";
import * as courseController from "../controllers/college.course.controller.js";

const router = express.Router();

// ------------------------------------------------------------
// Protected read endpoints (strictly scoped to authenticated college/admin roles)
// NOTE: '/search' is declared BEFORE '/:id' so Express doesn't
// mistake "search" for a department id.
// ------------------------------------------------------------
router.get("/search", authMiddleware, roleMiddleware("admin", "hod", "college"), controller.searchDepartments);
router.get("/", authMiddleware, roleMiddleware("admin", "hod", "college"), controller.getDepartments);
router.get("/:id", authMiddleware, roleMiddleware("admin", "hod", "college"), controller.getDepartmentById);
router.get("/:id/courses", authMiddleware, roleMiddleware("admin", "hod", "college"), courseController.getCoursesByDepartment);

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