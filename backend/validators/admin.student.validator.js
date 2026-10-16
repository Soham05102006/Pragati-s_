// admin.student.validator.js
const validateBlockBody = (req, res, next) => {
  if (!req.body || !req.body.reason || req.body.reason.trim().length < 5) {
    req.body = { ...req.body, reason: 'Blocked by administrator' };
  }
  next();
};


export { validateBlockBody };