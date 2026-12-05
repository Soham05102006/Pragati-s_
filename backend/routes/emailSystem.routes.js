import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import roleMiddleware from '../middleware/roleMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimit.middleware.js';
import * as emailController from '../controllers/emailSystem.controller.js';

const router = express.Router();

const emailSendLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyPrefix: 'email-send',
  message: 'Email send rate limit exceeded. Please wait before sending more campaigns.',
});

const aiAssistLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 40,
  keyPrefix: 'email-ai',
  message: 'AI assistant rate limit exceeded. Please wait a moment.',
});

// OAuth callback uses signed state token instead of Bearer header
router.get('/gmail/callback', emailController.gmailOAuthCallback);

// All other endpoints require authenticated Admin or Company user
router.use(authMiddleware, roleMiddleware('admin', 'company'));

router.get('/gmail/status', emailController.getGmailStatus);
router.get('/gmail/connect-url', emailController.getGmailConnectUrl);
router.post('/gmail/disconnect', emailController.disconnectGmailAccount);

router.get('/recipients', emailController.getRecipients);
router.get('/templates', emailController.getTemplates);
router.post('/ai/assist', aiAssistLimiter, emailController.aiAssist);

router.post('/send', emailSendLimiter, emailController.sendEmail);

router.get('/history', emailController.getHistory);
router.get('/history/:id', emailController.getHistoryDetail);
router.post('/history/:id/retry', emailSendLimiter, emailController.retryEmail);

router.get('/drafts', emailController.getDrafts);
router.post('/drafts', emailController.upsertDraft);
router.delete('/drafts/:id', emailController.removeDraft);

export default router;

