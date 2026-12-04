import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';
import * as controller from '../controllers/admin.college.controller.js';
import { verifyStudentProfile, registerStudentRoster } from '../controllers/admin.college.js';
import { validateRejectBody, validateSuspendBody } from '../validators/admin.college.validator.js';

const router = express.Router();

const isDevBypassAllowed = () =>
  process.env.NODE_ENV === 'development' &&
  process.env.ALLOW_DEV_AUTH_BYPASS === 'true';

const adminAuth = (req, res, next) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return authMiddleware(req, res, (err) => {
      if (err) return next(err);
      return roleMiddleware('admin')(req, res, next);
    });
  }
  // Explicit opt-in local development bypass only (never enabled in test/staging/production)
  if (isDevBypassAllowed()) {
    req.user = { id: 14, role: 'admin' };
    return next();
  }
  return authMiddleware(req, res, next);
};

const collegeOrAdminAuth = (req, res, next) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return authMiddleware(req, res, (err) => {
      if (err) return next(err);
      return roleMiddleware('college', 'admin')(req, res, next);
    });
  }
  if (isDevBypassAllowed()) {
    req.user = { id: 5, role: 'college' };
    return next();
  }
  return authMiddleware(req, res, next);
};

// Fixed-path routes must come BEFORE parameterized /:id routes
router.get('/needs-recruitment', adminAuth, controller.getCollegesNeedingDrives);
router.get('/rankings', adminAuth, controller.getCollegeRankings);
router.post('/generate-code', adminAuth, controller.generateCollegeCode);

// Standard college CRUD & actions
router.get('/', adminAuth, controller.listColleges);
router.post('/', adminAuth, controller.createCollege);
router.get('/:id', adminAuth, controller.getCollegeById);
router.get('/:id/stats', adminAuth, controller.getCollegeStats);
router.put('/:id/approve', adminAuth, controller.approveCollege);
router.put('/:id/reject', adminAuth, validateRejectBody, controller.rejectCollege);
router.put('/:id/suspend', adminAuth, validateSuspendBody, controller.suspendCollege);
router.patch('/:id/college-code', adminAuth, controller.assignCollegeCode);
router.put('/:id/college-code', adminAuth, controller.assignCollegeCode);

// Legacy onboarding/roster endpoints
router.post('/verify', collegeOrAdminAuth, verifyStudentProfile);
router.post('/roster', collegeOrAdminAuth, registerStudentRoster);

export default router;
