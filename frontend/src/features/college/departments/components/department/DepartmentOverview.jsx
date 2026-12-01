import React from "react";

const DepartmentOverview = ({
  departments = [],
  totalStudents = null,
  totalCourses,
  darkMode,
}) => {
  const totalDepartments = departments.length;

  const departmentCourseCount = departments.reduce(
    (sum, department) =>
      sum + Number(department.totalCourses || 0),
    0
  );

  const courseCount =
    totalCourses !== undefined && totalCourses !== null
      ? Number(totalCourses)
      : departmentCourseCount;

  const studentCount =
    totalStudents !== null && totalStudents !== undefined
      ? Number(totalStudents)
      : null;

  const cards = [
    {
      title: "Departments",
      value: totalDepartments,
      icon: "🏢",
      color: darkMode
        ? "bg-[#0047FF]/20 text-blue-400"
        : "bg-blue-100 text-[#0047FF]",
    },
    {
      title: "Students",
      value: studentCount === null ? "—" : studentCount,
      icon: "👨‍🎓",
      color: darkMode
        ? "bg-blue-500/20 text-blue-400"
        : "bg-blue-100 text-blue-600",
    },
    {
      title: "Courses",
      value: courseCount,
      icon: "📚",
      color: darkMode
        ? "bg-purple-500/20 text-purple-400"
        : "bg-purple-100 text-purple-600",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
      {cards.map((card) => (
        <div
          key={card.title}
          className={`rounded-xl border p-4 sm:p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 ${
            darkMode
              ? "bg-[#242424] border-[#3D3D3D]"
              : "bg-white border-gray-200"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p
                className={`text-sm font-medium ${
                  darkMode ? "text-gray-400" : "text-gray-500"
                }`}
              >
                {card.title}
              </p>

              <h3
                className={`text-2xl sm:text-3xl font-bold mt-2 sm:mt-3 ${
                  darkMode ? "text-white" : "text-gray-900"
                }`}
              >
                {card.value}
              </h3>
            </div>

            <div
              className={`shrink-0 w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center text-xl sm:text-2xl ${card.color}`}
            >
              {card.icon}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default DepartmentOverview;