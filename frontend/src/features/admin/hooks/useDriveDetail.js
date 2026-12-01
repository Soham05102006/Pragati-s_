
import { useCallback, useEffect, useState } from "react";

import {
  getDriveById,
  getCandidates,
} from "../services/adminService";

const useDriveDetail = (driveId) => {
  const [drive, setDrive] = useState(null);
  const [candidates, setCandidates] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDrive = useCallback(async () => {
    try {
      const data = await getDriveById(driveId);
      setDrive(data);
      return data;
    } catch (err) {
      console.error("[fetchDrive] Error:", err);
      setError(err);
      throw err;
    }
  }, [driveId]);

  const fetchCandidates = useCallback(async () => {
    try {
      const data = await getCandidates(driveId);

      // Backend returns { candidates: [], total, page, limit }
      const candidateList = Array.isArray(data)
        ? data
        : Array.isArray(data?.candidates)
          ? data.candidates
          : [];

      setCandidates(candidateList);
      return candidateList;
    } catch (err) {
      console.error("[fetchCandidates] Error:", err);
      setCandidates([]);
      setError(err);
      throw err;
    }
  }, [driveId]);

  const refreshDrive = async () => {
    return fetchDrive();
  };

  const refreshCandidates = async () => {
    return fetchCandidates();
  };

  const refreshAll = async () => {
    setLoading(true);
    setError(null);

    try {
      await Promise.all([
        fetchDrive(),
        fetchCandidates(),
      ]);
    } catch (err) {
      console.error("[refreshAll] Error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAll();
  }, [driveId]);

  return {
    drive,
    candidates,
    loading,
    error,
    refreshDrive,
    refreshCandidates,
    refreshAll,
  };
};

export default useDriveDetail;
