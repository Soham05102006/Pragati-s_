import React from "react";

const CGPACriteria = ({ cgpa, onChange, isEditable = true, error, darkMode }) => {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <label className={`block text-sm font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
          Minimum CGPA <span className="text-red-500">*</span>
        </label>
        {isEditable && (
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${darkMode ? 'text-gray-400 bg-[#1E3A5F]' : 'text-gray-500 bg-gray-100'}`}>
            {cgpa || "0.0"} / 10.0
          </span>
        )}
      </div>
      {isEditable ? (
        <div className="space-y-1">
          <input
            type="number"
            step="0.1"
            min="0"
            max="10"
            value={cgpa === null || cgpa === undefined ? "" : cgpa}
            onChange={(e) => {
              const val = e.target.value;
              onChange(val === "" ? "" : parseFloat(val));
            }}
            placeholder="e.g. 7.5"
            className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none transition focus:ring-2 ${
              error
                ? "border-red-300 focus:border-red-500 focus:ring-red-200"
                : darkMode
                  ? "border-[#1E3A5F] bg-[#080B12] text-white placeholder-gray-500 focus:border-[#005BFF] focus:ring-[#005BFF]/20"
                  : "border-gray-300 bg-white focus:border-[#005BFF] focus:ring-[#005BFF]/20"
            }`}
          />
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      ) : (
        <div className={`text-sm font-medium p-2.5 rounded-lg border ${darkMode ? 'text-gray-300 bg-[#080B12] border-[#1E3A5F]' : 'text-gray-800 bg-gray-50 border-gray-100'}`}>
          {cgpa || "0.0"} or above
        </div>
      )}
    </div>
  );
};

export default CGPACriteria;
