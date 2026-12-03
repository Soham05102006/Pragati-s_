import ActionButtons from "../common/ActionButtons";

const CourseCard = ({
  course,
  onView,
  onEdit,
  onDelete,
  darkMode,
}) => {
  const courseName = course.courseName || course.name || "Untitled Course";
  const courseCode = course.courseCode || course.code || "—";

  return (
    <div
      className={`rounded-xl shadow-sm p-4 sm:p-5 hover:shadow-md transition ${
        darkMode
          ? "bg-[#111827] border border-[#1E3A5F]"
          : "bg-white border border-gray-100"
      }`}
    >
      <div className="flex justify-between items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3
            className={`text-base sm:text-lg font-bold break-words ${
              darkMode ? "text-white" : "text-gray-900"
            }`}
          >
            {courseName}
          </h3>

          {course.departmentName && (
            <p
              className={`text-xs mt-1 break-words ${
                darkMode ? "text-gray-400" : "text-gray-500"
              }`}
            >
              {course.departmentName}
            </p>
          )}

          <span
            className={`inline-block mt-2 px-3 py-1 rounded-full text-xs sm:text-sm font-medium break-all max-w-full ${
              darkMode
                ? "bg-[#0047FF]/20 text-blue-400"
                : "bg-blue-100 text-[#0047FF]"
            }`}
          >
            {courseCode}
          </span>
        </div>

        <div
          className={`shrink-0 w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center font-bold text-sm ${
            darkMode
              ? "bg-[#0047FF]/20 text-blue-400"
              : "bg-blue-100 text-[#0047FF]"
          }`}
          title={`Semester ${course.semester ?? "—"}`}
        >
          S{course.semester ?? "—"}
        </div>
      </div>

      <div className="mt-5 space-y-2.5 text-sm">
        <div className="flex justify-between gap-3">
          <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
            Semester
          </span>
          <span
            className={`font-medium ${
              darkMode ? "text-gray-200" : "text-gray-800"
            }`}
          >
            Semester {course.semester ?? "—"}
          </span>
        </div>

        <div className="flex justify-between gap-3">
          <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
            Credits
          </span>
          <span
            className={`font-semibold ${
              darkMode ? "text-white" : "text-gray-900"
            }`}
          >
            {course.credits ?? "—"}
          </span>
        </div>
      </div>

      <div className="mt-5">
        <ActionButtons
          darkMode={darkMode}
          fullWidth
          onView={() => onView?.(course)}
          onEdit={() => onEdit?.(course)}
          onDelete={() => onDelete?.(course)}
        />
      </div>
    </div>
  );
};

export default CourseCard;
