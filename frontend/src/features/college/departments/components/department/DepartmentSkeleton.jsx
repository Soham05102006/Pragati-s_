import React from "react";

const SkeletonCard = ({ darkMode }) => (
  <div className={`rounded-xl border p-4 sm:p-6 animate-pulse ${darkMode ? 'bg-[#111827] border-[#1E3A5F]' : 'bg-white border-gray-200'}`}>

    <div className={`h-6 w-3/4 max-w-[12rem] rounded mb-4 ${darkMode ? 'bg-[#1E3A5F]' : 'bg-gray-200'}`}></div>

    <div className={`h-4 w-20 rounded mb-6 ${darkMode ? 'bg-[#1E3A5F]' : 'bg-gray-200'}`}></div>

    <div className="space-y-3">

      <div className={`h-4 rounded ${darkMode ? 'bg-[#1E3A5F]' : 'bg-gray-200'}`}></div>

      <div className={`h-4 rounded ${darkMode ? 'bg-[#1E3A5F]' : 'bg-gray-200'}`}></div>

      <div className={`h-4 rounded ${darkMode ? 'bg-[#1E3A5F]' : 'bg-gray-200'}`}></div>

    </div>

    <div className="flex gap-2 mt-6">

      <div className={`flex-1 h-10 rounded ${darkMode ? 'bg-[#1E3A5F]' : 'bg-gray-200'}`}></div>

      <div className={`flex-1 h-10 rounded ${darkMode ? 'bg-[#1E3A5F]' : 'bg-gray-200'}`}></div>

      <div className={`flex-1 h-10 rounded ${darkMode ? 'bg-[#1E3A5F]' : 'bg-gray-200'}`}></div>

    </div>

  </div>
);

const DepartmentSkeleton = ({ darkMode }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
      {[1, 2, 3, 4, 5, 6].map((item) => (
        <SkeletonCard key={item} darkMode={darkMode} />
      ))}
    </div>
  );
};

export default DepartmentSkeleton;