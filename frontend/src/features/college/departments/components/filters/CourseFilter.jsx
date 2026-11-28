import React from "react";

const CourseFilter = ({
  value,
  onChange,
  options = [],
  darkMode,
}) => {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`rounded-lg px-4 py-3 outline-none transition-all duration-200 focus:ring-2 ${
        darkMode
          ? 'border border-[#3D3D3D] bg-[#1A1A1A] text-white focus:ring-[#ff6d34] focus:border-[#ff6d34]'
          : 'border border-gray-300 focus:ring-orange-400 focus:border-orange-400'
      }`}
    >
      <option value="">All Courses</option>

      {options.map((course) => (
        <option
          key={course.id || course.courseCode}
          value={String(course.id ?? course.courseCode)}
        >
          {course.courseName || course.name} {course.courseCode ? `(${course.courseCode})` : ""}
        </option>
      ))}
    </select>
  );
};

export default CourseFilter;
