import { useState, useRef, useEffect } from "react";
import { SlidersHorizontal, Check } from "lucide-react";

const tabs = [
  "All",
  "Active",
  "Published",
  "Draft",
  "Completed",
  "At Risk",
  "Recently Updated",
];

const sortOptions = [
  "Priority",
  "Progress (High to Low)",
  "Progress (Low to High)",
  "Deadline",
  "Title (A-Z)",
];

export default function FilterBar({
  activeTab = "All",
  onTabChange = () => {},
  sortOption = "Priority",
  onSortChange = () => {},
  counts = {},
}) {
  const [isSortOpen, setIsSortOpen] = useState(false);
  const sortRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (sortRef.current && !sortRef.current.contains(event.target)) {
        setIsSortOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 relative">
      {/* Filter Tabs */}
      <div className="flex gap-4 sm:gap-8 border-b overflow-x-auto pb-px">
        {tabs.map((tab) => {
          const isActive = activeTab === tab;
          const count = counts[tab];

          return (
            <button
              key={tab}
              onClick={() => onTabChange(tab)}
              className={`
                pb-3
                text-sm
                font-medium
                transition
                whitespace-nowrap
                flex items-center gap-1.5
                ${
                  isActive
                    ? "border-b-2 border-[#004ac6] text-[#004ac6] font-semibold"
                    : "text-gray-600 hover:text-[#004ac6]"
                }
              `}
            >
              <span>{tab}</span>
              {typeof count === "number" && (
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                    isActive
                      ? "bg-blue-100 text-[#004ac6]"
                      : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Sort Dropdown */}
      <div className="relative" ref={sortRef}>
        <button
          onClick={() => setIsSortOpen((prev) => !prev)}
          className="flex items-center gap-2 text-gray-700 hover:text-[#004ac6] bg-white border border-gray-200 px-3.5 py-2 rounded-xl text-sm font-medium shadow-sm transition hover:border-gray-300"
        >
          <SlidersHorizontal className="w-4 h-4 text-gray-500" />
          <span>Sort: <strong className="text-[#004ac6]">{sortOption}</strong></span>
        </button>

        {isSortOpen && (
          <div className="absolute right-0 mt-2 w-56 bg-white border border-gray-200 rounded-2xl shadow-xl z-30 py-2 animate-in fade-in zoom-in-95 duration-150">
            <div className="px-3 py-1.5 text-xs font-bold text-gray-400 uppercase tracking-wider">
              Sort Projects By
            </div>
            {sortOptions.map((option) => (
              <button
                key={option}
                onClick={() => {
                  onSortChange(option);
                  setIsSortOpen(false);
                }}
                className={`w-full text-left px-4 py-2.5 text-sm flex items-center justify-between hover:bg-blue-50 transition ${
                  sortOption === option
                    ? "text-[#004ac6] font-semibold bg-blue-50/50"
                    : "text-gray-700"
                }`}
              >
                <span>{option}</span>
                {sortOption === option && <Check className="w-4 h-4 text-[#004ac6]" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}