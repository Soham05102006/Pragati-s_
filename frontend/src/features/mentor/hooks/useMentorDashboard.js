import { useState, useEffect, useCallback } from "react";
import api from "../../../services/api";

const EMPTY_DASHBOARD = {
  activeDrives: 0,
  pendingReviews: 0,
  totalMentees: 0,
  activeSessions: 0,
  assessments: 0,
  tasksAssigned: 0,
  placementProgress: 0,
  jobReadinessScore: 0,
  upcomingSessions: [],
  topStudents: [],
  recentNotifications: [],
  menteesByDomain: [],
  menteesProgress: [],
};

const useMentorDashboard = () => {
  const [data, setData] = useState(EMPTY_DASHBOARD);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get("/mentor/dashboard");
      const payload = response.data?.data;
      if (!payload || typeof payload !== "object") {
        throw new Error("Invalid dashboard response");
      }
      setData({ ...EMPTY_DASHBOARD, ...payload });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load mentor dashboard");
      setData(EMPTY_DASHBOARD);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return { data, loading, error, reload: loadDashboard };
};

export default useMentorDashboard;
