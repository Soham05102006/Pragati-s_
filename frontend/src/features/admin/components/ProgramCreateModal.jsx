import { useEffect } from "react";
import Modal from "react-modal";
import { useForm } from "react-hook-form";
import { useOutletContext } from "react-router-dom";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

Modal.setAppElement("#root");

const programSchema = z.object({
  title: z
    .string()
    .min(1, "Program title is required"),
  targetRole: z
    .string()
    .min(1, "Target role is required"),
  description: z.string().optional(),
  durationWeeks: z.coerce
    .number()
    .min(1, "Duration must be greater than 0"),
  mentorId: z
    .string()
    .min(1, "Mentor is required"),
  status: z
    .string()
    .min(1, "Status is required"),
});

const ProgramCreateModal = ({
  isOpen,
  onClose,
  onSubmit,
  mentors = [],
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
    resolver: zodResolver(programSchema),
    defaultValues: {
      title: "",
      targetRole: "",
      description: "",
      durationWeeks: "",
      mentorId: "",
      status: "draft",
    },
  });

  useEffect(() => {
    if (isOpen) {
      reset();
    }
  }, [isOpen, reset]);

  const handleClose = () => {
    reset();
    onClose?.();
  };

  const submitHandler = async (data) => {
    try {
      await onSubmit?.(data);
      handleClose();
    } catch (error) {
      console.error("Failed to create program:", error);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={handleClose}
      className={`rounded-2xl w-[760px] max-w-[95vw] shadow-2xl outline-none mx-auto mt-10 overflow-hidden border transition-colors duration-200 ${
        darkMode
          ? "bg-[#242424] border-[#383838] text-white"
          : "bg-white border-slate-200 text-slate-900"
      }`}
      overlayClassName="fixed inset-0 bg-black/60 backdrop-blur-xs flex justify-center items-start z-50 overflow-y-auto p-4"
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between px-8 py-6 border-b transition-colors ${
          darkMode ? "border-[#383838] bg-[#242424]" : "border-slate-200 bg-white"
        }`}
      >
        <div>
          <h2 className={`text-2xl sm:text-3xl font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
            Create Training Program
          </h2>
          <p className={`mt-1 text-sm ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
            Add a new learning program.
          </p>
        </div>

        <button
          type="button"
          onClick={handleClose}
          className={`h-10 w-10 rounded-xl border flex items-center justify-center text-xl transition cursor-pointer ${
            darkMode
              ? "border-[#383838] text-gray-300 hover:bg-[#2A2A2A] hover:text-white"
              : "border-slate-200 text-slate-600 hover:bg-slate-100"
          }`}
        >
          ×
        </button>
      </div>

      <form
        onSubmit={handleSubmit(submitHandler)}
        className={`px-8 py-6 space-y-5 ${darkMode ? "bg-[#242424]" : "bg-white"}`}
      >
        {/* Program Title */}
        <div>
          <label className={`block text-sm font-semibold mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
            Program Title
          </label>
          <input
            type="text"
            placeholder="e.g. MERN Full Stack Development"
            {...register("title")}
            className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-400"
            }`}
          />
          {errors.title && (
            <p className="text-red-500 text-sm mt-1">{errors.title.message}</p>
          )}
        </div>

        {/* Target Role + Duration */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className={`block text-sm font-semibold mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
              Target Role
            </label>
            <input
              type="text"
              placeholder="e.g. Full Stack Developer"
              {...register("targetRole")}
              className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-400"
              }`}
            />
            {errors.targetRole && (
              <p className="text-red-500 text-sm mt-1">{errors.targetRole.message}</p>
            )}
          </div>

          <div>
            <label className={`block text-sm font-semibold mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
              Duration (Weeks)
            </label>
            <input
              type="number"
              placeholder="e.g. 8"
              {...register("durationWeeks")}
              className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-400"
              }`}
            />
            {errors.durationWeeks && (
              <p className="text-red-500 text-sm mt-1">{errors.durationWeeks.message}</p>
            )}
          </div>
        </div>

        {/* Description */}
        <div>
          <label className={`block text-sm font-semibold mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
            Description
          </label>
          <textarea
            rows={3}
            placeholder="Brief description of the training program and milestones..."
            {...register("description")}
            className={`w-full rounded-xl border px-4 py-3 text-sm resize-none outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-400"
            }`}
          />
        </div>

        {/* Mentor + Program Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Mentor */}
          <div>
            <label className={`block text-sm font-semibold mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
              Mentor
            </label>
            <select
              {...register("mentorId")}
              className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${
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
              <p className="text-red-500 text-sm mt-1">{errors.mentorId.message}</p>
            )}
          </div>

          {/* Program Status */}
          <div>
            <label className={`block text-sm font-semibold mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
              Program Status
            </label>
            <select
              {...register("status")}
              className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  : "bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-orange-400"
              }`}
            >
              <option value="draft" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>Draft</option>
              <option value="active" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>Active</option>
              <option value="published" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>Published</option>
              <option value="inactive" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>Inactive</option>
            </select>
            {errors.status && (
              <p className="text-red-500 text-sm mt-1">{errors.status.message}</p>
            )}
          </div>
        </div>

        <hr className={darkMode ? "border-[#383838]" : "border-slate-200"} />

        {/* Buttons */}
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={handleClose}
            className={`px-6 py-3 rounded-xl border font-medium transition-all duration-200 cursor-pointer ${
              darkMode
                ? "border-[#383838] bg-[#1E1E1E] text-gray-300 hover:bg-[#2A2A2A] hover:text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold shadow-md transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? "Creating..." : "Create Program"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ProgramCreateModal;
