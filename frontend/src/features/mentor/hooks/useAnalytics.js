import { useEffect, useState } from "react";
import { getAnalyticsData } from "../services/analyticsService";
export default function useAnalytics(filters) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const serializedFilters = JSON.stringify(filters);

  useEffect(() => {
    let isCancelled = false;

    async function loadAnalytics() {
      try {
        setLoading(true);
        setError(null);

        const data = await getAnalyticsData(filters);

        if (!isCancelled) {
          setAnalytics(data);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error("Failed to load analytics:", err);
          setError("Failed to load analytics.");
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    loadAnalytics();

    return () => {
      isCancelled = true;
    };
  }, [serializedFilters]);

  return {
    analytics,
    loading,
    error,
  };
}