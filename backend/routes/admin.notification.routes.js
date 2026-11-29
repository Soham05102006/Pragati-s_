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
} from '../controllers/admin.notification.controller.js';
import {
  validateSendNotification,
  validateScheduleNotification,
  validateTemplate,
} from '../validators/admin.notification.validator.js';

const router = express.Router();

router.use(authMiddleware, roleMiddleware('admin'));

router.get('/', listNotificationsController);
router.post('/send', validateSendNotification, sendNotificationController);
router.post('/schedule', validateScheduleNotification, scheduleNotificationController);
router.get('/templates', listTemplatesController);
router.post('/templates', validateTemplate, createTemplateController);
router.delete('/templates/:id', deleteTemplateController);
router.get('/users/search', searchNotificationUsersController);
router.get('/:id', getNotificationByIdController);
router.get('/:id/recipients', getNotificationRecipientsController);

export default router;
