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
        ? "bg-orange-500/20 text-orange-400"
        : "bg-orange-100 text-orange-600",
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
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
      {cards.map((card) => (
        <div
          key={card.title}
          className={`rounded-xl border p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 ${
            darkMode
              ? "bg-[#242424] border-[#3D3D3D]"
              : "bg-white border-gray-200"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p
                className={`text-sm font-medium ${
                  darkMode ? "text-gray-400" : "text-gray-500"
                }`}
              >
                {card.title}
              </p>

              <h3
                className={`text-3xl font-bold mt-3 ${
                  darkMode ? "text-white" : "text-gray-900"
                }`}
              >
                {card.value}
              </h3>
            </div>

            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${card.color}`}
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