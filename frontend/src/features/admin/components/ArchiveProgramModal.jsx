import Modal from "react-modal";
import { useOutletContext } from "react-router-dom";

Modal.setAppElement("#root");

const ArchiveProgramModal = ({
  isOpen,
  onClose,
  onConfirm,
  loading = false,
  darkMode: propDarkMode,
}) => {
  const outletContext = useOutletContext();
  const darkMode = propDarkMode ?? Boolean(outletContext?.darkMode);

  const handleConfirm = async () => {
    try {
      await onConfirm?.();
      onClose?.();
    } catch (error) {
      console.error("Failed to archive program:", error);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={onClose}
      className={`rounded-2xl p-6 max-w-md w-full mx-auto mt-40 shadow-2xl outline-none border transition-colors duration-200 ${
        darkMode
          ? "bg-[#242424] border-[#383838] text-white"
          : "bg-white border-slate-200 text-slate-900"
      }`}
      overlayClassName="fixed inset-0 bg-black/60 backdrop-blur-xs flex justify-center items-start z-50 p-4"
    >
      <h2 className={`text-2xl font-bold mb-4 ${darkMode ? "text-white" : "text-slate-900"}`}>
        Archive Training Program
      </h2>

      <p className={`leading-7 mb-8 ${darkMode ? "text-gray-300" : "text-slate-600"}`}>
        Are you sure you want to archive this training program?
        <br />
        <span className="text-red-500 font-medium">
          This action can be reversed later.
        </span>
      </p>

      <div className="flex justify-end gap-3 pt-3 border-t border-inherit">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className={`px-6 py-2.5 rounded-xl border font-medium transition cursor-pointer ${
            darkMode
              ? "border-[#383838] bg-[#1E1E1E] text-gray-300 hover:bg-[#2A2A2A]"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
          }`}
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={handleConfirm}
          disabled={loading}
          className="px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold transition cursor-pointer disabled:opacity-60"
        >
          {loading ? "Archiving..." : "Archive"}
        </button>
      </div>
    </Modal>
  );
};

export default ArchiveProgramModal;
