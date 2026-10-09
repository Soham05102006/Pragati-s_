const { pool } = require('../../../config/db');
const service = require('../services/companyDashboard.service');
const { resolveUserIntId } = require('../../../utils/userResolver');

// Helper to retrieve company ID for logged-in user
const getCompanyId = async (req) => {
  const userId = req.user.userId || req.user.id || req.user.uid;
  if (!userId) return null;
  const intUserId = await resolveUserIntId(userId);
  if (!intUserId) return 1; // Default to first company
  const result = await pool.query('SELECT id FROM companies WHERE user_id = $1', [intUserId]);
  return result.rows[0]?.id || 1;
};

const getStats = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    const data = await service.getDashboardStats(companyId);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getFunnel = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    const data = await service.getDashboardFunnel(companyId);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getCollegeStats = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    const data = await service.getCollegeStats(companyId);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getActivity = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    const data = await service.getRecentActivities(companyId);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStats,
  getFunnel,
  getCollegeStats,
  getActivity
};
