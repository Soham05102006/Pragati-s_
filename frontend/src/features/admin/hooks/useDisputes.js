import { useState, useEffect, useCallback, useMemo } from "react";
import { getDisputes, resolveDispute as apiResolveDispute } from "../services/adminService";
import toast from "react-hot-toast";

const useDisputes = () => {
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const limit = 10;
  const [filters, setFilters] = useState({
    status: "",
    priority: "",
    type: "",
    search: "",
  });

  const fetchDisputes = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = { page, limit, ...filters };
      const data = await getDisputes(params);
      const list = data?.disputes || (Array.isArray(data) ? data : []);
      const normalized = list.map((d) => ({
        id: String(d.id),
        filedBy: d.filedBy || { name: d.student_name || "Student", email: d.student_email || "-" },
        against: d.against || { name: "Placement Cell" },
        type: d.type || d.dispute_type || "General",
        status: (d.status || "open").toLowerCase(),
        priority: (d.priority || "medium").toLowerCase(),
        description: d.description || "",
        resolution: d.resolution || "",
        createdAt: d.created_at || new Date().toISOString()
      }));
      setDisputes(normalized);
    } catch (err) {
      console.error("Failed to load disputes:", err);
      setError(err?.message || "Failed to load disputes");
    } finally {
      setLoading(false);
    }
  }, [page, limit, filters]);

  useEffect(() => {
    fetchDisputes();
  }, [fetchDisputes]);

  const resolveDispute = async (id, resolution) => {
    try {
      await apiResolveDispute(id, resolution);
      toast.success("Dispute resolved successfully");
      await fetchDisputes();
    } catch (err) {
      toast.error(err?.message || "Failed to resolve dispute");
      throw err;
    }
  };

  const filteredDisputes = useMemo(() => {
    return disputes.filter((d) => {
      const matchSearch = !filters.search ||
        d.id.toLowerCase().includes(filters.search.toLowerCase()) ||
        (d.filedBy?.name || "").toLowerCase().includes(filters.search.toLowerCase()) ||
        (d.against?.name || "").toLowerCase().includes(filters.search.toLowerCase()) ||
        d.type.toLowerCase().includes(filters.search.toLowerCase());

      const matchStatus = !filters.status || d.status === filters.status.toLowerCase();
      const matchPriority = !filters.priority || d.priority === filters.priority.toLowerCase();
      const matchType = !filters.type || d.type.toLowerCase() === filters.type.toLowerCase();

      return matchSearch && matchStatus && matchPriority && matchType;
    });
  }, [disputes, filters]);

  const totalPages = Math.max(1, Math.ceil(filteredDisputes.length / limit));
  const currentDisputes = filteredDisputes.slice((page - 1) * limit, page * limit);

  return {
    disputes: currentDisputes,
    allDisputes: filteredDisputes,
    loading,
    error,
    page,
    setPage,
    totalPages,
    total: filteredDisputes.length,
    filters,
    setFilters,
    refreshDisputes: fetchDisputes,
    resolveDispute
  };
};

export default useDisputes;
