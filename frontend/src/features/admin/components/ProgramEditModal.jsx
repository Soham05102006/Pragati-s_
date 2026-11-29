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
    .min(1, "Title is required"),
  targetRole: z
    .string()
    .min(1, "Target role is required"),
  description: z.string().optional(),
  durationWeeks: z.coerce
    .number()
    .gt(0, "Duration must be greater than 0"),
  mentorId: z.string().optional(),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
});

const ProgramEditModal = ({
  isOpen,
  onClose,
  onSubmit,
  programData,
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
    if (programData) {
      const normalizedStatus =
        programData.status === "active" ? "published" : programData.status || "draft";
      reset({
        title: programData.title || "",
        targetRole: programData.targetRole || "",
        description: programData.description || "",
        durationWeeks: programData.durationWeeks || "",
        mentorId: programData.mentor?.id || programData.mentorId || "",
        status: normalizedStatus,
      });
    }
  }, [programData, reset]);

  const handleClose = () => {
    reset();
    onClose?.();
  };

  const submitHandler = async (data) => {
    try {
      await onSubmit?.({
        ...programData,
        ...data,
      });
      handleClose();
    } catch (error) {
      console.error("Failed to update program:", error);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={handleClose}
      className={`rounded-2xl p-6 max-w-2xl w-full mx-auto mt-16 shadow-2xl outline-none border transition-colors duration-200 ${
        darkMode
          ? "bg-[#242424] border-[#383838] text-white"
          : "bg-white border-slate-200 text-slate-900"
      }`}
      overlayClassName="fixed inset-0 bg-black/60 backdrop-blur-xs flex justify-center items-start z-50 overflow-y-auto p-4"
    >
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-inherit">
        <h2 className={`text-2xl font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
          Edit Program
        </h2>
        <button
          type="button"
          onClick={handleClose}
          className={`h-9 w-9 rounded-xl border flex items-center justify-center text-lg transition cursor-pointer ${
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
        className="space-y-5"
      >
        {/* Title */}
        <div>
          <label className={`block text-sm font-medium mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
            Title
          </label>
          <input
            type="text"
            {...register("title")}
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-500"
            }`}
          />
          {errors.title && (
            <p className="mt-1 text-sm text-red-500">{errors.title.message}</p>
          )}
        </div>

        {/* Target Role */}
        <div>
          <label className={`block text-sm font-medium mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
            Target Role
          </label>
          <input
            type="text"
            {...register("targetRole")}
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-500"
            }`}
          />
          {errors.targetRole && (
            <p className="mt-1 text-sm text-red-500">{errors.targetRole.message}</p>
          )}
        </div>

        {/* Description */}
        <div>
          <label className={`block text-sm font-medium mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
            Description
          </label>
          <textarea
            rows={4}
            {...register("description")}
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm resize-none outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-500"
            }`}
          />
        </div>

        {/* Duration */}
        <div>
          <label className={`block text-sm font-medium mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
            Duration (Weeks)
          </label>
          <input
            type="number"
            {...register("durationWeeks")}
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-500"
            }`}
          />
          {errors.durationWeeks && (
            <p className="mt-1 text-sm text-red-500">{errors.durationWeeks.message}</p>
          )}
        </div>

        {/* Mentor */}
        <div>
          <label className={`block text-sm font-medium mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
            Mentor
          </label>
          <select
            {...register("mentorId")}
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                : "bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-orange-500"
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
        </div>

        {/* Publish Status */}
        <div>
          <label className={`block text-sm font-medium mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
            Publish Status
          </label>
          <select
            {...register("status")}
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                : "bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-orange-500"
            }`}
          >
            <option value="draft" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>
              Draft
            </option>
            <option value="published" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>
              Published
            </option>
            <option value="archived" className={darkMode ? "bg-[#1E1E1E] text-white" : "bg-white text-slate-900"}>
              Archived
            </option>
          </select>
        </div>

        {/* Buttons */}
        <div className="flex justify-end gap-3 pt-4 border-t border-inherit">
          <button
            type="button"
            onClick={handleClose}
            className={`px-6 py-2.5 rounded-xl border font-medium transition-all duration-200 cursor-pointer ${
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
            className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-2.5 rounded-xl font-semibold shadow-md transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? "Updating..." : "Update Program"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ProgramEditModal;
