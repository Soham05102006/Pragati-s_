import express from 'express';
import { handleResendWebhook } from '../controllers/resendWebhook.controller.js';

const router = express.Router();

router.post('/resend', express.raw({ type: 'application/json' }), handleResendWebhook);

export default router;

