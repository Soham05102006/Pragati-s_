import React from "react";
import DriveStatusBadge from "./DriveStatusBadge";
import DriveStageBadge from "./DriveStageBadge";
import AdminTableEmptyState from "./AdminTableEmptyState";
import { useNavigate } from "react-router-dom";

export default function DriveTable({
  drives = [],
  loading = false,
  darkMode = false,
  onDelete,
  onFreeze,
  onUnfreeze,
}) {
  const navigate = useNavigate();
  const driveList = Array.isArray(drives) ? drives : [];

  return (
    <div
      className={`overflow-x-auto rounded-2xl border shadow-sm w-full ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
        }`}
    >
      <table className="w-full text-left">
        <thead>
          <tr
            className={`border-b ${darkMode
                ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
          >
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Drive Title</th>
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Company</th>
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-center">Candidates</th>
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Status</th>
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Stage</th>
            <th className="px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wider">Actions</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
          {loading ? (
            <tr>
              <td colSpan={6} className="py-12 px-4 text-center">
                <div className="flex justify-center items-center gap-3">
                  <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                  <span className={`text-sm font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                    Loading recruitment drives...
                  </span>
                </div>
              </td>
            </tr>
          ) : driveList.length === 0 ? (
            <AdminTableEmptyState
              colSpan={6}
              title="No recruitment drives found"
              description="No active or scheduled hiring campaigns match your criteria."
              darkMode={darkMode}
            />
          ) : (
            driveList.map((drive) => {
              const companyName = drive.company?.name || drive.companyName || drive.company || "-";
              const isFrozen = drive.status?.toLowerCase() === "frozen";

              return (
                <tr
                  key={drive.id}
                  onClick={() => navigate(`/admin/drives/${drive.id}`)}
                  className={`transition-colors duration-150 cursor-pointer ${darkMode ? "hover:bg-[#2A2A2A]/60" : "hover:bg-gray-50"
                    }`}
                >
                  <td className="px-4 py-3.5 font-medium">
                    <span className={`text-sm font-semibold hover:text-orange-500 transition ${darkMode ? "text-white" : "text-gray-900"}`}>
                      {drive.title || "Untitled Drive"}
                    </span>
                  </td>

                  <td className={`px-4 py-3.5 text-sm ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
                    {companyName}
                  </td>

                  <td className={`px-4 py-3.5 text-center text-sm font-semibold ${darkMode ? "text-gray-200" : "text-gray-800"}`}>
                    {drive.candidates ?? 0}
                  </td>

                  <td className="px-4 py-3.5">
                    <DriveStatusBadge status={drive.status} />
                  </td>

                  <td className="px-4 py-3.5">
                    <DriveStageBadge stage={drive.currentStage} />
                  </td>

                  <td
                    className="px-4 py-3.5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => navigate(`/admin/drives/${drive.id}`)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${darkMode
                            ? "border-[#383838] text-gray-300 hover:text-white hover:bg-[#2A2A2A]"
                            : "border-gray-200 text-gray-700 hover:bg-gray-50"
                          }`}
                      >
                        View
                      </button>

                      {isFrozen ? (
                        <button
                          onClick={() => onUnfreeze && onUnfreeze(drive.id)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-500/20 text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 transition cursor-pointer"
                        >
                          Unfreeze
                        </button>
                      ) : (
                        <button
                          onClick={() => onFreeze && onFreeze(drive.id)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-500/20 text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 transition cursor-pointer"
                        >
                          Freeze
                        </button>
                      )}

                      <button
                        onClick={() => onDelete && onDelete(drive.id)}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-500/20 text-red-400 bg-red-500/10 hover:bg-red-500/20 transition cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
