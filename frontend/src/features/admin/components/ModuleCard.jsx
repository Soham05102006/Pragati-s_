import {
    Clock,
    Link as LinkIcon,
    Pencil,
    Trash2,
} from "lucide-react";

const ModuleCard = ({
    module,
    darkMode = false,
    onEdit,
    onDelete,
}) => {
    return (
        <div className={`border rounded-xl p-4 shadow-sm hover:shadow-md transition-all duration-300 ${
            darkMode ? "bg-[#1E1E1E] border-[#383838]" : "bg-white border-slate-200"
        }`}>
            {/* Header */}
            <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-orange-500/10 text-orange-500 font-semibold text-sm">
                        #{module?.order}
                    </span>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={() => onEdit?.(module)}
                        className="p-2 rounded-lg bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 transition cursor-pointer"
                    >
                        <Pencil size={16} />
                    </button>

                    <button
                        onClick={() => onDelete?.(module.id)}
                        className={`p-2 rounded-lg transition cursor-pointer ${
                            darkMode ? "bg-red-950/40 text-red-400 hover:bg-red-900/50" : "bg-red-50 text-red-600 hover:bg-red-100"
                        }`}
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            </div>

            {/* Title */}
            <h3 className={`text-lg font-semibold mb-3 ${darkMode ? "text-white" : "text-slate-900"}`}>
                {module?.title}
            </h3>

            {/* Content URL */}
            <div className={`flex items-center gap-2 text-sm mb-3 break-all ${darkMode ? "text-gray-400" : "text-slate-600"}`}>
                <LinkIcon size={16} />
                <a
                    href={module?.contentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-orange-500 hover:underline"
                >
                    {module?.contentUrl || "No content link"}
                </a>
            </div>

            {/* Duration */}
            <div className={`flex items-center gap-2 text-sm ${darkMode ? "text-gray-400" : "text-slate-600"}`}>
                <Clock size={16} />
                <span>
                    {module?.durationHours || 1} Hours
                </span>
            </div>
        </div>
    );
};

export default ModuleCard;
