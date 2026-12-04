import * as service from '../services/admin.mentor.service.js';

export const listMentors = async (req, res) => {
  try {
    const { search, expertise, ratingMin, active, creationSource, associationType, collegeId, registrationStatus, page, limit } = req.query;
    const result = await service.listMentors({ search, expertise, ratingMin, active, creationSource, associationType, collegeId, registrationStatus, page, limit });
    res.status(200).json(result);
  } catch (err) {
    console.error("[listMentors] Error:", err.message);
    res.status(500).json({ error: "Failed to retrieve mentors" });
  }
};

export const getMentorById = async (req, res) => {
  try {
    const mentor = await service.getMentorById(req.params.id);
    if (!mentor) {
      return res.status(404).json({ error: 'Mentor not found.' });
    }
    res.status(200).json(mentor);
  } catch (err) {
    console.error("[getMentorById] Error:", err.message);
    res.status(500).json({ error: "Failed to retrieve mentor" });
  }
};

export const getMentorPerformance = async (req, res) => {
  try {
    const data = await service.getMentorPerf(req.params.id);
    if (!data) {
      return res.status(404).json({ error: 'Mentor not found.' });
    }
    res.status(200).json(data);
  } catch (err) {
    console.error("[getMentorPerformance] Error:", err.message);
    res.status(500).json({ error: "Failed to retrieve mentor performance" });
  }
};

export const generateMentorCode = async (req, res) => {
  try {
    const associationType = req.query.associationType === 'college' ? 'college' : 'platform';
    const { generateUniqueMentorCode } = await import('../services/mentorIdentity.service.js');
    const mentorCode = await generateUniqueMentorCode(undefined, associationType);
    res.status(200).json({ success: true, mentorCode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const registerMentor = async (req, res) => {
  try {
    const actorId = req.user?.id || req.user?.userId || 0;
    const { name, email, password, expertise, bio, phone } = req.body;
    const mentor = await service.registerMentor(req.body || {}, actorId);
    res.status(201).json({
      success: true,
      message: 'Mentor registered successfully.',
      mentor
    });
  } catch (err) {
    if (err.statusCode && err.statusCode < 500) return res.status(err.statusCode).json({ error: err.message, message: err.message });
    if (err.code === 409) {
      return res.status(409).json({ error: err.message });
    }
    if (err.code === 400) {
      return res.status(400).json({ error: err.message });
    }
    console.error("[registerMentor] Error:", err.message);
    res.status(500).json({ error: "Failed to register mentor" });
  }
};

export const assignMentor = async (req, res) => {
  try {
    const actorId = req.user?.id || req.user?.userId || 0;
    const { courseId, batchId, driveId, title } = req.body;
    const assignment = await service.assignMentor(req.params.id, { courseId, batchId, driveId, title }, actorId);
    res.status(200).json({
      success: true,
      message: 'Mentor assigned to batch successfully.',
      assignment
    });
  } catch (err) {
    if (err.code === 400) {
      return res.status(400).json({ error: err.message });
    }
    if (err.code === 404) {
      return res.status(404).json({ error: err.message });
    }
    console.error("[assignMentor] Error:", err.message);
    res.status(500).json({ error: "Failed to assign mentor" });
  }
};

export const replaceMentor = async (req, res) => {
  try {
    const actorId = req.user?.id || req.user?.userId || 0;
    const { newMentorId, batchId, reason } = req.body;
    const assignment = await service.replaceMentor(req.params.id, { newMentorId, batchId, reason }, actorId);
    res.status(200).json({
      success: true,
      message: 'Mentor replaced successfully.',
      assignment
    });
  } catch (err) {
    if (err.code === 400) {
      return res.status(400).json({ error: err.message });
    }
    if (err.code === 404) {
      return res.status(404).json({ error: err.message });
    }
    console.error("[replaceMentor] Error:", err.message);
    res.status(500).json({ error: "Failed to replace mentor" });
  }
};

export const toggleMentorStatus = async (req, res) => {
  try {
    const actorId = req.user?.id || req.user?.userId || 0;
    const { isActive } = req.body;
    const result = await service.toggleMentorStatus(req.params.id, isActive, actorId);
    res.status(200).json({
      success: true,
      message: `Mentor status updated to ${result.isActive ? 'active' : 'inactive'}.`,
      data: result
    });
  } catch (err) {
    if (err.code === 400) {
      return res.status(400).json({ error: err.message });
    }
    if (err.code === 404) {
      return res.status(404).json({ error: err.message });
    }
    console.error("[toggleMentorStatus] Error:", err.message);
    res.status(500).json({ error: "Failed to toggle mentor status" });
  }
};

export const removeMentor = async (req, res) => {
  try {
    const actorId = req.user?.id || req.user?.userId || 0;
    const result = await service.removeMentor(req.params.id, actorId);
    res.status(200).json(result);
  } catch (err) {
    if (err.code === 400) {
      return res.status(400).json({ error: err.message });
    }
    if (err.code === 404) {
      return res.status(404).json({ error: err.message });
    }
    console.error("[removeMentor] Error:", err.message);
    res.status(500).json({ error: "Failed to remove mentor" });
  }
};
