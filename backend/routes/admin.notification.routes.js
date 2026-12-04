import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';
import {
  listNotificationsController,
  sendNotificationController,
  scheduleNotificationController,
  listTemplatesController,
  createTemplateController,
  deleteTemplateController,
  getNotificationByIdController,
  getNotificationRecipientsController,
  searchNotificationUsersController,
  getEmailLogsController,
} from '../controllers/admin.notification.controller.js';
import { notificationEmailRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  validateSendNotification,
  validateScheduleNotification,
  validateTemplate,
} from '../validators/admin.notification.validator.js';

const router = express.Router();

router.use(authMiddleware, roleMiddleware('admin'));

router.get('/', listNotificationsController);
router.post('/send', notificationEmailRateLimiter, validateSendNotification, sendNotificationController);
router.post('/schedule', notificationEmailRateLimiter, validateScheduleNotification, scheduleNotificationController);
router.get('/email-logs', getEmailLogsController);
router.get('/templates', listTemplatesController);
router.post('/templates', validateTemplate, createTemplateController);
router.delete('/templates/:id', deleteTemplateController);
router.get('/users/search', searchNotificationUsersController);
router.get('/:id', getNotificationByIdController);
router.get('/:id/recipients', getNotificationRecipientsController);

export default router;
