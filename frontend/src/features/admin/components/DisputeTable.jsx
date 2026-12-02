
import { useNavigate, useOutletContext } from "react-router-dom";
import { Inbox } from "lucide-react";
import DisputeStatusBadge from "./DisputeStatusBadge";
import DisputePriorityBadge from "./DisputePriorityBadge";
import DisputeTypeBadge from "./DisputeTypeBadge";
import { getAdminTimezone } from "../utils/adminDateTime";

const SkeletonRow = ({ isDark }) => (
  <tr className="animate-pulse">
    {Array.from({ length: 8 }).map((_, index) => (
      <td key={index} className="px-3 py-3.5">
        <div
          className={`h-5 w-full rounded ${
            isDark ? "bg-[#333333]" : "bg-gray-200"
          }`}
        />
      </td>
    ))}
  </tr>
);

const SkeletonCards = ({ isDark }) => (
  <div className="grid grid-cols-1 gap-3 md:hidden">
    {Array.from({ length: 3 }).map((_, index) => (
      <div
        key={index}
        className={`rounded-2xl border p-4 space-y-3 animate-pulse ${
          isDark
            ? "bg-[#242424] border-[#383838]"
            : "bg-white border-gray-200"
        }`}
      >
        <div
          className={`h-4 w-2/3 rounded ${
            isDark ? "bg-[#333333]" : "bg-gray-200"
          }`}
        />
        <div
          className={`h-3 w-1/2 rounded ${
            isDark ? "bg-[#333333]" : "bg-gray-200"
          }`}
        />
        <div
          className={`h-8 w-full rounded ${
            isDark ? "bg-[#333333]" : "bg-gray-200"
          }`}
        />
      </div>
    ))}
  </div>
);

const formatDate = (createdAt) => {
  if (!createdAt) return "-";

  return new Date(createdAt).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: getAdminTimezone(),
  });
};

const DisputeTable = ({
  disputes = [],
  loading,
  error,
  darkMode,
}) => {
  const navigate = useNavigate();
  const outletCtx = useOutletContext() || {};
  const isDark = darkMode ?? outletCtx.darkMode ?? false;
  const list = Array.isArray(disputes) ? disputes : [];

  if (error) {
    return (
      <div
        className={`rounded-xl border p-4 text-sm ${
          isDark
            ? "bg-red-500/10 border-red-500/20 text-red-400"
            : "bg-red-50 border-red-200 text-red-600"
        }`}
      >
        {error}
      </div>
    );
  }

  // Responsive empty state
  if (!loading && list.length === 0) {
    return (
      <div
        className={`w-full min-h-[260px] flex items-center justify-center rounded-2xl border shadow-sm ${
          isDark
            ? "bg-[#242424] border-[#383838]"
            : "bg-white border-gray-200"
        }`}
      >
        <div className="w-full flex flex-col items-center justify-center text-center px-4 py-10">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 border ${
              isDark
                ? "bg-[#2A2A2A] border-[#383838] text-gray-400"
                : "bg-gray-50 border-gray-200 text-gray-400"
            }`}
          >
            <Inbox className="w-6 h-6 stroke-[1.5]" />
          </div>

          <h3
            className={`text-sm font-semibold mb-1 ${
              isDark ? "text-gray-200" : "text-gray-900"
            }`}
          >
            No disputes found
          </h3>

          <p
            className={`text-xs max-w-sm mx-auto ${
              isDark ? "text-gray-400" : "text-gray-500"
            }`}
          >
            Try changing your search keywords or filter criteria.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Mobile Card View */}
      {loading ? (
        <SkeletonCards isDark={isDark} />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:hidden">
          {list.map((dispute) => {
            const filedBy =
              dispute.filedBy?.name || dispute.filed_by_name || "-";

            const against =
              dispute.against?.name || dispute.against_name || "-";

            return (
              <div
                key={dispute.id}
                onClick={() =>
                  navigate(`/admin/disputes/${dispute.id}`)
                }
                className={`rounded-2xl border p-4 space-y-3 shadow-sm cursor-pointer transition-colors ${
                  isDark
                    ? "bg-[#242424] border-[#383838] hover:bg-[#2A2A2A]"
                    : "bg-white border-gray-200 hover:bg-gray-50"
                }`}
              >
                {/* Top: ID + Status */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span
                      className={`font-mono text-xs font-semibold ${
                        isDark ? "text-gray-400" : "text-gray-500"
                      }`}
                    >
                      #{dispute.id}
                    </span>

                    <h4
                      className={`text-sm font-semibold truncate ${
                        isDark ? "text-gray-100" : "text-gray-900"
                      }`}
                    >
                      {filedBy} → {against}
                    </h4>
                  </div>

                  <div
                    className="shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <DisputeStatusBadge status={dispute.status} />
                  </div>
                </div>

                {/* Middle: Type + Priority + Date */}
                <div
                  className={`flex items-end justify-between gap-2 pt-2 border-t text-xs ${
                    isDark ? "border-[#333333]" : "border-gray-100"
                  }`}
                >
                  <div
                    className="space-y-1 min-w-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="text-gray-400 block text-[11px]">
                      Type & Priority
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <DisputeTypeBadge type={dispute.type} />
                      <DisputePriorityBadge
                        priority={dispute.priority}
                      />
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-gray-400 block text-[11px]">
                      Filed Date
                    </span>

                    <span
                      className={
                        isDark ? "text-gray-300" : "text-gray-600"
                      }
                    >
                      {formatDate(dispute.createdAt)}
                    </span>
                  </div>
                </div>

                {/* Bottom: Inspect Button */}
                <div
                  className={`pt-3 border-t flex justify-end ${
                    isDark ? "border-[#333333]" : "border-gray-100"
                  }`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/admin/disputes/${dispute.id}`)
                    }
                    className="w-full sm:w-auto flex items-center justify-center px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition text-xs font-semibold cursor-pointer shadow-xs active:scale-95"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Desktop / PC Table View */}
      <div
        className={`hidden md:block rounded-2xl border shadow-sm w-full overflow-x-auto ${
          isDark
            ? "bg-[#242424] border-[#383838]"
            : "bg-white border-gray-200"
        }`}
      >
        <table className="w-full text-left">
          <thead>
            <tr
              className={`border-b ${
                isDark
                  ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                  : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
            >
              <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider">
                ID
              </th>
              <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider">
                Filed By
              </th>
              <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider">
                Against
              </th>
              <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider">
                Type
              </th>
              <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider">
                Status
              </th>
              <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider">
                Priority
              </th>
              <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wider">
                Filed Date
              </th>
              <th className="px-3 py-3 text-right text-xs font-semibold uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {loading &&
              Array.from({ length: 5 }).map((_, index) => (
                <SkeletonRow key={index} isDark={isDark} />
              ))}

            {!loading &&
              list.map((dispute) => (
                <tr
                  key={dispute.id}
                  onClick={() =>
                    navigate(`/admin/disputes/${dispute.id}`)
                  }
                  className={`transition-colors duration-150 cursor-pointer ${
                    isDark
                      ? "hover:bg-[#2A2A2A]/60"
                      : "hover:bg-gray-50"
                  }`}
                >
                  <td
                    className={`px-3 py-3.5 font-mono text-xs font-semibold whitespace-nowrap ${
                      isDark ? "text-gray-300" : "text-gray-700"
                    }`}
                  >
                    #{dispute.id}
                  </td>

                  <td
                    className={`px-3 py-3.5 text-xs font-medium max-w-[140px] truncate ${
                      isDark ? "text-gray-200" : "text-gray-900"
                    }`}
                  >
                    {dispute.filedBy?.name ||
                      dispute.filed_by_name ||
                      "-"}
                  </td>

                  <td
                    className={`px-3 py-3.5 text-xs max-w-[140px] truncate ${
                      isDark ? "text-gray-300" : "text-gray-700"
                    }`}
                  >
                    {dispute.against?.name ||
                      dispute.against_name ||
                      "-"}
                  </td>

                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <DisputeTypeBadge type={dispute.type} />
                  </td>

                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <DisputeStatusBadge status={dispute.status} />
                  </td>

                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <DisputePriorityBadge
                      priority={dispute.priority}
                    />
                  </td>

                  <td
                    className={`px-3 py-3.5 text-xs whitespace-nowrap ${
                      isDark ? "text-gray-400" : "text-gray-500"
                    }`}
                  >
                    {formatDate(dispute.createdAt)}
                  </td>

                  <td
                    className="px-3 py-3.5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/admin/disputes/${dispute.id}`)
                      }
                      className="px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition text-xs font-semibold cursor-pointer shadow-xs active:scale-95"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default DisputeTable;
