import express from 'express';
const router = express.Router();
import {
  listCompanies,
  approveCompany,
  createRecruitmentDrive,
  listDrives,
  applyToDrive,
  scheduleInterview,
  updateInterview,
  listInterviews,
  getInterview,
  deleteInterview,
  getCompanySettings,
  updateCompanySettings
} from '../controllers/company.controller.js';
import { protect, authorize } from '../middleware/auth.middleware.js';

router.get('/', protect, authorize('admin'), listCompanies);
router.put('/:id/approve', protect, authorize('admin'), approveCompany);
router.post('/drive', protect, authorize('company'), createRecruitmentDrive);
router.get('/drives', protect, listDrives);
router.post('/drives/:id/apply', protect, authorize('student'), applyToDrive);

// Settings routes
router.get('/settings', protect, authorize('company'), getCompanySettings);
router.put('/settings', protect, authorize('company'), updateCompanySettings);

// Interview management routes
router.post('/interview', protect, authorize('company', 'admin'), scheduleInterview);
router.post('/interviews', protect, authorize('company', 'admin'), scheduleInterview);
router.get('/interviews', protect, authorize('company', 'admin', 'student'), listInterviews);
router.get('/interview', protect, authorize('company', 'admin', 'student'), listInterviews);
router.get('/interview/:id', protect, authorize('company', 'admin', 'student'), getInterview);
router.get('/interviews/:id', protect, authorize('company', 'admin', 'student'), getInterview);
router.put('/interview/:id', protect, authorize('company', 'admin'), updateInterview);
router.put('/interviews/:id', protect, authorize('company', 'admin'), updateInterview);
router.delete('/interview/:id', protect, authorize('company', 'admin'), deleteInterview);
router.delete('/interviews/:id', protect, authorize('company', 'admin'), deleteInterview);

export default router;

