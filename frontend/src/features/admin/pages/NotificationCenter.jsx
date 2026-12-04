import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import NotificationTabs from "../components/NotificationTabs";
import NotificationLogTable from "../components/NotificationLogTable";
import NotificationDetailDrawer from "../components/NotificationDetailDrawer";
import NotificationCompose from "../components/NotificationCompose";
import useNotifications from "../hooks/useNotifications";
import { Plus, Search } from "lucide-react";
import { getPreferredItemsPerPage } from "../hooks/useItemsPerPagePreference";
import { getAdminEmailLogs } from "../services/adminService";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

export default function NotificationCenter() {
  const { darkMode } = useOutletContext();
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [itemsPerPage, setItemsPerPage] = useState(() => getPreferredItemsPerPage());
  const [localPage, setLocalPage] = useState(1);
  const [emailLogsState, setEmailLogsState] = useState({
    loading: false,
    error: "",
    logs: [],
    summary: null,
    config: null,
  });

  const {
    notifications,
    counts,
    refresh,
    loading,
    error,
    search,
    setSearch,
    activeTab,
    setActiveTab,
    selectedNotification,
    isDrawerOpen,
    openNotification,
    closeNotification,
    currentPage: hookCurrentPage,
    setCurrentPage: hookSetCurrentPage,
    totalPages: hookTotalPages,
    nextPage: hookNextPage,
    previousPage: hookPreviousPage,
    sortField,
    sortOrder,
    handleSort,
  } = useNotifications();

  const setActivePage = (updater) => {
    setLocalPage((prev) => {
      const nextVal = typeof updater === "function" ? updater(prev) : updater;
      if (typeof hookSetCurrentPage === "function") {
        hookSetCurrentPage(nextVal);
      }
      return nextVal;
    });
  };

  useEffect(() => {
    setLocalPage(1);
    if (typeof hookSetCurrentPage === "function") {
      hookSetCurrentPage(1);
    }
  }, [search, activeTab, sortField, sortOrder, itemsPerPage]);

  useEffect(() => {
    if (typeof hookCurrentPage === "number" && hookCurrentPage > 0) {
      setLocalPage(hookCurrentPage);
    }
  }, [hookCurrentPage]);

  const notificationList = Array.isArray(notifications) ? notifications : [];
  const activeTabKey = activeTab ? activeTab.toLowerCase() : "";
  const activeTabCount =
    counts && typeof counts === "object" && activeTabKey && typeof counts[activeTabKey] === "number"
      ? counts[activeTabKey]
      : null;

  const totalItems =
    notificationList.length > itemsPerPage
      ? notificationList.length
      : activeTabCount && activeTabCount > notificationList.length
        ? activeTabCount
        : notificationList.length;

  const computedTotalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const totalPages =
    notificationList.length > itemsPerPage
      ? computedTotalPages
      : Math.min(computedTotalPages, Math.max(1, hookTotalPages || computedTotalPages));

  useEffect(() => {
    if (activeTab !== "Email Logs") return;
    let active = true;
    setEmailLogsState((prev) => ({ ...prev, loading: true, error: "" }));
    getAdminEmailLogs({ search: search.trim() || undefined, limit: 25 })
      .then((res) => {
        if (!active) return;
        setEmailLogsState({
          loading: false,
          error: "",
          logs: res?.logs || [],
          summary: res?.summary || null,
          config: res?.config || null,
        });
      })
      .catch((err) => {
        if (!active) return;
        setEmailLogsState((prev) => ({
          ...prev,
          loading: false,
          error: err?.response?.data?.error || err?.message || "Failed to load email logs.",
        }));
      });
    return () => {
      active = false;
    };
  }, [activeTab, search]);

  useEffect(() => {
    if (localPage > totalPages) {
      setActivePage(totalPages);
    }
  }, [localPage, totalPages]);

  const startIndex = (localPage - 1) * itemsPerPage;
  const paginatedNotifications =
    notificationList.length > itemsPerPage
      ? notificationList.slice(startIndex, startIndex + itemsPerPage)
      : notificationList;

  const showingFrom = totalItems === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + paginatedNotifications.length, totalItems);

  const handlePrevPage = () => {
    if (localPage <= 1) return;
    setActivePage((prev) => Math.max(1, prev - 1));
    if (notificationList.length <= itemsPerPage && typeof hookPreviousPage === "function") {
      hookPreviousPage();
    }
  };

  const handleNextPage = () => {
    if (localPage >= totalPages) return;
    setActivePage((prev) => Math.min(totalPages, prev + 1));
    if (notificationList.length <= itemsPerPage && typeof hookNextPage === "function") {
      hookNextPage();
    }
  };

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const pages = new Set([1, totalPages, localPage - 1, localPage, localPage + 1]);
    const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
    const result = [];
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
        result.push("...");
      }
      result.push(sorted[i]);
    }
    return result;
  };

  return (
    <div className="space-y-6 pb-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${darkMode ? "text-white" : "text-[#2D3436]"
            }`}>
            Notification Center
          </h1>
          <p className="mt-1 text-xs text-gray-400">
            Broadcast messages, schedule alerts, and monitor delivery across email and in-app channels.
          </p>
        </div>

        <button
          onClick={() => setIsComposeOpen(true)}
          className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs px-4 py-2.5 rounded-xl shadow-sm hover:shadow transition active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Compose Broadcast
        </button>
      </div>

      {/* Tabs & Search */}
      <div
        className={`p-4 rounded-2xl border shadow-sm flex flex-col md:flex-row justify-between items-center gap-4 ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
          }`}
      >
        <NotificationTabs
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          counts={counts}
          darkMode={darkMode}
        />

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-orange-500" />
          <input
            type="text"
            placeholder="Search subjects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full text-xs pl-10 pr-4 py-2 rounded-xl border outline-none transition ${darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder:text-gray-500 focus:border-orange-500"
                : "bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-orange-500"
              }`}
          />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border bg-rose-500/10 border-rose-500/20 text-rose-400 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Notification Table */}
      {activeTab === "Email Logs" ? (
        <div className={`rounded-2xl border p-4 sm:p-6 space-y-4 ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"}`}>
          {emailLogsState.config && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-300 border-b border-gray-200 dark:border-[#383838] pb-3">
              <span>Sender: <strong>{emailLogsState.config.from}</strong> {emailLogsState.config.isTestingSender ? "(Resend testing sender — delivers only to your Resend account email)" : ""}</span>
              {emailLogsState.summary && (
                <span>
                  Accepted: <strong>{emailLogsState.summary.accepted}</strong> · Delivered: <strong>{emailLogsState.summary.delivered}</strong> · Failed: <strong>{emailLogsState.summary.failed}</strong> · Skipped: <strong>{emailLogsState.summary.skipped}</strong>
                </span>
              )}
            </div>
          )}
          {emailLogsState.error && (
            <div className="p-3 rounded-xl border bg-rose-500/10 border-rose-500/20 text-rose-400 text-xs">{emailLogsState.error}</div>
          )}
          {emailLogsState.loading ? (
            <div className="py-8 text-center text-xs text-gray-400">Loading email delivery logs...</div>
          ) : emailLogsState.logs.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400">No email logs recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-[#383838] text-gray-500 uppercase">
                    <th className="py-2 pr-3">Recipient</th>
                    <th className="py-2 pr-3">Subject</th>
                    <th className="py-2 pr-3">Module</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Resend ID</th>
                    <th className="py-2">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {emailLogsState.logs.map((log) => (
                    <tr key={log.id} className="border-b border-gray-100 dark:border-[#333333]">
                      <td className="py-2.5 pr-3 font-medium">{log.recipientEmail}</td>
                      <td className="py-2.5 pr-3">{log.subject}</td>
                      <td className="py-2.5 pr-3 capitalize">{log.module}</td>
                      <td className="py-2.5 pr-3">
                        <span className={`px-2 py-0.5 rounded-full font-semibold ${
                          log.status === "delivered" ? "bg-emerald-500/15 text-emerald-500"
                          : log.status === "accepted" || log.status === "sent" ? "bg-blue-500/15 text-blue-500"
                          : log.status === "skipped" ? "bg-amber-500/15 text-amber-500"
                          : "bg-rose-500/15 text-rose-500"
                        }`}>
                          {log.status}
                        </span>
                        {log.errorMessage && <div className="text-[11px] text-rose-400 mt-1 max-w-xs truncate" title={log.errorMessage}>{log.errorMessage}</div>}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px]">{log.resendEmailId || "—"}</td>
                      <td className="py-2.5 text-gray-400">{log.createdAt ? new Date(log.createdAt).toLocaleString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
      <div className="space-y-4">
        {loading ? (
          <div className={`rounded-2xl border p-6 space-y-4 animate-pulse ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
            }`}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-gray-200 dark:bg-[#333333] rounded-xl"></div>
            ))}
          </div>
        ) : (
          <NotificationLogTable
            notifications={paginatedNotifications}
            onSelect={openNotification}
            sortField={sortField}
            sortOrder={sortOrder}
            onSort={handleSort}
            darkMode={darkMode}
          />
        )}

        {/* Pagination Controls: Show [5 v] per page • Showing X-Y of Z  |  < Prev 1 2 Next > */}
        {totalItems > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap text-gray-400">
              <span>Show</span>
              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                aria-label="Records per page"
                className={`px-2.5 py-1 rounded-lg border font-semibold outline-none cursor-pointer transition ${darkMode
                    ? "bg-[#242424] border-[#383838] text-white focus:border-orange-500"
                    : "bg-white border-gray-200 text-gray-800 focus:border-orange-500"
                  }`}
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option
                    key={size}
                    value={size}
                    className={darkMode ? "bg-[#242424] text-white" : "bg-white text-gray-900"}
                  >
                    {size}
                  </option>
                ))}
              </select>
              <span>per page</span>
              <span>•</span>
              <span className={darkMode ? "text-gray-300" : "text-gray-600"}>
                Showing {showingFrom}–{showingTo} of {totalItems}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={handlePrevPage}
                disabled={localPage === 1}
                className={`px-2.5 py-1.5 rounded-lg font-medium transition ${localPage === 1
                    ? "opacity-40 cursor-not-allowed text-gray-500"
                    : darkMode
                      ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
                  }`}
              >
                &lt; Prev
              </button>

              {getPageNumbers().map((pageNum, idx) =>
                pageNum === "..." ? (
                  <span key={`dots-${idx}`} className="px-2 py-1 text-gray-500">
                    ...
                  </span>
                ) : (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setActivePage(pageNum)}
                    className={`min-w-[28px] h-7 px-2 rounded-lg font-semibold transition ${localPage === pageNum
                        ? "bg-orange-500 text-white shadow-sm"
                        : darkMode
                          ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                          : "text-gray-700 hover:bg-gray-100 cursor-pointer"
                      }`}
                  >
                    {pageNum}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={handleNextPage}
                disabled={localPage === totalPages}
                className={`px-2.5 py-1.5 rounded-lg font-medium transition ${localPage === totalPages
                    ? "opacity-40 cursor-not-allowed text-gray-500"
                    : darkMode
                      ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
                  }`}
              >
                Next &gt;
              </button>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Drawers & Modals */}
      {isDrawerOpen && selectedNotification && (
        <NotificationDetailDrawer
          notification={selectedNotification}
          isOpen={isDrawerOpen}
          onClose={closeNotification}
          darkMode={darkMode}
        />
      )}

      {isComposeOpen && (
        <NotificationCompose
          isOpen={isComposeOpen}
          onClose={() => {
            setIsComposeOpen(false);
            refresh();
          }}
          darkMode={darkMode}
        />
      )}
    </div>
  );
}