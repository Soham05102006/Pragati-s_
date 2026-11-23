import { useState } from "react";

export default function AddNoteModal({
  open,
  isOpen,
  onClose,
  onSubmit,
  onAdd,
  loading = false,
  darkMode,
}) {
  const [note, setNote] = useState("");

  const isModalOpen = Boolean(open ?? isOpen);
  if (!isModalOpen) return null;

  const handleSave = onSubmit || onAdd;

  const handleSubmit = async () => {
    if (!note.trim() || loading) return;

    if (handleSave) {
      await handleSave(note);
    }

    setNote("");
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
      <div
        className={`w-full max-w-lg rounded-2xl border shadow-2xl p-6 ${
          darkMode
            ? "bg-[#242424] border-[#383838] text-white"
            : "bg-white border-gray-200 text-gray-900"
        }`}
      >
        <h2 className="text-2xl font-bold mb-5">
          Add Admin Note
        </h2>

        <textarea
          rows={6}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={loading}
          className={`w-full border rounded-lg p-3 ${
            darkMode
              ? "bg-slate-800 border-slate-700"
              : ""
          }`}
          placeholder="Write note..."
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
            onClick={handleSubmit}
            disabled={loading || !note.trim()}
            className="px-5 py-2 rounded bg-blue-600 text-white disabled:opacity-50"
          >
            {loading ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
