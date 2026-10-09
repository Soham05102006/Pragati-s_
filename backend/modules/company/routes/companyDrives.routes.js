const express = require('express');
const { protect, authorize } = require('../../../middleware/auth.middleware');
const controller = require('../controllers/companyDrives.controller');

const router = express.Router();

router.use(protect, authorize('company'));

router.get('/', controller.listDrives);
router.post('/', controller.createDrive);
router.get('/:id', controller.getDriveById);
router.put('/:id', controller.updateDrive);
router.patch('/:id/close', controller.closeDrive);
router.patch('/:id/pause', controller.pauseDrive);
router.get('/:id/candidates', controller.listCandidates);

module.exports = router;
