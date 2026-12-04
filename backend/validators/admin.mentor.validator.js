const validateRegisterBody = (req, res, next) => {
  const { name, email, password, associationType, collegeId } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Mentor name is required.' });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
    return res.status(400).json({ error: 'A valid email address is required.' });
  }
  if (password !== undefined && password !== null && String(password).trim() !== '' && String(password).length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }
  if (associationType === 'college' && !collegeId) {
    return res.status(400).json({ error: 'Please select a college for a college-associated mentor.' });
  }
  next();
};

const validateAssignBody = (req, res, next) => {
  const { courseId, batchId } = req.body;
  if (!courseId || !String(courseId).trim())
    return res.status(400).json({ error: 'courseId is required.' });
  if (!batchId || !String(batchId).trim())
    return res.status(400).json({ error: 'batchId is required.' });
  next();
};


const validateReplaceBody = (req, res, next) => {
  const { newMentorId, batchId, reason } = req.body;
  if (!newMentorId)
    return res.status(400).json({ error: 'newMentorId is required.' });
  if (!batchId || !String(batchId).trim())
    return res.status(400).json({ error: 'batchId is required.' });
  if (!reason || reason.trim().length < 5)
    return res.status(400).json({ error: 'A replacement reason (min 5 characters) is required.' });
  next();
};

export { validateRegisterBody, validateAssignBody, validateReplaceBody };
