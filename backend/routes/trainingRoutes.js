const express = require('express');
const router = express.Router();
const {
  createCourse,
  listCourses,
  submitAssignment
} = require('../controllers/training.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const TrainingController = require('../controllers/trainingController');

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

module.exports = router;
