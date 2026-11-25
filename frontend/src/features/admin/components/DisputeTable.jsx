import { useNavigate, useOutletContext } from "react-router-dom";
import DisputeStatusBadge from "./DisputeStatusBadge";
import DisputePriorityBadge from "./DisputePriorityBadge";
import DisputeTypeBadge from "./DisputeTypeBadge";
import AdminTableEmptyState from "./AdminTableEmptyState";

const SkeletonRow = ({ isDark }) => (
  <tr className="animate-pulse">
    {Array.from({ length: 8 }).map((_, index) => (
      <td key={index} className="px-4 py-3.5">
        <div className={`h-5 w-full rounded ${isDark ? "bg-[#333333]" : "bg-gray-200"}`} />
      </td>
    ))}
  </tr>
);

const DisputeTable = ({
  disputes = [],
  loading,
  error,
  darkMode,
}) => {
  const navigate = useNavigate();
  const outletCtx = useOutletContext() || {};
  const isDark = darkMode ?? outletCtx.darkMode ?? false;

  if (error) {
    return (
      <div className={`rounded-xl border p-4 text-sm ${isDark ? "bg-red-500/10 border-red-500/20 text-red-400" : "bg-red-50 border-red-200 text-red-600"}`}>
        {error}
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border shadow-sm w-full overflow-hidden ${isDark ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"}`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-225 text-left">
          <thead>
            <tr
              className={`border-b ${
                isDark
                  ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                  : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
            >
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">ID</th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Filed By</th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Against</th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Type</th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Status</th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Priority</th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Filed Date</th>
              <th className="px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wider">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {loading &&
              Array.from({ length: 5 }).map((_, index) => (
                <SkeletonRow key={index} isDark={isDark} />
              ))}

            {!loading && (!disputes || disputes.length === 0) && (
              <AdminTableEmptyState
                colSpan={8}
                title="No disputes found"
                description="Try changing your search keywords or filter criteria."
                darkMode={isDark}
              />
            )}

            {!loading &&
              disputes.map((dispute) => (
                <tr
                  key={dispute.id}
                  onClick={() => navigate(`/admin/disputes/${dispute.id}`)}
                  className={`transition-colors duration-150 cursor-pointer ${
                    isDark ? "hover:bg-[#2A2A2A]/60" : "hover:bg-gray-50"
                  }`}
                >
                  <td className={`px-4 py-3.5 font-mono text-sm font-semibold ${isDark ? "text-gray-300" : "text-gray-700"}`}>
                    #{dispute.id}
                  </td>

                  <td className={`px-4 py-3.5 text-sm font-medium ${isDark ? "text-gray-200" : "text-gray-900"}`}>
                    {dispute.filedBy?.name || dispute.filed_by_name || "-"}
                  </td>

                  <td className={`px-4 py-3.5 text-sm ${isDark ? "text-gray-300" : "text-gray-700"}`}>
                    {dispute.against?.name || dispute.against_name || "-"}
                  </td>

                  <td className="px-4 py-3.5">
                    <DisputeTypeBadge type={dispute.type} />
                  </td>

                  <td className="px-4 py-3.5">
                    <DisputeStatusBadge status={dispute.status} />
                  </td>

                  <td className="px-4 py-3.5">
                    <DisputePriorityBadge priority={dispute.priority} />
                  </td>

                  <td className={`px-4 py-3.5 text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                    {dispute.createdAt
                      ? new Date(dispute.createdAt).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "-"}
                  </td>

                  <td
                    className="px-4 py-3.5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => navigate(`/admin/disputes/${dispute.id}`)}
                        className="px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition text-xs font-semibold cursor-pointer shadow-xs active:scale-95"
                      >
                        Inspect
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DisputeTable;
