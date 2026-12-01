import { useState } from "react";
import toast from "react-hot-toast";
import AddNoteModal from "./AddNoteModal";
import { addDisputeNote } from "../services/adminService";
import { getAdminTimezone } from "../utils/adminDateTime";

export default function AdminNotesPanel({
  notes = [],
  disputeId,
  refreshDispute,
  darkMode,
}) {
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleAddNote = async (note) => {
    try {
      setLoading(true);
      await addDisputeNote(disputeId, note);
      toast.success("Internal note added successfully");
      setShowModal(false);

      if (refreshDispute) {
        await refreshDispute();
      }
    } catch (error) {
      console.error("Failed to add note:", error);
      toast.error(
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        "Failed to add internal note."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div
        className={`rounded-xl p-6 ${darkMode
            ? "bg-slate-900 border border-slate-700"
            : "bg-white shadow"
          }`}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-semibold">Admin Notes</h2>

          <button
            onClick={() => setShowModal(true)}
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white transition cursor-pointer font-medium disabled:opacity-50"
          >
            + Add Note
          </button>
        </div>

        {notes.length === 0 ? (
          <div
            className={`text-center py-10 rounded-lg border ${darkMode
                ? "border-slate-700 text-gray-400"
                : "border-gray-200 text-gray-500"
              }`}
          >
            No notes added yet.
          </div>
        ) : (
          <div className="space-y-4">
            {notes.map((note, idx) => (
              <div
                key={note.id || idx}
                className={`rounded-lg border p-4 ${darkMode
                    ? "bg-slate-800 border-slate-700"
                    : "bg-gray-50 border-gray-200"
                  }`}
              >
                <div className="flex justify-between items-center mb-2">
                  <h3 className="font-semibold text-sm">
                    {note.author || note.author_name || `Admin #${note.added_by || "User"}`}
                  </h3>

                  <span
                    className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"
                      }`}
                  >
                    {note.createdAt || note.created_at
                      ? new Date(note.createdAt || note.created_at).toLocaleString(undefined, { timeZone: getAdminTimezone() })
                      : ""}
                  </span>
                </div>

                <p
                  className={`leading-7 text-sm whitespace-pre-wrap ${darkMode ? "text-gray-300" : "text-gray-700"
                    }`}
                >
                  {note.note}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <AddNoteModal
        open={showModal}
        isOpen={showModal}
        darkMode={darkMode}
        onClose={() => setShowModal(false)}
        onSubmit={handleAddNote}
        onAdd={handleAddNote}
        loading={loading}
      />

      {loading && (
        <div className="fixed bottom-6 right-6 bg-orange-500 text-white px-4 py-2 rounded-lg shadow-lg">
          Saving note...
        </div>
      )}
    </>
  );
}
