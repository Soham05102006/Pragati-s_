import express from 'express';
import {
  submitTicket,
  getTickets,
  getTicketDetails,
} from '../controllers/college.support.controller.js';
import authMiddleware, { optionalAuthMiddleware } from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';

const router = express.Router();

// Submit support ticket (authenticated or optional auth for help desk submission)
router.post('/', optionalAuthMiddleware, submitTicket);

// List tickets for authenticated college
router.get('/', authMiddleware, roleMiddleware('college'), getTickets);

// Get single ticket details
router.get('/:id', authMiddleware, roleMiddleware('college'), getTicketDetails);

export default router;
