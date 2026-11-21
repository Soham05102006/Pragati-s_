import MentorStatusBadge from "./MentorStatusBadge";
import MentorActionButtons from "./MentorActionButtons";
import AdminTableEmptyState from "./AdminTableEmptyState";
import { useNavigate } from "react-router-dom";

export default function MentorTable({
  mentors,
  loading = false,
  darkMode,
  onMentorRemove,
  onMentorAssign,
  onMentorReplace,
  onStatusToggle,
  onRemove,
  onAssign,
  onReplace,
  onToggleStatus,
}) {
  const navigate = useNavigate();

  const handleMentorRemove = onMentorRemove || onRemove || (() => { });
  const handleMentorAssign = onMentorAssign || onAssign || (() => { });
  const handleMentorReplace = onMentorReplace || onReplace || (() => { });
  const handleStatusToggle = onStatusToggle || onToggleStatus || (() => { });

  return (
    <div
      className={`rounded-2xl border shadow-sm w-full overflow-hidden ${darkMode
        ? "bg-[#242424] border-[#383838]"
        : "bg-white border-gray-200"
        }`}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-325 table-auto text-left">
          <colgroup>
            <col className="w-28" />
            <col className="w-40" />
            <col className="w-44" />
            <col className="w-56" />
            <col className="w-24" />
            <col className="w-28" />
            <col className="w-32" />
            <col className="w-56" />
          </colgroup>

          <thead>
            <tr
              className={`border-b ${darkMode
                ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                : "bg-gray-50 border-gray-200 text-gray-500"
                }`}
            >
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Mentor ID
              </th>

              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Name
              </th>

              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Email
              </th>

              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Expertise
              </th>

              <th className="px-4 py-3.5 text-center text-xs font-semibold uppercase tracking-wider">
                Rating
              </th>

              <th className="px-4 py-3.5 text-center text-xs font-semibold uppercase tracking-wider">
                Active Batches
              </th>

              <th className="px-4 py-3.5 text-center text-xs font-semibold uppercase tracking-wider">
                Status
              </th>

              <th className="px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {loading ? (
              <tr>
                <td
                  colSpan={8}
                  className={`py-12 px-4 text-center ${darkMode ? "text-gray-400" : "text-gray-500"}`}
                >
                  <div className="flex justify-center items-center gap-3">
                    <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-sm font-medium">Loading mentors...</span>
                  </div>
                </td>
              </tr>
            ) : (!mentors || mentors.length === 0) ? (
              <AdminTableEmptyState
                colSpan={8}
                title="No mentors found"
                description="Try adjusting your search criteria or register a new mentor."
                darkMode={darkMode}
              />
            ) : (
              (Array.isArray(mentors) ? mentors : []).map((mentor) => (
                <tr
                  key={mentor.id}
                  onClick={() => navigate(`/admin/mentors/${mentor.id}`)}
                  className={`transition-colors duration-150 cursor-pointer ${darkMode
                    ? "hover:bg-[#2A2A2A]/60"
                    : "hover:bg-gray-50"
                    }`}
                >
                  {/* Mentor ID */}
                  <td
                    className={`px-4 py-3.5 whitespace-nowrap text-sm font-mono ${darkMode ? "text-gray-400" : "text-gray-600"}`}
                  >
                    #{mentor.id}
                  </td>

                  {/* Name */}
                  <td
                    className={`px-4 py-3.5 whitespace-nowrap text-sm font-medium ${darkMode ? "text-gray-200" : "text-gray-900"}`}
                  >
                    {mentor.name}
                  </td>

                  {/* Email */}
                  <td
                    className={`px-4 py-3.5 text-sm ${darkMode ? "text-gray-400" : "text-gray-500"}`}
                  >
                    {mentor.email}
                  </td>

                  {/* Expertise */}
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      {Array.isArray(mentor.expertise) && mentor.expertise.length > 0 ? (
                        mentor.expertise.map((exp, index) => (
                          <span
                            key={index}
                            className={`text-xs px-2.5 py-0.5 rounded-full border ${darkMode
                              ? "bg-orange-500/10 border-orange-500/20 text-orange-400"
                              : "bg-orange-50 border-orange-200 text-orange-700"
                              }`}
                          >
                            {exp}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-gray-400">
                          {mentor.expertise || "-"}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Rating */}
                  <td className="px-4 py-3.5 text-center">
                    <div className="flex justify-center items-center gap-1.5 text-sm font-semibold text-amber-500">
                      <span>⭐</span>
                      <span>{mentor.rating ? Number(mentor.rating).toFixed(1) : "N/A"}</span>
                    </div>
                  </td>

                  {/* Active Batches */}
                  <td
                    className={`px-4 py-3.5 text-center text-sm ${darkMode ? "text-gray-200" : "text-gray-700"}`}
                  >
                    {mentor.activeBatchesCount ?? mentor.activeBatches ?? 0}
                  </td>

                  {/* Status */}
                  <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-center">
                      <MentorStatusBadge
                        isActive={mentor.isActive !== undefined ? mentor.isActive : mentor.is_active}
                        onToggle={() => handleStatusToggle(mentor.id)}
                      />
                    </div>
                  </td>

                  {/* Actions */}
                  <td
                    className="px-4 py-3.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                      <MentorActionButtons
                        mentor={mentor}
                        onRemove={handleMentorRemove}
                        onAssign={handleMentorAssign}
                        onReplace={handleMentorReplace}
                        onToggleStatus={handleStatusToggle}
                        onStatusToggle={handleStatusToggle}
                        darkMode={darkMode}
                      />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
