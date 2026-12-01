import { useEffect } from "react";
import { useForm } from "react-hook-form";
import Modal from "react-modal";
import { useOutletContext } from "react-router-dom";

Modal.setAppElement("#root");

const ModuleFormModal = ({
  isOpen,
  onClose,
  onSubmit,
  moduleData = null,
  loading = false,
  darkMode: propDarkMode,
}) => {
  const outletContext = useOutletContext();
  const darkMode = propDarkMode ?? Boolean(outletContext?.darkMode);
  const isEdit = Boolean(moduleData);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: "",
      contentUrl: "",
      durationHours: "",
      order: "",
    },
  });

  useEffect(() => {
    if (moduleData) {
      reset({
        title: moduleData.title || "",
        contentUrl: moduleData.contentUrl || "",
        durationHours: moduleData.durationHours || "",
        order: moduleData.order || "",
      });
    } else {
      reset({
        title: "",
        contentUrl: "",
        durationHours: "",
        order: "",
      });
    }
  }, [moduleData, reset]);

  const handleClose = () => {
    reset();
    onClose?.();
  };

  const submitHandler = async (data) => {
    try {
      await onSubmit?.({
        ...data,
        durationHours: Number(data.durationHours),
        order: Number(data.order),
      });
      handleClose();
    } catch (error) {
      console.error("Failed to save module:", error);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={handleClose}
      className={`rounded-2xl p-6 max-w-lg w-full mx-auto mt-20 shadow-2xl outline-none border transition-colors duration-200 ${
        darkMode
          ? "bg-[#242424] border-[#383838] text-white"
          : "bg-white border-slate-200 text-slate-900"
      }`}
      overlayClassName="fixed inset-0 bg-black/60 backdrop-blur-xs flex justify-center items-start z-50 overflow-y-auto p-4"
    >
      <div className="flex items-center justify-between mb-6 pb-3 border-b border-inherit">
        <h2 className={`text-2xl font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
          {isEdit ? "Edit Module" : "Add Module"}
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
        {/* Title */}
        <div>
          <label className={`block text-sm font-medium mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
            Module Title
          </label>
          <input
            type="text"
            {...register("title", {
              required: "Module title is required",
            })}
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-500"
            }`}
          />
          {errors.title && (
            <p className="text-red-500 text-sm mt-1">{errors.title.message}</p>
          )}
        </div>

        {/* Content URL */}
        <div>
          <label className={`block text-sm font-medium mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
            Content URL
          </label>
          <input
            type="url"
            {...register("contentUrl", {
              required: "Content URL is required",
              pattern: {
                value: /^(https?:\/\/)[^\s/$.?#].[^\s]*$/i,
                message: "Enter a valid URL",
              },
            })}
            placeholder="https://..."
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-500"
            }`}
          />
          {errors.contentUrl && (
            <p className="text-red-500 text-sm mt-1">{errors.contentUrl.message}</p>
          )}
        </div>

        {/* Duration & Order */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={`block text-sm font-medium mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
              Duration (Hours)
            </label>
            <input
              type="number"
              {...register("durationHours", {
                required: "Duration is required",
                min: { value: 1, message: "Minimum 1 hour" },
              })}
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-500"
              }`}
            />
            {errors.durationHours && (
              <p className="text-red-500 text-sm mt-1">{errors.durationHours.message}</p>
            )}
          </div>

          <div>
            <label className={`block text-sm font-medium mb-2 ${darkMode ? "text-gray-200" : "text-slate-700"}`}>
              Order
            </label>
            <input
              type="number"
              {...register("order", {
                required: "Order is required",
                min: { value: 1, message: "Minimum 1" },
              })}
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838] text-white placeholder-gray-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-orange-500"
              }`}
            />
            {errors.order && (
              <p className="text-red-500 text-sm mt-1">{errors.order.message}</p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t border-inherit">
          <button
            type="button"
            onClick={handleClose}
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
            {loading ? "Saving..." : isEdit ? "Update Module" : "Add Module"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ModuleFormModal;
