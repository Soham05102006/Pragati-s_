import MentorStatusBadge from "./MentorStatusBadge";
import RegistrationStatusBadge from "../../../components/common/RegistrationStatusBadge";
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

  const safeMentors = Array.isArray(mentors) ? mentors : [];

  if (loading) {
    return (
      <div
        className={`rounded-2xl border p-8 text-center shadow-sm ${darkMode ? "bg-[#242424] border-[#383838] text-gray-400" : "bg-white border-gray-200 text-gray-500"
          }`}
      >
        <div className="flex justify-center items-center gap-3">
          <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-medium">Loading mentors...</span>
        </div>
      </div>
    );
  }

  if (safeMentors.length === 0) {
    return (
      <div
        className={`rounded-2xl border shadow-sm w-full overflow-hidden ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
          }`}
      >
        <table className="w-full text-left">
          <tbody>
            <AdminTableEmptyState
              colSpan={6}
              title="No mentors found"
              description="Try adjusting your search criteria or register a new mentor."
              darkMode={darkMode}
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
        {safeMentors.map((mentor) => {
          const isActive =
            mentor.isActive !== undefined ? mentor.isActive : mentor.is_active;

          return (
            <div
              key={mentor.id}
              onClick={() => navigate(`/admin/mentors/${mentor.id}`)}
              className={`rounded-2xl border p-4 space-y-3 shadow-sm cursor-pointer transition-colors ${darkMode
                  ? "bg-[#242424] border-[#383838] hover:bg-[#2A2A2A]"
                  : "bg-white border-gray-200 hover:bg-gray-50"
                }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-mono ${darkMode ? "text-gray-400" : "text-gray-500"
                        }`}
                    >
                      {mentor.mentorCode || `#${mentor.id}`}
                    </span>
                    <h4
                      className={`font-semibold text-sm truncate ${darkMode ? "text-gray-100" : "text-gray-900"
                        }`}
                    >
                      {mentor.name}
                    </h4>
                  </div>
                  <p className="text-xs text-gray-400 truncate mt-0.5">
                    {mentor.email}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${mentor.creationSource === "college_admin" ? "bg-sky-500/10 text-sky-400 border-sky-500/20" : "bg-orange-500/10 text-orange-400 border-orange-500/20"}`}>
                      {mentor.creationSource === "college_admin" ? "College Admin" : "Platform Admin"}
                    </span>
                    <RegistrationStatusBadge status={mentor.registrationStatus || "Not Registered"} />
                  </div>
                </div>

                <div
                  className="shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MentorStatusBadge
                    isActive={isActive}
                    onToggle={() => handleStatusToggle(mentor.id)}
                  />
                </div>
              </div>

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
                    {mentor.expertise || "No expertise listed"}
                  </span>
                )}
              </div>

              <div
                className={`grid grid-cols-2 gap-2 pt-2 border-t text-xs ${darkMode ? "border-[#333333]" : "border-gray-100"
                  }`}
              >
                <div>
                  <span className="text-gray-400 block text-[11px]">Rating</span>
                  <span className="font-semibold text-amber-500">
                    ⭐ {mentor.rating ? Number(mentor.rating).toFixed(1) : "N/A"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">Active Batches</span>
                  <span
                    className={`font-medium ${darkMode ? "text-gray-200" : "text-gray-700"
                      }`}
                  >
                    {mentor.activeBatchesCount ?? mentor.activeBatches ?? 0}
                  </span>
                </div>
              </div>

              <div
                className={`pt-2 border-t flex items-center justify-end gap-2 whitespace-nowrap ${darkMode ? "border-[#333333]" : "border-gray-100"
                  }`}
                onClick={(e) => e.stopPropagation()}
              >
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
            </div>
          );
        })}
      </div>

      {/* Desktop / PC Table View */}
      <div
        className={`hidden md:block rounded-2xl border shadow-sm w-full overflow-x-auto ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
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
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Mentor</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Source / College</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Expertise</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">Batches &amp; Rating</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">Status</th>
              <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {safeMentors.map((mentor) => (
              <tr
                key={mentor.id}
                onClick={() => navigate(`/admin/mentors/${mentor.id}`)}
                className={`transition-colors duration-150 cursor-pointer ${darkMode ? "hover:bg-[#2A2A2A]/60" : "hover:bg-gray-50"
                  }`}
              >
                <td className="px-4 py-3 min-w-[190px] max-w-[230px]">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-orange-500/10 border border-orange-500/20 ${
                        darkMode ? "text-orange-400" : "text-orange-600"
                      }`}
                    >
                      {mentor.mentorCode || `#${mentor.id}`}
                    </span>
                    <span
                      className={`text-xs font-semibold truncate ${
                        darkMode ? "text-gray-100" : "text-gray-900"
                      }`}
                    >
                      {mentor.name}
                    </span>
                  </div>
                  <p className={`text-[11px] truncate mt-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                    {mentor.email}
                  </p>
                </td>

                <td className="px-4 py-3 text-xs whitespace-nowrap">
                  <div className="flex flex-col gap-1">
                    <span className={`inline-flex w-fit px-2 py-0.5 rounded-full text-[10px] font-semibold border ${mentor.creationSource === "college_admin" ? "bg-sky-500/10 text-sky-400 border-sky-500/20" : "bg-orange-500/10 text-orange-400 border-orange-500/20"}`}>
                      {mentor.creationSource === "college_admin" ? "College Admin" : "Platform Admin"}
                    </span>
                    <span className="text-[11px] text-gray-400 truncate max-w-[150px]">
                      {mentor.collegeName ? `${mentor.collegeName}${mentor.collegeCode ? ` (${mentor.collegeCode})` : ""}` : "Platform-level"}
                    </span>
                  </div>
                </td>

                <td className="px-4 py-3 max-w-[190px]">
                  <div className="flex flex-wrap gap-1">
                    {Array.isArray(mentor.expertise) && mentor.expertise.length > 0 ? (
                      <>
                        {mentor.expertise.slice(0, 2).map((exp, index) => (
                          <span
                            key={index}
                            className={`text-[11px] px-2 py-0.5 rounded-full border ${
                              darkMode
                                ? "bg-orange-500/10 border-orange-500/20 text-orange-400"
                                : "bg-orange-50 border-orange-200 text-orange-700"
                            }`}
                          >
                            {exp}
                          </span>
                        ))}
                        {mentor.expertise.length > 2 && (
                          <span className="text-[11px] px-1.5 py-0.5 text-gray-400">
                            +{mentor.expertise.length - 2}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-xs text-gray-400">
                        {mentor.expertise || "-"}
                      </span>
                    )}
                  </div>
                </td>

                <td className="px-4 py-3 text-center whitespace-nowrap">
                  <div className="flex flex-col items-center gap-0.5 text-xs">
                    <span className={`font-medium ${darkMode ? "text-gray-200" : "text-gray-700"}`}>
                      {mentor.activeBatchesCount ?? mentor.activeBatches ?? 0} batches
                    </span>
                    <span className="text-[11px] font-semibold text-amber-500">
                      ⭐ {mentor.rating ? Number(mentor.rating).toFixed(1) : "N/A"}
                    </span>
                  </div>
                </td>

                <td className="px-4 py-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                  <div className="flex flex-col items-center gap-1">
                    <RegistrationStatusBadge status={mentor.registrationStatus || "Not Registered"} />
                    <MentorStatusBadge
                      isActive={
                        mentor.isActive !== undefined
                          ? mentor.isActive
                          : mentor.is_active
                      }
                      onToggle={() => handleStatusToggle(mentor.id)}
                    />
                  </div>
                </td>

                <td className="px-4 py-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1.5">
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
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
