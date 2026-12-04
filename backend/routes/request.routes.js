import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';
import { optionalRequestAttachment } from '../middleware/requestAttachmentUpload.js';
import { VALID_ROLES } from '../constants/requestCategories.js';
import * as requestController from '../controllers/request.controller.js';
import {
  validateAddMessage,
  validateCreateRequest,
  validateUpdateStatus,
} from '../validators/request.validator.js';

const router = express.Router();

router.use(authMiddleware, roleMiddleware(...VALID_ROLES));

router.get('/metadata', requestController.getMetadata);
router.get('/stats', requestController.getStats);
router.get('/', requestController.listRequests);
router.post('/', optionalRequestAttachment, validateCreateRequest, requestController.createRequest);
router.get('/:id', requestController.getRequestById);
router.post('/:id/messages', optionalRequestAttachment, validateAddMessage, requestController.addRequestMessage);
router.patch('/:id/status', validateUpdateStatus, requestController.updateRequestStatus);
router.get('/:id/attachment', requestController.downloadAttachment);
router.get('/:id/messages/:messageId/attachment', requestController.downloadAttachment);

export default router;

