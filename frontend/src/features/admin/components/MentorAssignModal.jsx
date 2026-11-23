import { useForm } from "react-hook-form";
import Modal from "react-modal";
import { useOutletContext } from "react-router-dom";

Modal.setAppElement("#root");

const defaultMentors = [
  { id: "mentor_001", name: "Rohit Sharma" },
  { id: "mentor_002", name: "Priya Singh" },
  { id: "mentor_003", name: "Arjun Das" },
];

const MentorAssignModal = ({
  isOpen,
  onClose,
  onAssign,
  mentors = defaultMentors,
  loading = false,
  darkMode: propDarkMode,
}) => {
  const outletContext = useOutletContext();
  const darkMode = propDarkMode ?? Boolean(outletContext?.darkMode);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      mentorId: "",
    },
  });

  const handleClose = () => {
    reset();
    onClose?.();
  };

  const submitHandler = async (data) => {
    try {
      await onAssign?.(data.mentorId);
      handleClose();
    } catch (error) {
      console.error("Failed to assign mentor:", error);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={handleClose}
      className={`rounded-2xl p-6 max-w-md w-full mx-auto mt-32 shadow-2xl outline-none border transition-colors duration-200 ${
        darkMode
          ? "bg-[#242424] border-[#383838] text-white"
          : "bg-white border-slate-200 text-slate-900"
      }`}
      overlayClassName="fixed inset-0 bg-black/60 backdrop-blur-xs flex justify-center items-start z-50 p-4"
    >
      <div className="flex items-center justify-between mb-6 pb-3 border-b border-inherit">
        <h2 className={`text-2xl font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
          Assign Mentor
        </h2>
        <button
          type="button"
          onClick={handleClose}
          className={`h-8 w-8 rounded-lg border flex items-center justify-center text-lg transition cursor-pointer ${
            darkMode
              ? "border-[#383838] text-gray-300 hover:bg-[#2A2A2A]"
              : "border-slate-200 text-slate-600 hover:bg-slate-100"
          }`}
        >
          ×
        </button>
      </div>

      <form onSubmit={handleSubmit(submitHandler)} className="space-y-5">
        <div>
          <label className={`block text-sm font-medium mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
            Mentor
          </label>
          <select
            {...register("mentorId", {
              required: "Please select a mentor",
            })}
            className={`w-full border rounded-xl px-4 py-3 text-sm outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                : "bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-orange-400"
            }`}
          >
            <option value="" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>
              Select Mentor
            </option>
            {mentors.map((mentor) => (
              <option
                key={mentor.id}
                value={mentor.id}
                className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}
              >
                {mentor.name}
              </option>
            ))}
          </select>
          {errors.mentorId && (
            <p className="text-red-500 text-sm mt-2">{errors.mentorId.message}</p>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t border-inherit">
          <button
            type="button"
            onClick={handleClose}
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
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold transition cursor-pointer disabled:opacity-60"
          >
            {loading ? "Assigning..." : "Assign"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default MentorAssignModal;
