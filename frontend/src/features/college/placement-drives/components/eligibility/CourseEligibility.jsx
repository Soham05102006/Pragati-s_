import React from "react";
import { COURSES } from "../../constants/placementDriveConstants";

const CourseEligibility = ({ selectedCourses = [], onChange, isEditable = true, darkMode }) => {
  const handleToggle = (course) => {
    if (!isEditable) return;
    if (selectedCourses.includes(course)) {
      onChange(selectedCourses.filter((c) => c !== course));
    } else {
      onChange([...selectedCourses, course]);
    }
  };

  return (
    <div className="space-y-2">
      <label className={`block text-sm font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
        Eligible Courses <span className="text-red-500">*</span>
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {COURSES.map((course) => {
          const isChecked = selectedCourses.includes(course);
          return (
            <label
              key={course}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border text-sm cursor-pointer transition-all ${
                isChecked
                  ? darkMode
                    ? "border-[#005BFF] bg-[#005BFF]/10 text-[#005BFF] font-medium"
                    : "border-[#005BFF] bg-[#fff4ec] text-[#005BFF] font-medium"
                  : darkMode
                    ? "border-[#1E3A5F] hover:bg-[#111827] text-gray-400"
                    : "border-gray-200 hover:bg-gray-50 text-gray-600"
              } ${!isEditable ? "opacity-80 cursor-default" : ""}`}
            >
              <input
                type="checkbox"
                checked={isChecked}
                disabled={!isEditable}
                onChange={() => handleToggle(course)}
                className="rounded text-[#005BFF] focus:ring-[#005BFF] h-4 w-4 border-gray-300"
              />
              <span>{course}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
};

export default CourseEligibility;
