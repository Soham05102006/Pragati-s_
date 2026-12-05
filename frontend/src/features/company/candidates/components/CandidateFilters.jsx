import { useState, useEffect } from 'react';
import {
  Search,
  Download,
  RotateCcw,
  SlidersHorizontal,
  Filter,
  ChevronDown,
  X,
} from 'lucide-react';

// Reusable Filter Dropdown
const FilterDropdown = ({
  type,
  label,
  value,
  options,
  activeDropdown,
  setActiveDropdown,
  onSelect,
}) => {
  const isOpen = activeDropdown === type;
  const selectedValue = value || '';

  return (
    <div className="relative w-full sm:w-auto sm:min-w-[145px]" data-filter-dropdown>
      <button
        type="button"
        onClick={() => setActiveDropdown(isOpen ? null : type)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className={`
          flex h-11 w-full items-center justify-between gap-3
          rounded-xl border px-3.5 text-sm font-medium
          transition-all duration-200 outline-none
          focus:ring-2 focus:ring-blue-500/20
          ${isOpen
            ? 'border-blue-500 bg-blue-50/50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400'
            : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700'
          }
        `}
      >
        <span className="truncate">
          {selectedValue || label}
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''
            }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute left-0 top-[calc(100%+8px)] z-50 max-h-96 w-full min-w-[190px] overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl dark:border-gray-700 dark:bg-gray-800"
        >
          {options.map((option) => {
            const optionValue = option.startsWith('All ') ? '' : option;
            const isSelected = selectedValue === optionValue;

            return (
              <button
                key={option}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => onSelect(type, option)}
                className={`
                  flex w-full items-center justify-between rounded-lg
                  px-3 py-2.5 text-left text-sm transition-colors
                  ${isSelected
                    ? 'bg-blue-50 font-semibold text-blue-700 dark:bg-blue-950/40 dark:text-blue-400'
                    : 'text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-gray-700'
                  }
                `}
              >
                <span>{option}</span>
                {isSelected && (
                  <span className="text-blue-600 dark:text-blue-400">✓</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const CandidateFilters = ({
  filters,
  updateFilter,
  getUniqueValues,
  exportCandidates,
  resetFilters,
}) => {
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (!e.target.closest('[data-filter-dropdown]')) {
        setActiveDropdown(null);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  // Same statuses as Edit Candidate modal
  const statuses = [
    'All Statuses',
    'applied', 
    'nominated',
    'Shortlisted',
    'Assessment',
    'Interview',
    'Training',
    'Selection',
    'Rejected',
    'Offered',
  ];

  const colleges = [
    'All Colleges',
    ...(getUniqueValues('college') || []).filter(Boolean),
  ];

  const roles = [
    'All Roles',
    ...(getUniqueValues('role') || []).filter(Boolean),
  ];

  const handleSelect = (type, value) => {
    const filterValue = value.startsWith('All ') ? '' : value;

    updateFilter(type, filterValue);
    setActiveDropdown(null);
  };

  const handleReset = () => {
    resetFilters();
    setActiveDropdown(null);
  };

  const hasActiveFilters = Boolean(
    filters.search ||
    filters.status ||
    filters.college ||
    filters.role ||
    filters.skills ||
    filters.location ||
    filters.gpa ||
    filters.assessmentScore
  );

  return (
    <div className="mb-6 space-y-4">

      {/* Main Filter Container */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-900 sm:p-5">

        {/* Header */}
        <div className="mb-4 flex items-center justify-between gap-3">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 transition hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400"
            >
              <RotateCcw size={13} />
              Clear all filters
            </button>
          )}
        </div>

        {/* Search */}
        <div className="relative mb-4">
          <Search
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            type="text"
            placeholder="Search by name, college, or role"
            value={filters.search || ''}
            onChange={(e) => updateFilter('search', e.target.value)}
            className="
              h-11 w-full rounded-xl border border-gray-200
              bg-gray-50 pl-10 pr-10 text-sm text-gray-800
              placeholder:text-gray-400 outline-none transition
              focus:border-blue-500 focus:bg-white focus:ring-2
              focus:ring-blue-500/10
              dark:border-gray-700 dark:bg-gray-800
              dark:text-white dark:focus:bg-gray-800
            "
          />

          {filters.search && (
            <button
              type="button"
              onClick={() => updateFilter('search', '')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 dark:hover:text-white"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Filters and Actions */}
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">

          {/* Dropdown Filters */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:flex xl:flex-wrap">
            <FilterDropdown
              type="status"
              label="All Statuses"
              value={filters.status}
              options={statuses}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              onSelect={handleSelect}
            />

            <FilterDropdown
              type="college"
              label="All Colleges"
              value={filters.college}
              options={colleges}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              onSelect={handleSelect}
            />

            <FilterDropdown
              type="role"
              label="All Roles"
              value={filters.role}
              options={roles}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              onSelect={handleSelect}
            />
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">

            {/* Advanced Filters */}
            <button
              type="button"
              onClick={() => {
                setShowAdvanced(!showAdvanced);
                setActiveDropdown(null);
              }}
              aria-expanded={showAdvanced}
              className={`
                flex h-11 items-center justify-center gap-2 rounded-xl
                border px-3.5 text-sm font-semibold transition
                ${showAdvanced
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                }
              `}
            >
              <SlidersHorizontal size={16} />
              Advanced
              <ChevronDown
                size={14}
                className={`transition-transform ${showAdvanced ? 'rotate-180' : ''
                  }`}
              />
            </button>

            {/* Reset */}
            <button
              type="button"
              onClick={handleReset}
              disabled={!hasActiveFilters}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 text-sm font-semibold text-gray-600 transition hover:border-gray-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
            >
              <RotateCcw size={15} />
              Reset
            </button>

            {/* Export */}
            <button
              type="button"
              onClick={exportCandidates}
              className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98] sm:col-span-1"
            >
              <Download size={16} />
              Export PDF
            </button>
          </div>
        </div>
      </div>

      {/* Advanced Filters */}
      {showAdvanced && (
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm animate-fadeIn dark:border-gray-700 dark:bg-gray-900 sm:p-5">

          <div className="mb-5 flex items-center justify-between border-b border-gray-100 pb-3 dark:border-gray-700">
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                Advanced Filters
              </h3>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Narrow down candidates using additional criteria.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced(false)}
              aria-label="Close advanced filters"
              className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-white"
            >
              <X size={17} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

            {/* Skills */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                Required Skills
              </label>

              <input
                type="text"
                placeholder="e.g. React, Node.js"
                value={filters.skills || ''}
                onChange={(e) => updateFilter('skills', e.target.value)}
                className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              />
            </div>

            {/* Location */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                Location
              </label>

              <input
                type="text"
                placeholder="e.g. Bangalore, Mumbai"
                value={filters.location || ''}
                onChange={(e) => updateFilter('location', e.target.value)}
                className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              />
            </div>

            {/* GPA */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Minimum GPA
                </label>
                <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                  {filters.gpa || '0.0'}
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="10"
                step="0.5"
                value={filters.gpa || 0}
                onChange={(e) =>
                  updateFilter(
                    'gpa',
                    e.target.value === '0' ? '' : e.target.value
                  )
                }
                className="h-2 w-full cursor-pointer accent-blue-600"
              />

              <div className="flex justify-between text-xs text-gray-400">
                <span>0.0</span>
                <span>10.0</span>
              </div>
            </div>

            {/* Assessment Score */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Minimum Assessment Score
                </label>
                <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                  {filters.assessmentScore || '0'}%
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={filters.assessmentScore || 0}
                onChange={(e) =>
                  updateFilter(
                    'assessmentScore',
                    e.target.value === '0' ? '' : e.target.value
                  )
                }
                className="h-2 w-full cursor-pointer accent-blue-600"
              />

              <div className="flex justify-between text-xs text-gray-400">
                <span>0%</span>
                <span>100%</span>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};