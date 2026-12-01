import React from "react";

const SearchFilter = ({
  value,
  onChange,
  placeholder = "Search...",
  darkMode,
}) => {
  return (
    <div className="w-full">
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-lg px-4 py-3 outline-none transition-all duration-200 focus:ring-2 ${
          darkMode
            ? 'border border-[#3D3D3D] bg-[#1A1A1A] text-white placeholder-gray-500 focus:ring-[#0047FF] focus:border-[#0047FF]'
            : 'border border-gray-300 focus:ring-[#0047FF]/30 focus:border-[#0047FF]'
        }`}
      />
    </div>
  );
};

export default SearchFilter;