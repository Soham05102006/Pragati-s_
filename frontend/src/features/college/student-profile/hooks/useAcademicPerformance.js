import { useState, useEffect, useCallback, useMemo } from "react";
import { getAcademicPerformance } from "../services/studentProfileService";
import { validateAcademicData } from "../validations/studentProfileValidation";
import { calculateCGPA } from "../utils/studentProfileHelpers";

export const useAcademicPerformance = (studentId) => {
  const [academics, setAcademics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAcademics = useCallback(async (isCancelledCheck = () => false) => {
    if (!studentId) {
      setLoading(false);
      setAcademics([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await getAcademicPerformance(studentId);
      if (isCancelledCheck()) return;

      let academicsArray = [];
      if (Array.isArray(result)) {
        academicsArray = result;
      } else if (result && Array.isArray(result.academicPerformance)) {
        academicsArray = result.academicPerformance;
      } else if (result && result.data && Array.isArray(result.data.academicPerformance)) {
        academicsArray = result.data.academicPerformance;
      } else if (result && Array.isArray(result.semesters)) {
        academicsArray = result.semesters;
      } else if (result && result.data && Array.isArray(result.data.semesters)) {
        academicsArray = result.data.semesters;
      }

      academicsArray.forEach((sem) => {
        validateAcademicData(sem);
      });

      setAcademics(academicsArray);
    } catch (err) {
      if (isCancelledCheck()) return;
      setError(err.message || "Failed to load academic records");
      setAcademics([]);
    } finally {
      if (!isCancelledCheck()) {
        setLoading(false);
      }
    }
  }, [studentId]);

  useEffect(() => {
    let isCancelled = false;
    setAcademics([]);
    fetchAcademics(() => isCancelled);

    return () => {
      isCancelled = true;
    };
  }, [fetchAcademics]);

  const semestersCompleted = useMemo(() => academics.length, [academics]);

  const currentCGPA = useMemo(() => {
    return calculateCGPA(academics).toFixed(2);
  }, [academics]);

  const averageAttendance = useMemo(() => {
    return semestersCompleted > 0
      ? Math.round(
        academics.reduce((sum, sem) => {
          const attendanceStr = sem.attendance || "0%";
          const attendanceVal = parseFloat(String(attendanceStr).replace("%", ""));
          return sum + (isNaN(attendanceVal) ? 0 : attendanceVal);
        }, 0) / semestersCompleted
      )
      : 0;
  }, [academics, semestersCompleted]);

  return {
    academics,
    loading,
    error,
    cgpa: parseFloat(currentCGPA),
    averageAttendance: `${averageAttendance}%`,
    refetch: () => fetchAcademics(() => false),
  };
};

export default useAcademicPerformance;
