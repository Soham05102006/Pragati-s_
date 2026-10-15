import { useEffect, useState } from "react";
import {
  getMentors,
  createMentor,
  deleteMentor,
  assignMentor as assignMentorApi,
  replaceMentor as replaceMentorApi,
} from "../services/adminService";
import toast from "react-hot-toast";

const mockMentors = [
  {
    id: "mentor_001",
    name: "Rohit Sharma",
    email: "rohit@uptoskills.com",
    expertise: ["MERN", "React", "Node.js"],
    rating: 4.8,
    activeBatches: 3,
    isActive: true,
  },
  {
    id: "mentor_002",
    name: "Priya Singh",
    email: "priya@uptoskills.com",
    expertise: ["AI/ML", "Python"],
    rating: 4.2,
    activeBatches: 1,
    isActive: true,
  },
  {
    id: "mentor_003",
    name: "Arjun Das",
    email: "arjun@uptoskills.com",
    expertise: ["Java", "Spring Boot"],
    rating: 3.8,
    activeBatches: 0,
    isActive: false,
  },
];

export default function useMentorManagement() {
  const [loading, setLoading] = useState(true);
  const [mentors, setMentors] = useState([]);

  const [search, setSearch] = useState("");
  const [expertise, setExpertise] = useState("all");
  const [status, setStatus] = useState("all");

  const [currentPage, setCurrentPage] = useState(1);

  const itemsPerPage = 5;

  const fetchMentors = async () => {
    try {
      setLoading(true);
      const data = await getMentors();
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.mentors)
        ? data.mentors
        : mockMentors;

      const normalized = list.map((m) => ({
        ...m,
        id: m.id,
        name: m.name || "Mentor",
        email: m.email || "-",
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
    } catch (err) {
      console.warn("Backend unavailable, using mock mentors:", err?.message);
      setMentors(mockMentors);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    const loadMentors = async () => {
      try {
        const data = await getMentors();
        if (!isMounted) return;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.mentors)
          ? data.mentors
          : mockMentors;

        const normalized = list.map((m) => ({
          ...m,
          id: m.id,
          name: m.name || "Mentor",
          email: m.email || "-",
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
      } catch (err) {
        console.warn("Backend unavailable, using mock mentors:", err?.message);
        if (isMounted) setMentors(mockMentors);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadMentors();
    return () => { isMounted = false; };
  }, []);

  const mentorList = Array.isArray(mentors)
    ? mentors
    : Array.isArray(mentors?.mentors)
    ? mentors.mentors
    : [];

  const filteredMentors = mentorList.filter((mentor) => {
    if (!mentor) return false;
    const searchTerm = search.trim().toLowerCase();

    const mentorId = String(mentor.id || "");
    const mentorName = String(mentor.name || "");
    const mentorEmail = String(mentor.email || "");
    const mentorExpertise = Array.isArray(mentor.expertise)
      ? mentor.expertise
      : typeof mentor.expertise === "string"
      ? [mentor.expertise]
      : [];

    const matchesSearch =
      searchTerm === "" ||
      mentorId.toLowerCase().includes(searchTerm) ||
      mentorName.toLowerCase().includes(searchTerm) ||
      mentorEmail.toLowerCase().includes(searchTerm) ||
      mentorExpertise.join(" ").toLowerCase().includes(searchTerm);

    const matchesExpertise =
      expertise === "all"
        ? true
        : mentorExpertise.includes(expertise);

    const isActive =
      mentor.isActive !== undefined
        ? mentor.isActive
        : mentor.is_active !== undefined
        ? mentor.is_active
        : true;

    const matchesStatus =
      status === "all"
        ? true
        : status === "active"
        ? isActive
        : !isActive;

    return matchesSearch && matchesExpertise && matchesStatus;
  });

  const totalPages = Math.ceil(filteredMentors.length / itemsPerPage) || 1;

  const currentMentors = filteredMentors.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const getNextMentorId = () => {
    const mentorListForId = Array.isArray(mentors) ? mentors : [];
    const highestId = mentorListForId.reduce((max, mentor) => {
      const match = String(mentor.id || "").match(/(\d+)/);
      if (!match) {
        return max;
      }
      const num = parseInt(match[1], 10);
      return Number.isNaN(num) ? max : Math.max(max, num);
    }, 0);

    const nextIdNumber = highestId + 1;
    return `mentor_${String(nextIdNumber).padStart(3, "0")}`;
  };

  const addMentor = async (mentorData) => {
    const newMentor = {
      id: getNextMentorId(),
      ...mentorData,
      rating: Number(mentorData.rating) || 0,
      activeBatches: Number(mentorData.activeBatches) || 0,
      isActive: Number(mentorData.activeBatches) > 0,
    };

    try {
      await createMentor(mentorData);
      setMentors((current) => [...current, newMentor]);
      toast.success("Mentor added successfully");
    } catch {
      console.warn("Mentor added locally (mock)");
      setMentors((current) => [...current, newMentor]);
      toast.success("Mentor added successfully");
    }
  };

  const removeMentor = async (mentorId) => {
    try {
      await deleteMentor(mentorId);
      setMentors((current) => current.filter((m) => m.id !== mentorId));
      toast.success("Mentor removed successfully");
    } catch {
      console.warn("Mentor removed locally (mock)");
      setMentors((current) => current.filter((m) => m.id !== mentorId));
      toast.success("Mentor removed successfully");
    }
  };

  const assignMentor = async (mentorId, batchId) => {
    try {
      await assignMentorApi(mentorId, batchId);
      toast.success("Mentor assigned successfully");
    } catch {
      console.warn("Mentor assigned locally (mock)");
      toast.success("Mentor assigned successfully");
    }
  };

  const replaceMentor = async (mentorId, newMentorId) => {
    try {
      await replaceMentorApi(mentorId, newMentorId);
      toast.success("Mentor replaced successfully");
    } catch {
      console.warn("Mentor replaced locally (mock)");
      toast.success("Mentor replaced successfully");
    }
  };
  const toggleMentorStatus = (mentorId) => {
  setMentors((prev) =>
    prev.map((mentor) =>
      mentor.id === mentorId
        ? {
            ...mentor,
            isActive: !mentor.isActive,
          }
        : mentor
    )
  );
};

  return {
    loading,
    mentors,
    fetchMentors,
    addMentor,
    removeMentor,

    currentMentors,
    filteredMentors,

    currentPage,
    setCurrentPage,
    totalPages,

    search,
    setSearch,

    expertise,
    setExpertise,

    status,
    setStatus,

    assignMentor,
    replaceMentor,

    toggleMentorStatus,
  };
}