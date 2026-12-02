import { useState, useEffect } from "react";
import {
  fetchDashboardStats,
  fetchDashboardFunnel,
  fetchCompanyStats,
  fetchCollegePerformance,
  fetchActivityFeed,
  fetchExtendedAnalytics,
} from "../services/adminService";

const useAdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [funnel, setFunnel] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [activities, setActivities] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  const [timeRange, setTimeRange] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAll = async (range = timeRange, isCancelled = () => false) => {
    try {
      setLoading(true);
      const [statsRes, funnelRes, companyRes, collegeRes, activityRes, analyticsRes] =
        await Promise.all([
          fetchDashboardStats(),
          fetchDashboardFunnel(),
          fetchCompanyStats(),
          fetchCollegePerformance(),
          fetchActivityFeed(),
          fetchExtendedAnalytics(range),
        ]);

      if (isCancelled()) return;

      setStats(statsRes || { totalDrives: 0, totalStudents: 0, totalCompanies: 0, totalColleges: 0 });
      setFunnel(Array.isArray(funnelRes?.funnel) ? funnelRes.funnel : []);
      setCompanies(Array.isArray(companyRes?.companies) ? companyRes.companies : []);
      setColleges(Array.isArray(collegeRes?.colleges) ? collegeRes.colleges : []);
      setActivities(Array.isArray(activityRes?.activities) ? activityRes.activities : []);
      setAnalytics(analyticsRes || null);
      setError(null);
    } catch (err) {
      if (isCancelled()) return;
      console.error("useAdminDashboard Error:", err);
      setError("Failed to load dashboard metrics from PostgreSQL");
    } finally {
      if (!isCancelled()) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    loadAll(timeRange, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [timeRange]);

  return {
    stats,
    funnel,
    companies,
    colleges,
    activities,
    analytics,
    timeRange,
    setTimeRange,
    loading,
    error,
    refresh: () => loadAll(timeRange),
  };
};

export default useAdminDashboard;
