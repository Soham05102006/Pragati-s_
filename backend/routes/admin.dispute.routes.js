// backend/routes/admin.dispute.routes.js

import express from 'express';
const router = express.Router();

import {
  getDisputes,
  getDispute,
  reviewDispute,
  resolveDispute,
  escalateDispute,
  addDisputeNote,
} from '../controllers/admin.dispute.controller.js';
import {
  validateDisputeId,
  validateResolveDispute,
  validateEscalateDispute,
  validateAddDisputeNote,
} from '../validators/admin.dispute.validator.js';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';

// All dispute management endpoints are restricted to authenticated administrators
router.use(authMiddleware);
router.use(roleMiddleware('admin'));

// Listing & Details
router.get('/', getDisputes);
router.get('/:id', validateDisputeId, getDispute);

// Lifecycle Transitions
router.patch('/:id/review', validateDisputeId, reviewDispute);
router.patch('/:id/resolve', validateDisputeId, validateResolveDispute, resolveDispute);
router.patch('/:id/escalate', validateDisputeId, validateEscalateDispute, escalateDispute);

// Internal Notes
router.post('/:id/notes', validateDisputeId, validateAddDisputeNote, addDisputeNote);

export default router;
