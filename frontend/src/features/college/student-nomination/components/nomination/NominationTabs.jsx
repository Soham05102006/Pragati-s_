import { useOutletContext } from "react-router-dom";

const NominationTabs = ({
  activeTab = "eligible",
  setActiveTab,
  eligibleCount = 0,
  nominatedCount = 0,
}) => {
  // Safe destructuring in case component is used outside an Outlet context
  const { darkMode = false } = useOutletContext() || {};

  const tabs = [
    {
      id: "eligible",
      label: "Eligible Students",
      count: Number(eligibleCount) || 0,
    },
    {
      id: "nominated",
      label: "Nominated Students",
      count: Number(nominatedCount) || 0,
    },
  ];

  return (
    <div
      role="tablist"
      className={`mb-6 flex items-center rounded-2xl border p-1 ${
        darkMode
          ? "border-[#1F2A3D] bg-[#0D1119]"
          : "border-slate-200 bg-white"
      }`}
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={active}
            onClick={() => setActiveTab && setActiveTab(tab.id)}
            className={`flex flex-1 items-center justify-center gap-3 rounded-xl px-5 py-3 text-sm font-semibold transition-all duration-300 ${
              active
                ? darkMode
                  ? "bg-[#1558C9] text-white shadow-lg"
                  : "bg-[#1558C9] text-white shadow-lg"
                : darkMode
                  ? "text-gray-300 hover:bg-[#1F2A3D]"
                  : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>{tab.label}</span>

            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold transition-colors ${
                active
                  ? "bg-white/20 text-white"
                  : darkMode
                    ? "bg-[#1F2A3D] text-gray-300"
                    : "bg-slate-200 text-slate-700"
              }`}
            >
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default NominationTabs;