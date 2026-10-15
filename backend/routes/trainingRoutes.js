import express from 'express';
const router = express.Router();
import {
  createCourse,
  listCourses,
  submitAssignment
} from '../controllers/training.controller.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import TrainingController from '../controllers/trainingController.js';

// Legacy LMS & Course routes
router.post('/course', protect, authorize('mentor', 'admin'), createCourse);
router.get('/courses', protect, listCourses);
router.post('/assignment/submit', protect, authorize('student'), submitAssignment);

// Company Training Coordination routes
router.get('/stats', TrainingController.getTrainingStats);
router.get('/mentors', TrainingController.getMentors);
router.get('/', TrainingController.getTrainingPrograms);
router.get('/:id', TrainingController.getTrainingById);
router.get('/:id/progress', TrainingController.getProgressAnalytics);

// Candidate management for a program
router.get('/:id/candidates', TrainingController.getCandidates);
router.post('/:id/candidates', TrainingController.addCandidate);
router.delete('/:id/candidates/:candidateId', TrainingController.removeCandidate);

// Mentor assignment
router.patch('/:id/assign-mentor', TrainingController.assignMentor);
router.patch('/:id/assignmentor', TrainingController.assignMentor);

// Update and Delete training program
router.put('/:id', TrainingController.updateTrainingProgram);
router.patch('/:id', TrainingController.updateTrainingProgram);
router.delete('/:id', TrainingController.deleteTrainingProgram);

export default router;
