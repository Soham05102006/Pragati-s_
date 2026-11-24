import { useState, useEffect, useCallback, useMemo } from "react";
import { getPlacementHistory } from "../services/studentProfileService";
import { countScheduledInterviews, countPlacementOffers } from "../utils/studentProfileHelpers";

export const usePlacementTracking = (studentId) => {
  const [placements, setPlacements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchPlacements = useCallback(async (isCancelledCheck = () => false) => {
    if (!studentId) {
      setLoading(false);
      setPlacements([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await getPlacementHistory(studentId);
      if (isCancelledCheck()) return;

      let placementsArray = [];
      if (Array.isArray(result)) {
        placementsArray = result;
      } else if (result && Array.isArray(result.placementHistory)) {
        placementsArray = result.placementHistory;
      } else if (result && result.data && Array.isArray(result.data.placementHistory)) {
        placementsArray = result.data.placementHistory;
      }

      setPlacements(placementsArray);
    } catch (err) {
      if (isCancelledCheck()) return;
      setError(err.message || "Failed to load placement records");
      setPlacements([]);
    } finally {
      if (!isCancelledCheck()) {
        setLoading(false);
      }
    }
  }, [studentId]);

  useEffect(() => {
    let isCancelled = false;
    setPlacements([]);
    fetchPlacements(() => isCancelled);

    return () => {
      isCancelled = true;
    };
  }, [fetchPlacements]);

  const appliedCount = useMemo(() => placements.length, [placements]);

  const interviewsCount = useMemo(() => {
    return countScheduledInterviews(placements);
  }, [placements]);

  const offersCount = useMemo(() => {
    return countPlacementOffers(placements);
  }, [placements]);

  return {
    placements,
    loading,
    error,
    appliedCount,
    interviewsCount,
    offersCount,
    refetch: () => fetchPlacements(() => false),
  };
};

export default usePlacementTracking;
