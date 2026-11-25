import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { getAssessmentById } from "../services/adminService";

const useAssessmentDetail = () => {
  const { id } = useParams();
  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDetail = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const data = await getAssessmentById(id);
      const a = data?.assessment || data;
      if (a) {
        setAssessment({
          id: a.id,
          title: a.title,
          description: a.description || "",
          type: a.type || "MCQ",
          difficulty: a.difficulty || "Medium",
          timeLimitMinutes: a.time_limit_minutes ?? a.timeLimitMinutes ?? 30,
          totalMarks: a.total_marks ?? a.totalMarks ?? 100,
          status: a.status || "active",
          questions: Array.isArray(a.questions) ? a.questions : [],
          createdByName: a.created_by_name || "Admin",
          createdAt: a.created_at
        });
      }
    } catch (err) {
      console.error("Failed to fetch assessment detail:", err);
      setError(err?.message || "Assessment not found");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  return {
    assessment,
    loading,
    error,
    refreshAssessment: fetchDetail
  };
};

export default useAssessmentDetail;
