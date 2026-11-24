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
      className={`overflow-x-auto rounded-2xl border shadow-sm w-full ${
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
            <th className="px-4 py-3.5">Drive Title</th>
            <th className="px-4 py-3.5">Company</th>
            <th className="px-4 py-3.5 text-center">Candidates</th>
            <th className="px-4 py-3.5">Status</th>
            <th className="px-4 py-3.5">Stage</th>
            <th className="px-4 py-3.5 text-right">Actions</th>
          </tr>
        </thead>

        <tbody className={`divide-y text-xs ${darkMode ? "divide-[#383838] text-gray-300" : "divide-gray-100 text-gray-700"}`}>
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
            <tr>
              <td colSpan={6}>
                <AdminTableEmptyState
                  colSpan={6}
                  title="No recruitment drives found"
                  description="No active or scheduled hiring campaigns match your criteria."
                  darkMode={darkMode}
                />
              </td>
            </tr>
          ) : (
            driveList.map((drive) => {
              // Ensure we fallback correctly to id or _id
              const driveId = drive._id || drive.id;
              const companyName = drive.company?.name || drive.companyName || drive.company || "-";
              const isFrozen = (drive.status || "").toLowerCase() === "frozen";

              return (
                <tr
                  key={driveId}
                  className={`transition-colors duration-150 ${
                    darkMode ? "hover:bg-[#2A2A2A]/60" : "hover:bg-gray-50"
                  }`}
                >
                  {/* Clickable title/row area except action column */}
                  <td 
                    className="px-4 py-3.5 font-medium cursor-pointer"
                    onClick={() => navigate(`/admin/drives/${driveId}`)}
                  >
                    <span className={`text-sm font-semibold hover:text-orange-500 transition ${darkMode ? "text-white" : "text-gray-900"}`}>
                      {drive.title || "Untitled Drive"}
                    </span>
                  </td>

                  <td 
                    className={`px-4 py-3.5 cursor-pointer ${darkMode ? "text-gray-300" : "text-gray-700"}`}
                    onClick={() => navigate(`/admin/drives/${driveId}`)}
                  >
                    {companyName}
                  </td>

                  <td 
                    className={`px-4 py-3.5 text-center font-semibold cursor-pointer ${darkMode ? "text-gray-200" : "text-gray-800"}`}
                    onClick={() => navigate(`/admin/drives/${driveId}`)}
                  >
                    {drive.candidates ?? 0}
                  </td>

                  <td 
                    className="px-4 py-3.5 cursor-pointer"
                    onClick={() => navigate(`/admin/drives/${driveId}`)}
                  >
                    <DriveStatusBadge status={drive.status} />
                  </td>

                  <td 
                    className="px-4 py-3.5 cursor-pointer"
                    onClick={() => navigate(`/admin/drives/${driveId}`)}
                  >
                    <DriveStageBadge stage={drive.currentStage} />
                  </td>

                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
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
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onUnfreeze) onUnfreeze(driveId);
                          }}
                          className={`px-3 py-1.5 font-semibold rounded-xl border transition cursor-pointer ${
                            darkMode
                              ? "border-[#383838] text-emerald-400 hover:bg-[#333333]"
                              : "border-gray-200 text-emerald-600 hover:bg-gray-100"
                          }`}
                        >
                          Unfreeze
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onFreeze) onFreeze(driveId);
                          }}
                          className={`px-3 py-1.5 font-semibold rounded-xl border transition cursor-pointer ${
                            darkMode
                              ? "border-[#383838] text-amber-400 hover:bg-[#333333]"
                              : "border-gray-200 text-amber-600 hover:bg-gray-100"
                          }`}
                        >
                          Freeze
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