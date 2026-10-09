const express = require('express');
const { protect, authorize } = require('../../../middleware/auth.middleware');
const controller = require('../controllers/companyCandidate.controller');

const router = express.Router();

router.use(protect, authorize('company'));

router.get('/', controller.getCandidates);
router.get('/export', controller.exportCandidates);
router.patch('/bulk-shortlist', controller.bulkShortlistCandidates);
router.patch('/bulk-reject', controller.bulkRejectCandidates);
router.patch('/bulk-movestage', controller.bulkMoveCandidatesStage);
router.get('/:id', controller.getCandidateById);
router.patch('/:id/shortlist', controller.shortlistCandidate);
router.patch('/:id/reject', controller.rejectCandidate);
router.patch('/:id/movestage', controller.moveCandidateStage);

module.exports = router;
