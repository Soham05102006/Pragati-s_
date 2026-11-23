import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import NotificationTabs from "../components/NotificationTabs";
import NotificationLogTable from "../components/NotificationLogTable";
import NotificationDetailDrawer from "../components/NotificationDetailDrawer";
import NotificationCompose from "../components/NotificationCompose";
import useNotifications from "../hooks/useNotifications";
import { Plus, Search } from "lucide-react";

export default function NotificationCenter() {
  const { darkMode } = useOutletContext();
  const [isComposeOpen, setIsComposeOpen] = useState(false);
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
    currentPage,
    totalPages,
    nextPage,
    previousPage,
    sortField,
    sortOrder,
    handleSort,
  } = useNotifications();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
            darkMode ? "text-white" : "text-[#2D3436]"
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
        className={`p-4 rounded-2xl border shadow-sm flex flex-col md:flex-row justify-between items-center gap-4 ${
          darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100"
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
            className={`w-full text-xs pl-10 pr-4 py-2 rounded-xl border outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder:text-gray-500 focus:border-orange-500"
                : "bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-orange-500"
            }`}
          />
        </div>
      </div>

      {/* Notification Table */}
      <div className="space-y-4">
        {loading ? (
          <div className={`rounded-2xl border p-6 space-y-4 animate-pulse ${
            darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100"
          }`}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-gray-200 dark:bg-[#333333] rounded-xl"></div>
            ))}
          </div>
        ) : (
          <NotificationLogTable
            notifications={notifications}
            onSelect={openNotification}
            sortField={sortField}
            sortOrder={sortOrder}
            onSort={handleSort}
            darkMode={darkMode}
          />
        )}

        {totalPages > 1 && (
          <div className="flex justify-center items-center gap-3 pt-4">
            <button
              onClick={previousPage}
              disabled={currentPage === 1}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition ${
                currentPage === 1 ? "opacity-40 cursor-not-allowed" : "hover:bg-orange-500 hover:text-white cursor-pointer"
              } ${darkMode ? "border-[#383838] text-gray-300" : "border-gray-200 text-gray-700"}`}
            >
              Previous
            </button>
            <span className="text-xs font-medium text-gray-400">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={nextPage}
              disabled={currentPage === totalPages}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition ${
                currentPage === totalPages ? "opacity-40 cursor-not-allowed" : "hover:bg-orange-500 hover:text-white cursor-pointer"
              } ${darkMode ? "border-[#383838] text-gray-300" : "border-gray-200 text-gray-700"}`}
            >
              Next
            </button>
          </div>
        )}
      </div>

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
