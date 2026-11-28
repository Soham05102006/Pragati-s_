import { useState } from "react";
import Modal from "react-modal";
import toast from "react-hot-toast";

export default function MentorActionButtons({
  mentor,
  onRemove,
  onAssign,
  onReplace,
  onToggleStatus,
  onStatusToggle,
  darkMode = false,
}) {
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isReplaceModalOpen, setIsReplaceModalOpen] = useState(false);
  const [isRemoveModalOpen, setIsRemoveModalOpen] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  const handleToggle = onToggleStatus || onStatusToggle;
  const isMentorActive =
    mentor.isActive !== undefined ? Boolean(mentor.isActive) : Boolean(mentor.is_active);

  const handleStatusChange = async () => {
    if (!handleToggle || isTogglingStatus) return;
    setIsTogglingStatus(true);
    try {
      await handleToggle(mentor.id);
    } finally {
      setIsTogglingStatus(false);
    }
  };

  // Assign form state
  const [courseId, setCourseId] = useState("");
  const [assignBatchId, setAssignBatchId] = useState("");
  const [assignTitle, setAssignTitle] = useState("");

  // Replace form state
  const [newMentorId, setNewMentorId] = useState("");
  const [replaceBatchId, setReplaceBatchId] = useState("");
  const [replaceReason, setReplaceReason] = useState("");

  const handleAssignSubmit = async () => {
    if (!courseId) {
      toast.error("Please enter Course ID");
      return;
    }
    if (!assignBatchId.trim()) {
      toast.error("Please enter Batch ID");
      return;
    }

    try {
      await onAssign(mentor.id, {
        courseId: Number(courseId) || courseId,
        batchId: assignBatchId.trim(),
        title: assignTitle.trim() || undefined,
      });
      setIsAssignModalOpen(false);
      setCourseId("");
      setAssignBatchId("");
      setAssignTitle("");
    } catch {
      // Error handled by hook
    }
  };

  const handleReplaceSubmit = async () => {
    if (!newMentorId) {
      toast.error("Please enter New Mentor ID");
      return;
    }
    if (!replaceBatchId.trim()) {
      toast.error("Please enter Batch ID to replace");
      return;
    }
    if (!replaceReason.trim() || replaceReason.trim().length < 5) {
      toast.error("Please provide a replacement reason (at least 5 characters)");
      return;
    }

    try {
      await onReplace(mentor.id, {
        newMentorId: Number(newMentorId) || newMentorId,
        batchId: replaceBatchId.trim(),
        reason: replaceReason.trim(),
      });
      setIsReplaceModalOpen(false);
      setNewMentorId("");
      setReplaceBatchId("");
      setReplaceReason("");
    } catch {
      // Error handled by hook
    }
  };

  const handleRemoveSubmit = async () => {
    if (isRemoving) return;
    setIsRemoving(true);
    try {
      if (onRemove) {
        await onRemove(mentor.id);
      }
      setIsRemoveModalOpen(false);
    } catch (err) {
      // If mentor was already removed or inactive (404), close the modal
      if (
        err?.response?.status === 404 ||
        err?.message?.toLowerCase().includes("already removed")
      ) {
        setIsRemoveModalOpen(false);
      }
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2 whitespace-nowrap">
        <button
          type="button"
          onClick={() => setIsAssignModalOpen(true)}
          className="bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 transition cursor-pointer text-xs font-medium"
        >
          Assign
        </button>

        <button
          type="button"
          onClick={() => setIsReplaceModalOpen(true)}
          className="bg-amber-600 text-white px-3 py-1.5 rounded-lg hover:bg-amber-700 transition cursor-pointer text-xs font-medium"
        >
          Replace
        </button>

        {isMentorActive ? (
          <>
            <button
              type="button"
              disabled={isTogglingStatus}
              onClick={handleStatusChange}
              title="Temporarily deactivate mentor without replacing active batches"
              className="bg-slate-600 text-white px-3 py-1.5 rounded-lg hover:bg-slate-700 transition cursor-pointer text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isTogglingStatus ? "Updating..." : "Deactivate"}
            </button>

            <button
              type="button"
              onClick={() => setIsRemoveModalOpen(true)}
              title="Remove mentor and replace active batch assignments"
              className="bg-red-600 text-white px-3 py-1.5 rounded-lg hover:bg-red-700 transition cursor-pointer text-xs font-medium"
            >
              Remove
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={isTogglingStatus}
            onClick={handleStatusChange}
            title="Reactivate mentor on platform"
            className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg hover:bg-emerald-700 transition cursor-pointer text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isTogglingStatus ? "Updating..." : "Activate"}
          </button>
        )}
      </div>

      {/* Assign Mentor Modal */}
      <Modal
        isOpen={isAssignModalOpen}
        onRequestClose={() => setIsAssignModalOpen(false)}
        ariaHideApp={false}
        className={`p-6 rounded-xl max-w-md w-full mx-auto mt-20 outline-none shadow-xl ${
          darkMode ? "bg-slate-950 border border-slate-700 text-white" : "bg-white text-slate-900"
        }`}
        overlayClassName="fixed inset-0 bg-black/50 flex justify-center items-start z-50 p-4"
      >
        <h2 className="text-xl font-bold mb-2">Assign Batch</h2>

        <p className={`text-sm mb-4 ${darkMode ? "text-slate-400" : "text-gray-600"}`}>
          Assign mentor <span className="font-semibold">{mentor.name}</span> to a training course & batch.
        </p>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-xs font-medium mb-1">Course ID *</label>
            <input
              type="number"
              placeholder="e.g. 1"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className={`w-full border rounded px-3 py-2 text-sm ${
                darkMode
                  ? "bg-slate-900 border-slate-700 text-white"
                  : "border-slate-300 text-slate-900"
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Batch ID *</label>
            <input
              type="text"
              placeholder="e.g. BATCH-2026-A"
              value={assignBatchId}
              onChange={(e) => setAssignBatchId(e.target.value)}
              className={`w-full border rounded px-3 py-2 text-sm ${
                darkMode
                  ? "bg-slate-900 border-slate-700 text-white"
                  : "border-slate-300 text-slate-900"
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Title (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Full Stack Cohort A"
              value={assignTitle}
              onChange={(e) => setAssignTitle(e.target.value)}
              className={`w-full border rounded px-3 py-2 text-sm ${
                darkMode
                  ? "bg-slate-900 border-slate-700 text-white"
                  : "border-slate-300 text-slate-900"
              }`}
            />
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <button
            onClick={() => setIsAssignModalOpen(false)}
            className={`px-4 py-2 border rounded text-sm cursor-pointer ${
              darkMode
                ? "border-slate-600 text-slate-300 hover:bg-slate-800"
                : "border-slate-300 text-slate-900 hover:bg-gray-100"
            }`}
          >
            Cancel
          </button>

          <button
            onClick={handleAssignSubmit}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium cursor-pointer"
          >
            Confirm Assignment
          </button>
        </div>
      </Modal>

      {/* Replace Mentor Modal */}
      <Modal
        isOpen={isReplaceModalOpen}
        onRequestClose={() => setIsReplaceModalOpen(false)}
        ariaHideApp={false}
        className={`p-6 rounded-xl max-w-md w-full mx-auto mt-20 outline-none shadow-xl ${
          darkMode ? "bg-slate-950 border border-slate-700 text-white" : "bg-white text-slate-900"
        }`}
        overlayClassName="fixed inset-0 bg-black/50 flex justify-center items-start z-50 p-4"
      >
        <h2 className="text-xl font-bold mb-2">Replace Mentor</h2>

        <p className={`text-sm mb-4 ${darkMode ? "text-slate-400" : "text-gray-600"}`}>
          Replace <span className="font-semibold">{mentor.name}</span> with another active mentor for a batch.
        </p>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-xs font-medium mb-1">New Mentor ID *</label>
            <input
              type="number"
              placeholder="e.g. 2"
              value={newMentorId}
              onChange={(e) => setNewMentorId(e.target.value)}
              className={`w-full border rounded px-3 py-2 text-sm ${
                darkMode
                  ? "bg-slate-900 border-slate-700 text-white"
                  : "border-slate-300 text-slate-900"
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Batch ID *</label>
            <input
              type="text"
              placeholder="e.g. PRAG26"
              value={replaceBatchId}
              onChange={(e) => setReplaceBatchId(e.target.value)}
              className={`w-full border rounded px-3 py-2 text-sm ${
                darkMode
                  ? "bg-slate-900 border-slate-700 text-white"
                  : "border-slate-300 text-slate-900"
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Reason for Replacement * (min. 5 chars)</label>
            <textarea
              rows={3}
              placeholder="e.g. Mentor requested leave for cohort schedule..."
              value={replaceReason}
              onChange={(e) => setReplaceReason(e.target.value)}
              className={`w-full border rounded px-3 py-2 text-sm ${
                darkMode
                  ? "bg-slate-900 border-slate-700 text-white"
                  : "border-slate-300 text-slate-900"
              }`}
            />
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <button
            onClick={() => setIsReplaceModalOpen(false)}
            className={`px-4 py-2 border rounded text-sm cursor-pointer ${
              darkMode
                ? "border-slate-600 text-slate-300 hover:bg-slate-800"
                : "border-slate-300 text-slate-900 hover:bg-gray-100"
            }`}
          >
            Cancel
          </button>

          <button
            onClick={handleReplaceSubmit}
            className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 text-sm font-medium cursor-pointer"
          >
            Confirm Replacement
          </button>
        </div>
      </Modal>

      {/* Remove Mentor Modal */}
      <Modal
        isOpen={isRemoveModalOpen}
        onRequestClose={() => !isRemoving && setIsRemoveModalOpen(false)}
        ariaHideApp={false}
        className={`p-6 rounded-2xl max-w-md w-full mx-auto mt-20 outline-none shadow-2xl ${
          darkMode
            ? "bg-[#242424] border border-[#383838] text-white shadow-black/60"
            : "bg-white text-slate-900 border border-gray-200"
        }`}
        overlayClassName="fixed inset-0 bg-black/70 backdrop-blur-sm flex justify-center items-start z-50 p-4"
      >
        <h2 className="text-xl font-bold mb-2 text-red-500">Remove Mentor</h2>

        <p className={`mb-6 text-sm leading-relaxed ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
          Are you sure you want to deactivate{" "}
          <span className={`font-semibold ${darkMode ? "text-white" : "text-slate-900"}`}>
            {mentor.name}
          </span>
          ? Active batch assignments will be replaced and platform access will be revoked.
        </p>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            disabled={isRemoving}
            onClick={() => setIsRemoveModalOpen(false)}
            className={`px-4 py-2 border rounded-xl text-sm font-medium transition cursor-pointer ${
              darkMode
                ? "border-[#383838] bg-[#2A2A2A] text-gray-300 hover:bg-[#333333] hover:text-white"
                : "border-slate-300 text-slate-900 hover:bg-gray-100"
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={isRemoving}
            onClick={handleRemoveSubmit}
            className="px-4 py-2 bg-red-600 hover:bg-red-500 active:bg-red-700 text-white rounded-xl text-sm font-medium transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isRemoving ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Removing...</span>
              </>
            ) : (
              "Remove Mentor"
            )}
          </button>
        </div>
      </Modal>
    </>
  );
}
