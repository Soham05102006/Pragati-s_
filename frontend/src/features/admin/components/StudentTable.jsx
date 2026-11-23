import React from "react";
import StudentStatusBadge from "./StudentStatusBadge";
import StudentActionButtons from "./StudentActionButtons";
import AdminTableEmptyState from "./AdminTableEmptyState";
import { useNavigate } from "react-router-dom";

const StudentTable = ({ students = [], loading = false, darkMode = false, onStatusChange }) => {
  const navigate = useNavigate();

  return (
    <div
      className={`overflow-x-auto rounded-2xl border shadow-sm ${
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
          {loading ? (
            <tr>
              <td colSpan={6} className="py-12 px-4 text-center">
                <div className="flex justify-center items-center gap-3">
                  <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                  <span className={`text-sm font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                    Loading candidates...
                  </span>
                </div>
              </td>
            </tr>
          ) : students.length > 0 ? (
            students.map((student) => {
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
            })
          ) : (
            <AdminTableEmptyState
              colSpan={6}
              title="No students found"
              description="No candidate records match your active search terms or filter selection."
              darkMode={darkMode}
            />
          )}
        </tbody>
      </table>
    </div>
  );
};

export default StudentTable;
