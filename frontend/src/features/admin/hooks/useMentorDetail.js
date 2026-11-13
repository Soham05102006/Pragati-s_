import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getMentorPerformance, getMentorById } from "../services/adminService";

export default function useMentorDetail() {
  const { id } = useParams();

  const [loading, setLoading] = useState(true);
  const [performance, setPerformance] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const fetchDetail = async () => {
      if (!id) return;

      try {
        setLoading(true);
        setError(null);

        const [mentorData, perfData] = await Promise.all([
          getMentorById(id),
          getMentorPerformance(id).catch(() => null),
        ]);

        if (!isMounted) return;

        if (!mentorData) {
          setError("Mentor not found");
          setPerformance(null);
          return;
        }

        const metrics = perfData?.metrics || {};
        const recentFeedback = perfData?.recentFeedback || [];

        setPerformance({
          mentor: {
            id: mentorData.id,
            name: mentorData.name || "Mentor",
            email: mentorData.email || "-",
            phone: mentorData.phone || "-",
            bio: mentorData.bio || "",
            expertise: mentorData.expertise || [],
            isActive: mentorData.is_active,
          },
          rating: Number(metrics.rating ?? mentorData.rating ?? 0),
          totalReviews: Number(metrics.total_reviews ?? mentorData.total_reviews ?? 0),
          completionRate: `${metrics.completion_rate ?? mentorData.completion_rate ?? 0}%`,
          avgAssignmentScore: Number(metrics.avg_assignment_score ?? mentorData.avg_assignment_score ?? 0),
          recentFeedback: recentFeedback.map((f, idx) => ({
            id: f.id || idx,
            studentId: f.student_id,
            studentName: f.studentName || `Student #${f.student_id}`,
            rating: f.rating,
            comment: f.comment,
            submittedAt: f.submitted_at,
          })),
          batchHistory: (mentorData.batchHistory || []).map((b) => ({
            driveId: b.drive_id,
            batchId: b.batch_id,
            title: b.title || b.driveTitle || `Batch ${b.batch_id}`,
            status: b.status,
            assignedAt: b.assigned_at,
          })),
        });
      } catch (err) {
        if (!isMounted) return;
        console.error("Error fetching mentor detail:", err?.message);
        setError(err?.response?.data?.error || err?.message || "Failed to load mentor details");
        setPerformance(null);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchDetail();

    return () => {
      isMounted = false;
    };
  }, [id]);

  return {
    loading,
    performance,
    error,
  };
}
