import React from "react";
import DepartmentCard from "./DepartmentCard";

const DepartmentGrid = ({
  departments = [],
  onView,
  onEdit,
  onDelete,
  darkMode,
}) => {
  if (!departments.length) {
    return (
      <div className={`lg:hidden rounded-xl border p-8 text-center ${darkMode ? 'bg-[#111827] border-[#1E3A5F] text-gray-400' : 'bg-white border-gray-200 text-gray-500'}`}>
        No Departments Found
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 lg:hidden">
      {departments.map((department) => (
        <DepartmentCard
          key={department.id ?? `configured-${department.name}`}
          department={department}
          onView={onView}
          onEdit={onEdit}
          onDelete={onDelete}
          darkMode={darkMode}
        />
      ))}
    </div>
  );
};

export default DepartmentGrid;