import { useState } from "react";
import {
    BookOpen,
    Users,
    GraduationCap,
    UserCircle,
} from "lucide-react";
import ProgramStatusBadge from "./ProgramStatusBadge";

const ProgramCard = ({
    program,
    onEdit,
    onManage,
    onToggleStatus,
    darkMode = false,
}) => {
    const thumbnailSrc = program?.thumbnailUrl || program?.thumbnail || "";
    const [failedThumbnailSrc, setFailedThumbnailSrc] = useState(null);
    const imgError = Boolean(thumbnailSrc) && failedThumbnailSrc === thumbnailSrc;
    const isPublished = program?.status === "published" || program?.status === "active";

    return (
        <div className={`border rounded-2xl p-5 shadow-sm transition-all duration-200 ${
            darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>

            {/* Thumbnail (when available, with graceful fallback) */}
            {thumbnailSrc && (
                <div className={`mb-4 h-36 w-full overflow-hidden rounded-xl border ${
                    darkMode ? "border-[#383838] bg-[#1E1E1E]" : "border-gray-100 bg-slate-50"
                }`}>
                    {!imgError ? (
                        <img
                            src={thumbnailSrc}
                            alt={program?.title || "Training program thumbnail"}
                            onError={() => setFailedThumbnailSrc(thumbnailSrc)}
                            className="h-full w-full object-cover"
                        />
                    ) : (
                        <div className="flex h-full w-full items-center justify-center text-orange-500/70">
                            <BookOpen size={32} />
                        </div>
                    )}
                </div>
            )}

            {/* Header */}
            <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                    <h3 className={`text-lg font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
                        {program?.title || "Untitled Program"}
                    </h3>

                    <p className={`text-xs mt-1 ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
                        {program?.targetRole || "General"}
                    </p>
                </div>

                <ProgramStatusBadge status={program?.status || "draft"} />
            </div>

            {/* Mentor */}
            <div className={`flex items-center gap-2 mb-4 text-xs ${darkMode ? "text-gray-300" : "text-slate-700"}`}>
                <UserCircle size={16} className="text-orange-500" />
                <span>
                    Mentor: <strong className={darkMode ? "text-white" : "text-gray-900"}>{program?.mentor?.name || "Not Assigned"}</strong>
                </span>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
                <div className={`rounded-xl p-3 text-center border ${
                    darkMode ? "bg-[#1E1E1E] border-[#383838]" : "bg-slate-50 border-slate-100"
                }`}>
                    <BookOpen size={16} className="mx-auto mb-1 text-orange-500" />
                    <p className={`text-base font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
                        {program?.modulesCount || 0}
                    </p>
                    <p className={`text-[10px] uppercase font-medium ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
                        Modules
                    </p>
                </div>

                <div className={`rounded-xl p-3 text-center border ${
                    darkMode ? "bg-[#1E1E1E] border-[#383838]" : "bg-slate-50 border-slate-100"
                }`}>
                    <Users size={16} className="mx-auto mb-1 text-emerald-500" />
                    <p className={`text-base font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
                        {program?.enrollment || 0}
                    </p>
                    <p className={`text-[10px] uppercase font-medium ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
                        Enrolled
                    </p>
                </div>

                <div className={`rounded-xl p-3 text-center border ${
                    darkMode ? "bg-[#1E1E1E] border-[#383838]" : "bg-slate-50 border-slate-100"
                }`}>
                    <GraduationCap size={16} className="mx-auto mb-1 text-amber-500" />
                    <p className={`text-base font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
                        {program?.completionRate || "0%"}
                    </p>
                    <p className={`text-[10px] uppercase font-medium ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
                        Avg Rate
                    </p>
                </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 pt-3 border-t border-[#383838]/40">
                <button
                    onClick={onEdit}
                    className={`flex-1 py-2 text-xs font-semibold rounded-xl border transition cursor-pointer ${
                        darkMode
                            ? "border-[#383838] text-gray-300 hover:text-white hover:bg-[#2A2A2A]"
                            : "border-gray-200 text-gray-700 hover:bg-gray-50"
                    }`}
                >
                    Edit
                </button>

                {onToggleStatus && (
                    <button
                        type="button"
                        onClick={onToggleStatus}
                        className={`flex-1 py-2 text-xs font-semibold rounded-xl border transition cursor-pointer ${
                            isPublished
                                ? darkMode
                                    ? "border-amber-500/40 text-amber-400 hover:bg-amber-500/10"
                                    : "border-amber-300 text-amber-700 hover:bg-amber-50"
                                : darkMode
                                    ? "border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                                    : "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                        }`}
                    >
                        {isPublished ? "Unpublish" : "Publish"}
                    </button>
                )}

                <button
                    onClick={onManage}
                    className="flex-1 py-2 text-xs font-semibold rounded-xl bg-orange-500 text-white hover:bg-orange-600 shadow-sm shadow-orange-500/20 transition cursor-pointer"
                >
                    Manage
                </button>
            </div>
        </div>
    );
};

export default ProgramCard;
