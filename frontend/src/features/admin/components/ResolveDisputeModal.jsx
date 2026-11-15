import { useState } from "react";

export default function ResolveDisputeModal({
  open,
  isOpen,
  dispute,
  onClose,
  onResolve,
  loading = false,
  darkMode,
}) {
  const [resolution, setResolution] = useState("");

  const isModalOpen = Boolean(open || isOpen);
  if (!isModalOpen) return null;

  const handleResolve = async () => {
    if (!resolution.trim() || loading) return;

    if (onResolve) {
      await onResolve(resolution);
    }

    setResolution("");
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-[60] p-4">
      <div
        className={`w-full max-w-xl rounded-2xl border shadow-2xl p-6 ${
          darkMode
            ? "bg-[#242424] border-[#383838] text-white"
            : "bg-white border-gray-200 text-gray-900"
        }`}
      >
        <h2 className="text-2xl font-bold mb-5">
          Resolve Dispute {dispute?.id ? `#${dispute.id}` : ""}
        </h2>

        <textarea
          rows={6}
          value={resolution}
          onChange={(e) => setResolution(e.target.value)}
          disabled={loading}
          className={`w-full border rounded-lg p-3 ${
            darkMode
              ? "bg-slate-800 border-slate-700"
              : ""
          }`}
          placeholder="Resolution details or outcome notes..."
        />

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-5 py-2 rounded bg-gray-500 text-white disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            onClick={handleResolve}
            disabled={loading || !resolution.trim()}
            className="px-5 py-2 rounded bg-green-600 text-white disabled:opacity-50"
          >
            {loading ? "Resolving..." : "Resolve"}
          </button>
        </div>
      </div>
    </div>
  );
}
