import React from "react";
import AdminTableEmptyState from "./AdminTableEmptyState";

function CollegeRankingTable({ rankings = [], darkMode = false }) {
  const getColor = (rate) => {
    if (rate >= 50) return "bg-emerald-500";
    if (rate >= 30) return "bg-amber-500";
    return "bg-rose-500";
  };

  return (
    <div
      className={`rounded-2xl border shadow-sm overflow-hidden transition ${
        darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
      }`}
    >
      <div className="p-5 border-b border-gray-200 dark:border-[#383838] flex items-center justify-between">
        <div>
          <h2 className={`text-base font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
            Campus Performance Rankings
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Institutional comparison based on student participation and selection rates.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr
              className={`border-b ${
                darkMode
                  ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                  : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
            >
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-center w-20">
                Rank
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                College
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Selection Rate
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-center">
                Participation Rate
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-right">
                Total Selected
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {rankings.length === 0 ? (
              <AdminTableEmptyState
                colSpan={5}
                title="No ranking data available"
                description="Campus placement metrics will calculate once recruitment drives are completed."
                darkMode={darkMode}
              />
            ) : (
              rankings.map((college, idx) => {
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
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-xl font-bold text-xs ${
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
                    <td className="px-4 py-3.5 font-medium">
                      <span className={darkMode ? "text-gray-200" : "text-gray-900"}>
                        {college.name || "Academic Institution"}
                      </span>
                    </td>

                    {/* Selection Rate */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className={`w-28 h-2 rounded-full overflow-hidden ${darkMode ? "bg-[#333333]" : "bg-gray-200"}`}>
                          <div
                            className={`h-full ${getColor(Number(college.selectionRate || 0))}`}
                            style={{
                              width: `${Math.min(100, Math.max(0, Number(college.selectionRate || 0)))}%`,
                            }}
                          />
                        </div>
                        <span className={`text-xs font-semibold ${darkMode ? "text-gray-200" : "text-gray-800"}`}>
                          {Number(college.selectionRate || 0).toFixed(1)}%
                        </span>
                      </div>
                    </td>

                    {/* Participation Rate */}
                    <td className="px-4 py-3.5 text-center font-medium text-xs">
                      <span className={darkMode ? "text-gray-300" : "text-gray-700"}>
                        {Number(college.participationRate || 0).toFixed(1)}%
                      </span>
                    </td>

                    {/* Total Selected */}
                    <td className="px-4 py-3.5 text-right font-bold text-xs text-orange-500">
                      {college.totalSelected ?? 0} Students
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default CollegeRankingTable;
