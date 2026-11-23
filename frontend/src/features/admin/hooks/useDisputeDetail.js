import { useCallback, useEffect, useState, useRef } from "react";
import { getDisputeById } from "../services/adminService";

export default function useDisputeDetail(id) {
  // Normalize id to valid numeric value or null
  const numericId =
    id !== undefined &&
      id !== null &&
      id !== "undefined" &&
      id !== "" &&
      !Number.isNaN(Number(id))
      ? Number(id)
      : null;

  const [dispute, setDispute] = useState(null);
  const [loading, setLoading] = useState(Boolean(numericId));
  const [error, setError] = useState(
    id && !numericId ? "Invalid dispute ID." : ""
  );

  const isFetchingRef = useRef(false);

  const fetchDispute = useCallback(async () => {
    // Guard clause: do not run API query if id is invalid or missing
    if (!numericId) {
      setLoading(false);
      if (id && id !== "undefined") {
        setError("Invalid dispute ID.");
      }
      return;
    }

    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      setLoading(true);
      setError("");

      const response = await getDisputeById(numericId);
      const data = response?.data || response;

      if (!data) {
        setError("Dispute not found.");
        setDispute(null);
        return;
      }

      const formattedDispute = {
        ...data,
        id: data.id,
        type: data.dispute_type || data.type,
        status: data.status,
        priority: data.priority,
        createdAt: data.created_at || data.createdAt,
        description: data.description,
        evidence: Array.isArray(data.evidence_files)
          ? data.evidence_files.map((file, idx) => ({
            id: idx + 1,
            fileName:
              typeof file === "string"
                ? file.split("/").pop()
                : `Evidence_${idx + 1}`,
            url: typeof file === "string" ? file : "#",
            type:
              typeof file === "string" && file.toLowerCase().endsWith(".pdf")
                ? "PDF"
                : "Image",
            uploadedAt: data.created_at,
          }))
          : data.evidence || [],
        timeline: data.timeline || [],
        notes: data.notes || data.adminNotes || [],
        filedBy: data.filedBy || {
          name: data.filed_by_name || `User #${data.filed_by_id}`,
          role: data.filed_by_role || "User",
          email: data.filed_by_email || "",
        },
        against: data.against || {
          name: data.against_name || `User #${data.against_id}`,
          role: data.against_role || "Party",
          email: data.against_email || "",
        },
        resolution: data.resolution || "",
        resolvedBy: data.resolved_by_name || data.resolved_by || "",
        resolvedAt: data.resolved_at || "",
      };

      setDispute(formattedDispute);
    } catch (err) {
      console.error("Failed to load dispute details:", err);
      setError(
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Failed to load dispute."
      );
    } finally {
      setLoading(false);
      isFetchingRef.current = false;
    }
  }, [numericId, id]);

  useEffect(() => {
    fetchDispute();
  }, [fetchDispute]);

  return {
    dispute,
    loading,
    error,
    refreshDispute: fetchDispute,
  };
}
