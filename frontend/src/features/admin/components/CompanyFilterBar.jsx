import React from "react";
import { Search } from "lucide-react";

export default function CompanyFilterBar({
  search,
  setSearch,
  industry,
  setIndustry,
  location,
  setLocation,
  status,
  setStatus,
  darkMode,
}) {
  return (
    <div
      className={`p-4 rounded-2xl border shadow-sm flex flex-col md:flex-row gap-3 items-center mb-6 ${
        darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100"
      }`}
    >
      {/* Search */}
      <div className="relative flex-1 w-full">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-orange-500" />
        <input
          type="text"
          placeholder="Search by company name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border outline-none transition ${
            darkMode
              ? "bg-[#1E1E1E] border-[#383838] text-white placeholder:text-gray-500 focus:border-orange-500"
              : "bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-orange-500"
          }`}
        />
      </div>

      {/* Industry */}
      <input
        type="text"
        placeholder="Filter by Industry..."
        value={industry}
        onChange={(e) => setIndustry(e.target.value)}
        className={`w-full md:w-44 text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
          darkMode
            ? "bg-[#1E1E1E] border-[#383838] text-white placeholder:text-gray-500 focus:border-orange-500"
            : "bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-orange-500"
        }`}
      />

      {/* Location */}
      <input
        type="text"
        placeholder="Filter by Location..."
        value={location}
        onChange={(e) => setLocation(e.target.value)}
        className={`w-full md:w-44 text-xs px-3.5 py-2.5 rounded-xl border outline-none transition ${
          darkMode
            ? "bg-[#1E1E1E] border-[#383838] text-white placeholder:text-gray-500 focus:border-orange-500"
            : "bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-orange-500"
        }`}
      />

      {/* Status */}
      <select
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        className={`w-full md:w-44 text-xs px-3.5 py-2.5 rounded-xl border outline-none transition cursor-pointer ${
          darkMode
            ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
            : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500"
        }`}
      >
        <option value="all">All Statuses</option>
        <option value="Pending">Pending Approval</option>
        <option value="Approved">Approved</option>
        <option value="Suspended">Suspended</option>
        <option value="Rejected">Rejected</option>
      </select>
    </div>
  );
}
