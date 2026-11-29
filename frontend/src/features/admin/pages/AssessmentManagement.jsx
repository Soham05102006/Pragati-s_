import { useState, useMemo, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import toast from "react-hot-toast";

import AssessmentTabs from "../components/AssessmentTabs";
import AssessmentTable from "../components/AssessmentTable";
import AssessmentCreateModal from "../components/AssessmentCreateModal";
import AssessmentEditModal from "../components/AssessmentEditModal";
import ArchiveAssessmentModal from "../components/ArchiveAssessmentModal";
import RestoreAssessmentModal from "../components/RestoreAssessmentModal";
import PublishAssessmentModal from "../components/PublishAssessmentModal";

import useAssessments from "../hooks/useAssessments";
import {
  createAssessment,
  updateAssessment,
  publishAssessment,
  archiveAssessment,
  restoreAssessment,
} from "../services/adminService";
import { getPreferredItemsPerPage } from "../hooks/useItemsPerPagePreference";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

const AssessmentManagement = () => {
  const { darkMode } = useOutletContext();
  const {
    loading,
    assessments,
    filteredAssessments,
    activeTab,
    setActiveTab,
    search,
    setSearch,
    refreshAssessments,
  } = useAssessments();

  const [type, setType] = useState("All");
  const [difficulty, setDifficulty] = useState("All");
  const [status, setStatus] = useState("All");
  const [submitting, setSubmitting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(() => getPreferredItemsPerPage());

  const [openCreateModal, setOpenCreateModal] = useState(false);
  const [openEditModal, setOpenEditModal] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState(null);

  const [openArchiveModal, setOpenArchiveModal] = useState(false);
  const [selectedArchiveAssessment, setSelectedArchiveAssessment] = useState(null);

  const [openRestoreModal, setOpenRestoreModal] = useState(false);
  const [selectedRestoreAssessment, setSelectedRestoreAssessment] = useState(null);

  const [openPublishModal, setOpenPublishModal] = useState(false);
  const [selectedPublishAssessment, setSelectedPublishAssessment] = useState(null);

  /* =========================
     CREATE
  ========================= */

  const handleCreateAssessment = async (newAssessment) => {
    if (submitting) return;
    try {
      setSubmitting(true);
      await createAssessment(newAssessment);
      toast.success("Assessment created successfully");
      setOpenCreateModal(false);
      await refreshAssessments();
    } catch (err) {
      console.error("Create assessment failed:", err);
      toast.error(err?.response?.data?.error || err?.message || "Failed to create assessment");
    } finally {
      setSubmitting(false);
    }
  };

  /* =========================
     EDIT
  ========================= */

  const handleEditClick = (assessment) => {
    setSelectedAssessment(assessment);
    setOpenEditModal(true);
  };

  const handleSaveAssessment = async (updatedAssessment) => {
    if (submitting || !updatedAssessment?.id) return;
    try {
      setSubmitting(true);
      const payload = {
        title: updatedAssessment.title,
        difficulty: updatedAssessment.difficulty,
        timeLimitMinutes: Number(updatedAssessment.timeLimitMinutes),
        totalMarks: updatedAssessment.totalMarks ? Number(updatedAssessment.totalMarks) : undefined,
      };
      await updateAssessment(updatedAssessment.id, payload);
      toast.success("Assessment updated successfully");
      setOpenEditModal(false);
      setSelectedAssessment(null);
      await refreshAssessments();
    } catch (err) {
      console.error("Update assessment failed:", err);
      toast.error(err?.response?.data?.error || err?.message || "Failed to update assessment");
    } finally {
      setSubmitting(false);
    }
  };

  /* =========================
     ARCHIVE
  ========================= */

  const handleArchiveClick = (assessment) => {
    setSelectedArchiveAssessment(assessment);
    setOpenArchiveModal(true);
  };

  const handleArchiveAssessment = async (assessmentId) => {
    if (submitting || !assessmentId) return;
    try {
      setSubmitting(true);
      await archiveAssessment(assessmentId);
      toast.success("Assessment archived successfully");
      setOpenArchiveModal(false);
      setSelectedArchiveAssessment(null);
      await refreshAssessments();
    } catch (err) {
      console.error("Archive assessment failed:", err);
      toast.error(err?.response?.data?.error || err?.message || "Failed to archive assessment");
    } finally {
      setSubmitting(false);
    }
  };

  /* =========================
     RESTORE
  ========================= */

  const handleRestoreClick = (assessment) => {
    setSelectedRestoreAssessment(assessment);
    setOpenRestoreModal(true);
  };

  const handleRestoreAssessment = async (assessmentId) => {
    if (submitting || !assessmentId) return;
    try {
      setSubmitting(true);
      await restoreAssessment(assessmentId);
      toast.success("Assessment restored successfully");
      setOpenRestoreModal(false);
      setSelectedRestoreAssessment(null);
      await refreshAssessments();
    } catch (err) {
      console.error("Restore assessment failed:", err);
      toast.error(err?.response?.data?.error || err?.message || "Failed to restore assessment");
    } finally {
      setSubmitting(false);
    }
  };

  /* =========================
     PUBLISH
  ========================= */

  const handlePublishClick = (assessment) => {
    setSelectedPublishAssessment(assessment);
    setOpenPublishModal(true);
  };

  const handlePublishAssessment = async (assessmentId) => {
    if (submitting || !assessmentId) return;
    try {
      setSubmitting(true);
      await publishAssessment(assessmentId);
      toast.success("Assessment published successfully");
      setOpenPublishModal(false);
      setSelectedPublishAssessment(null);
      await refreshAssessments();
    } catch (err) {
      console.error("Publish assessment failed:", err);
      toast.error(err?.response?.data?.error || err?.message || "Failed to publish assessment");
    } finally {
      setSubmitting(false);
    }
  };

  /* =========================
     FILTERING BY DROPDOWNS
  ========================= */

  const displayedAssessments = useMemo(() => {
    return filteredAssessments.filter((a) => {
      const matchType =
        type === "All" ||
        (a.type || "").toLowerCase().includes(type.toLowerCase());
      const matchDiff =
        difficulty === "All" ||
        (a.difficulty || "").toLowerCase() === difficulty.toLowerCase();
      const matchStatus =
        status === "All" ||
        (a.status || "").toLowerCase() === status.toLowerCase();
      return matchType && matchDiff && matchStatus;
    });
  }, [filteredAssessments, type, difficulty, status]);

  // Tab, filter, ya per-page limit change hone par page 1 par reset karo
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, search, type, difficulty, status, itemsPerPage]);

  const totalDisplayed = displayedAssessments.length;
  const totalPages = Math.max(1, Math.ceil(totalDisplayed / itemsPerPage));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedAssessments = displayedAssessments.slice(
    startIndex,
    startIndex + itemsPerPage
  );
  const showingFrom = totalDisplayed === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + itemsPerPage, totalDisplayed);

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
    const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
    const result = [];
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
        result.push("...");
      }
      result.push(sorted[i]);
    }
    return result;
  };

  /* =========================
     LOADING
  ========================= */

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-10 bg-gray-200 rounded"></div>
          <div className="h-12 bg-gray-200 rounded"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl md:text-3xl font-bold">
          Assessment Control
        </h1>

        <button
          onClick={() => setOpenCreateModal(true)}
          className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-orange-500/25 hover:bg-orange-600 transition cursor-pointer"
        >
          + Create Test
        </button>
      </div>

      {/* Tabs */}
      <AssessmentTabs
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      {/* Search & Filters */}
      <div className={`mt-4 p-4 rounded-2xl border shadow-sm ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"} grid grid-cols-1 md:grid-cols-4 gap-4`}>
        <input
          type="text"
          placeholder="Search Assessment"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`border rounded-xl px-3.5 py-2.5 text-sm transition outline-none ${darkMode ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500" : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"}`}
        />

        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className={`border rounded-xl px-3.5 py-2.5 text-sm transition outline-none ${darkMode ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500" : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"}`}
        >
          <option value="All">All Types</option>
          <option value="MCQ">MCQ</option>
          <option value="Coding">Coding</option>
        </select>

        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className={`border rounded-xl px-3.5 py-2.5 text-sm transition outline-none ${darkMode ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500" : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"}`}
        >
          <option value="All">All Difficulty</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={`border rounded-xl px-3.5 py-2.5 text-sm transition outline-none ${darkMode ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500" : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"}`}
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Draft">Draft</option>
          <option value="Archived">Archived</option>
        </select>
      </div>

      {/* Count */}
      <div className="mt-4 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-sm font-medium md:text-base">
          Showing {showingFrom}–{showingTo} of {totalDisplayed} filtered assessments ({assessments.length} total)
        </p>
        {totalDisplayed > 0 && (
          <p className="text-xs text-gray-400">
            Page {currentPage} of {totalPages}
          </p>
        )}
      </div>

      {/* Table */}
      <AssessmentTable
        assessments={paginatedAssessments}
        onEdit={handleEditClick}
        onArchive={handleArchiveClick}
        onPublish={handlePublishClick}
        onRestore={handleRestoreClick}
      />

      {/* Pagination Controls: Show [5 v] per page • Showing X-Y of Z  |  < Prev 1 2 Next > */}
      {totalDisplayed > 0 && (
        <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap text-gray-400">
            <span>Show</span>
            <select
              value={itemsPerPage}
              onChange={(e) => setItemsPerPage(Number(e.target.value))}
              aria-label="Records per page"
              className={`px-2.5 py-1 rounded-lg border font-semibold outline-none cursor-pointer transition ${
                darkMode
                  ? "bg-[#242424] border-[#383838] text-white focus:border-orange-500"
                  : "bg-white border-gray-200 text-gray-800 focus:border-orange-500"
              }`}
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option
                  key={size}
                  value={size}
                  className={darkMode ? "bg-[#242424] text-white" : "bg-white text-gray-900"}
                >
                  {size}
                </option>
              ))}
            </select>
            <span>per page</span>
            <span>•</span>
            <span className={darkMode ? "text-gray-300" : "text-gray-600"}>
              Showing {showingFrom}–{showingTo} of {totalDisplayed}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition ${
                currentPage === 1
                  ? "opacity-40 cursor-not-allowed text-gray-500"
                  : darkMode
                  ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
              }`}
            >
              &lt; Prev
            </button>

            {getPageNumbers().map((pageNum, idx) =>
              pageNum === "..." ? (
                <span key={`dots-${idx}`} className="px-2 py-1 text-gray-500">
                  ...
                </span>
              ) : (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`min-w-[28px] h-7 px-2 rounded-lg font-semibold transition ${
                    currentPage === pageNum
                      ? "bg-orange-500 text-white shadow-sm"
                      : darkMode
                      ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                      : "text-gray-700 hover:bg-gray-100 cursor-pointer"
                  }`}
                >
                  {pageNum}
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition ${
                currentPage === totalPages
                  ? "opacity-40 cursor-not-allowed text-gray-500"
                  : darkMode
                  ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
              }`}
            >
              Next &gt;
            </button>
          </div>
        </div>
      )}

      {/* Create Modal */}
      <AssessmentCreateModal
        isOpen={openCreateModal}
        onClose={() => setOpenCreateModal(false)}
        onCreate={handleCreateAssessment}
      />

      {/* Edit Modal */}
      <AssessmentEditModal
        isOpen={openEditModal}
        onClose={() => {
          setOpenEditModal(false);
          setSelectedAssessment(null);
        }}
        assessment={selectedAssessment}
        onSave={handleSaveAssessment}
      />

      {/* Archive Modal */}
      <ArchiveAssessmentModal
        isOpen={openArchiveModal}
        onClose={() => {
          setOpenArchiveModal(false);
          setSelectedArchiveAssessment(null);
        }}
        assessment={selectedArchiveAssessment}
        onArchive={handleArchiveAssessment}
      />

      {/* Restore Modal */}
      <RestoreAssessmentModal
        isOpen={openRestoreModal}
        onClose={() => {
          setOpenRestoreModal(false);
          setSelectedRestoreAssessment(null);
        }}
        assessment={selectedRestoreAssessment}
        onRestore={handleRestoreAssessment}
      />

      {/* Publish Modal */}
      <PublishAssessmentModal
        isOpen={openPublishModal}
        onClose={() => {
          setOpenPublishModal(false);
          setSelectedPublishAssessment(null);
        }}
        assessment={selectedPublishAssessment}
        onPublish={handlePublishAssessment}
      />
    </div>
  );
};

export default AssessmentManagement;