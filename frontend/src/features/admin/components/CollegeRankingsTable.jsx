import React, { useState } from "react";
import AdminTableEmptyState from "./AdminTableEmptyState";

const INITIAL_VISIBLE_COUNT = 5;

function CollegeRankingTable({ rankings = [], darkMode = false }) {
  const [showAll, setShowAll] = useState(false);

  const getColor = (rate) => {
    if (rate >= 50) return "bg-emerald-500";
    if (rate >= 30) return "bg-amber-500";
    return "bg-rose-500";
  };

  const safeRankings = Array.isArray(rankings) ? rankings : [];
  const hasMore = safeRankings.length > INITIAL_VISIBLE_COUNT;
  const displayedRankings = showAll
    ? safeRankings
    : safeRankings.slice(0, INITIAL_VISIBLE_COUNT);

  return (
    <div
      className={`min-w-0 w-full rounded-2xl border shadow-sm overflow-hidden transition ${
        darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
      }`}
    >
      <div className="p-3.5 sm:p-5 border-b border-gray-200 dark:border-[#383838] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className={`text-sm sm:text-base font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
            Campus Performance Rankings
          </h2>
          <p className="text-[11px] sm:text-xs text-gray-400 mt-0.5">
            Institutional comparison based on student participation and selection rates.
          </p>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <table className="w-full table-auto text-left">
          <thead>
            <tr
              className={`border-b ${
                darkMode
                  ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                  : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
            >
              <th className="px-1.5 sm:px-4 py-2.5 sm:py-3.5 text-[10px] sm:text-xs font-semibold uppercase tracking-tight sm:tracking-wider text-center">
                Rank
              </th>
              <th className="px-1.5 sm:px-4 py-2.5 sm:py-3.5 text-[10px] sm:text-xs font-semibold uppercase tracking-tight sm:tracking-wider">
                College
              </th>
              <th className="px-1.5 sm:px-4 py-2.5 sm:py-3.5 text-[10px] sm:text-xs font-semibold uppercase tracking-tight sm:tracking-wider">
                Selection Rate
              </th>
              <th className="px-1.5 sm:px-4 py-2.5 sm:py-3.5 text-[10px] sm:text-xs font-semibold uppercase tracking-tight sm:tracking-wider text-center">
                Participation Rate
              </th>
              <th className="px-1.5 sm:px-4 py-2.5 sm:py-3.5 text-[10px] sm:text-xs font-semibold uppercase tracking-tight sm:tracking-wider text-right">
                Total Selected
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {displayedRankings.length === 0 ? (
              <AdminTableEmptyState
                colSpan={5}
                title="No ranking data available"
                description="Campus placement metrics will calculate once recruitment drives are completed."
                darkMode={darkMode}
              />
            ) : (
              displayedRankings.map((college, idx) => {
                const rankNum = Number(college.rank || idx + 1);
                const isTop1 = rankNum === 1;
                const isTop3 = rankNum <= 3;

                return (
                  <tr
                    key={college.collegeId || idx}
                    className={`transition-colors duration-150 ${
                      darkMode ? "hover:bg-[#2A2A2A]/60" : "hover:bg-gray-50"
                    }`}
                  >
                    {/* Rank */}
                    <td className="px-1.5 sm:px-4 py-2.5 sm:py-3.5 text-center">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-lg sm:rounded-xl font-bold text-[10px] sm:text-xs ${
                          isTop1
                            ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                            : isTop3
                            ? "bg-orange-500/10 text-orange-400 border border-orange-500/20"
                            : darkMode
                            ? "bg-[#1c1c1c] text-gray-400"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {isTop1 ? "🥇" : `#${rankNum}`}
                      </span>
                    </td>

                    {/* College */}
                    <td className="px-1.5 sm:px-4 py-2.5 sm:py-3.5 font-medium text-[11px] sm:text-sm">
                      <span className={`break-words ${darkMode ? "text-gray-200" : "text-gray-900"}`}>
                        {college.name || "Academic Institution"}
                      </span>
                    </td>

                    {/* Selection Rate */}
                    <td className="px-1.5 sm:px-4 py-2.5 sm:py-3.5">
                      <div className="flex items-center gap-1.5 sm:gap-3">
                        <div className={`w-10 sm:w-28 h-1.5 sm:h-2 rounded-full overflow-hidden shrink-0 ${darkMode ? "bg-[#333333]" : "bg-gray-200"}`}>
                          <div
                            className={`h-full ${getColor(Number(college.selectionRate || 0))}`}
                            style={{
                              width: `${Math.min(100, Math.max(0, Number(college.selectionRate || 0)))}%`,
                            }}
                          />
                        </div>
                        <span className={`text-[10px] sm:text-xs font-semibold whitespace-nowrap ${darkMode ? "text-gray-200" : "text-gray-800"}`}>
                          {Number(college.selectionRate || 0).toFixed(1)}%
                        </span>
                      </div>
                    </td>

                    {/* Participation Rate */}
                    <td className="px-1.5 sm:px-4 py-2.5 sm:py-3.5 text-center font-medium text-[10px] sm:text-xs whitespace-nowrap">
                      <span className={darkMode ? "text-gray-300" : "text-gray-700"}>
                        {Number(college.participationRate || 0).toFixed(1)}%
                      </span>
                    </td>

                    {/* Total Selected */}
                    <td className="px-1.5 sm:px-4 py-2.5 sm:py-3.5 text-right font-bold text-[10px] sm:text-xs text-orange-500">
                      {college.totalSelected ?? 0} Students
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {hasMore && (
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 border-t border-gray-200 dark:border-[#383838] flex items-center justify-between text-xs">
          <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
            Showing {displayedRankings.length} of {safeRankings.length}
          </span>
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="font-semibold text-orange-500 hover:text-orange-400 cursor-pointer"
          >
            {showAll ? `Show Top ${INITIAL_VISIBLE_COUNT}` : `View All (${safeRankings.length})`}
          </button>
        </div>
      )}
    </div>
  );
}

export default CollegeRankingTable;