import express from 'express';
const router = express.Router();
import {
  createAssessment,
  listAssessments,
  getAssessmentById,
  submitAssessment,
  updateAssessment,
  publishAssessment,
  archiveAssessment,
  restoreAssessment,
  addQuestionToAssessment,
  updateQuestionInAssessment,
  deleteQuestionFromAssessment,
  assignAssessmentToDrive
} from '../controllers/admin.assessment.js';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';

router.post('/', authMiddleware, roleMiddleware('admin', 'mentor'), createAssessment);
router.get('/', authMiddleware, listAssessments);
router.get('/:id', authMiddleware, getAssessmentById);
router.put('/:id', authMiddleware, roleMiddleware('admin', 'mentor'), updateAssessment);
router.patch('/:id/publish', authMiddleware, roleMiddleware('admin', 'mentor'), publishAssessment);
router.patch('/:id/archive', authMiddleware, roleMiddleware('admin', 'mentor'), archiveAssessment);
router.patch('/:id/restore', authMiddleware, roleMiddleware('admin', 'mentor'), restoreAssessment);
router.post('/submit', authMiddleware, roleMiddleware('student'), submitAssessment);

// Question sub-resource handlers (JSONB array)
router.post('/:id/questions', authMiddleware, roleMiddleware('admin', 'mentor'), addQuestionToAssessment);
router.put('/:id/questions/:questionId', authMiddleware, roleMiddleware('admin', 'mentor'), updateQuestionInAssessment);
router.delete('/:id/questions/:questionId', authMiddleware, roleMiddleware('admin', 'mentor'), deleteQuestionFromAssessment);

// Drive assignment
router.post('/:id/assign', authMiddleware, roleMiddleware('admin', 'mentor'), assignAssessmentToDrive);

export default router;
