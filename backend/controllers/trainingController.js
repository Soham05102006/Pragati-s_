const TrainingService = require("../services/trainingService");
const { pool } = require("../config/db");

const getCompanyIdFromUser = async (user) => {
  if (!user) return 1;
  if (user.companyId) return user.companyId;

  try {
    if (pool && user.userId) {
      const result = await pool.query(
        `SELECT c.id 
         FROM companies c
         JOIN users u ON c.user_id = u.id
         JOIN auth_users au ON u.auth_user_id = au.id
         WHERE au.uuid_id = $1`,
        [user.userId]
      );

      if (result.rows.length > 0) {
        return result.rows[0].id;
      }
    }
  } catch (error) {
    console.warn("Error resolving companyId from user:", error.message);
  }

  // Default fallback for testing / local development
  return 1;
};

class TrainingController {
  static async getTrainingPrograms(req, res) {
    try {
      const companyId = await getCompanyIdFromUser(req.user);
      const q = req.validatedQuery || req.query || {};
      const filters = {
        status: q.status,
        limit: q.limit || 10,
        offset: q.offset || 0,
      };

      const result = await TrainingService.getTrainingPrograms(companyId, filters);
      return res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      console.error("Error in getTrainingPrograms:", error);
      return res.status(500).json({
        success: false,
        message: "Error fetching training programs",
        error: error.message,
      });
    }
  }

  static async getTrainingStats(req, res) {
    try {
      const companyId = await getCompanyIdFromUser(req.user);
      const data = await TrainingService.getTrainingStats(companyId);
      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("Error in getTrainingStats:", error);
      return res.status(500).json({
        success: false,
        message: "Error fetching training statistics",
        error: error.message,
      });
    }
  }

  static async getTrainingById(req, res) {
    try {
      const companyId = await getCompanyIdFromUser(req.user);
      const { id: trainingId } = req.params;

      const data = await TrainingService.getTrainingById(trainingId, companyId);
      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("Error in getTrainingById:", error);
      if (error.message === "Training not found") {
        return res.status(404).json({
          success: false,
          message: "Training not found",
        });
      }
      return res.status(500).json({
        success: false,
        message: "Error fetching training program details",
      });
    }
  }

  static async assignMentor(req, res) {
    try {
      const companyId = await getCompanyIdFromUser(req.user);
      const { id: trainingId } = req.params;
      const { mentorId } = req.body;

      const result = await TrainingService.assignMentor(trainingId, mentorId, companyId);
      return res.status(200).json(result);
    } catch (error) {
      console.error("Error in assignMentor:", error);
      const status = error.status || 500;
      return res.status(status).json({
        success: false,
        message: error.message || "Error assigning mentor",
      });
    }
  }

  static async getProgressAnalytics(req, res) {
    try {
      const companyId = await getCompanyIdFromUser(req.user);
      const { id: trainingId } = req.params;

      const data = await TrainingService.getProgressAnalytics(trainingId, companyId);
      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("Error in getProgressAnalytics:", error);
      const status = error.status || 500;
      return res.status(status).json({
        success: false,
        message: error.message || "Error fetching training progress",
      });
    }
  }

  static async getCandidates(req, res) {
    try {
      const companyId = await getCompanyIdFromUser(req.user);
      const { id: trainingId } = req.params;

      const candidates = await TrainingService.getCandidates(trainingId, companyId);
      return res.status(200).json({
        success: true,
        data: candidates,
      });
    } catch (error) {
      console.error("Error in getCandidates:", error);
      return res.status(500).json({
        success: false,
        message: error.message || "Error fetching candidates",
      });
    }
  }

  static async addCandidate(req, res) {
    try {
      const { id: trainingId } = req.params;
      const { name } = req.body;

      if (!name || !name.trim()) {
        return res.status(400).json({ success: false, message: "Candidate name is required" });
      }

      const candidate = await TrainingService.addCandidate(trainingId, name);
      return res.status(201).json({
        success: true,
        data: candidate,
      });
    } catch (error) {
      console.error("Error in addCandidate:", error);
      return res.status(500).json({
        success: false,
        message: error.message || "Error adding candidate",
      });
    }
  }

  static async removeCandidate(req, res) {
    try {
      const { id: trainingId, candidateId } = req.params;
      const result = await TrainingService.removeCandidate(trainingId, candidateId);
      return res.status(200).json(result);
    } catch (error) {
      console.error("Error in removeCandidate:", error);
      return res.status(500).json({
        success: false,
        message: error.message || "Error removing candidate",
      });
    }
  }

  static async updateTrainingProgram(req, res) {
    try {
      const companyId = await getCompanyIdFromUser(req.user);
      const { id: trainingId } = req.params;

      const result = await TrainingService.updateTrainingProgram(trainingId, companyId, req.body);
      return res.status(200).json(result);
    } catch (error) {
      console.error("Error in updateTrainingProgram:", error);
      const status = error.status || 500;
      return res.status(status).json({
        success: false,
        message: error.message || "Error updating training program",
      });
    }
  }

  static async deleteTrainingProgram(req, res) {
    try {
      const companyId = await getCompanyIdFromUser(req.user);
      const { id: trainingId } = req.params;

      const result = await TrainingService.deleteTrainingProgram(trainingId, companyId);
      return res.status(200).json(result);
    } catch (error) {
      console.error("Error in deleteTrainingProgram:", error);
      const status = error.status || 500;
      return res.status(status).json({
        success: false,
        message: error.message || "Error deleting training program",
      });
    }
  }

  static async getMentors(req, res) {
    try {
      const data = await TrainingService.getMentors();
      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("Error in getMentors:", error);
      return res.status(500).json({
        success: false,
        message: "Error fetching mentors list",
      });
    }
  }
}

module.exports = TrainingController;
module.exports.TrainingController = TrainingController;
module.exports.default = TrainingController;
