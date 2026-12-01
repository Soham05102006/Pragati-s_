import React from "react";
import { useNavigate } from "react-router-dom";
import CompanyStatusBadge from "./CompanyStatusBadge";
import AdminTableEmptyState from "./AdminTableEmptyState";
import { getAdminTimezone } from "../utils/adminDateTime";

export default function ActiveDrivesTable({ drives, loading = false, darkMode = false }) {
  const navigate = useNavigate();

  const formatDate = (date) => {
    if (!date) return "-";
    const d = new Date(date);
    return isNaN(d.getTime())
      ? "-"
      : d.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: getAdminTimezone(),
        });
  };

  const driveList = Array.isArray(drives) ? drives : [];

  return (
    <div
      className={`overflow-x-auto rounded-2xl border shadow-sm w-full ${
        darkMode ? "bg-[#242424] border-[#383838] text-white" : "bg-white border-gray-200 text-gray-900"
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
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Company</th>
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Status</th>
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Drive Name</th>
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Schedule</th>
            <th className="px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wider">Action</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
          {loading ? (
            <tr>
              <td colSpan={5} className="py-12 px-4 text-center">
                <div className="flex justify-center items-center gap-3">
                  <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                  <span className={`text-sm font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                    Loading active drives...
                  </span>
                </div>
              </td>
            </tr>
          ) : driveList.length === 0 ? (
            <AdminTableEmptyState
              colSpan={5}
              title="No active recruitment drives"
              description="No partner companies are currently conducting active hiring campaigns."
              darkMode={darkMode}
            />
          ) : (
            driveList.map((drive, idx) => (
              <tr
                key={drive.id || drive.driveId || idx}
                className={`transition-colors duration-150 ${
                  darkMode ? "hover:bg-[#2A2A2A]/60" : "hover:bg-gray-50"
                }`}
              >
                <td className="px-4 py-3.5 font-semibold text-sm">
                  <span className={darkMode ? "text-white" : "text-gray-900"}>
                    {drive.companyName || drive.name || "-"}
                  </span>
                </td>

                <td className="px-4 py-3.5">
                  <CompanyStatusBadge
                    status={drive.companyStatus || drive.status || "Approved"}
                    darkMode={darkMode}
                  />
                </td>

                <td className={`px-4 py-3.5 text-sm ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
                  {drive.driveName || drive.driveTitle || "-"}
                </td>

                <td className={`px-4 py-3.5 text-xs font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                  {formatDate(drive.startDate)} – {formatDate(drive.endDate)}
                </td>

                <td className="px-4 py-3.5 text-right whitespace-nowrap">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => navigate(`/admin/companies/${drive.companyId || drive.id}`)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                        darkMode
                          ? "border-[#383838] text-gray-300 hover:text-white hover:bg-[#2A2A2A]"
                          : "border-gray-200 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      View Details
                    </button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
