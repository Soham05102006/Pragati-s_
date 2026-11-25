import { useState, useEffect, useCallback } from "react";
import { getStudentProfile } from "../services/studentProfileService";
import { validateProfile } from "../validations/studentProfileValidation";

export const useStudentProfile = (studentId) => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [validationErrors, setValidationErrors] = useState(null);

  const fetchProfileData = useCallback(async (isCancelledCheck = () => false) => {
    if (!studentId) {
      setLoading(false);
      setProfile(null);
      return;
    }
    setLoading(true);
    setError(null);
    setValidationErrors(null);
    try {
      const result = await getStudentProfile(studentId);
      if (isCancelledCheck()) return;

      let profileObj = null;
      if (result) {
        if (result.studentProfile) {
          profileObj = result.studentProfile;
        } else if (result.data && result.data.studentProfile) {
          profileObj = result.data.studentProfile;
        } else {
          profileObj = result;
        }
      }

      if (profileObj) {
        const validation = validateProfile(profileObj);
        if (!validation.isValid) {
          setValidationErrors(validation.errors);
        }
      }

      setProfile(profileObj);
    } catch (err) {
      if (isCancelledCheck()) return;
      const status = err.response?.status;
      if (status === 403) {
        setError("Forbidden: This student belongs to another institution.");
      } else if (status === 404) {
        setError("Student not found.");
      } else {
        setError(err.response?.data?.message || err.message || "Failed to load student profile");
      }
      setProfile(null);
    } finally {
      if (!isCancelledCheck()) {
        setLoading(false);
      }
    }
  }, [studentId]);

  useEffect(() => {
    let isCancelled = false;
    // Reset state immediately on ID switch to prevent flashing old student data
    setProfile(null);
    fetchProfileData(() => isCancelled);

    return () => {
      isCancelled = true;
    };
  }, [fetchProfileData]);

  const updateProfileLocal = useCallback((updatedFields) => {
    setProfile((prev) => (prev ? { ...prev, ...updatedFields } : prev));
  }, []);

  return {
    profile,
    loading,
    error,
    validationErrors,
    refetch: () => fetchProfileData(() => false),
    updateProfileLocal,
  };
};

export default useStudentProfile;
