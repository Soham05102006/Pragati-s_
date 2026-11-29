import { useMemo, useState, useEffect } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { toast } from "react-hot-toast";

import ProgramStats from "../components/ProgramStats";
import ProgramCard from "../components/ProgramCard";
import ProgramCreateModal from "../components/ProgramCreateModal";
import ProgramEditModal from "../components/ProgramEditModal";

import useTrainingPrograms from "../hooks/useTrainingPrograms";
import { adminService } from "../services/adminService";

const ITEMS_PER_PAGE = 5;

const TrainingManagement = () => {
  const navigate = useNavigate();
  const outletContext = useOutletContext();
  const darkMode = Boolean(outletContext?.darkMode);

  const {
    programs,
    loading,
    error,
    createProgram,
    updateProgram,
    updateProgramStatus,
  } = useTrainingPrograms();

  // Dynamic mentors list from API (replaces static hardcoded array)
  const [mentors, setMentors] = useState([]);

  useEffect(() => {
    adminService.getMentors()
      .then((data) => setMentors(data || []))
      .catch(() => setMentors([]));
  }, []);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);

  const [openCreate, setOpenCreate] = useState(false);
  const [openEdit, setOpenEdit] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [submittingProgram, setSubmittingProgram] = useState(false);

  /* =====================================
          Statistics
  ===================================== */
  const totalPrograms = programs.length;

  const activePrograms = programs.filter(
    (program) => program.status === "active" || program.status === "published"
  ).length;

  const avgCompletion = programs.length
    ? Math.round(
        programs.reduce(
          (sum, program) => sum + (parseInt(program.completionRate) || 0),
          0
        ) / programs.length
      )
    : 0;

  /* =====================================
          Search & Filters
  ===================================== */
  const roleOptions = [
    "All Roles",
    ...new Set(programs.map((program) => program.targetRole).filter(Boolean)),
  ];

  const filteredPrograms = useMemo(() => {
    return programs.filter((program) => {
      const title = program.title || "";
      const matchesSearch = title.toLowerCase().includes(search.toLowerCase());
      const matchesRole =
        roleFilter === "All" ? true : program.targetRole === roleFilter;
      const matchesStatus =
        statusFilter === "All"
          ? true
          : statusFilter.toLowerCase() === "active" || statusFilter.toLowerCase() === "published"
            ? (program.status?.toLowerCase() === "active" || program.status?.toLowerCase() === "published")
            : (program.status || "").toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [programs, search, roleFilter, statusFilter]);

  // Search ya filter change hone par page 1 par reset karo
  useEffect(() => {
    setCurrentPage(1);
  }, [search, roleFilter, statusFilter]);

  const totalFiltered = filteredPrograms.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / ITEMS_PER_PAGE));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedPrograms = filteredPrograms.slice(
    startIndex,
    startIndex + ITEMS_PER_PAGE
  );
  const showingFrom = totalFiltered === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + ITEMS_PER_PAGE, totalFiltered);

  /* =====================================
          Create Program
  ===================================== */
  const handleCreateProgram = async (newProgram) => {
    if (submittingProgram) return;
    try {
      setSubmittingProgram(true);
      await createProgram(newProgram);
      toast.success("Training program created successfully");
      setOpenCreate(false);
    } catch (err) {
      console.error("Failed to create training program:", err);
      const errMsg = err?.response?.data?.error || err?.message || "Failed to create training program";
      toast.error(errMsg);
      throw err;
    } finally {
      setSubmittingProgram(false);
    }
  };

  /* =====================================
          Edit Program
  ===================================== */
  const handleEditProgram = async (updatedProgram) => {
    if (submittingProgram) return;
    try {
      setSubmittingProgram(true);
      await updateProgram(updatedProgram.id, updatedProgram);
      toast.success("Training program updated successfully");
      setOpenEdit(false);
      setSelectedProgram(null);
    } catch (err) {
      console.error("Failed to edit training program:", err);
      const errMsg = err?.response?.data?.error || err?.message || "Failed to edit training program";
      toast.error(errMsg);
      throw err;
    } finally {
      setSubmittingProgram(false);
    }
  };

  /* =====================================
          Manage Program
  ===================================== */
  const handleManageProgram = (program) => {
    navigate(`/admin/training/${program.id}`);
  };

  const handleToggleProgramStatus = async (program) => {
    const isPublished = program.status === "published" || program.status === "active";
    const nextStatus = isPublished ? "draft" : "published";
    try {
      await updateProgramStatus(program.id, nextStatus);
      toast.success(
        nextStatus === "published"
          ? "Training program published"
          : "Training program unpublished"
      );
    } catch (err) {
      console.error("Failed to update program status:", err);
      const errMsg = err?.response?.data?.error || err?.message || "Failed to update status";
      toast.error(errMsg);
    }
  };

  /* =====================================
          Loading & Error States
  ===================================== */
  if (loading) {
    return (
      <div className={`min-h-[50vh] flex items-center justify-center ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
        <h2 className="text-xl font-semibold">
          Loading Training Programs...
        </h2>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className={`p-4 rounded-xl border ${darkMode ? "bg-red-950/40 border-red-800 text-red-300" : "bg-red-50 border-red-200 text-red-700"}`}>
          Failed to load training programs.
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-8 ${darkMode ? "text-white" : "text-slate-900"}`}>
      {/* ===========================
              Header
      =========================== */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 mb-8">
        <div>
          <h1 className={`text-2xl sm:text-3xl font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
            Training Management (LMS)
          </h1>
          <p className={`mt-1 text-sm ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
            Create, manage and monitor training programs.
          </p>
        </div>

        <button
          onClick={() => setOpenCreate(true)}
          className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl font-semibold shadow-md transition-all duration-300 cursor-pointer"
        >
          + Create Program
        </button>
      </div>

      {/* ===========================
              Statistics
      =========================== */}
      <ProgramStats
        totalPrograms={totalPrograms}
        activePrograms={activePrograms}
        avgCompletion={avgCompletion}
        darkMode={darkMode}
      />

      {/* ===========================
              Search & Filters
      =========================== */}
      <div className={`p-4 rounded-2xl border shadow-sm ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"}`}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Search */}
          <input
            type="text"
            placeholder="Search by program title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`border rounded-xl px-5 py-3 text-sm outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500"
                : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-400"
            }`}
          />

          {/* Role Filter */}
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className={`border rounded-xl px-5 py-3 text-sm outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                : "bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-orange-400"
            }`}
          >
            {roleOptions.map((role) => (
              <option key={role} value={role} className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>
                {role}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`border rounded-xl px-5 py-3 text-sm outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                : "bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-orange-400"
            }`}
          >
            <option value="All" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>All status</option>
            <option value="active" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>Active</option>
            <option value="published" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>Published</option>
            <option value="draft" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>Draft</option>
            <option value="inactive" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>Inactive</option>
            <option value="archived" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>Archived</option>
          </select>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className={`text-sm ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
            Showing
            <span className={`font-semibold mx-1 ${darkMode ? "text-white" : "text-slate-900"}`}>
              {showingFrom}–{showingTo}
            </span>
            of
            <span className={`font-semibold mx-1 ${darkMode ? "text-white" : "text-slate-900"}`}>
              {totalFiltered}
            </span>
            Filtered Programs ({programs.length} Total)
          </p>

          {totalFiltered > 0 && (
            <p className={`text-xs ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
              Page {currentPage} of {totalPages}
            </p>
          )}
        </div>
      </div>

      {/* ===========================
              Program Cards
      =========================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8 mt-10">
        {paginatedPrograms.length > 0 ? (
          paginatedPrograms.map((program) => (
            <ProgramCard
              key={program.id}
              program={program}
              darkMode={darkMode}
              onEdit={() => {
                setSelectedProgram(program);
                setOpenEdit(true);
              }}
              onToggleStatus={() => handleToggleProgramStatus(program)}
              onManage={() => {
                handleManageProgram(program);
              }}
            />
          ))
        ) : (
          <div className="col-span-full">
            <div className={`border border-dashed rounded-2xl p-12 text-center ${darkMode ? "border-[#383838] bg-[#242424]" : "border-slate-300 bg-white"}`}>
              <div className="text-6xl mb-5">
                📚
              </div>
              <h2 className={`text-2xl font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
                No Programs Found
              </h2>
              <p className={`mt-3 ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
                Try changing the filters or create a new training program.
              </p>
              <button
                onClick={() => setOpenCreate(true)}
                className="mt-6 bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl font-semibold shadow-sm transition-all duration-300 cursor-pointer"
              >
                + Create Program
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ===========================
              Pagination Controls (5 per page)
      =========================== */}
      {totalFiltered > 0 && (
        <div
          className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 rounded-2xl border ${
            darkMode
              ? "bg-[#242424] border-[#383838]"
              : "bg-white border-gray-100"
          }`}
        >
          <p className={`text-xs ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
            Showing {paginatedPrograms.length} of {totalFiltered} programs (Page {currentPage} of {totalPages})
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                currentPage === 1
                  ? "opacity-40 cursor-not-allowed border-gray-700 text-gray-400"
                  : darkMode
                  ? "bg-[#2C2C2C] border-[#404040] text-white hover:bg-[#383838] cursor-pointer"
                  : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50 cursor-pointer"
              }`}
            >
              Previous
            </button>

            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                currentPage === totalPages
                  ? "opacity-40 cursor-not-allowed border-gray-700 text-gray-400"
                  : "bg-orange-500 hover:bg-orange-600 border-orange-500 text-white cursor-pointer"
              }`}
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* ===========================
              Create Program Modal
      =========================== */}
      <ProgramCreateModal
        isOpen={openCreate}
        mentors={mentors}
        loading={submittingProgram}
        onClose={() => {
          setOpenCreate(false);
        }}
        onSubmit={handleCreateProgram}
      />

      {/* ===========================
              Edit Program Modal
      =========================== */}
      <ProgramEditModal
        isOpen={openEdit}
        programData={selectedProgram}
        mentors={mentors}
        loading={submittingProgram}
        onClose={() => {
          setOpenEdit(false);
          setSelectedProgram(null);
        }}
        onSubmit={handleEditProgram}
      />
    </div>
  );
};

export default TrainingManagement;