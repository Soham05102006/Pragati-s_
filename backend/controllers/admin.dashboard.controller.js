
import {
  getStats,
  getFunnel,
  getCompanyStats,
  getCollegePerformance,
  getActivityFeed,
  getExtendedAnalytics,
} from "../services/admin.dashboard.service.js";

const getDashboardStats = async (req, res) => {
  try {
    res.status(200).json(await getStats());
  } catch (err) {
    console.error("[Dashboard Stats Error]:", err);
    res.status(500).json({ error: err.message });
  }
};

const getDashboardFunnel = async (req, res) => {
  try {
    res.status(200).json({ funnel: await getFunnel() });
  } catch (err) {
    console.error("[Dashboard Funnel Error]:", err);
    res.status(500).json({ error: err.message });
  }
};

const getDashboardCompanyStats = async (req, res) => {
  try {
    res.status(200).json({ companies: await getCompanyStats() });
  } catch (err) {
    console.error("[Dashboard Company Stats Error]:", err);
    res.status(500).json({ error: err.message });
  }
};

const getDashboardCollegePerformance = async (req, res) => {
  try {
    res.status(200).json({ colleges: await getCollegePerformance() });
  } catch (err) {
    console.error("[Dashboard College Performance Error]:", err);
    res.status(500).json({ error: err.message });
  }
};

const getDashboardActivityFeed = async (req, res) => {
  try {
    res.status(200).json({ activities: await getActivityFeed() });
  } catch (err) {
    console.error("[Dashboard Activity Feed Error]:", err);
    res.status(500).json({ error: err.message });
  }
};

const getDashboardExtendedAnalytics = async (req, res) => {
  try {
    const range = req.query.range || "all";
    const analytics = await getExtendedAnalytics(range);
    res.status(200).json(analytics);
  } catch (err) {
    console.error("[Dashboard Extended Analytics Error]:", err);
    res.status(500).json({ error: err.message });
  }
};

export {
  getDashboardStats,
  getDashboardFunnel,
  getDashboardCompanyStats,
  getDashboardCollegePerformance,
  getDashboardActivityFeed,
  getDashboardExtendedAnalytics,
};
