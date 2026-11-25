// admin.dispute.validator.js

export const validateDisputeId = (req, res, next) => {
  const { id } = req.params;

  if (!id || Number.isNaN(Number(id))) {
    return res.status(400).json({
      success: false,
      message: "Valid numeric dispute id is required.",
      error: "Valid numeric dispute id is required.",
    });
  }

  next();
};

export const validateResolveDispute = (req, res, next) => {
  const { resolution } = req.body;

  if (!resolution || !resolution.trim()) {
    return res.status(400).json({
      success: false,
      message: "Resolution notes are required.",
      error: "resolution is required.",
    });
  }

  next();
};

export const validateEscalateDispute = (req, res, next) => {
  const { reason } = req.body;

  if (!reason || !reason.trim()) {
    return res.status(400).json({
      success: false,
      message: "Escalation reason is required.",
      error: "reason is required.",
    });
  }

  next();
};

export const validateAddDisputeNote = (req, res, next) => {
  const { note } = req.body;

  if (!note || !note.trim()) {
    return res.status(400).json({
      success: false,
      message: "Internal note content is required.",
      error: "note is required.",
    });
  }

  next();
};
