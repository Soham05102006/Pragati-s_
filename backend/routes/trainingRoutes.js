import express from 'express';
const router = express.Router();
import {
  createCourse,
  listCourses,
  submitAssignment
} from '../controllers/training.controller.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';
import TrainingController from '../controllers/trainingController.js';

// Legacy LMS & Course routes
router.post('/course', protect, authorize('mentor', 'admin'), createCourse);
router.get('/courses', protect, listCourses);
router.post('/assignment/submit', protect, authorize('student'), submitAssignment);

// Company & Mentor Training Coordination routes
router.use(authMiddleware, roleMiddleware('company', 'admin', 'mentor'));

router.get('/stats', TrainingController.getTrainingStats);
router.get('/mentors', roleMiddleware('company', 'admin'), TrainingController.getMentors);
router.get('/', TrainingController.getTrainingPrograms);
router.get('/:id', TrainingController.getTrainingById);
router.get('/:id/progress', TrainingController.getProgressAnalytics);

// Candidate management & mentor feedback for a program
router.get('/:id/candidates', TrainingController.getCandidates);
router.post('/:id/candidates', roleMiddleware('company', 'admin'), TrainingController.addCandidate);
router.delete('/:id/candidates/:candidateId', roleMiddleware('company', 'admin'), TrainingController.removeCandidate);
router.post('/:id/feedback', roleMiddleware('mentor', 'admin'), TrainingController.submitMentorFeedback);

// Mentor assignment
router.patch('/:id/assign-mentor', roleMiddleware('company', 'admin'), TrainingController.assignMentor);
router.patch('/:id/assignmentor', roleMiddleware('company', 'admin'), TrainingController.assignMentor);

// Update and Delete training program
router.put('/:id', roleMiddleware('company', 'admin'), TrainingController.updateTrainingProgram);
router.patch('/:id', roleMiddleware('company', 'admin'), TrainingController.updateTrainingProgram);
router.delete('/:id', roleMiddleware('company', 'admin'), TrainingController.deleteTrainingProgram);

export default router;
