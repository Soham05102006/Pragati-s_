import express from 'express';
const router = express.Router();
import {
  createAssessment,
  listAssessments,
  submitAssessment
} from '../controllers/admin.assessment.js';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';

router.post('/', authMiddleware, roleMiddleware('admin', 'mentor'), createAssessment);
router.get('/', authMiddleware, listAssessments);
router.post('/submit', authMiddleware, roleMiddleware('student'), submitAssessment);

export default router;
