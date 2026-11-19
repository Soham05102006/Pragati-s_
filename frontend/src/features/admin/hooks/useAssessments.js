import { useState, useEffect, useCallback, useMemo } from "react";
import { getAssessments, createAssessment as apiCreateAssessment } from "../services/adminService";
import toast from "react-hot-toast";

const useAssessments = () => {
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  const fetchAssessments = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getAssessments();
      const list = Array.isArray(data) ? data : data?.assessments || [];
      const normalized = list.map((a) => ({
        id: a.id,
        title: a.title || "Assessment",
        type: a.type || "MCQ",
        difficulty: a.difficulty || "Medium",
        timeLimitMinutes: a.time_limit_minutes ?? a.timeLimitMinutes ?? 30,
        status: (a.status || "active").charAt(0).toUpperCase() + (a.status || "active").slice(1).toLowerCase(),
        questionsCount: a.questionsCount ?? (Array.isArray(a.questions) ? a.questions.length : 0),
        totalMarks: a.total_marks ?? a.totalMarks ?? 100,
        createdAt: a.created_at,
        createdByName: a.created_by_name || "Admin"
      }));
      setAssessments(normalized);
    } catch (err) {
      console.error("Failed to fetch assessments:", err);
      setError(err?.message || "Failed to load assessments");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssessments();
  }, [fetchAssessments]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, activeTab]);

  const addAssessment = async (payload) => {
    try {
      await apiCreateAssessment(payload);
      toast.success("Assessment created successfully");
      await fetchAssessments();
    } catch (err) {
      toast.error(err?.message || "Failed to create assessment");
      throw err;
    }
  };

  const filteredAssessments = useMemo(() => {
    const normTab = (activeTab || "").toLowerCase().trim();
    return assessments.filter((a) => {
      const matchSearch = (a.title || "").toLowerCase().includes(debouncedSearch.toLowerCase());
      const typeLower = (a.type || "").toLowerCase();
      const statusLower = (a.status || "").toLowerCase();

      const matchTab =
        normTab === "all" ||
        ((normTab === "mcq" || normTab === "mcq tests") && typeLower.includes("mcq")) ||
        ((normTab === "coding" || normTab === "coding tests") && typeLower.includes("coding")) ||
        ((normTab === "archived" || normTab === "archives") && statusLower === "archived") ||
        (normTab === "active" && statusLower === "active");

      return matchSearch && matchTab;
    });
  }, [assessments, debouncedSearch, activeTab]);

  const totalPages = Math.max(1, Math.ceil(filteredAssessments.length / itemsPerPage));
  const currentAssessments = filteredAssessments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return {
    assessments,
    filteredAssessments,
    currentAssessments,
    loading,
    error,
    activeTab,
    setActiveTab,
    search,
    setSearch,
    currentPage,
    setCurrentPage,
    totalPages,
    refreshAssessments: fetchAssessments,
    addAssessment
  };
};

export default useAssessments;
