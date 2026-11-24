import { useState, useEffect, useCallback } from 'react';
import { fetchDashboardData } from '../services/dashboardService';

export default function useDashboardData() {
  const [dashboardStats, setDashboardStats] = useState([]);
  const [dashboardOverview, setDashboardOverview] = useState(null);
  const [dashboardActivities, setDashboardActivities] = useState([]);
  const [dashboardUpdates, setDashboardUpdates] = useState([]);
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
      setDashboardUpdates(res.data.updates || []);
      setPlacementAnalytics(res.data.placementAnalytics || null);
      setRevenueAnalytics(res.data.revenueAnalytics || null);
      setAdmissionsAnalytics(res.data.admissionsAnalytics || null);
    } catch (requestError) {
      setDashboardStats([]);
      setDashboardOverview(null);
      setDashboardActivities([]);
      setDashboardUpdates([]);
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

  // Refresh when the tab becomes visible again (existing hook pattern, no extra polling).
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible") loadData();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [loadData]);

  return { 
    dashboardStats, 
    dashboardOverview, 
    dashboardActivities,
    dashboardUpdates,
    placementAnalytics,
    revenueAnalytics,
    admissionsAnalytics,
    isLoading,
    error,
    refresh: loadData,
  };
}