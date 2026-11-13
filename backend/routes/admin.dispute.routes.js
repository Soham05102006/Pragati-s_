import express from 'express';
const router = express.Router();
import {
  createDispute,
  listDisputes,
  getDisputeById,
  resolveDispute
} from '../controllers/admin.dispute.js';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';

router.post('/', authMiddleware, roleMiddleware('student'), createDispute);
router.get('/', authMiddleware, roleMiddleware('admin', 'student'), listDisputes);
router.get('/:id', authMiddleware, roleMiddleware('admin', 'student'), getDisputeById);
router.put('/:id/resolve', authMiddleware, roleMiddleware('admin'), resolveDispute);

export default router;
