import { pool } from '../../../config/db.js';
import * as service from '../services/companyInterview.service.js';
import { resolveUserIntId } from '../../../utils/userResolver.js';

// Helper to retrieve company ID for logged-in user
const getCompanyId = async (req) => {
  const userId = req.user?.id || req.user?.userId || req.user?.uid;
  if (!userId) return null;
  const intUserId = await resolveUserIntId(userId);
  if (!intUserId) return null;
  try {
    const result = await pool.query('SELECT id FROM companies WHERE user_id = $1', [intUserId]);
    return result.rows[0]?.id || intUserId;
  } catch (err) {
    return intUserId;
  }
};

export const getInterviews = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const data = await service.listInterviews(companyId);
    return res.status(200).json({ success: true, data, interviews: data });
  } catch (error) {
    next(error);
  }
};

export const getInterviewById = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const interviewId = parseInt(req.params.id, 10);
    const data = await service.getInterviewById(interviewId, companyId);
    if (!data) {
      return res.status(404).json({ success: false, error: 'Interview not found' });
    }

    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const createInterview = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const { date } = req.body;
    if (!date) {
      return res.status(400).json({ success: false, error: 'Date is required' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [year, month, day] = date.split('-').map(Number);
    const selectedLocalDate = new Date(year, month - 1, day);

    if (isNaN(selectedLocalDate.getTime())) {
      return res.status(400).json({ success: false, error: 'Valid date is required' });
    }

    if (selectedLocalDate < today) {
      return res.status(400).json({ success: false, error: 'Interview date cannot be in the past.' });
    }

    const interview = await service.scheduleInterview(companyId, req.body);
    return res.status(201).json({
      success: true,
      message: 'Interview scheduled successfully',
      interview
    });
  } catch (error) {
    next(error);
  }
};

export const submitFeedback = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const interviewId = parseInt(req.params.id, 10);
    const interview = await service.submitFeedback(interviewId, companyId, req.body.feedback);
    if (!interview) {
      return res.status(404).json({ success: false, error: 'Interview not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Feedback submitted successfully',
      interview
    });
  } catch (error) {
    next(error);
  }
};
export const updateResult = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const interviewId = parseInt(req.params.id, 10);
    const interview = await service.updateResult(interviewId, companyId, req.body.result, req.body.attendance);
    if (!interview) {
      return res.status(404).json({ success: false, error: 'Interview not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Interview result updated successfully',
      interview
    });
  } catch (error) {
    next(error);
  }
};

export const updateInterview = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const interviewId = parseInt(req.params.id, 10);
    const interview = await service.updateInterview(interviewId, companyId, req.body);
    if (!interview) {
      return res.status(404).json({ success: false, error: 'Interview not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Interview updated successfully',
      interview
    });
  } catch (error) {
    next(error);
  }
};

export const deleteInterview = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const interviewId = parseInt(req.params.id, 10);
    const interview = await service.cancelInterview(interviewId, companyId);
    if (!interview) {
      return res.status(404).json({ success: false, error: 'Interview not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Interview cancelled successfully',
      interview
    });
  } catch (error) {
    next(error);
  }
};
export const NotifyCandidate = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);

    if (!companyId) {
      return res.status(403).json({
        success: false,
        error: 'Company profile not found'
      });
    }

    const interviewId = parseInt(req.params.id, 10);

    const result = await service.notifyCandidate(
      interviewId,
      companyId
    );

    return res.status(200).json({
      success: true,
      message: 'Candidate notified successfully',
      result
    });

  } catch (error) {
    next(error);
  }
};
