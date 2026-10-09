const express = require('express');
const { protect, authorize } = require('../../../middleware/auth.middleware');
const controller = require('../controllers/companyReports.controller');

const router = express.Router();

// Apply auth and company role check
router.use(protect, authorize('company'));

router.get('/kpis', controller.getKPIs);
router.get('/funnel', controller.getFunnel);
router.get('/trends', controller.getTrends);
router.get('/college-performance', controller.getCollegePerformance);
router.get('/export', controller.exportPerformanceReport);

module.exports = router;
