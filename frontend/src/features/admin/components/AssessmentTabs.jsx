const AssessmentTabs = ({
  activeTab,
  setActiveTab,
  darkMode = false,
}) => {
  const tabs = [
    { label: "MCQ Tests", key: "mcq" },
    { label: "Coding Tests", key: "coding" },
    { label: "Archives", key: "archived" },
  ];

  return (
    <div className="flex flex-wrap gap-2.5">
      {tabs.map((tab) => {
        const isActive =
          activeTab === tab.key ||
          activeTab === tab.label ||
          (tab.key === "archived" && (activeTab === "Archives" || activeTab === "archives")) ||
          (tab.key === "mcq" && (activeTab === "MCQ Tests" || activeTab === "mcq")) ||
          (tab.key === "coding" && (activeTab === "Coding Tests" || activeTab === "coding"));

        return (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition whitespace-nowrap cursor-pointer ${
              isActive
                ? "bg-orange-500 text-white shadow-sm shadow-orange-500/25"
                : darkMode
                ? "bg-[#242424] border border-[#383838] text-gray-300 hover:text-white hover:bg-[#2A2A2A]"
                : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};

export default AssessmentTabs;
