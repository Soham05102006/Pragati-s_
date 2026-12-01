import { getAdminTimezone } from "../utils/adminDateTime";

export default function CompanyDrivesList({ activeDrives = [], darkMode = false }) {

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

  return (
    <div className={`rounded-2xl p-4 shadow-sm transition ${darkMode ? "bg-[#242424] border border-[#383838]" : "bg-white border border-slate-200"}`}>
      <h2 className={`text-xl font-semibold mb-4 ${darkMode ? "text-white" : "text-slate-900"}`}>
        Active Drives
      </h2>

      {activeDrives.length === 0 ? (
        <p className={`text-sm ${darkMode ? "text-slate-400" : "text-slate-700"}`}>No active drives found.</p>
      ) : (
        <div className="space-y-3">
          {activeDrives.map((drive) => (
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