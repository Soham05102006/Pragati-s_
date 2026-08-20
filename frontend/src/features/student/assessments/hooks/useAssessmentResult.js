import { useState, useEffect, useCallback } from "react";
import { getAssessmentResult } from "../services/assessmentService";

/**
 * Fetches the server-generated result for a completed attempt.
 * The frontend never computes the score itself.
 */
export const useAssessmentResult = (resultId) => {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchResult = useCallback(async () => {
    if (!resultId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getAssessmentResult(resultId);
      setResult(data?.result || null);
    } catch (err) {
      setError(err.message || "Failed to load result.");
    } finally {
      setLoading(false);
    }
  }, [resultId]);

  useEffect(() => {
    fetchResult();
  }, [fetchResult]);

  return { result, loading, error, refetch: fetchResult };
};
