import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { getDisputes, resolveDispute as apiResolveDispute } from "../services/adminService";
import toast from "react-hot-toast";

const INITIAL_FILTERS = {
  status: "",
  priority: "",
  type: "",
  search: "",
};

const useDisputes = () => {
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);

  const [filters, setFilters] = useState(INITIAL_FILTERS);

  // Extract primitive filter values to stabilize dependency comparisons
  const status = filters.status || "";
  const priority = filters.priority || "";
  const type = filters.type || "";
  const search = filters.search || "";

  const isFetchingRef = useRef(false);

  const fetchDisputes = useCallback(async () => {
    // Prevent duplicate overlapping network requests
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      setLoading(true);
      setError("");

      const params = {
        page,
        limit,
      };

      if (search.trim()) {
        params.search = search.trim();
      }

      if (status) {
        // Normalize "in review" to "in_review" for backend query consistency
        params.status = status.replace(/\s+/g, "_");
      }

      if (priority) {
        params.priority = priority;
      }

      if (type) {
        params.type = type;
      }

      const response = await getDisputes(params);
      const payload = response?.data || response;
      const rawList = payload?.disputes || [];

      const formattedDisputes = rawList.map((d) => ({
        ...d,
        id: d.id,
        type: d.dispute_type || d.type,
        status: d.status,
        priority: d.priority,
        createdAt: d.created_at || d.createdAt,
        filedBy: d.filedBy || {
          id: d.filed_by_id,
          name: d.filed_by_name || `User #${d.filed_by_id}`,
          role: d.filed_by_role,
          email: d.filed_by_email,
        },
        against: d.against || {
          id: d.against_id,
          name: d.against_name || `User #${d.against_id}`,
          role: d.against_role,
          email: d.against_email,
        },
      }));

      setDisputes(formattedDisputes);
      setTotal(payload?.total ?? formattedDisputes.length);
    } catch (err) {
      console.error("Failed to fetch disputes:", err);
      setError(
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Failed to load disputes."
      );
    } finally {
      setLoading(false);
      isFetchingRef.current = false;
    }
  }, [page, limit, status, priority, type, search]);

  // Execute fetchDisputes only when primitive query parameters change
  useEffect(() => {
    fetchDisputes();
  }, [fetchDisputes]);

  // Stabilize setFilters updater to avoid unnecessary re-renders when values are identical
  const updateFilters = useCallback((updater) => {
    setFilters((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      if (
        prev.status === next.status &&
        prev.priority === next.priority &&
        prev.type === next.type &&
        prev.search === next.search
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const memoizedFilters = useMemo(
    () => ({
      status,
      priority,
      type,
      search,
    }),
    [status, priority, type, search]
  );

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

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    disputes,
    allDisputes: disputes,
    loading,
    error,
    page,
    limit,
    total,
    totalPages,
    filters: memoizedFilters,
    setFilters: updateFilters,
    setPage,
    refreshDisputes: fetchDisputes,
    resolveDispute,
  };
};

export default useDisputes;
