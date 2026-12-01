import React from "react";

const DepartmentFilter = ({
  value,
  onChange,
  options = [],
  darkMode,
}) => {
  const normalizedValue = value === "ALL" ? "" : (value || "");

  return (
    <select
      value={normalizedValue}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full min-w-0 rounded-lg px-4 py-3 outline-none transition-all duration-200 focus:ring-2 ${
        darkMode
          ? 'border border-[#3D3D3D] bg-[#1A1A1A] text-white focus:ring-[#0047FF] focus:border-[#0047FF]'
          : 'border border-gray-300 focus:ring-[#0047FF]/30 focus:border-[#0047FF]'
      }`}
    >
      <option value="">All Departments</option>

      {options.map((department) => (
        <option
          key={department.id || department.code}
          value={department.code || department.name}
        >
          {department.name}
        </option>
      ))}
    </select>
  );
};

export default DepartmentFilter;