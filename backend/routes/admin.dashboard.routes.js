import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';
import {
  getDashboardStats,
  getDashboardFunnel,
  getDashboardCompanyStats,
  getDashboardCollegePerformance,
  getDashboardActivityFeed,
  getDashboardExtendedAnalytics,
} from '../controllers/admin.dashboard.controller.js';
import { getSystemStats } from '../controllers/admin.dashboard.js';

const router = express.Router();

const adminAuth = (req, res, next) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return authMiddleware(req, res, (err) => {
      if (err) return next(err);
      return roleMiddleware('admin')(req, res, next);
    });
  }
  // Explicit opt-in local development bypass only (never enabled in test/staging/production)
  if (
    process.env.NODE_ENV === 'development' &&
    process.env.ALLOW_DEV_AUTH_BYPASS === 'true'
  ) {
    req.user = { id: 14, role: 'admin' };
    return next();
  }
  return authMiddleware(req, res, next);
};

router.get('/stats', adminAuth, getDashboardStats);
router.get('/funnel', adminAuth, getDashboardFunnel);
router.get('/company-stats', adminAuth, getDashboardCompanyStats);
router.get('/college-performance', adminAuth, getDashboardCollegePerformance);
router.get('/activity-feed', adminAuth, getDashboardActivityFeed);
router.get('/analytics', adminAuth, getDashboardExtendedAnalytics);
router.get('/', adminAuth, getSystemStats);

export default router;
