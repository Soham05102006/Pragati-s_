import TrainingService from '../services/trainingService.js';
import { pool } from '../config/db.js';
import { resolveUserIntId } from '../utils/userResolver.js';

const resolveAuthenticatedCompanyId = async (req) => {
  const user = req.user;
  if (!user) return null;

  if (Number.isSafeInteger(Number(user.companyId)) && Number(user.companyId) > 0) {
    return Number(user.companyId);
  }

  const rawUserId = user.userId || user.id || user.uid;
  const intUserId = await resolveUserIntId(rawUserId);
  if (intUserId) {
    const result = await pool.query(
      `SELECT id FROM companies WHERE user_id = $1 LIMIT 1`,
      [intUserId]
    );
    if (result.rows[0]?.id) {
      return result.rows[0].id;
    }
  }

  if (user.role === 'admin' && req.query?.companyId) {
    const target = Number(req.query.companyId);
    if (Number.isSafeInteger(target) && target > 0) return target;
  }

  return null;
};

const resolveAuthenticatedMentorId = async (req) => {
  const user = req.user;
  if (!user) return null;
  const rawUserId = user.userId || user.id || user.uid;
  const intUserId = await resolveUserIntId(rawUserId);
  if (!intUserId) return null;
  const result = await pool.query(
    `SELECT id FROM mentors WHERE user_id = $1 LIMIT 1`,
    [intUserId]
  );
  return result.rows[0]?.id || null;
};

const requireCompanyScope = async (req, res) => {
  const companyId = await resolveAuthenticatedCompanyId(req);
  if (req.user?.role === 'admin' && companyId === null) {
    return null; // Admin may inspect across companies when no companyId filter provided
  }
  if (!companyId) {
    res.status(403).json({ success: false, message: 'Company profile not found for authenticated user' });
    return undefined;
  }
  return companyId;
};

const requireTrainingReadScope = async (req, res) => {
  if (req.user?.role === 'mentor') {
    const mentorId = await resolveAuthenticatedMentorId(req);
    if (!mentorId) {
      res.status(403).json({ success: false, message: 'Mentor profile not found for authenticated user' });
      return undefined;
    }
    return { companyId: null, mentorId };
  }
  const companyId = await requireCompanyScope(req, res);
  if (companyId === undefined) return undefined;
  return { companyId, mentorId: null };
};

class TrainingController {
  static async getTrainingPrograms(req, res) {
    try {
      const scope = await requireTrainingReadScope(req, res);
      if (scope === undefined) return;

      const q = req.validatedQuery || req.query || {};
      const result = await TrainingService.getTrainingPrograms(scope.companyId, {
        mentorId: scope.mentorId,
        status: q.status,
        limit: q.limit || 10,
        offset: q.offset || 0,
      });
      return res.status(200).json({ success: true, ...result });
    } catch (error) {
      console.error('Error in getTrainingPrograms:', error);
      return res.status(500).json({ success: false, message: 'Error fetching training programs' });
    }
  }

  static async getTrainingStats(req, res) {
    try {
      const scope = await requireTrainingReadScope(req, res);
      if (scope === undefined) return;

      const data = await TrainingService.getTrainingStats(scope.companyId, {
        mentorId: scope.mentorId,
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      console.error('Error in getTrainingStats:', error);
      return res.status(500).json({ success: false, message: 'Error fetching training statistics' });
    }
  }

  static async getTrainingById(req, res) {
    try {
      const scope = await requireTrainingReadScope(req, res);
      if (scope === undefined) return;

      const data = await TrainingService.getTrainingById(req.params.id, scope.companyId, {
        mentorId: scope.mentorId,
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      if (error.status === 404 || error.message === 'Training not found') {
        return res.status(404).json({ success: false, message: 'Training not found' });
      }
      console.error('Error in getTrainingById:', error);
      return res.status(500).json({ success: false, message: 'Error fetching training program details' });
    }
  }

  static async assignMentor(req, res) {
    try {
      const companyId = await requireCompanyScope(req, res);
      if (companyId === undefined) return;

      const result = await TrainingService.assignMentor(req.params.id, req.body?.mentorId, companyId);
      return res.status(200).json(result);
    } catch (error) {
      const status = error.status || 500;
      return res.status(status).json({ success: false, message: error.message || 'Error assigning mentor' });
    }
  }

  static async getProgressAnalytics(req, res) {
    try {
      const scope = await requireTrainingReadScope(req, res);
      if (scope === undefined) return;

      const data = await TrainingService.getProgressAnalytics(req.params.id, scope.companyId, {
        mentorId: scope.mentorId,
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = error.status || 500;
      return res.status(status).json({ success: false, message: error.message || 'Error fetching training progress' });
    }
  }

  static async getCandidates(req, res) {
    try {
      const scope = await requireTrainingReadScope(req, res);
      if (scope === undefined) return;

      const candidates = await TrainingService.getCandidates(req.params.id, scope.companyId, {
        mentorId: scope.mentorId,
      });
      return res.status(200).json({ success: true, data: candidates });
    } catch (error) {
      const status = error.status || 500;
      return res.status(status).json({ success: false, message: error.message || 'Error fetching candidates' });
    }
  }

  static async submitMentorFeedback(req, res) {
    try {
      const isAdmin = req.user?.role === 'admin';
      const mentorId = isAdmin
        ? (Number(req.body?.mentorId) || null)
        : await resolveAuthenticatedMentorId(req);

      if (!mentorId) {
        return res.status(403).json({ success: false, message: 'Mentor profile not found for authenticated user' });
      }

      const result = await TrainingService.submitMentorFeedback(req.params.id, {
        mentorId,
        candidateId: req.body?.candidateId ?? req.body?.studentId,
        feedback: req.body?.feedback,
        rating: req.body?.rating,
        isAdmin,
      });
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      const status = error.status || 500;
      return res.status(status).json({ success: false, message: error.message || 'Error submitting mentor feedback' });
    }
  }

  static async addCandidate(req, res) {
    try {
      const companyId = await requireCompanyScope(req, res);
      if (companyId === undefined) return;

      const { name, studentId } = req.body || {};
      if ((!name || !String(name).trim()) && !studentId) {
        return res.status(400).json({ success: false, message: 'Candidate name or studentId is required' });
      }

      const candidate = await TrainingService.addCandidate(req.params.id, { name, studentId }, companyId);
      return res.status(201).json({ success: true, data: candidate });
    } catch (error) {
      const status = error.status || 500;
      return res.status(status).json({ success: false, message: error.message || 'Error adding candidate' });
    }
  }

  static async removeCandidate(req, res) {
    try {
      const companyId = await requireCompanyScope(req, res);
      if (companyId === undefined) return;

      const result = await TrainingService.removeCandidate(req.params.id, req.params.candidateId, companyId);
      return res.status(200).json(result);
    } catch (error) {
      const status = error.status || 500;
      return res.status(status).json({ success: false, message: error.message || 'Error removing candidate' });
    }
  }

  static async updateTrainingProgram(req, res) {
    try {
      const companyId = await requireCompanyScope(req, res);
      if (companyId === undefined) return;

      const result = await TrainingService.updateTrainingProgram(req.params.id, companyId, req.body || {});
      return res.status(200).json(result);
    } catch (error) {
      const status = error.status || 500;
      return res.status(status).json({ success: false, message: error.message || 'Error updating training program' });
    }
  }

  static async deleteTrainingProgram(req, res) {
    try {
      const companyId = await requireCompanyScope(req, res);
      if (companyId === undefined) return;

      const result = await TrainingService.deleteTrainingProgram(req.params.id, companyId);
      return res.status(200).json(result);
    } catch (error) {
      const status = error.status || 500;
      return res.status(status).json({ success: false, message: error.message || 'Error deleting training program' });
    }
  }

  static async getMentors(req, res) {
    try {
      const data = await TrainingService.getMentors();
      return res.status(200).json({ success: true, data });
    } catch (error) {
      console.error('Error in getMentors:', error);
      return res.status(500).json({ success: false, message: 'Error fetching mentors list' });
    }
  }
}

export default TrainingController;
