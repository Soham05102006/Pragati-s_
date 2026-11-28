import { useState } from "react";

const INITIAL_VISIBLE_COUNT = 5;

const CompanyStatsTable = ({
  companies,
  darkMode,
}) => {
  const [showAll, setShowAll] = useState(false);

  // Safety check
  const safeCompanies = Array.isArray(companies)
    ? [...companies]
    : [];

  // Sort by total hired DESC
  const sortedCompanies = safeCompanies.sort(
    (a, b) =>
      (b.totalHired || 0) -
      (a.totalHired || 0)
  );

  // Empty State
  if (sortedCompanies.length === 0) {
    return (
      <div
        className={`flex items-center justify-center h-40 text-sm ${
          darkMode
            ? "text-gray-400"
            : "text-gray-500"
        }`}
      >
        No company data available
      </div>
    );
  }

  const hasMoreCompanies =
    sortedCompanies.length > INITIAL_VISIBLE_COUNT;
  const displayedCompanies = showAll
    ? sortedCompanies
    : sortedCompanies.slice(0, INITIAL_VISIBLE_COUNT);

  return (
    <div className="min-w-0">
      <div className="overflow-x-auto rounded-xl">
        <table className="min-w-full border-collapse">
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
                className={`text-left py-2.5 sm:py-3 px-2.5 sm:px-4 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                  darkMode
                    ? "text-gray-300"
                    : "text-gray-700"
                }`}
              >
                Rank
              </th>

              <th
                className={`text-left py-2.5 sm:py-3 px-2.5 sm:px-4 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                  darkMode
                    ? "text-gray-300"
                    : "text-gray-700"
                }`}
              >
                Company Name
              </th>

              <th
                className={`text-left py-2.5 sm:py-3 px-2.5 sm:px-4 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                  darkMode
                    ? "text-gray-300"
                    : "text-gray-700"
                }`}
              >
                Total Hired
              </th>

              <th
                className={`text-left py-2.5 sm:py-3 px-2.5 sm:px-4 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                  darkMode
                    ? "text-gray-300"
                    : "text-gray-700"
                }`}
              >
                Active Drives
              </th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody>
            {displayedCompanies.map(
              (company, index) => {
                const isTopRank =
                  index === 0;

                return (
                  <tr
                    key={
                      company.companyId ||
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
                      className={`py-2.5 sm:py-4 px-2.5 sm:px-4 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                        darkMode
                          ? "text-white"
                          : "text-gray-800"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        {isTopRank && (
                          <span className="text-yellow-500 text-sm sm:text-lg">
                            🏆
                          </span>
                        )}

                        #{index + 1}
                      </div>
                    </td>

                    {/* Company Name */}
                    <td
                      className={`py-2.5 sm:py-4 px-2.5 sm:px-4 text-xs sm:text-sm font-medium whitespace-nowrap ${
                        darkMode
                          ? "text-gray-300"
                          : "text-gray-700"
                      }`}
                    >
                      {company.name ||
                        "N/A"}
                    </td>

                    {/* Total Hired */}
                    <td
                      className={`py-2.5 sm:py-4 px-2.5 sm:px-4 text-xs sm:text-sm whitespace-nowrap ${
                        darkMode
                          ? "text-gray-300"
                          : "text-gray-700"
                      }`}
                    >
                      {Math.max(
                        0,
                        company.totalHired ||
                          0
                      )}
                    </td>

                    {/* Active Drives */}
                    <td
                      className={`py-2.5 sm:py-4 px-2.5 sm:px-4 text-xs sm:text-sm whitespace-nowrap ${
                        darkMode
                          ? "text-gray-300"
                          : "text-gray-700"
                      }`}
                    >
                      {Math.max(
                        0,
                        company.activeDrives ||
                          0
                      )}
                    </td>
                  </tr>
                );
              }
            )}
          </tbody>
        </table>
      </div>

      {hasMoreCompanies && (
        <div className="mt-3 flex items-center justify-between text-xs">
          <span
            className={
              darkMode ? "text-gray-400" : "text-gray-500"
            }
          >
            Showing {displayedCompanies.length} of{" "}
            {sortedCompanies.length}
          </span>
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="font-semibold text-orange-500 hover:text-orange-400 cursor-pointer"
          >
            {showAll
              ? `Show Top ${INITIAL_VISIBLE_COUNT}`
              : `View All (${sortedCompanies.length})`}
          </button>
        </div>
      )}
    </div>
  );
};

export default CompanyStatsTable;