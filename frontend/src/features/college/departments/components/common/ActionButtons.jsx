import { Eye, Pencil, Trash2 } from "lucide-react";

const baseButtonClass =
  "inline-flex items-center justify-center gap-1.5 h-8 px-2 sm:px-2.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap";

const ActionButtons = ({
  onView,
  onEdit,
  onDelete,
  darkMode = false,
  disabled = false,
  fullWidth = false,
}) => {
  const widthClass = fullWidth ? "flex-1 min-w-0" : "";

  const disabledClass = darkMode
    ? "bg-[#3D3D3D] border-[#4A4A4A] text-gray-500 cursor-not-allowed"
    : "bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed";

  const viewClass = disabled
    ? disabledClass
    : darkMode
      ? "bg-blue-950/80 border-blue-800/40 text-blue-400 hover:bg-blue-900/80 hover:text-blue-300 cursor-pointer"
      : "bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 cursor-pointer";

  const editClass = disabled
    ? disabledClass
    : darkMode
      ? "bg-slate-700/80 border-slate-600/40 text-white hover:bg-slate-600/90 cursor-pointer"
      : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200 cursor-pointer";

  const deleteClass = disabled
    ? disabledClass
    : darkMode
      ? "bg-red-950/80 border-red-800/40 text-red-400 hover:bg-red-900/80 hover:text-red-300 cursor-pointer"
      : "bg-red-50 border-red-200 text-red-700 hover:bg-red-100 cursor-pointer";

  return (
    <div
      className={`flex items-center ${
        fullWidth ? "justify-between" : "justify-center"
      } gap-2`}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={disabled ? undefined : onView}
        className={`${baseButtonClass} ${widthClass} ${viewClass}`}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>View</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={disabled ? undefined : onEdit}
        className={`${baseButtonClass} ${widthClass} ${editClass}`}
      >
        <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Edit</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={disabled ? undefined : onDelete}
        className={`${baseButtonClass} ${widthClass} ${deleteClass}`}
      >
        <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Delete</span>
      </button>
    </div>
  );
};

export default ActionButtons;

