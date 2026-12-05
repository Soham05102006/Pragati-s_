import { useEffect, useState, useCallback } from "react";
import {
  getMentors,
  createMentor,
  deleteMentor,
  assignMentorToBatch,
  replaceMentorAssignment,
  toggleMentorStatus as toggleMentorStatusApi,
} from "../services/adminService";
import toast from "react-hot-toast";

export default function useMentorManagement() {
  const [loading, setLoading] = useState(true);
  const [mentors, setMentors] = useState([]);
  const [totalCount, setTotalCount] = useState(0);

  const [search, setSearch] = useState("");
  const [expertise, setExpertise] = useState("all");
  const [status, setStatus] = useState("all");
  const [creationSource, setCreationSource] = useState("all");
  const [associationType, setAssociationType] = useState("all");
  const [registrationStatus, setRegistrationStatus] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const itemsPerPage = 10;

  const fetchMentors = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        limit: itemsPerPage,
      };

      if (search.trim()) {
        params.search = search.trim();
      }
      if (expertise !== "all") {
        if (expertise !== "all") params.expertise = expertise;
        if (creationSource !== "all") params.creationSource = creationSource;
        if (associationType !== "all") params.associationType = associationType;
        if (registrationStatus !== "all") params.registrationStatus = registrationStatus;
      }
      const normalizedStatus = String(status || "all").toLowerCase();
      if (normalizedStatus === "active") {
        params.active = "true";
      } else if (normalizedStatus === "inactive") {
        params.active = "false";
      }

      const data = await getMentors(params);
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.mentors)
          ? data.mentors
          : [];

      const normalized = list.map((m) => ({
        ...m,
        id: m.id,
        name: m.name || "Mentor",
        email: m.email || "-",
        phone: m.phone || "-",
        expertise: Array.isArray(m.expertise)
          ? m.expertise
          : typeof m.expertise === "string"
            ? [m.expertise]
            : [],
        rating: Number(m.rating) || 0,
        activeBatches: Number(m.activeBatches ?? m.active_batches ?? 0),
        isActive: m.isActive !== undefined ? Boolean(m.isActive) : Boolean(m.is_active),
      }));

      setMentors(normalized);
      setTotalCount(data?.total ?? normalized.length);
    } catch (err) {
      console.error("Error fetching mentors:", err?.message);
      toast.error(err?.response?.data?.error || "Failed to load mentors from server");
      setMentors([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }, [currentPage, search, expertise, status, creationSource, associationType, registrationStatus]);

  useEffect(() => {
    fetchMentors();
  }, [fetchMentors]);

  const totalPages = Math.max(1, Math.ceil(totalCount / itemsPerPage));

  const addMentor = async (mentorData) => {
    try {
      const res = await createMentor(mentorData);
      toast.success("Mentor registered successfully");
      await fetchMentors();
      return res;
    } catch (err) {
      const errorMsg = err?.response?.data?.error || err?.message || "Failed to register mentor";
      toast.error(errorMsg);
      throw err;
    }
  };

  const removeMentor = async (mentorId) => {
    try {
      await deleteMentor(mentorId);
      toast.success("Mentor removed successfully");
      await fetchMentors();
    } catch (err) {
      const errorMsg = err?.response?.data?.error || err?.message || "Failed to remove mentor";
      toast.error(errorMsg);
      if (err?.response?.status === 404) {
        await fetchMentors();
      }
      throw err;
    }
  };

  const assignMentor = async (mentorId, assignmentData) => {
    try {
      await assignMentorToBatch(mentorId, assignmentData);
      toast.success("Mentor assigned successfully");
      await fetchMentors();
    } catch (err) {
      const errorMsg = err?.response?.data?.error || err?.message || "Failed to assign mentor";
      toast.error(errorMsg);
      throw err;
    }
  };

  const replaceMentor = async (mentorId, replaceData) => {
    try {
      await replaceMentorAssignment(mentorId, replaceData);
      toast.success("Mentor replaced successfully");
      await fetchMentors();
    } catch (err) {
      const errorMsg = err?.response?.data?.error || err?.message || "Failed to replace mentor";
      toast.error(errorMsg);
      throw err;
    }
  };

  const toggleMentorStatus = async (mentorId) => {
    const target = mentors.find((m) => m.id === mentorId);
    if (!target) return;
    const nextStatus = !target.isActive;

    try {
      await toggleMentorStatusApi(mentorId, nextStatus);
      setMentors((prev) =>
        prev.map((m) => (m.id === mentorId ? { ...m, isActive: nextStatus } : m))
      );
      toast.success(`Mentor status updated to ${nextStatus ? "active" : "inactive"}`);
      if (status !== "all") {
        await fetchMentors();
      }
    } catch (err) {
      const errorMsg = err?.response?.data?.error || err?.message || "Failed to toggle status";
      toast.error(errorMsg);
    }
  };

  return {
    loading,
    mentors,
    fetchMentors,
    addMentor,
    removeMentor,

    currentMentors: mentors,
    filteredMentors: mentors,
    totalCount,

    currentPage,
    setCurrentPage,
    totalPages,

    search,
    setSearch,

    expertise,
    setExpertise,

    status,
    status,
    setStatus,
    creationSource,
    setCreationSource,
    associationType,
    setAssociationType,
    registrationStatus,
    setRegistrationStatus,

    assignMentor,
    replaceMentor,

    toggleMentorStatus,
  };
}
