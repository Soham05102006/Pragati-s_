const express = require('express');
const controller = require('../controllers/companyDashboard.controller');
const { protect, authorize } = require('../../../middleware/auth.middleware');

const router = express.Router();

// Apply auth and company role check
router.use(protect, authorize('company'));

router.get('/stats', controller.getStats);
router.get('/funnel', controller.getFunnel);
router.get('/college-stats', controller.getCollegeStats);
router.get('/activity', controller.getActivity);

module.exports = router;
