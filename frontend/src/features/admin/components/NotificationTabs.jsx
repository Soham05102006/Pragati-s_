import React from "react";

function NotificationTabs({ activeTab, setActiveTab, counts = {}, darkMode = false }) {
  const tabs = [
    {
      name: "Inbox",
      count: counts?.inbox ?? 0,
    },
    {
      name: "Sent",
      count: counts?.sent ?? 0,
    },
    {
      name: "Templates",
      count: counts?.templates ?? 0,
    },
    {
      name: "Scheduled",
      count: counts?.scheduled ?? 0,
    },
  ];

  return (
    <div className="overflow-x-auto">
      <div className={`flex gap-3 min-w-max border-b pb-4 ${darkMode ? "border-[#383838]" : "border-gray-200"}`}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.name;
          return (
            <button
              key={tab.name}
              onClick={() => setActiveTab(tab.name)}
              className={`
                flex
                items-center
                gap-2
                px-5
                py-2.5
                rounded-xl
                text-xs
                font-semibold
                transition-all
                duration-200
                cursor-pointer
                ${
                  isActive
                    ? "bg-orange-500 text-white shadow-sm shadow-orange-500/30"
                    : darkMode
                    ? "bg-[#1E1E1E] text-gray-300 hover:bg-[#2A2A2A] hover:text-white border border-[#383838]"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200 border border-transparent"
                }
              `}
            >
              <span>{tab.name}</span>

              <span
                className={`
                  px-2
                  py-0.5
                  rounded-full
                  text-[11px]
                  font-bold
                  ${
                    isActive
                      ? "bg-white text-orange-600"
                      : darkMode
                      ? "bg-[#282828] text-gray-300"
                      : "bg-white text-gray-700 shadow-xs"
                  }
                `}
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
