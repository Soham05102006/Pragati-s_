import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';
import * as controller from '../controllers/college.mentor.controller.js';

const router = express.Router();

router.use(authMiddleware, roleMiddleware('college'));

router.get('/generate-code', controller.generateMentorCode);
router.get('/', controller.listMentors);
router.post('/', controller.createMentor);
router.put('/:id', controller.updateMentor);
router.patch('/:id/status', controller.toggleMentorStatus);

export default router;

