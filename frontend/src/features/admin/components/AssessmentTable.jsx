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

  return (
    <div
      className={`rounded-2xl border shadow-sm w-full overflow-hidden ${
        darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
      }`}
    >
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-175 text-left">
          <thead>
            <tr
              className={`border-b ${
                darkMode
                  ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                  : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
            >
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Assessment Title
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Type
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Difficulty
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-center">
                Duration
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-center">
                Questions
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Status
              </th>
              <th className="px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 px-4 text-center">
                  <div className="flex justify-center items-center gap-3">
                    <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                    <span className={`text-sm font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                      Loading assessments...
                    </span>
                  </div>
                </td>
              </tr>
            ) : assessments.length > 0 ? (
              assessments.map((assessment) => (
                <tr
                  key={assessment.id}
                  className={`transition-colors duration-150 ${
                    darkMode ? "hover:bg-[#2A2A2A]/60" : "hover:bg-gray-50"
                  }`}
                >
                  {/* Title */}
                  <td className="px-4 py-3.5 max-w-xs">
                    <button
                      onClick={() => navigate(`/admin/assessments/${assessment.id}`)}
                      className={`truncate text-sm font-semibold hover:text-orange-500 hover:underline cursor-pointer text-left block ${
                        darkMode ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {assessment.title}
                    </button>
                  </td>

                  {/* Type */}
                  <td className="px-4 py-3.5">
                    <AssessmentTypeBadge type={assessment.type} />
                  </td>

                  {/* Difficulty */}
                  <td className={`px-4 py-3.5 text-xs font-medium capitalize ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
                    {assessment.difficulty || "Medium"}
                  </td>

                  {/* Duration */}
                  <td className={`px-4 py-3.5 text-center text-xs font-medium ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
                    {assessment.timeLimitMinutes || assessment.duration || 60}m
                  </td>

                  {/* Questions */}
                  <td className={`px-4 py-3.5 text-center text-xs font-semibold ${darkMode ? "text-gray-200" : "text-gray-800"}`}>
                    {assessment.questionsCount ?? (Array.isArray(assessment.questions) ? assessment.questions.length : 0)}
                  </td>

                  {/* Status */}
                  <td className="px-4 py-3.5">
                    <AssessmentStatusBadge status={assessment.status} />
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      <button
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
                        onClick={() => onEdit && onEdit(assessment)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                          darkMode
                            ? "border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                            : "border-amber-200 text-amber-700 hover:bg-amber-50"
                        }`}
                      >
                        Edit
                      </button>

                      {assessment.status?.toLowerCase() === "archived" ? (
                        <button
                          onClick={() => onRestore && onRestore(assessment)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                            darkMode
                              ? "border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                              : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          Restore
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => onPublish && onPublish(assessment)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                              darkMode
                                ? "border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            }`}
                          >
                            Publish
                          </button>

                          <button
                            onClick={() => onArchive && onArchive(assessment)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                              darkMode
                                ? "border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
                                : "border-rose-200 text-rose-600 hover:bg-rose-50"
                            }`}
                          >
                            Archive
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <AdminTableEmptyState
                colSpan={7}
                title="No assessments found"
                description="Create a new evaluation or adjust your search filter."
                darkMode={darkMode}
              />
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AssessmentTable;
