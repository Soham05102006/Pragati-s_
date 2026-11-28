import { useState, useMemo } from "react";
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
      <p className=" mt-4 mb-4 text-sm font-medium md:text-base">
        Showing {displayedAssessments.length} of {assessments.length} assessments
      </p>

      {/* Table */}
      <AssessmentTable
        assessments={displayedAssessments}
        onEdit={handleEditClick}
        onArchive={handleArchiveClick}
        onPublish={handlePublishClick}
        onRestore={handleRestoreClick}
      />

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
