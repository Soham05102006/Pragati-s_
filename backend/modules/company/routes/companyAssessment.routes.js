import express from 'express';
import authMiddleware from '../../../middleware/authMiddleware.js';
import roleMiddleware from '../../../middleware/roleMiddleware.js';
import * as controller from '../controllers/companyAssessment.controller.js';

const router = express.Router();

router.use(authMiddleware, roleMiddleware('company'));

router.get('/', controller.getAssessments);
router.post('/', controller.createAssessment);
router.get('/:id', controller.getAssessmentById);
router.put('/:id', controller.updateAssessment);
router.delete('/:id', controller.deleteAssessment);
router.patch('/:id/assign', controller.assignAssessment);

export default router;
