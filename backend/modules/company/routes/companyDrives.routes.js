import express from 'express';
import authMiddleware from '../../../middleware/authMiddleware.js';
import roleMiddleware from '../../../middleware/roleMiddleware.js';
import * as controller from '../controllers/companyDrives.controller.js';

const router = express.Router();

router.use(authMiddleware, roleMiddleware('company'));

router.get('/', controller.listDrives);
router.post('/', controller.createDrive);
router.get('/:id', controller.getDriveById);
router.put('/:id', controller.updateDrive);
router.delete('/:id', controller.deleteDrive);
router.patch('/:id/close', controller.closeDrive);
router.patch('/:id/pause', controller.pauseDrive);
router.patch('/:id/activate', controller.activateDrive);
router.get('/:id/candidates', controller.listCandidates);

export default router;