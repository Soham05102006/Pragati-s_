import express from 'express';
import {
  getDisputes,
  getDispute,
  reviewDispute,
  resolveDispute,
  escalateDispute,
  addDisputeNote,
} from '../controllers/admin.dispute.controller.js';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';

const router = express.Router();

// Strict admin authorization: all endpoints under /api/v1/admin/disputes require authenticated admin
router.use(authMiddleware, roleMiddleware('admin'));

router.get('/', getDisputes);
router.get('/:id', getDispute);
router.patch('/:id/review', reviewDispute);
router.patch('/:id/resolve', resolveDispute);
router.put('/:id/resolve', resolveDispute);
router.patch('/:id/escalate', escalateDispute);
router.post('/:id/notes', addDisputeNote);

export default router;
