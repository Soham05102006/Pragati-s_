const express = require('express');
const { protect, authorize } = require('../../../middleware/auth.middleware');
const controller = require('../controllers/companyAssessment.controller');

const router = express.Router();

router.use(protect, authorize('company'));

router.get('/', controller.getAssessments);
router.post('/', controller.createAssessment);
router.get('/:id', controller.getAssessmentById);
router.put('/:id', controller.updateAssessment);
router.delete('/:id', controller.deleteAssessment);
router.patch('/:id/assign', controller.assignAssessment);

module.exports = router;