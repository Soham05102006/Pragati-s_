import { resolveCollegeId } from '../services/collegeContext.service.js';
import {
  createMentorRecord,
  generateUniqueMentorCode,
  listCollegeMentors,
  toggleCollegeMentorStatus,
  updateCollegeMentor,
} from '../services/mentorIdentity.service.js';

export const generateMentorCode = async (req, res) => {
  try {
    const mentorCode = await generateUniqueMentorCode(undefined, 'college');
    return res.status(200).json({ success: true, mentorCode });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const listMentors = async (req, res) => {
  try {
    const collegeId = await resolveCollegeId(req.user);
    if (!collegeId) {
      return res.status(403).json({ success: false, message: 'College profile required' });
    }
    const result = await listCollegeMentors(collegeId, req.query);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
};

export const createMentor = async (req, res) => {
  try {
    const collegeId = await resolveCollegeId(req.user);
    if (!collegeId) {
      return res.status(403).json({ success: false, message: 'College profile required' });
    }
    const mentor = await createMentorRecord({
      ...req.body,
      associationType: 'college',
      collegeId,
      creationSource: 'college_admin',
      createdByUserId: req.user?.id || null,
      password: null,
    });
    return res.status(201).json({
      success: true,
      message: 'Mentor record created successfully',
      mentor,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
};

export const updateMentor = async (req, res) => {
  try {
    const collegeId = await resolveCollegeId(req.user);
    if (!collegeId) {
      return res.status(403).json({ success: false, message: 'College profile required' });
    }
    const result = await updateCollegeMentor(collegeId, req.params.id, req.body);
    if (result.notFound) {
      return res.status(404).json({ success: false, message: 'Mentor not found' });
    }
    if (result.forbidden) {
      return res.status(403).json({ success: false, message: 'Forbidden: mentor belongs to another college' });
    }
    return res.status(200).json({ success: true, message: 'Mentor updated', mentor: result.mentor });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
};

export const toggleMentorStatus = async (req, res) => {
  try {
    const collegeId = await resolveCollegeId(req.user);
    if (!collegeId) {
      return res.status(403).json({ success: false, message: 'College profile required' });
    }
    const result = await toggleCollegeMentorStatus(collegeId, req.params.id);
    if (result.notFound) {
      return res.status(404).json({ success: false, message: 'Mentor not found' });
    }
    if (result.forbidden) {
      return res.status(403).json({ success: false, message: 'Forbidden: mentor belongs to another college' });
    }
    return res.status(200).json({ success: true, mentor: result.mentor });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
};

