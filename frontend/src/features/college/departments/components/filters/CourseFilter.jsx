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
      className={`w-full min-w-0 rounded-lg px-4 py-3 outline-none transition-all duration-200 focus:ring-2 ${
        darkMode
          ? 'border border-[#1E3A5F] bg-[#080B12] text-white focus:ring-[#0047FF] focus:border-[#0047FF]'
          : 'border border-gray-300 focus:ring-[#0047FF]/30 focus:border-[#0047FF]'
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
