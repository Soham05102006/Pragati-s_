import { Router } from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import {
  getStudents,
  getStudentById,
  generateStudentCode,
  createStudent,
  updateStudent,
  deleteStudent,
  searchStudents,
  filterStudents,
  getStudentStatistics,
  getEligiblePool,
  getAcademicDetails,
  updateAcademicDetails,
  getStudentSkills,
  addStudentSkill,
  deleteStudentSkill,
  getStudentPlacement,
} from '../controllers/student.controller.js';

const router = Router();

// All student routes require authentication
router.use(authMiddleware);

// ─── Search & Filter & Statistics & Eligible Pool (before /:id) ───────────────
router.get('/search', searchStudents);
router.get('/filter', filterStudents);
router.get('/statistics', getStudentStatistics);
router.get('/eligible-pool', getEligiblePool);   // ← nomination pool from students table
router.get('/generate-code', generateStudentCode);

// ─── Student CRUD ─────────────────────────────────────────────────────────────
router.get('/', getStudents);
router.post('/', createStudent);
router.get('/:id', getStudentById);
router.put('/:id', updateStudent);
router.delete('/:id', deleteStudent);

// ─── Academic Details ─────────────────────────────────────────────────────────
router.get('/:id/academic', getAcademicDetails);
router.put('/:id/academic', updateAcademicDetails);

// ─── Skills ───────────────────────────────────────────────────────────────────
router.get('/:id/skills', getStudentSkills);
router.post('/:id/skills', addStudentSkill);
router.delete('/:id/skills/:skillId', deleteStudentSkill);

// ─── Placement History ────────────────────────────────────────────────────────
router.get('/:id/placement', getStudentPlacement);

export default router;
