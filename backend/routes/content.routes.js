import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

import {
  createCourse,
  getCourses,
  getCourseById,
  updateCourse,
  deleteCourse,
  addModule,
  deleteModule,
  reorderLessons,
  addLesson,
  updateLesson,
  deleteLesson,
  moveLesson,
  updateModule,
  reorderModules,
  checkLessonAccess,
  addResource,
  deleteResource,
  uploadCourseThumbnail,
  getCourseStudentAccess,
  updateCourseStudentAccess,
  getCourseEnrollmentRequests,
  reviewCourseEnrollment,
} from "../controllers/content.controller.js";
import uploadCourseThumbnailMiddleware from "../src/middleware/courseThumbnailUpload.js";

import {
  validateCreateCourse,
  validateUpdateCourse,
  validateAddModule,
} from "../validators/content.validator.js";

const router = express.Router();

// Apply global authentication to all routes below
router.use(authMiddleware);

// ==========================================
// Student-Accessible Routes (Auth-Only)
// ==========================================
// This route is intentionally auth-only because it needs to be tested with a student token.
router.get("/lessons/:lessonId/check-access", checkLessonAccess);

// ==========================================
// Protected Routes (Mentor / Admin Only)
// ==========================================
// Apply role middleware for all subsequent routes
router.use(roleMiddleware("mentor", "admin"));

// Courses
router.post("/courses/thumbnail", uploadCourseThumbnailMiddleware, uploadCourseThumbnail);
router.post("/courses", validateCreateCourse, createCourse);
router.get("/courses", getCourses);
router.get("/courses/:courseId", getCourseById);
router.patch("/courses/:courseId", validateUpdateCourse, updateCourse);
router.get("/courses/:courseId/students", getCourseStudentAccess);
router.put("/courses/:courseId/students", updateCourseStudentAccess);
router.get("/courses/:courseId/enrollments", getCourseEnrollmentRequests);
router.patch("/courses/:courseId/enrollments/:enrollmentId", reviewCourseEnrollment);
router.delete("/courses/:courseId", deleteCourse);

// Modules
router.post("/courses/:courseId/modules", validateAddModule, addModule);
router.put("/courses/:courseId/modules/reorder", reorderModules);
router.patch("/modules/:moduleId", updateModule);
router.delete("/modules/:moduleId", deleteModule);

// Lessons
router.put("/modules/:moduleId/reorder", reorderLessons);
router.post("/modules/:moduleId/lessons", addLesson);
router.patch("/lessons/:lessonId", updateLesson);
router.patch("/lessons/:lessonId/module", moveLesson);
router.delete("/lessons/:lessonId", deleteLesson);

// Resources
router.post("/resources", addResource);
router.delete("/resources/:resourceId", deleteResource);

export default router;
