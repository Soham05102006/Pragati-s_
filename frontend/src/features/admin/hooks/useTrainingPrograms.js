import { useState, useEffect, useCallback } from "react";
import { adminService } from "../services/adminService";

const useTrainingPrograms = () => {
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  /* ------------------------------
      Fetch Programs
  ------------------------------ */

  const fetchPrograms = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError(null);

      const response = await adminService.getTrainingPrograms({ limit: 500 });

      setPrograms(response.courses || []);
    } catch (err) {
      console.error("Failed to fetch training programs:", err);
      setError(err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPrograms();
  }, [fetchPrograms]);

  /* ------------------------------
      Create Program
  ------------------------------ */

  const createProgram = async (payload) => {
    try {
      const response = await adminService.createTrainingProgram(payload);
      const created = response?.course || response;
      if (created?.id) {
        setPrograms((prev) => [created, ...prev]);
        fetchPrograms(true);
      } else {
        await fetchPrograms(true);
      }
      return created;
    } catch (err) {
      console.error("Failed to create program:", err);
      throw err;
    }
  };

  /* ------------------------------
      Update Program
  ------------------------------ */

  const updateProgram = async (programId, payload) => {
    try {
      const response = await adminService.updateTrainingProgram(programId, payload);
      const updated = response?.course || response;
      if (updated?.id) {
        setPrograms((prev) =>
          prev.map((p) =>
            p.id === programId || p.courseId === programId
              ? { ...p, ...updated }
              : p
          )
        );
        fetchPrograms(true);
      } else {
        await fetchPrograms(true);
      }
      return updated;
    } catch (err) {
      console.error("Failed to update program:", err);
      throw err;
    }
  };

  /* ------------------------------
      Update Program Status
  ------------------------------ */

  const updateProgramStatus = async (programId, status) => {
    try {
      const response = await adminService.updateTrainingProgramStatus(programId, status);
      const updated = response?.course || response;
      setPrograms((prev) =>
        prev.map((p) =>
          p.id === programId || p.courseId === programId
            ? { ...p, ...(updated || {}), status: updated?.status || status }
            : p
        )
      );
      fetchPrograms(true);
      return updated;
    } catch (err) {
      console.error("Failed to update program status:", err);
      throw err;
    }
  };

  /* ------------------------------
      Archive Program
  ------------------------------ */

  const archiveProgram = async (programId) => {
    try {
      const response = await adminService.archiveTrainingProgram(programId);
      const updated = response?.course;
      setPrograms((prev) =>
        prev.map((p) =>
          p.id === programId || p.courseId === programId
            ? { ...p, ...(updated || {}), status: "archived" }
            : p
        )
      );
      fetchPrograms(true);
    } catch (err) {
      console.error("Failed to archive program:", err);
      throw err;
    }
  };

  /* ------------------------------
      Return Hook
  ------------------------------ */

  return {
    programs,
    loading,
    error,
    createProgram,
    updateProgram,
    updateProgramStatus,
    archiveProgram,
    refetch: fetchPrograms,
  };
};

export default useTrainingPrograms;
