// admin.course.routes.js — CommonJS compatible

import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';
import * as AdminCourseController from '../controllers/admin.course.controller.js';

const router = express.Router();

// Protect all admin course routes with admin authentication & authorization
router.use(authMiddleware, roleMiddleware('admin'));

// GET /api/v1/admin/courses          - list all courses
router.get('/', AdminCourseController.listCourses);

// GET /api/v1/admin/courses/stats    - training stats
router.get('/stats', AdminCourseController.getTrainingStats);

// GET /api/v1/admin/courses/mentors  - mentors list
router.get('/mentors', AdminCourseController.getMentors);

// GET /api/v1/admin/courses/:id/analytics - course analytics
router.get('/:id/analytics', AdminCourseController.getCourseAnalytics);

// GET /api/v1/admin/courses/:id      - course detail
router.get('/:id', AdminCourseController.getCourseById);

// POST /api/v1/admin/courses         - create course
router.post('/', AdminCourseController.createCourse);

// PUT /api/v1/admin/courses/:id      - update course
router.put('/:id', AdminCourseController.updateCourse);

// PUT /api/v1/admin/courses/:id/status - update status
router.put('/:id/status', AdminCourseController.updateCourseStatus);

// PATCH /api/v1/admin/courses/:id/assign-mentor
router.patch('/:id/assign-mentor', AdminCourseController.assignMentor);
router.put('/:id/mentor', AdminCourseController.assignMentor);

// DELETE /api/v1/admin/courses/:id   - archive/delete course
router.delete('/:id', AdminCourseController.archiveCourse);
router.patch('/:id/archive', AdminCourseController.archiveCourse);

// Modules
router.post('/:id/modules', AdminCourseController.addModule);
router.put('/:id/modules/:moduleId', AdminCourseController.updateModule);
router.delete('/:id/modules/:moduleId', AdminCourseController.deleteModule);

export default router;
