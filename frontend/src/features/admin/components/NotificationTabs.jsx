
import React from "react";

function NotificationTabs({
  activeTab,
  setActiveTab,
  counts = {},
  darkMode = false,
}) {
  const tabs = [
    { name: "Inbox", count: counts?.inbox ?? 0 },
    { name: "Sent", count: counts?.sent ?? 0 },
    { name: "Templates", count: counts?.templates ?? 0 },
    { name: "Scheduled", count: counts?.scheduled ?? 0 },
    { name: "Email Logs", count: counts?.emailLogs ?? null },
  ];

  return (
    <div className="w-full min-w-0">
      <div
        className={`flex flex-wrap gap-2 sm:gap-3 border-b pb-3 ${
          darkMode ? "border-[#383838]" : "border-gray-200"
        }`}
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.name;

          return (
            <button
              key={tab.name}
              type="button"
              onClick={() => setActiveTab(tab.name)}
              className={`inline-flex items-center justify-center
                gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg
                sm:rounded-xl text-xs sm:text-sm font-semibold
                whitespace-nowrap ${
                  isActive
                    ? "bg-orange-500 text-white shadow-sm"
                    : darkMode
                    ? "bg-[#1E1E1E] text-gray-300 border border-[#383838]"
                    : "bg-gray-100 text-gray-700 border border-transparent"
                }`}
            >
              <span>{tab.name}</span>

              {tab.count !== null && tab.count !== undefined && (
                <span
                className={`shrink-0 px-1.5 py-0.5 rounded-full text-[10px] ${
                  isActive
                    ? "bg-white text-orange-600"
                    : darkMode
                    ? "bg-[#282828] text-gray-300"
                    : "bg-white text-gray-700"
                }`}
              >
                {tab.count}
              </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default NotificationTabs;
