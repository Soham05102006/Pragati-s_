import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  getHiringPipelineData,
  saveDriveSkills,
  saveReadinessThreshold,
  updateCourseHiringRelevant,
  updateProjectHiringRelevant,
  updateStudentShortlist,
  saveStudentRecommendation,
} from "../services/hiringPipelineService";

export default function useHiringPipeline(driveId) {
  const [pipeline, setPipeline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getHiringPipelineData(driveId);
      setPipeline(data);
      return data;
    } catch (err) {
      const message = err.response?.data?.message || "Unable to load hiring pipeline. Check your login and backend server.";
      setError(message);
      setPipeline(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [driveId]);

  useEffect(() => { refresh(); }, [refresh]);

  const runMutation = useCallback(async (operation, successMessage) => {
    setSaving(true);
    try {
      await operation();
      toast.success(successMessage);
      await refresh();
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || "Action could not be saved. Please try again.");
      return false;
    } finally {
      setSaving(false);
    }
  }, [refresh]);

  return {
    pipeline,
    loading,
    saving,
    error,
    refresh,
    saveSettings: (skills, score) => runMutation(async () => {
      if (!driveId) throw new Error("Select a hiring drive first");
      await saveDriveSkills(driveId, skills);
      await saveReadinessThreshold(driveId, score);
    }, "Drive settings saved"),
    toggleCourse: (id, value) => runMutation(() => updateCourseHiringRelevant(id, value), "Course requirement updated"),
    toggleProject: (id, value) => runMutation(() => updateProjectHiringRelevant(id, value), "Project requirement updated"),
    shortlist: (id, value) => runMutation(() => updateStudentShortlist(id, value), value ? "Student shortlisted" : "Student removed from shortlist"),
    saveRecommendation: (id, value) => runMutation(() => saveStudentRecommendation(id, value), "Recommendation saved"),
  };
}
