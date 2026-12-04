import Joi from 'joi';
import { REQUEST_PRIORITIES, REQUEST_STATUSES, VALID_ROLES } from '../constants/requestCategories.js';

const createRequestSchema = Joi.object({
  title: Joi.string().trim().min(3).max(200).required(),
  category: Joi.string().trim().min(2).max(100).required(),
  subject: Joi.string().trim().min(3).max(200).required(),
  description: Joi.string().trim().min(5).max(5000).required(),
  priority: Joi.string().valid(...REQUEST_PRIORITIES).default('Medium'),
  receiverRole: Joi.string().trim().lowercase().valid(...VALID_ROLES, 'all', 'multiple').optional(),
  receiverUserId: Joi.alternatives().try(Joi.number().integer().positive(), Joi.string().pattern(/^\d+$/)).optional(),
  recipientUserIds: Joi.alternatives().try(
    Joi.array().items(Joi.number().integer().positive()),
    Joi.string()
  ).optional(),
  targetRole: Joi.string().trim().lowercase().valid(...VALID_ROLES, 'all').optional(),
  isGroupNotice: Joi.alternatives().try(Joi.boolean(), Joi.string().valid('true', 'false')).optional(),
});

const addMessageSchema = Joi.object({
  message: Joi.string().trim().min(1).max(5000).required(),
});

const updateStatusSchema = Joi.object({
  status: Joi.string().valid(...REQUEST_STATUSES).required(),
});

const formatValidationError = (error) => {
  const err = new Error(error.details.map((d) => d.message.replace(/"/g, '')).join('; '));
  err.statusCode = 400;
  return err;
};

export const validateCreateRequest = (req, _res, next) => {
  const body = { ...req.body };
  if (typeof body.recipientUserIds === 'string') {
    try {
      const parsed = JSON.parse(body.recipientUserIds);
      body.recipientUserIds = parsed;
    } catch {
      body.recipientUserIds = body.recipientUserIds
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
        .map(Number);
    }
  }
  if (body.isGroupNotice === 'true') body.isGroupNotice = true;
  if (body.isGroupNotice === 'false') body.isGroupNotice = false;

  const { error, value } = createRequestSchema.validate(body, { abortEarly: false, stripUnknown: true });
  if (error) return next(formatValidationError(error));
  req.validatedBody = value;
  return next();
};

export const validateAddMessage = (req, _res, next) => {
  const { error, value } = addMessageSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) return next(formatValidationError(error));
  req.validatedBody = value;
  return next();
};

export const validateUpdateStatus = (req, _res, next) => {
  const { error, value } = updateStatusSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) return next(formatValidationError(error));
  req.validatedBody = value;
  return next();
};

