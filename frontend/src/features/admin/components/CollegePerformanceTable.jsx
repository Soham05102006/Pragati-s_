import { useState } from "react";

const INITIAL_VISIBLE_COUNT = 5;

const CollegePerformanceTable = ({
  colleges,
  darkMode,
}) => {
  const [showAll, setShowAll] = useState(false);

  // Safety Check
  const safeColleges = Array.isArray(colleges)
    ? [...colleges]
    : [];

  // Sort by selection rate DESC
  const sortedColleges = safeColleges.sort(
    (a, b) =>
      (b.selectionRate || 0) -
      (a.selectionRate || 0)
  );

  // Empty State
  if (sortedColleges.length === 0) {
    return (
      <div
        className={`flex items-center justify-center h-40 text-sm ${
          darkMode
            ? "text-gray-400"
            : "text-gray-500"
        }`}
      >
        No college data available
      </div>
    );
  }

  // Progress Bar Color Logic
  const getProgressColor = (rate) => {
    if (rate >= 50) {
      return "bg-green-500";
    }

    if (rate >= 30) {
      return "bg-amber-500";
    }

    return "bg-red-500";
  };

  const hasMoreColleges =
    sortedColleges.length > INITIAL_VISIBLE_COUNT;
  const displayedColleges = showAll
    ? sortedColleges
    : sortedColleges.slice(0, INITIAL_VISIBLE_COUNT);

  return (
    <div className="min-w-0">
      <div className="rounded-xl overflow-hidden">
        <table className="table-fixed w-full border-collapse">
          {/* Table Head */}
          <thead>
            <tr
              className={`border-b ${
                darkMode
                  ? "border-[#383838]"
                  : "border-gray-200"
              }`}
            >
              <th
                className={`w-14 sm:w-16 text-left py-2.5 px-2 sm:px-3 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                  darkMode
                    ? "text-gray-300"
                    : "text-gray-700"
                }`}
              >
                Rank
              </th>

              <th
                className={`w-auto text-left py-2.5 px-2 sm:px-3 text-xs sm:text-sm font-semibold ${
                  darkMode
                    ? "text-gray-300"
                    : "text-gray-700"
                }`}
              >
                College Name
              </th>

              <th
                className={`hidden sm:table-cell w-16 sm:w-20 text-center py-2.5 px-2 sm:px-3 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                  darkMode
                    ? "text-gray-300"
                    : "text-gray-700"
                }`}
              >
                Students
              </th>

              <th
                className={`hidden sm:table-cell w-16 sm:w-20 text-center py-2.5 px-2 sm:px-3 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                  darkMode
                    ? "text-gray-300"
                    : "text-gray-700"
                }`}
              >
                Selected
              </th>

              <th
                className={`w-24 sm:w-28 text-right py-2.5 px-2 sm:px-3 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                  darkMode
                    ? "text-gray-300"
                    : "text-gray-700"
                }`}
              >
                Rate
              </th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody>
            {displayedColleges.map(
              (college, index) => {
                const selectionRate = Math.max(
                  0,
                  Number(
                    college.selectionRate ||
                      0
                  )
                );

                const progressColor =
                  getProgressColor(
                    selectionRate
                  );

                const isTopRank =
                  index === 0;

                return (
                  <tr
                    key={
                      college.collegeId ||
                      index
                    }
                    className={`
                      border-b
                      transition-colors
                      duration-200
                      ${
                        darkMode
                          ? "border-[#383838] hover:bg-[#2A2A2A]/60"
                          : "border-gray-100 hover:bg-gray-50"
                      }
                      ${
                        isTopRank
                          ? darkMode
                            ? "border-l-4 border-l-orange-500 bg-orange-500/10"
                            : "border-l-4 border-l-orange-500 bg-orange-50/40"
                          : ""
                      }
                    `}
                  >
                    {/* Rank */}
                    <td
                      className={`py-2.5 px-2 sm:px-3 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                        darkMode
                          ? "text-white"
                          : "text-gray-800"
                      }`}
                    >
                      <div className="flex items-center gap-1 sm:gap-1.5">
                        {isTopRank && (
                          <span className="text-yellow-500 text-sm sm:text-base">
                            🏆
                          </span>
                        )}

                        #{index + 1}
                      </div>
                    </td>

                    {/* College Name */}
                    <td
                      className={`py-2.5 px-2 sm:px-3 text-xs sm:text-sm font-medium ${
                        darkMode
                          ? "text-gray-300"
                          : "text-gray-700"
                      }`}
                    >
                      <span className="truncate block" title={college.name || "N/A"}>
                        {college.name || "N/A"}
                      </span>
                    </td>

                    {/* Total Students */}
                    <td
                      className={`hidden sm:table-cell text-center py-2.5 px-2 sm:px-3 text-xs sm:text-sm whitespace-nowrap ${
                        darkMode
                          ? "text-gray-300"
                          : "text-gray-700"
                      }`}
                    >
                      {Math.max(
                        0,
                        college.totalStudents ||
                          0
                      )}
                    </td>

                    {/* Selected */}
                    <td
                      className={`hidden sm:table-cell text-center py-2.5 px-2 sm:px-3 text-xs sm:text-sm whitespace-nowrap ${
                        darkMode
                          ? "text-gray-300"
                          : "text-gray-700"
                      }`}
                    >
                      {Math.max(
                        0,
                        college.selected ||
                          0
                      )}
                    </td>

                    {/* Selection Rate */}
                    <td className="py-2.5 px-2 sm:px-3">
                      <div className="flex items-center justify-end gap-1.5 sm:gap-2">
                        {/* Progress Bar Background */}
                        <div
                          className={`w-full h-1.5 sm:h-2 rounded-full overflow-hidden ${
                            darkMode
                              ? "bg-gray-700"
                              : "bg-gray-200"
                          }`}
                        >
                          {/* Progress Fill */}
                          <div
                            className={`
                              h-full
                              rounded-full
                              transition-all
                              duration-500
                              ${progressColor}
                            `}
                            style={{
                              width: `${Math.min(
                                selectionRate,
                                100
                              )}%`,
                            }}
                          />
                        </div>

                        {/* Percentage */}
                        <span
                          className={`text-xs sm:text-sm font-medium min-w-[36px] text-right whitespace-nowrap ${
                            darkMode
                              ? "text-gray-300"
                              : "text-gray-700"
                          }`}
                        >
                          {selectionRate.toFixed(
                            1
                          )}
                          %
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              }
            )}
          </tbody>
        </table>
      </div>

      {hasMoreColleges && (
        <div className="mt-3 flex items-center justify-between text-xs">
          <span
            className={
              darkMode ? "text-gray-400" : "text-gray-500"
            }
          >
            Showing {displayedColleges.length} of{" "}
            {sortedColleges.length}
          </span>
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="font-semibold text-orange-500 hover:text-orange-400 cursor-pointer"
          >
            {showAll
              ? `Show Top ${INITIAL_VISIBLE_COUNT}`
              : `View All (${sortedColleges.length})`}
          </button>
        </div>
      )}
    </div>
  );
};

export default CollegePerformanceTable;