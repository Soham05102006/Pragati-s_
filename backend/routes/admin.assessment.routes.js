import express from 'express';
const router = express.Router();
import {
  createAssessment,
  listAssessments,
  getAssessmentById,
  submitAssessment,
  updateAssessment,
  publishAssessment,
  archiveAssessment
} from '../controllers/admin.assessment.js';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';

router.post('/', authMiddleware, roleMiddleware('admin', 'mentor'), createAssessment);
router.get('/', authMiddleware, listAssessments);
router.get('/:id', authMiddleware, getAssessmentById);
router.put('/:id', authMiddleware, roleMiddleware('admin', 'mentor'), updateAssessment);
router.patch('/:id/publish', authMiddleware, roleMiddleware('admin', 'mentor'), publishAssessment);
router.patch('/:id/archive', authMiddleware, roleMiddleware('admin', 'mentor'), archiveAssessment);
router.post('/submit', authMiddleware, roleMiddleware('student'), submitAssessment);

export default router;
