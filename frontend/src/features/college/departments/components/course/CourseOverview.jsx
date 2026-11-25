import React from "react";

const CourseOverview = ({
  courses = [],
  totalCourses,
  darkMode,
}) => {
  const courseCount =
    totalCourses !== undefined && totalCourses !== null
      ? Number(totalCourses)
      : courses.length;

  const totalCredits = courses.reduce(
    (sum, course) => sum + Number(course.credits || 0),
    0
  );

  const averageCredits =
    courses.length > 0
      ? (totalCredits / courses.length).toFixed(1)
      : "0.0";

  const semesters = [
    ...new Set(
      courses
        .map((course) => course.semester)
        .filter((semester) => semester !== null && semester !== undefined)
    ),
  ].length;

  const cards = [
    {
      title: "Total Courses",
      value: courseCount,
      color: darkMode
        ? "bg-[#ff6d34]/20 text-[#ff6d34]"
        : "bg-orange-100 text-orange-600",
    },
    {
      title: "Average Credits",
      value: averageCredits,
      color: darkMode
        ? "bg-[#00bea3]/20 text-[#00bea3]"
        : "bg-teal-100 text-teal-600",
    },
    {
      title: "Semesters",
      value: semesters,
      color: darkMode
        ? "bg-[#00bea3]/20 text-[#00bea3]"
        : "bg-teal-100 text-teal-600",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 mb-6">
      {cards.map((card) => (
        <div
          key={card.title}
          className={`rounded-xl border p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 ${
            darkMode
              ? "bg-[#242424] border-[#3D3D3D]"
              : "bg-white border-gray-200"
          }`}
        >
          <p
            className={`text-sm font-medium ${
              darkMode ? "text-gray-400" : "text-gray-500"
            }`}
          >
            {card.title}
          </p>

          <div className="flex items-center justify-between mt-3">
            <h3
              className={`text-3xl font-bold ${
                darkMode ? "text-white" : "text-gray-900"
              }`}
            >
              {card.value}
            </h3>

            <span
              className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl font-bold ${card.color}`}
            >
              {card.title === "Total Courses"
                ? "📚"
                : card.title === "Average Credits"
                ? "🎓"
                : "📅"}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};

export default CourseOverview;