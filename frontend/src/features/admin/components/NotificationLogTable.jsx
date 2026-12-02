import React from "react";
import { formatNotificationDateParts } from "../utils/notificationDate";
import { ChevronUp, ChevronDown } from "lucide-react";
import AdminTableEmptyState from "./AdminTableEmptyState";

export default function NotificationLogTable({
  notifications = [],
  onViewNotification,
  onSelect,
  loading = false,
  currentPage,
  totalPages,
  nextPage,
  previousPage,
  sortField,
  sortOrder,
  handleSort,
  onSort,
  darkMode = false,
}) {
  const triggerSort = onSort || handleSort || (() => { });
  const triggerView = onSelect || onViewNotification || (() => { });

  const renderSortIcon = (field) => {
    if (sortField !== field) return null;
    return sortOrder === "asc" ? (
      <ChevronUp size={14} className="text-orange-500" />
    ) : (
      <ChevronDown size={14} className="text-orange-500" />
    );
  };

  return (
    <div
      className={`rounded-2xl border shadow-sm overflow-hidden w-full ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
        }`}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr
              className={`border-b ${darkMode
                  ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                  : "bg-gray-50 border-gray-200 text-gray-500"
                }`}
            >
              <th
                onClick={() => triggerSort("sentAt")}
                className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider cursor-pointer select-none"
              >
                <div className="flex items-center gap-1.5">
                  <span>Date & Time</span>
                  {renderSortIcon("sentAt")}
                </div>
              </th>

              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Recipient Group
              </th>

              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Channels
              </th>

              <th
                onClick={() => triggerSort("subject")}
                className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider cursor-pointer select-none"
              >
                <div className="flex items-center gap-1.5">
                  <span>Subject</span>
                  {renderSortIcon("subject")}
                </div>
              </th>

              <th
                onClick={() => triggerSort("recipientCount")}
                className="px-4 py-3.5 text-center text-xs font-semibold uppercase tracking-wider cursor-pointer select-none"
              >
                <div className="flex justify-center items-center gap-1.5">
                  <span>Recipients</span>
                  {renderSortIcon("recipientCount")}
                </div>
              </th>

              <th
                onClick={() => triggerSort("status")}
                className="px-4 py-3.5 text-center text-xs font-semibold uppercase tracking-wider cursor-pointer select-none"
              >
                <div className="flex justify-center items-center gap-1.5">
                  <span>Status</span>
                  {renderSortIcon("status")}
                </div>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-12 px-4 text-center">
                  <div className="flex justify-center items-center gap-3">
                    <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                    <span className={`text-sm font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                      Loading notifications...
                    </span>
                  </div>
                </td>
              </tr>
            ) : notifications.length === 0 ? (
              <AdminTableEmptyState
                colSpan={6}
                title="No notifications found"
                description="Broadcast records and scheduled alerts will appear here."
                darkMode={darkMode}
              />
            ) : (
              notifications.map((notification) => (
                <tr
                  key={notification.id}
                  onClick={() => triggerView(notification)}
                  className={`transition-colors duration-150 cursor-pointer ${darkMode ? "hover:bg-[#2A2A2A]/60" : "hover:bg-gray-50"
                    }`}
                >
                  <td className={`px-4 py-3.5 text-xs font-medium ${darkMode ? "text-gray-400" : "text-gray-600"}`}>
                    {(() => {
                      const { date, time } = formatNotificationDateParts(notification.sentAt);
                      return (
                        <div className="leading-tight">
                          <div className="whitespace-nowrap">{date}</div>
                          {time && (
                            <div className="text-[11px] text-gray-400 whitespace-nowrap mt-0.5">
                              {time}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </td>

                  <td className={`px-4 py-3.5 text-xs font-semibold ${darkMode ? "text-gray-200" : "text-gray-800"}`}>
                    {notification.recipientGroup || "-"}
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      {(notification.channels || []).map((channel) => (
                        <span
                          key={channel}
                          className="px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[11px] font-semibold"
                        >
                          {channel}
                        </span>
                      ))}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 text-sm font-semibold max-w-xs truncate">
                    <span className={darkMode ? "text-white" : "text-gray-900"}>
                      {notification.subject || "-"}
                    </span>
                  </td>

                  <td className={`px-4 py-3.5 text-center text-xs font-bold ${darkMode ? "text-gray-200" : "text-gray-800"}`}>
                    {notification.recipientCount ?? 0}
                  </td>

                  <td className="px-4 py-3.5 text-center whitespace-nowrap">
                    <StatusBadge status={notification.status} darkMode={darkMode} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && previousPage && nextPage && (
        <div
          className={`flex flex-col md:flex-row items-center justify-between px-6 py-3 border-t text-xs ${darkMode ? "bg-[#1c1c1c] border-[#383838]" : "bg-gray-50 border-gray-200"
            }`}
        >
          <p className={darkMode ? "text-gray-400" : "text-gray-600"}>
            Page <span className="font-semibold text-orange-500">{currentPage}</span> of{" "}
            <span className="font-semibold">{totalPages}</span>
          </p>

          <div className="flex items-center gap-2 mt-2 md:mt-0">
            <button
              onClick={previousPage}
              disabled={currentPage === 1}
              className={`px-3 py-1.5 rounded-lg border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${darkMode ? "border-[#383838] text-gray-300 hover:bg-[#2A2A2A]" : "border-gray-200 text-gray-700 hover:bg-white"
                }`}
            >
              Previous
            </button>

            <button
              onClick={nextPage}
              disabled={currentPage === totalPages}
              className={`px-3 py-1.5 rounded-lg border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${darkMode ? "border-[#383838] text-gray-300 hover:bg-[#2A2A2A]" : "border-gray-200 text-gray-700 hover:bg-white"
                }`}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status, darkMode = false }) {
  const norm = (status || "").toLowerCase();
  if (norm === "sent") {
    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
        Sent
      </span>
    );
  }
  if (norm === "scheduled") {
    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 border border-amber-500/20 text-amber-400">
        Scheduled
      </span>
    );
  }
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${darkMode ? "bg-gray-800 border-gray-700 text-gray-300" : "bg-gray-100 border-gray-200 text-gray-600"
      }`}>
      {status || "Draft"}
    </span>
  );
}
