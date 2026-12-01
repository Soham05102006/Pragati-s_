import React from "react";
import StudentStatusBadge from "./StudentStatusBadge";
import StudentActionButtons from "./StudentActionButtons";
import AdminTableEmptyState from "./AdminTableEmptyState";
import { useNavigate } from "react-router-dom";

const StudentTable = ({ students = [], loading = false, darkMode = false, onStatusChange }) => {
  const navigate = useNavigate();

  if (loading) {
    return (
      <div
        className={`rounded-2xl border p-8 text-center shadow-sm ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
        }`}
      >
        <div className="flex justify-center items-center gap-3">
          <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
          <span className={`text-sm font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
            Loading candidates...
          </span>
        </div>
      </div>
    );
  }

  if (!students || students.length === 0) {
    return (
      <div
        className={`overflow-x-auto rounded-2xl border shadow-sm ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
        }`}
      >
        <table className="w-full text-xs text-left">
          <tbody>
            <AdminTableEmptyState
              colSpan={6}
              title="No students found"
              description="No candidate records match your active search terms or filter selection."
              darkMode={darkMode}
            />
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <>
      {/* Mobile Card View */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {students.map((student) => {
          const name = student.name || "Student";
          const collegeName = student.college?.name || student.college || "-";

          return (
            <div
              key={student.id}
              className={`rounded-2xl border p-4 space-y-3 shadow-sm ${
                darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-orange-500/10 text-orange-500 border border-orange-500/20 flex items-center justify-center font-bold text-xs shrink-0">
                    {name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <button
                      onClick={() => navigate(`/admin/students/${student.id}`)}
                      className={`font-semibold text-sm truncate hover:text-orange-500 hover:underline cursor-pointer text-left block max-w-full ${
                        darkMode ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {name}
                    </button>
                    <p className="text-xs text-gray-400 truncate">
                      {student.email || "-"}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  <StudentStatusBadge status={student.status} />
                </div>
              </div>

              <div
                className={`grid grid-cols-2 gap-2 pt-2 border-t text-xs ${
                  darkMode ? "border-[#333333]" : "border-gray-100"
                }`}
              >
                <div className="min-w-0">
                  <span className="text-gray-400 block text-[11px]">College</span>
                  <span
                    className={`truncate block font-medium ${
                      darkMode ? "text-gray-200" : "text-gray-700"
                    }`}
                  >
                    {collegeName}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">CGPA</span>
                  <span className="font-semibold text-orange-500">
                    {student.gpa || "-"}
                  </span>
                </div>
              </div>

              <div
                className={`pt-2 border-t flex flex-wrap items-center justify-end gap-2 ${
                  darkMode ? "border-[#333333]" : "border-gray-100"
                }`}
              >
                <StudentActionButtons
                  student={student}
                  onStatusChange={onStatusChange}
                  darkMode={darkMode}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table View */}
      <div
        className={`hidden md:block w-full max-w-full overflow-x-auto rounded-2xl border shadow-sm ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
        }`}
      >
        <table className="w-full text-xs text-left">
          <thead>
            <tr
              className={`border-b ${
                darkMode
                  ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                  : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
            >
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider">Candidate Name</th>
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider">Email Address</th>
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider">Affiliated College</th>
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider">CGPA</th>
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider">Status</th>
              <th className="py-3.5 px-4 font-bold uppercase tracking-wider text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {students.map((student) => {
              const name = student.name || "Student";
              return (
                <tr
                  key={student.id}
                  className={`transition-colors duration-150 ${
                    darkMode ? "hover:bg-[#2E2E2E]" : "hover:bg-orange-500/[0.02]"
                  }`}
                >
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-orange-500/10 text-orange-500 border border-orange-500/20 flex items-center justify-center font-bold text-xs shrink-0">
                        {name.charAt(0).toUpperCase()}
                      </div>
                      <button
                        onClick={() => navigate(`/admin/students/${student.id}`)}
                        className={`font-semibold hover:text-orange-500 hover:underline cursor-pointer text-left ${
                          darkMode ? "text-white" : "text-gray-900"
                        }`}
                      >
                        {name}
                      </button>
                    </div>
                  </td>

                  <td className="py-4 px-4 text-gray-400 font-medium">
                    {student.email || "-"}
                  </td>

                  <td className="py-4 px-4 text-gray-400 font-medium">
                    {student.college?.name || student.college || "-"}
                  </td>

                  <td className="py-4 px-4 font-semibold text-orange-500">
                    {student.gpa || "-"}
                  </td>

                  <td className="py-4 px-4">
                    <StudentStatusBadge status={student.status} />
                  </td>

                  <td className="py-4 px-4 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      <StudentActionButtons
                        student={student}
                        onStatusChange={onStatusChange}
                        darkMode={darkMode}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default StudentTable;