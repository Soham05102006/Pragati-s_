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
        ? "bg-[#0047FF]/20 text-blue-400"
        : "bg-blue-100 text-[#0047FF]",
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
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5 mb-6">
      {cards.map((card) => (
        <div
          key={card.title}
          className={`rounded-2xl border p-4 sm:p-6 transition-all duration-300 hover:-translate-y-1 ${
            darkMode
              ? "bg-[#111827]/85 border-[#1E3A5F] shadow-[0_8px_28px_rgba(0,0,0,0.22)] backdrop-blur-xl hover:border-blue-400/35 hover:bg-[#111827]"
              : "bg-white border-blue-100 shadow-[0_8px_24px_rgba(37,99,235,0.06)] hover:border-blue-200 hover:shadow-blue-200/40"
          }`}
        >
          <p
            className={`text-sm font-medium ${
              darkMode ? "text-gray-400" : "text-gray-500"
            }`}
          >
            {card.title}
          </p>

          <div className="flex items-center justify-between gap-3 mt-2 sm:mt-3">
            <h3
              className={`text-2xl sm:text-3xl font-bold ${
                darkMode ? "text-white" : "text-gray-900"
              }`}
            >
              {card.value}
            </h3>

            <span
              className={`shrink-0 w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center text-lg sm:text-xl font-bold ${card.color}`}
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