import { useState, useEffect, useCallback } from 'react';
import { fetchDashboardData } from '../services/dashboardService';

export default function useDashboardData() {
  const [dashboardStats, setDashboardStats] = useState([]);
  const [dashboardOverview, setDashboardOverview] = useState(null);
  const [dashboardActivities, setDashboardActivities] = useState([]);
  const [placementAnalytics, setPlacementAnalytics] = useState(null);
  const [revenueAnalytics, setRevenueAnalytics] = useState(null);
  const [admissionsAnalytics, setAdmissionsAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchDashboardData();
      if (!res?.success || !res.data) {
        throw new Error(res?.message || "Dashboard data is unavailable.");
      }
      setDashboardStats(res.data.stats || []);
      setDashboardOverview(res.data.overview || null);
      setDashboardActivities(res.data.activities || []);
      setPlacementAnalytics(res.data.placementAnalytics || null);
      setRevenueAnalytics(res.data.revenueAnalytics || null);
      setAdmissionsAnalytics(res.data.admissionsAnalytics || null);
    } catch (requestError) {
      setDashboardStats([]);
      setDashboardOverview(null);
      setDashboardActivities([]);
      setPlacementAnalytics(null);
      setRevenueAnalytics(null);
      setAdmissionsAnalytics(null);
      setError(requestError.response?.data?.message || requestError.message || "Failed to load dashboard data.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return { 
    dashboardStats, 
    dashboardOverview, 
    dashboardActivities,
    placementAnalytics,
    revenueAnalytics,
    admissionsAnalytics,
    isLoading,
    error,
    refresh: loadData,
  };
}