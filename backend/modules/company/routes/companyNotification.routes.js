const express = require('express');
const controller = require('../controllers/companyNotification.controller');
const { protect, authorize } = require('../../../middleware/auth.middleware');

const router = express.Router();

router.use(protect, authorize('company'));

router.get('/', controller.getNotifications);
router.post('/send', controller.sendNotification);
router.post('/schedule', controller.scheduleNotification);

module.exports = router;
