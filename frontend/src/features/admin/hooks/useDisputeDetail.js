import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { getDisputeById, resolveDispute as apiResolveDispute } from "../services/adminService";
import toast from "react-hot-toast";

const useDisputeDetail = () => {
  const { id } = useParams();
  const [dispute, setDispute] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDetail = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const data = await getDisputeById(id);
      const d = data?.dispute || data;
      if (d) {
        setDispute({
          id: String(d.id),
          filedBy: d.filedBy || { name: d.student_name || "Student", email: d.student_email || "-" },
          against: d.against || { name: "Placement Cell" },
          type: d.type || d.dispute_type || "General",
          status: (d.status || "open").toLowerCase(),
          priority: (d.priority || "medium").toLowerCase(),
          description: d.description || "",
          resolution: d.resolution || "",
          createdAt: d.created_at || new Date().toISOString()
        });
      }
    } catch (err) {
      console.error("Failed to load dispute detail:", err);
      setError(err?.message || "Dispute not found");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const resolve = async (resolutionNotes) => {
    try {
      await apiResolveDispute(id, resolutionNotes);
      toast.success("Dispute resolved successfully");
      await fetchDetail();
    } catch (err) {
      toast.error(err?.message || "Failed to resolve dispute");
      throw err;
    }
  };

  return {
    dispute,
    loading,
    error,
    refreshDispute: fetchDetail,
    resolveDispute: resolve
  };
};

export default useDisputeDetail;
