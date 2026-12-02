import DriveStatusBadge from "./DriveStatusBadge";
import DriveStageBadge from "./DriveStageBadge";
import AdminTableEmptyState from "./AdminTableEmptyState";
import { useNavigate } from "react-router-dom";

export default function DriveTable({
  drives = [],
  loading = false,
  actionLoadingId = null,
  darkMode = false,
  totalDrives = 0,
  currentPage = 1,
  setCurrentPage,
  totalPages = 1,
  onDelete,
  onFreeze,
  onUnfreeze,
}) {
  const navigate = useNavigate();
  const driveList = Array.isArray(drives) ? drives : [];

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
            Loading recruitment drives...
          </span>
        </div>
      </div>
    );
  }

  if (driveList.length === 0) {
    return (
      <div
        className={`overflow-x-auto rounded-2xl border shadow-sm w-full ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
        }`}
      >
        <table className="w-full text-left border-collapse">
          <tbody>
            <AdminTableEmptyState
              colSpan={6}
              darkMode={darkMode}
              description="No active or scheduled hiring campaigns match your criteria."
              title="No recruitment drives found"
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
        {driveList.map((drive) => {
          const driveId = drive._id || drive.id;
          const companyName =
            drive.company?.name || drive.companyName || drive.company || "-";
          const isFrozen =
            drive.frozen === true ||
            drive.frozen === "true" ||
            (drive.status || "").toLowerCase() === "frozen";
          const isActionLoading = actionLoadingId === driveId;

          return (
            <div
              key={driveId}
              onClick={() => navigate(`/admin/drives/${driveId}`)}
              className={`rounded-2xl border p-4 space-y-3 shadow-sm cursor-pointer transition-colors ${
                darkMode
                  ? "bg-[#242424] border-[#383838] hover:bg-[#2A2A2A]"
                  : "bg-white border-gray-200 hover:bg-gray-50"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4
                    className={`font-semibold text-sm truncate ${
                      darkMode ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {drive.title || "Untitled Drive"}
                  </h4>
                  <p className="text-xs text-gray-400 truncate mt-0.5">
                    {companyName}
                  </p>
                </div>

                <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                  <DriveStatusBadge status={drive.status} />
                </div>
              </div>

              <div
                className={`grid grid-cols-2 gap-2 pt-2 border-t text-xs ${
                  darkMode ? "border-[#333333]" : "border-gray-100"
                }`}
              >
                <div>
                  <span className="text-gray-400 block text-[11px]">Candidates</span>
                  <span
                    className={`font-semibold ${
                      darkMode ? "text-gray-200" : "text-gray-800"
                    }`}
                  >
                    {drive.candidates ?? 0}
                  </span>
                </div>

                <div className="min-w-0" onClick={(e) => e.stopPropagation()}>
                  <span className="text-gray-400 block text-[11px] mb-0.5">Stage</span>
                  <DriveStageBadge stage={drive.currentStage} />
                </div>
              </div>

              <div
                className={`pt-2 border-t flex flex-wrap items-center justify-end gap-2 text-xs ${
                  darkMode ? "border-[#333333]" : "border-gray-100"
                }`}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/admin/drives/${driveId}`);
                  }}
                  className={`px-3 py-1.5 font-semibold rounded-xl border transition cursor-pointer ${
                    darkMode
                      ? "border-[#383838] text-gray-300 hover:text-white hover:bg-[#2A2A2A]"
                      : "border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  View
                </button>

                {isFrozen ? (
                  <button
                    type="button"
                    disabled={isActionLoading}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onUnfreeze) onUnfreeze(driveId);
                    }}
                    className={`px-3 py-1.5 font-semibold rounded-xl border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      darkMode
                        ? "border-[#383838] text-emerald-400 hover:bg-[#333333]"
                        : "border-gray-200 text-emerald-600 hover:bg-gray-100"
                    }`}
                  >
                    {isActionLoading ? "Unfreezing..." : "Unfreeze"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isActionLoading}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onFreeze) onFreeze(driveId);
                    }}
                    className={`px-3 py-1.5 font-semibold rounded-xl border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      darkMode
                        ? "border-[#383838] text-amber-400 hover:bg-[#333333]"
                        : "border-gray-200 text-amber-600 hover:bg-gray-100"
                    }`}
                  >
                    {isActionLoading ? "Freezing..." : "Freeze"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm("Are you sure you want to delete this drive?")) {
                      if (onDelete) onDelete(driveId);
                    }
                  }}
                  className={`px-3 py-1.5 font-semibold rounded-xl border transition cursor-pointer ${
                    darkMode
                      ? "border-[#383838] text-rose-400 hover:bg-[#333333]"
                      : "border-gray-200 text-rose-600 hover:bg-gray-100"
                  }`}
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop / PC Table View */}
      <div
        className={`hidden md:block overflow-x-auto rounded-2xl border shadow-sm w-full ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
        }`}
      >
        <table className="w-full text-left border-collapse">
          <thead>
            <tr
              className={`border-b text-xs font-semibold uppercase tracking-wider ${
                darkMode
                  ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                  : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
            >
              <th className="px-3.5 py-3">Drive Title</th>
              <th className="px-3.5 py-3">Company</th>
              <th className="px-3 py-3 text-center">Candidates</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Stage</th>
              <th className="px-3.5 py-3 text-right">Actions</th>
            </tr>
          </thead>

          <tbody
            className={`divide-y text-xs ${
              darkMode ? "divide-[#383838] text-gray-300" : "divide-gray-100 text-gray-700"
            }`}
          >
            {driveList.map((drive) => {
              const driveId = drive._id || drive.id;
              const companyName =
                drive.company?.name || drive.companyName || drive.company || "-";
              const isFrozen =
                drive.frozen === true ||
                drive.frozen === "true" ||
                (drive.status || "").toLowerCase() === "frozen";
              const isActionLoading = actionLoadingId === driveId;

              return (
                <tr
                  key={driveId}
                  className={`transition-colors duration-150 ${
                    darkMode ? "hover:bg-[#2A2A2A]/60" : "hover:bg-gray-50"
                  }`}
                >
                  <td
                    className="px-3.5 py-3.5 font-medium cursor-pointer max-w-[200px]"
                    onClick={() => navigate(`/admin/drives/${driveId}`)}
                  >
                    <span
                      className={`text-sm font-semibold truncate block hover:text-orange-500 transition ${
                        darkMode ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {drive.title || "Untitled Drive"}
                    </span>
                  </td>

                  <td
                    className={`px-3.5 py-3.5 cursor-pointer max-w-[160px] truncate ${
                      darkMode ? "text-gray-300" : "text-gray-700"
                    }`}
                    onClick={() => navigate(`/admin/drives/${driveId}`)}
                  >
                    {companyName}
                  </td>

                  <td
                    className={`px-3.5 py-3.5 text-center font-semibold cursor-pointer whitespace-nowrap ${
                      darkMode ? "text-gray-200" : "text-gray-800"
                    }`}
                    onClick={() => navigate(`/admin/drives/${driveId}`)}
                  >
                    {drive.candidates ?? 0}
                  </td>

                  <td
                    className="px-3.5 py-3.5 cursor-pointer whitespace-nowrap"
                    onClick={() => navigate(`/admin/drives/${driveId}`)}
                  >
                    <DriveStatusBadge status={drive.status} />
                  </td>

                  <td
                    className="px-3.5 py-3.5 cursor-pointer whitespace-nowrap"
                    onClick={() => navigate(`/admin/drives/${driveId}`)}
                  >
                    <DriveStageBadge stage={drive.currentStage} />
                  </td>

                  <td className="px-3.5 py-3.5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/admin/drives/${driveId}`);
                        }}
                        className={`px-2.5 py-1.5 font-semibold rounded-xl border transition cursor-pointer ${
                          darkMode
                            ? "border-[#383838] text-gray-300 hover:text-white hover:bg-[#2A2A2A]"
                            : "border-gray-200 text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        View
                      </button>

                      {isFrozen ? (
                        <button
                          type="button"
                          disabled={isActionLoading}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onUnfreeze) onUnfreeze(driveId);
                          }}
                          className={`px-3 py-1.5 font-semibold rounded-xl border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            darkMode
                              ? "border-[#383838] text-emerald-400 hover:bg-[#333333]"
                              : "border-gray-200 text-emerald-600 hover:bg-gray-100"
                          }`}
                        >
                          {isActionLoading ? "Unfreezing..." : "Unfreeze"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isActionLoading}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onFreeze) onFreeze(driveId);
                          }}
                          className={`px-3 py-1.5 font-semibold rounded-xl border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            darkMode
                              ? "border-[#383838] text-amber-400 hover:bg-[#333333]"
                              : "border-gray-200 text-amber-600 hover:bg-gray-100"
                          }`}
                        >
                          {isActionLoading ? "Freezing..." : "Freeze"}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm("Are you sure you want to delete this drive?")) {
                            if (onDelete) onDelete(driveId);
                          }
                        }}
                        className={`px-2.5 py-1.5 font-semibold rounded-xl border transition cursor-pointer ${
                          darkMode
                            ? "border-[#383838] text-rose-400 hover:bg-[#333333]"
                            : "border-gray-200 text-rose-600 hover:bg-gray-100"
                        }`}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Pagination Footer */}
        {totalDrives > 0 && setCurrentPage && (
          <div
            className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t text-xs ${
              darkMode
                ? "border-[#383838] bg-[#1c1c1c] text-gray-400"
                : "border-gray-200 bg-gray-50 text-gray-600"
            }`}
          >
            <span>
              Showing {driveList.length} of {totalDrives} drives (Page {currentPage} of{" "}
              {Math.max(1, totalPages)})
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                className={`px-3 py-1.5 rounded-lg border font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  darkMode
                    ? "border-[#383838] text-gray-300 hover:bg-[#2A2A2A]"
                    : "border-gray-200 text-gray-700 hover:bg-white"
                }`}
              >
                Previous
              </button>

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                className={`px-3 py-1.5 rounded-lg border font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  darkMode
                    ? "border-[#383838] text-gray-300 hover:bg-[#2A2A2A]"
                    : "border-gray-200 text-gray-700 hover:bg-white"
                }`}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}