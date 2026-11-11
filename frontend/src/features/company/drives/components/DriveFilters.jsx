
import { useState, useEffect, useRef, useMemo } from "react";
import {
  Search,
  Filter,
  ChevronDown,
  X,
} from "lucide-react";

export const DriveFilters = ({
  filters,
  updateFilter,
  getUniqueValues,
}) => {
  const [activeDropdown, setActiveDropdown] = useState(null);
  const filterRef = useRef(null);

  // Filter options
  const statuses = [
    "All Statuses",
    "Application",
    "Screening",
    "Training",
    "Shortlist",
    "Interviews",
    "Selection",
  ];

  const years = [
    "All Years",
    "2024",
    "2025",
    "2026",
    "2027",
  ];

  // Get unique departments dynamically
  const departments = useMemo(() => {
    const rawDepartments =
      typeof getUniqueValues === "function"
        ? getUniqueValues("department") || []
        : [];

    const uniqueDepartments = [
      ...new Set(
        rawDepartments
          .filter(Boolean)
          .map((department) => String(department).trim())
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b));

    return ["All Departments", ...uniqueDepartments];
  }, [getUniqueValues]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        filterRef.current &&
        !filterRef.current.contains(event.target)
      ) {
        setActiveDropdown(null);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setActiveDropdown(null);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // Select filter option
  const handleSelect = (type, value) => {
    const allOptions = {
      status: "All Statuses",
      department: "All Departments",
      year: "All Years",
    };

    updateFilter(
      type,
      value === allOptions[type] ? "" : value
    );

    setActiveDropdown(null);
  };

  // Clear all filters
  const handleClearFilters = () => {
    updateFilter("search", "");
    updateFilter("status", "");
    updateFilter("department", "");
    updateFilter("year", "");

    setActiveDropdown(null);
  };

  const hasActiveFilters = Boolean(
    filters?.search ||
    filters?.status ||
    filters?.department ||
    filters?.year
  );

  // Reusable dropdown
  const renderDropdown = (type, label, options) => {
    const isOpen = activeDropdown === type;
    const selectedValue = filters?.[type] || "";

    const activeLabel =
      selectedValue || label;

    return (
      <div className="relative min-w-0 w-full">
        <button
          type="button"
          onClick={() =>
            setActiveDropdown(isOpen ? null : type)
          }
          className={`
            flex h-12 w-full items-center justify-between gap-3
            rounded-xl border px-4
            text-sm font-medium
            transition-all duration-200
            focus-visible:outline-none
            focus-visible:ring-2 focus-visible:ring-blue-500/40
            ${
              isOpen || selectedValue
                ? "border-blue-500 bg-blue-50/70 text-blue-700 dark:border-blue-500/60 dark:bg-blue-500/10 dark:text-blue-400"
                : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:border-gray-600 dark:hover:bg-gray-700/70"
            }
          `}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
        >
          <span className="truncate">{activeLabel}</span>

          <div className="flex shrink-0 items-center gap-2">
            <Filter
              size={15}
              className={
                selectedValue
                  ? "text-blue-600 dark:text-blue-400"
                  : "text-gray-400 dark:text-gray-500"
              }
            />

            <ChevronDown
              size={15}
              className={`text-gray-400 transition-transform duration-200 ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </div>
        </button>

        {isOpen && (
          <div
            className="
              absolute left-0 top-[calc(100%+8px)] z-50
              max-h-64 w-full min-w-0 overflow-y-auto
              rounded-xl border border-gray-200
              bg-white p-1.5 shadow-xl shadow-gray-900/10
              dark:border-gray-700 dark:bg-gray-900
              dark:shadow-black/30
            "
            role="listbox"
          >
            {options.map((option) => {
              const isSelected =
                selectedValue === option ||
                (!selectedValue &&
                  option === options[0]);

              return (
                <button
                  key={option}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(type, option)}
                  className={`
                    flex w-full items-center justify-between
                    rounded-lg px-3 py-2.5
                    text-left text-sm font-medium
                    transition-colors duration-150
                    ${
                      isSelected
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400"
                        : "text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800"
                    }
                  `}
                >
                  <span className="truncate">{option}</span>

                  {isSelected && (
                    <span className="ml-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      ref={filterRef}
      className="
        app-filter-bar mb-6 w-full min-w-0
        rounded-2xl border border-gray-200
        bg-white p-3 shadow-sm
        dark:border-gray-800 dark:bg-gray-900
        sm:p-4
      "
    >
      <div
        className="
          grid w-full min-w-0
          grid-cols-1 gap-3
          sm:grid-cols-2
          lg:grid-cols-4
          xl:grid-cols-[minmax(220px,1fr)_repeat(3,minmax(145px,175px))]
        "
      >
        {/* Search Input */}
        <div className="relative min-w-0 w-full sm:col-span-2 lg:col-span-4 xl:col-span-1">
          <Search
            size={19}
            className="
              pointer-events-none absolute left-4 top-1/2
              -translate-y-1/2
              text-gray-400 dark:text-gray-500
            "
          />

          <input
            type="text"
            placeholder="Search drives..."
            value={filters?.search || ""}
            onChange={(e) =>
              updateFilter("search", e.target.value)
            }
            className="
              h-12 w-full min-w-0 rounded-xl
              border border-gray-200
              bg-gray-50 pl-11 pr-10
              text-sm text-gray-800
              placeholder:text-gray-400
              outline-none transition-all duration-200
              hover:border-gray-300
              focus:border-blue-500
              focus:bg-white focus:ring-4 focus:ring-blue-500/10
              dark:border-gray-700 dark:bg-gray-800
              dark:text-gray-100 dark:placeholder:text-gray-500
              dark:hover:border-gray-600
              dark:focus:border-blue-500 dark:focus:bg-gray-800
            "
            aria-label="Search recruitment drives"
          />

          {filters?.search && (
            <button
              type="button"
              onClick={() => updateFilter("search", "")}
              className="
                absolute right-3 top-1/2
                -translate-y-1/2 rounded-md p-1
                text-gray-400 transition-colors
                hover:bg-gray-200 hover:text-gray-700
                dark:hover:bg-gray-700 dark:hover:text-gray-200
              "
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Status Filter */}
        {renderDropdown("status", "Status", statuses)}

        {/* Department Filter */}
        {renderDropdown(
          "department",
          "Department",
          departments
        )}

        {/* Year Filter */}
        {renderDropdown("year", "Year", years)}
      </div>

      {/* Active filters / Clear button */}
      {hasActiveFilters && (
        <div
          className="
            mt-3 flex flex-wrap items-center
            justify-between gap-2
            border-t border-gray-100 pt-3
            dark:border-gray-800
          "
        >
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
            Filters applied
          </span>

          <button
            type="button"
            onClick={handleClearFilters}
            className="
              inline-flex items-center gap-1.5
              rounded-lg px-3 py-1.5
              text-xs font-semibold text-blue-600
              transition-colors hover:bg-blue-50
              dark:text-blue-400 dark:hover:bg-blue-500/10
            "
          >
            <X size={14} />
            Clear all filters
          </button>
        </div>
      )}
    </div>
  );
};
