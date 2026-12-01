import ActionButtons from "../common/ActionButtons";

const CourseTable = ({
  courses = [],
  onView,
  onEdit,
  onDelete,
  darkMode,
}) => {
  if (!courses.length) {
    return (
      <div
        className={`hidden lg:block rounded-xl border p-8 text-center ${
          darkMode
            ? "bg-[#2D2D2D] border-[#3D3D3D] text-gray-400"
            : "bg-white border-gray-200 text-gray-500"
        }`}
      >
        No Courses Available
      </div>
    );
  }

  return (
    <div
      className={`hidden lg:block rounded-xl shadow-sm overflow-x-auto ${
        darkMode
          ? "bg-[#2D2D2D] border border-[#3D3D3D]"
          : "bg-white border border-gray-100"
      }`}
    >
      <table className="w-full min-w-[640px]">
        <thead
          className={`border-b ${
            darkMode ? "bg-[#1A1A1A] border-[#3D3D3D]" : "bg-gray-50"
          }`}
        >
          <tr
            className={`text-left text-sm ${
              darkMode ? "text-gray-400" : "text-gray-600"
            }`}
          >
            <th className="px-6 py-4">Course Name</th>
            <th className="px-6 py-4">Course Code</th>
            <th className="px-6 py-4">Semester</th>
            <th className="px-6 py-4">Credits</th>
            <th className="px-6 py-4 text-center">Actions</th>
          </tr>
        </thead>

        <tbody>
          {courses.map((course) => (
            <tr
              key={course.id ?? course.courseCode ?? course.courseName}
              className={`border-b transition ${
                darkMode
                  ? "border-[#3D3D3D] hover:bg-[#1A1A1A]"
                  : "hover:bg-blue-50/70"
              }`}
            >
              <td
                className={`px-6 py-5 font-medium ${
                  darkMode ? "text-white" : "text-gray-900"
                }`}
              >
                <div className="break-words">
                  {course.courseName || course.name}
                </div>
                {course.departmentName && (
                  <span
                    className={`block text-xs font-normal mt-1 ${
                      darkMode ? "text-gray-400" : "text-gray-500"
                    }`}
                  >
                    {course.departmentName}
                  </span>
                )}
              </td>

              <td className="px-6 py-5 whitespace-nowrap">
                <span
                  className={`px-3 py-1 rounded-full text-sm ${
                    darkMode
                      ? "bg-[#0047FF]/20 text-blue-400"
                      : "bg-blue-100 text-[#0047FF]"
                  }`}
                >
                  {course.courseCode || course.code}
                </span>
              </td>

              <td
                className={`px-6 py-5 whitespace-nowrap ${
                  darkMode ? "text-gray-300" : ""
                }`}
              >
                Semester {course.semester}
              </td>

              <td
                className={`px-6 py-5 whitespace-nowrap ${
                  darkMode ? "text-gray-200" : ""
                }`}
              >
                {course.credits}
              </td>

              <td className="px-6 py-5 whitespace-nowrap">
                <ActionButtons
                  darkMode={darkMode}
                  onView={() => onView?.(course)}
                  onEdit={() => onEdit?.(course)}
                  onDelete={() => onDelete?.(course)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default CourseTable;