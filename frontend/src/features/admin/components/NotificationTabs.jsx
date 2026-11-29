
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
  ];

  return (
    <div className="w-full min-w-0">
      <div
        className={`flex flex-row flex-nowrap w-full gap-1 sm:gap-3 border-b pb-3 ${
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
              className={`flex-1 min-w-0 flex items-center justify-center
                gap-1 sm:gap-2 px-1 sm:px-4 py-2.5 rounded-lg
                sm:rounded-xl text-[10px] sm:text-xs font-semibold
                whitespace-nowrap ${
                  isActive
                    ? "bg-orange-500 text-white shadow-sm"
                    : darkMode
                    ? "bg-[#1E1E1E] text-gray-300 border border-[#383838]"
                    : "bg-gray-100 text-gray-700 border border-transparent"
                }`}
            >
              <span className="truncate">{tab.name}</span>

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
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default NotificationTabs;
