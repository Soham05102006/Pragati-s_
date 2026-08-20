import Joi from "joi";

const certificateGenerationSchema = Joi.object({
  courseName: Joi.string().trim().required(),
  templateId: Joi.number().integer().positive().optional(),
  issueDate: Joi.date().optional(),
  courseCompletion: Joi.boolean().optional(),
  assessmentCompletion: Joi.boolean().optional(),
  projectCompletion: Joi.boolean().optional(),
});

const certificateIdParamSchema = Joi.object({
  certificateId: Joi.number().integer().positive().required(),
});

const certificateNumberParamSchema = Joi.object({
  certificateNumber: Joi.string().trim().required(),
});

export const validateCertificateGeneration = (req, res, next) => {
  const { error, value } = certificateGenerationSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    return res.status(400).json({ success: false, message: error.details.map((d) => d.message).join(", ") });
  }

  req.validatedBody = value;
  next();
};

export const validateCertificateIdParam = (req, res, next) => {
  const { error, value } = certificateIdParamSchema.validate(req.params, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    return res.status(400).json({ success: false, message: error.details.map((d) => d.message).join(", ") });
  }

  req.validatedParams = value;
  next();
};

export const validateCertificateNumberParam = (req, res, next) => {
  const { error, value } = certificateNumberParamSchema.validate(req.params, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    return res.status(400).json({ success: false, message: error.details.map((d) => d.message).join(", ") });
  }

  req.validatedParams = value;
  next();
};

export default {
  validateCertificateGeneration,
  validateCertificateIdParam,
  validateCertificateNumberParam,
};
