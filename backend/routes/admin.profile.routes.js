import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';
import {
  getAdminProfile,
  updateAdminProfile
} from '../controllers/admin.profile.controller.js';

const router = express.Router();

router.use(authMiddleware, roleMiddleware('admin'));

router.get('/', getAdminProfile);
router.put('/', updateAdminProfile);

export default router;

