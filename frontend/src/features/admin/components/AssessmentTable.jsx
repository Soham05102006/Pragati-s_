import { useNavigate } from "react-router-dom";

import AssessmentTypeBadge from "./AssessmentTypeBadge";
import AssessmentStatusBadge from "./AssessmentStatusBadge";

const AssessmentTable = ({ assessments, onEdit, onArchive, onPublish, darkMode = false }) => {
  const navigate = useNavigate();

  return (
  
    <div className={`rounded-2xl border shadow-sm w-full overflow-hidden ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"}`}>
  <div className="w-full overflow-x-auto">
    <table className="w-full min-w-[700px]">
          {/* ========================= */}
          {/* TABLE HEADER */}
          {/* ========================= */}

          <thead className={darkMode ? "bg-[#1E1E1E] border-b border-[#383838] text-gray-400" : "bg-gray-50/70 border-b border-gray-100 text-gray-500"}>
            <tr className="border-b border-gray-200 dark:border-slate-700">
              <th className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4 text-left text-sm md:text-base font-semibold text-gray-700 dark:text-slate-200">
                Assessment Title
              </th>

              <th className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4 text-left text-sm md:text-base font-semibold text-gray-700 dark:text-slate-200">
                Type
              </th>

              <th className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4 text-left text-sm md:text-base font-semibold text-gray-700 dark:text-slate-200">
                Difficulty
              </th>

              <th className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4 text-left text-sm md:text-base font-semibold text-gray-700 dark:text-slate-200">
                Duration
              </th>

              <th className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4 text-left text-sm md:text-base font-semibold text-gray-700 dark:text-slate-200">
                Questions
              </th>

              <th className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4 text-left text-sm md:text-base font-semibold text-gray-700 dark:text-slate-200">
                Status
              </th>

              <th className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4text-center text-sm md:text-base font-semibold  text-gray-700 dark:text-slate-200">
                Actions
              </th>
            </tr>
          </thead>

          {/* ========================= */}
          {/* TABLE BODY */}
          {/* ========================= */}

          <tbody>
            {assessments.length > 0 ? (
              assessments.map((assessment) => (
                <tr
                  key={assessment.id}
                  className={`border-b transition-colors ${darkMode ? "border-[#2D2D2D] hover:bg-[#2A2A2A]/60" : "border-gray-50 hover:bg-orange-50/20"}`}
                >
                  {/* Title */}

                  <td className=" max-w-xs px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4 font-medium text-gray-900 dark:text-slate-100">
                    <p className="truncate text-xs md:text-sm">
                      {assessment.title}
                    </p>
                  </td>

                  {/* Type */}

                  <td className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4">
                    <AssessmentTypeBadge type={assessment.type} />
                  </td>

                  {/* Difficulty */}

                  <td className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4 text-xs md:text-sm text-gray-700 dark:text-slate-300">
                    {assessment.difficulty}
                  </td>

                  {/* Duration */}

                  <td className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4 text-xs md:text-sm text-gray-700 dark:text-slate-300">
                    {assessment.timeLimitMinutes} min
                  </td>

                  {/* Questions */}

                  <td className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4 text-xs md:text-sm text-gray-700 dark:text-slate-300">
                    {assessment.questionsCount}
                  </td>

                  {/* Status */}

                  <td className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4">
                    <AssessmentStatusBadge status={assessment.status} />
                  </td>

                  {/* Actions */}

                  <td className="px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4">
                    <div className="flex flex-wrap justify-center gap-2">
                      {/* View */}

                      <button
                        onClick={() =>
                          navigate(`/admin/assessments/${assessment.id}`)
                        }
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition ${darkMode ? "border-[#383838] text-gray-300 hover:text-white hover:bg-[#2A2A2A]" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}
                      >
                        View
                      </button>

                      {/* Edit */}

                      <button
                        onClick={() => onEdit(assessment)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition ${darkMode ? "border-amber-500/30 text-amber-400 hover:bg-amber-500/10" : "border-amber-200 text-amber-700 hover:bg-amber-50"}`}
                      >
                        Edit
                      </button>

                      {/* Publish */}
                      {assessment.status?.toLowerCase() !== "archived" && (
                        <button
                          onClick={() => onPublish(assessment)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition ${darkMode ? "border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10" : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"}`}
                        >
                          Publish
                        </button>
                      )}

                      {/* Archive */}

                      <button
                        onClick={() => onArchive(assessment)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition ${darkMode ? "border-rose-500/30 text-rose-400 hover:bg-rose-500/10" : "border-rose-200 text-rose-600 hover:bg-rose-50"}`}
                      >
                        Archive
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={7}
                  className="py-12 text-center text-gray-500 dark:text-slate-400"
                >
                  No assessments found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AssessmentTable;
