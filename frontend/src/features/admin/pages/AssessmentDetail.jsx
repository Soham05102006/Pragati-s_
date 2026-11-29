import { useState } from "react";
import { useNavigate, useParams, useOutletContext } from "react-router-dom";
import { toast } from "react-hot-toast";

import useAssessmentDetail from "../hooks/useAssessmentDetail";

import AssessmentTypeBadge from "../components/AssessmentTypeBadge";
import AssessmentStatusBadge from "../components/AssessmentStatusBadge";
import AssessmentQuestionList from "../components/AssessmentQuestionList";
import AssessmentEditModal from "../components/AssessmentEditModal";
import ArchiveAssessmentModal from "../components/ArchiveAssessmentModal";
import RestoreAssessmentModal from "../components/RestoreAssessmentModal";
import * as adminService from "../services/adminService";

function AssessmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { darkMode } = useOutletContext();
  const [publishLoading, setPublishLoading] = useState(false);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [openEditModal, setOpenEditModal] = useState(false);
  const [openArchiveModal, setOpenArchiveModal] = useState(false);
  const [openRestoreModal, setOpenRestoreModal] = useState(false);

  const {
    assessment,
    loading,
    refreshAssessment: refetch,
  } = useAssessmentDetail(id);

  const isArchived = assessment?.status?.toLowerCase() === "archived";

  const handleAddMCQQuestion = () => {
    if (isArchived) {
      toast.error(
        "This assessment is archived and cannot be modified. Restore it before adding questions."
      );
      return;
    }
    navigate(
      `/admin/assessments/${id}/questions?type=MCQ`
    );
  };

  const handleAddCodingQuestion = () => {
    if (isArchived) {
      toast.error(
        "This assessment is archived and cannot be modified. Restore it before adding questions."
      );
      return;
    }
    navigate(
      `/admin/assessments/${id}/questions?type=CODING`
    );
  };

  const handlePublish = async () => {
    try {
      setPublishLoading(true);

      await adminService.publishAssessment(id);

      toast.success(
        "Assessment published successfully"
      );

      await refetch?.();
    } catch (error) {
      toast.error(
        error?.response?.data?.error ||
        error?.message ||
        "Failed to publish assessment"
      );
    } finally {
      setPublishLoading(false);
    }
  };

  const handleArchive = async (assessmentId = id) => {
    try {
      setArchiveLoading(true);

      await adminService.archiveAssessment(assessmentId);

      toast.success(
        "Assessment archived successfully"
      );

      await refetch?.();
    } catch (error) {
      toast.error(
        error?.response?.data?.error ||
        error?.message ||
        "Failed to archive assessment"
      );
    } finally {
      setArchiveLoading(false);
    }
  };

  const handleRestore = async (assessmentId = id) => {
    try {
      setArchiveLoading(true);

      await adminService.restoreAssessment(assessmentId);

      toast.success(
        "Assessment restored successfully"
      );

      await refetch?.();
    } catch (error) {
      toast.error(
        error?.response?.data?.error ||
        error?.message ||
        "Failed to restore assessment"
      );
    } finally {
      setArchiveLoading(false);
    }
  };

  const handleSaveAssessment = async (updatedAssessment) => {
    try {
      const payload = {
        title: updatedAssessment.title,
        difficulty: updatedAssessment.difficulty,
        timeLimitMinutes: Number(updatedAssessment.timeLimitMinutes),
        totalMarks: updatedAssessment.totalMarks ? Number(updatedAssessment.totalMarks) : undefined,
      };
      await adminService.updateAssessment(id, payload);
      toast.success("Assessment updated successfully");
      setOpenEditModal(false);
      await refetch?.();
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.message || "Failed to update assessment");
    }
  };

  const handleEditQuestion = (question) => {
    navigate(
      `/admin/assessments/${id}/questions?type=${question.type}`,
      {
        state: {
          mode: "edit",
          question,
        },
      }
    );
  };

  const handleDeleteQuestion = async (
    questionId
  ) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this question?"
    );

    if (!confirmDelete) return;

    try {
      await adminService.deleteQuestion(
        id,
        questionId
      );

      toast.success(
        "Question deleted successfully"
      );

      if (refetch) {
        await refetch();
      } else {
        window.location.reload();
      }
    } catch (error) {
      toast.error(
        error?.message ||
        "Failed to delete question"
      );
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6">
        Loading assessment...
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="p-4 md:p-6">
        Assessment not found
      </div>
    );
  }

  return (
    <div className={`min-h-screen p-4 sm:p-6 space-y-6 ${darkMode ? "bg-[#1E1E1E] text-white" : "bg-slate-50 text-gray-900"}`}>
      {/* Header */}
      <div
        className={`${darkMode
            ? "bg-gray-800"
            : "bg-white"
          } shadow rounded-lg p-4 md:p-6`}
      >
        <div className="flex flex-col md:flex-row md:justify-between gap-4">
          <div>
            <h1 className="text-xl md:text-2xl font-bold">
              {assessment.title}
            </h1>

            <div className="flex gap-2 mt-3">
              <AssessmentTypeBadge
                type={assessment.type}
              />

              <AssessmentStatusBadge
                status={assessment.status}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              onClick={() => setOpenEditModal(true)}
              className="px-3 py-2 text-sm md:px-4 md:text-base bg-blue-500 hover:bg-blue-600 text-white rounded cursor-pointer transition"
            >
              Edit
            </button>

            {assessment.status?.toLowerCase() !== "published" && assessment.status?.toLowerCase() !== "active" && (
              <button
                onClick={handlePublish}
                disabled={publishLoading}
                className="px-3 py-2 text-sm md:px-4 md:text-base bg-green-600 hover:bg-green-700 text-white rounded cursor-pointer transition disabled:opacity-50"
              >
                {publishLoading ? "Publishing..." : "Publish"}
              </button>
            )}

            <button
              onClick={() =>
                navigate(`/admin/assessments/${id}/assign`)
              }
              className="px-3 py-2 text-sm md:px-4 md:text-base bg-purple-500 hover:bg-purple-600 text-white rounded cursor-pointer transition"
            >
              Assign To Drive
            </button>

            {assessment.status?.toLowerCase() !== "archived" && (
              <button
                onClick={() => setOpenArchiveModal(true)}
                disabled={archiveLoading}
                className="px-3 py-2 text-sm md:px-4 md:text-base bg-red-500 hover:bg-red-600 text-white rounded cursor-pointer transition disabled:opacity-50"
              >
                {archiveLoading ? "Archiving..." : "Archive"}
              </button>
            )}

            {assessment.status?.toLowerCase() === "archived" && (
              <button
                onClick={() => setOpenRestoreModal(true)}
                disabled={archiveLoading}
                className="px-3 py-2 text-sm md:px-4 md:text-base bg-emerald-600 hover:bg-emerald-700 text-white rounded cursor-pointer transition disabled:opacity-50"
              >
                {archiveLoading ? "Restoring..." : "Restore"}
              </button>
            )}
          </div>
        </div>

        <div className="grid md:grid-cols-4 gap-4 mt-6">
          <div>
            <p className="text-sm text-gray-500 md:text-base">
              Difficulty
            </p>
            <p>
              {assessment.difficulty}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500 md:text-base">
              Duration
            </p>
            <p>
              {
                assessment.timeLimitMinutes
              }{" "}
              mins
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500 md:text-base">
              Total Marks
            </p>
            <p>
              {assessment.totalMarks}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500 md:text-base">
              Questions
            </p>
            <p>
              {
                assessment.questions
                  ?.length
              }
            </p>
          </div>
        </div>
      </div>

      {/* Questions */}
      <div
        className={`${darkMode
            ? "bg-gray-800"
            : "bg-white"
          } shadow rounded-lg p-4 md:p-6`}
      >
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-xl font-semibold">
            Questions
          </h2>

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              onClick={
                handleAddMCQQuestion
              }
              className="px-3 py-2 text-sm md:px-4 md:text-base bg-blue-500 text-white rounded"
            >
              + Add MCQ
            </button>

            <button
              onClick={
                handleAddCodingQuestion
              }
              className="px-3 py-2 text-sm md:px-4 md:text-base bg-purple-500 text-white rounded"
            >
              + Add Coding
            </button>
          </div>
        </div>

        <AssessmentQuestionList
          questions={
            assessment.questions || []
          }
          onEdit={
            handleEditQuestion
          }
          onDelete={
            handleDeleteQuestion
          }
        />
      </div>

      <AssessmentEditModal
        isOpen={openEditModal}
        onClose={() => setOpenEditModal(false)}
        assessment={assessment}
        onSave={handleSaveAssessment}
      />

      <ArchiveAssessmentModal
        isOpen={openArchiveModal}
        onClose={() => setOpenArchiveModal(false)}
        assessment={assessment}
        onArchive={handleArchive}
      />

      <RestoreAssessmentModal
        isOpen={openRestoreModal}
        onClose={() => setOpenRestoreModal(false)}
        assessment={assessment}
        onRestore={handleRestore}
      />
    </div>
  );
}

export default AssessmentDetail;