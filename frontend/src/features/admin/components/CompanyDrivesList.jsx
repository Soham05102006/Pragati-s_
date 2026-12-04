import { useState } from "react";
import { getAdminTimezone } from "../utils/adminDateTime";

const VISIBLE_COUNT = 5;

export default function CompanyDrivesList({ activeDrives = [], darkMode = false }) {
  const [showAll, setShowAll] = useState(false);

  const formatDate = (date) => {
    if (!date) return "N/A";
    const parsed = new Date(date);
    if (isNaN(parsed.getTime())) return "N/A";
    return parsed.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: getAdminTimezone(),
    });
  };

  const visibleDrives = showAll ? activeDrives : activeDrives.slice(0, VISIBLE_COUNT);

  return (
    <div className={`rounded-2xl p-4 shadow-sm transition ${darkMode ? "bg-[#242424] border border-[#383838]" : "bg-white border border-slate-200"}`}>
      <div className="flex items-center justify-between mb-4">
        <h2 className={`text-xl font-semibold ${darkMode ? "text-white" : "text-slate-900"}`}>
          Active Drives
        </h2>
        {activeDrives.length > VISIBLE_COUNT && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className={`text-xs font-semibold ${darkMode ? "text-orange-400 hover:text-orange-300" : "text-orange-600 hover:text-orange-700"}`}
          >
            {showAll ? "Show less" : `View all ${activeDrives.length} drives`}
          </button>
        )}
      </div>

      {activeDrives.length === 0 ? (
        <p className={`text-sm ${darkMode ? "text-slate-400" : "text-slate-700"}`}>No active drives found.</p>
      ) : (
        <div className="space-y-3">
          {visibleDrives.map((drive) => (
            <div
              key={drive.id}
              className={`rounded-lg p-4 transition ${darkMode ? "bg-[#1E1E1E] border-[#383838]" : "bg-slate-50 border border-slate-200"}`}>
              <p className={`font-medium ${darkMode ? "text-white" : "text-slate-900"}`}>
                {drive.title}
              </p>

              <p className={`text-sm ${darkMode
                ? "text-slate-300"
                : "text-gray-500"
                }`}>
                Status: {drive.status}
              </p>

              <p className="text-sm text-gray-500">
                {formatDate(drive.startDate)}
                -
                {formatDate(drive.endDate)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
