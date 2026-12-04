import StudentRow from "./StudentRow"
import EmptyState from "../common/EmptyState"

const HEADERS = [
  "Student",
  "Department",
  "Course",
  "Batch",
  "Semester",
  "CGPA",
  "Placement",
  "Registration",
  "Actions",
]

const StudentTable = ({
  students = [],
  onView,
  onEdit,
  onDelete,
  darkMode,
}) => {
  return (
    <div
      className={`w-full rounded-xl border overflow-hidden transition-colors duration-200 ${
        darkMode
          ? "bg-[#111827] border-[#263449]"
          : "bg-white border-gray-200"
      }`}
    >
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-237.5 text-sm border-collapse">

          {/* Table Header */}
          <thead>
            <tr
              className={`text-left ${
                darkMode
                  ? "bg-[#0B1220] border-b border-[#263449]"
                  : "bg-gray-50 border-b border-gray-200"
              }`}
            >
              {HEADERS.map((header) => (
                <th
                  key={header}
                  scope="col"
                  className={`px-5 py-4 text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap ${
                    darkMode
                      ? "text-blue-400"
                      : "text-gray-500"
                  }`}
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>

          {/* Table Body */}
          <tbody
            className={`divide-y ${
              darkMode
                ? "divide-[#263449]"
                : "divide-gray-100"
            }`}
          >
            {students.length === 0 ? (
              <tr>
                <td
                  colSpan={HEADERS.length}
                  className="py-10 text-center"
                >
                  <EmptyState darkMode={darkMode} />
                </td>
              </tr>
            ) : (
              students.map((student) => (
                <StudentRow
                  key={student.id}
                  student={student}
                  onView={onView}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  darkMode={darkMode}
                />
              ))
            )}
          </tbody>

        </table>
      </div>

      {/* Mobile Scroll Hint */}
      {students.length > 0 && (
        <div
          className={`px-4 py-2 text-[11px] border-t sm:hidden ${
            darkMode
              ? "text-gray-500 border-[#263449] bg-[#0B1220]"
              : "text-gray-400 border-gray-100 bg-gray-50"
          }`}
        >
          Scroll horizontally to view all student details
        </div>
      )}
    </div>
  )
}

export default StudentTable
