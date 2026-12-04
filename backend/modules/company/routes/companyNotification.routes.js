import express from 'express';
import * as controller from '../controllers/companyNotification.controller.js';
import authMiddleware from '../../../middleware/authMiddleware.js';
import roleMiddleware from '../../../middleware/roleMiddleware.js';
import { notificationEmailRateLimiter } from '../../../middleware/rateLimit.middleware.js';

const router = express.Router();

router.use(authMiddleware, roleMiddleware('company'));

router.get('/', controller.getNotifications);
router.get('/unread-count', controller.getUnreadCount);
router.patch('/read-all', controller.markAllAsRead); // hamesha /:id/read se pehle
router.patch('/:id/read', controller.markAsRead);
router.post('/send', notificationEmailRateLimiter, controller.sendNotification);
router.post('/schedule', notificationEmailRateLimiter, controller.scheduleNotification);

export default router;
