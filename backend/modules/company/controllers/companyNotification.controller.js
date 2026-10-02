const { pool } = require('../../../config/db');
const { resolveUserIntId } = require('../../../utils/userResolver');
const service = require('../services/companyNotification.service');

const VALID_RECIPIENT_GROUPS = ['all', 'shortlisted', 'interview', 'offer', 'custom'];

const validateRecipient = (body) => {
  if (!body || typeof body !== 'object') {
    return { valid: false, message: 'Please select a recipient' };
  }

  const recipient = body.recipientGroup !== undefined
    ? body.recipientGroup
    : (body.recipient !== undefined ? body.recipient : body.recipientId);

  if (recipient === undefined || recipient === null || (typeof recipient === 'string' && recipient.trim() === '')) {
    return { valid: false, message: 'Please select a recipient' };
  }

  if (typeof recipient === 'string') {
    const trimmed = recipient.trim().toLowerCase();
    if (VALID_RECIPIENT_GROUPS.includes(trimmed)) {
      return { valid: true, value: trimmed };
    }
    if (/^\d+$/.test(trimmed) || /^[0-9a-fA-F-]{36}$/.test(trimmed)) {
      return { valid: true, value: trimmed };
    }
    return { valid: false, message: 'Invalid recipient specified' };
  }

  if (typeof recipient === 'number' && Number.isInteger(recipient) && recipient > 0) {
    return { valid: true, value: recipient };
  }

  return { valid: false, message: 'Invalid recipient specified' };
};

// Helper to retrieve company ID for logged-in user
const getCompanyIdAndUser = async (req) => {
  if (!req.user) return { companyId: null, intUserId: null };
  const userId = req.user.id || req.user.userId;
  const intUserId = await resolveUserIntId(userId);
  if (!intUserId) return { companyId: null, intUserId: null };
  try {
    const result = await pool.query('SELECT id FROM companies WHERE user_id = $1', [intUserId]);
    return { companyId: result.rows[0]?.id || intUserId, intUserId };
  } catch (err) {
    return { companyId: intUserId, intUserId };
  }
};

const getNotifications = async (req, res, next) => {
  try {
    const { companyId, intUserId } = await getCompanyIdAndUser(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const data = await service.listNotifications(intUserId);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const sendNotification = async (req, res, next) => {
  try {
    const recipientValidation = validateRecipient(req.body);
    if (!recipientValidation.valid) {
      return res.status(400).json({
        success: false,
        error: recipientValidation.message,
        message: recipientValidation.message
      });
    }

    const { companyId, intUserId } = await getCompanyIdAndUser(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const result = await service.sendNotification(companyId, intUserId, {
      ...req.body,
      recipientGroup: recipientValidation.value
    });
    return res.status(200).json(result);
  } catch (error) {
    if (error.message === 'Please select a recipient' || error.message === 'Invalid recipient specified') {
      return res.status(400).json({ success: false, error: error.message, message: error.message });
    }
    next(error);
  }
};

const scheduleNotification = async (req, res, next) => {
  try {
    const recipientValidation = validateRecipient(req.body);
    if (!recipientValidation.valid) {
      return res.status(400).json({
        success: false,
        error: recipientValidation.message,
        message: recipientValidation.message
      });
    }

    const { companyId, intUserId } = await getCompanyIdAndUser(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const result = await service.scheduleNotification(companyId, intUserId, {
      ...req.body,
      recipientGroup: recipientValidation.value
    });
    return res.status(200).json(result);
  } catch (error) {
    if (error.message === 'Please select a recipient' || error.message === 'Invalid recipient specified') {
      return res.status(400).json({ success: false, error: error.message, message: error.message });
    }
    next(error);
  }
};

module.exports = {
  getCompanyIdAndUser,
  validateRecipient,
  getNotifications,
  sendNotification,
  scheduleNotification
};
