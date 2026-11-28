import React from "react";
import { useNavigate } from "react-router-dom";
import AssessmentTypeBadge from "./AssessmentTypeBadge";
import AssessmentStatusBadge from "./AssessmentStatusBadge";
import AdminTableEmptyState from "./AdminTableEmptyState";

const AssessmentTable = ({
  assessments = [],
  loading = false,
  onEdit,
  onArchive,
  onPublish,
  onRestore,
  darkMode = false,
}) => {
  const navigate = useNavigate();
  const list = Array.isArray(assessments) ? assessments : [];

  if (loading) {
    return (
      <div
        className={`rounded-2xl border p-8 text-center shadow-sm w-full ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
        }`}
      >
        <div className="flex justify-center items-center gap-3">
          <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
          <span className={`text-sm font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
            Loading assessments...
          </span>
        </div>
      </div>
    );
  }

  if (list.length === 0) {
    return (
      <div
        className={`rounded-2xl border shadow-sm w-full overflow-x-auto ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
        }`}
      >
        <table className="w-full text-left">
          <tbody>
            <AdminTableEmptyState
              colSpan={7}
              title="No assessments found"
              description="Create a new evaluation or adjust your search filter."
              darkMode={darkMode}
            />
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <>
      {/* Mobile Card View */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {list.map((assessment) => {
          const questionsCount =
            assessment.questionsCount ??
            (Array.isArray(assessment.questions) ? assessment.questions.length : 0);
          const duration = assessment.timeLimitMinutes || assessment.duration || 60;

          return (
            <div
              key={assessment.id}
              className={`rounded-2xl border p-4 space-y-3 shadow-sm ${
                darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
              }`}
            >
              {/* Top: Title + Status */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/assessments/${assessment.id}`)}
                    className={`text-sm font-semibold truncate hover:text-orange-500 hover:underline cursor-pointer text-left block max-w-full ${
                      darkMode ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {assessment.title}
                  </button>
                  <div className="mt-1">
                    <AssessmentTypeBadge type={assessment.type} />
                  </div>
                </div>

                <div className="shrink-0">
                  <AssessmentStatusBadge status={assessment.status} />
                </div>
              </div>

              {/* Middle: Difficulty + Duration + Questions */}
              <div
                className={`grid grid-cols-3 gap-2 pt-2 border-t text-xs ${
                  darkMode ? "border-[#333333]" : "border-gray-100"
                }`}
              >
                <div>
                  <span className="text-gray-400 block text-[11px]">Difficulty</span>
                  <span
                    className={`font-medium capitalize ${
                      darkMode ? "text-gray-200" : "text-gray-700"
                    }`}
                  >
                    {assessment.difficulty || "Medium"}
                  </span>
                </div>

                <div>
                  <span className="text-gray-400 block text-[11px]">Duration</span>
                  <span
                    className={`font-medium ${
                      darkMode ? "text-gray-200" : "text-gray-700"
                    }`}
                  >
                    {duration}m
                  </span>
                </div>

                <div>
                  <span className="text-gray-400 block text-[11px]">Questions</span>
                  <span
                    className={`font-semibold ${
                      darkMode ? "text-gray-200" : "text-gray-800"
                    }`}
                  >
                    {questionsCount}
                  </span>
                </div>
              </div>

              {/* Bottom: Action Buttons */}
              <div
                className={`pt-2 border-t flex flex-wrap items-center justify-end gap-2 ${
                  darkMode ? "border-[#333333]" : "border-gray-100"
                }`}
              >
                <button
                  type="button"
                  onClick={() => navigate(`/admin/assessments/${assessment.id}`)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                    darkMode
                      ? "border-[#383838] text-gray-300 hover:text-white hover:bg-[#2A2A2A]"
                      : "border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  View
                </button>

                <button
                  type="button"
                  onClick={() => onEdit && onEdit(assessment)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                    darkMode
                      ? "border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                      : "border-amber-200 text-amber-700 hover:bg-amber-50"
                  }`}
                >
                  Edit
                </button>

                {assessment.status?.toLowerCase() !== "published" && (
                  <button
                    type="button"
                    onClick={() => onPublish && onPublish(assessment)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                      darkMode
                        ? "border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                        : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                    }`}
                  >
                    Publish
                  </button>
                )}

                {assessment.status?.toLowerCase() !== "archived" && (
                  <button
                    type="button"
                    onClick={() => onArchive && onArchive(assessment)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                      darkMode
                        ? "border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
                        : "border-rose-200 text-rose-600 hover:bg-rose-50"
                    }`}
                  >
                    Archive
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop / PC Table View */}
      <div
        className={`hidden md:block rounded-2xl border shadow-sm w-full overflow-x-auto ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
        }`}
      >
        <table className="w-full text-left">
          <thead>
            <tr
              className={`border-b ${
                darkMode
                  ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                  : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
            >
              <th className="px-3.5 py-3 text-xs font-semibold uppercase tracking-wider">
                Assessment Title
              </th>
              <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider">
                Type
              </th>
              <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider">
                Difficulty
              </th>
              <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-center">
                Duration
              </th>
              <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider text-center">
                Questions
              </th>
              <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider">
                Status
              </th>
              <th className="px-3.5 py-3 text-right text-xs font-semibold uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {list.map((assessment) => (
              <tr
                key={assessment.id}
                className={`transition-colors duration-150 ${
                  darkMode ? "hover:bg-[#2A2A2A]/60" : "hover:bg-gray-50"
                }`}
              >
                {/* Title */}
                <td className="px-3.5 py-3.5 max-w-[220px]">
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/assessments/${assessment.id}`)}
                    className={`truncate text-sm font-semibold hover:text-orange-500 hover:underline cursor-pointer text-left block max-w-full ${
                      darkMode ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {assessment.title}
                  </button>
                </td>

                {/* Type */}
                <td className="px-3 py-3.5 whitespace-nowrap">
                  <AssessmentTypeBadge type={assessment.type} />
                </td>

                {/* Difficulty */}
                <td
                  className={`px-3 py-3.5 text-xs font-medium capitalize whitespace-nowrap ${
                    darkMode ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {assessment.difficulty || "Medium"}
                </td>

                {/* Duration */}
                <td
                  className={`px-3 py-3.5 text-center text-xs font-medium whitespace-nowrap ${
                    darkMode ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {assessment.timeLimitMinutes || assessment.duration || 60}m
                </td>

                {/* Questions */}
                <td
                  className={`px-3 py-3.5 text-center text-xs font-semibold whitespace-nowrap ${
                    darkMode ? "text-gray-200" : "text-gray-800"
                  }`}
                >
                  {assessment.questionsCount ??
                    (Array.isArray(assessment.questions)
                      ? assessment.questions.length
                      : 0)}
                </td>

                {/* Status */}
                <td className="px-3 py-3.5 whitespace-nowrap">
                  <AssessmentStatusBadge status={assessment.status} />
                </td>

                {/* Actions */}
                <td className="px-3.5 py-3.5 text-right whitespace-nowrap">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/assessments/${assessment.id}`)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                        darkMode
                          ? "border-[#383838] text-gray-300 hover:text-white hover:bg-[#2A2A2A]"
                          : "border-gray-200 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      View
                    </button>

                    <button
                      type="button"
                      onClick={() => onEdit && onEdit(assessment)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                        darkMode
                          ? "border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                          : "border-amber-200 text-amber-700 hover:bg-amber-50"
                      }`}
                    >
                      Edit
                    </button>

                    {assessment.status?.toLowerCase() !== "published" && (
                      <button
                        type="button"
                        onClick={() => onPublish && onPublish(assessment)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                          darkMode
                            ? "border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                            : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        }`}
                      >
                        Publish
                      </button>
                    )}

                    {assessment.status?.toLowerCase() !== "archived" && (
                      <button
                        type="button"
                        onClick={() => onArchive && onArchive(assessment)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                          darkMode
                            ? "border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
                            : "border-rose-200 text-rose-600 hover:bg-rose-50"
                        }`}
                      >
                        Archive
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default AssessmentTable;