import { useState, useEffect, useCallback } from "react";
import { getAssessments } from "../services/assessmentService";

/**
 * Fetches the list of available assessments.
 * Returns loading/error state alongside the data.
 */
export const useAssessments = () => {
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAssessments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAssessments();
      setAssessments(data?.assessments || []);
    } catch (err) {
      setError(err.message || "Failed to load assessments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssessments();
  }, [fetchAssessments]);

  return { assessments, loading, error, refetch: fetchAssessments };
};
