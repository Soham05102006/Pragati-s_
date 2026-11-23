import React from "react";
import CollegeStatusBadge from "./CollegeStatusBadge";
import CollegeActionButtons from "./CollegeActionButtons";
import AdminTableEmptyState from "./AdminTableEmptyState";
import { useNavigate } from "react-router-dom";

export default function CollegeTable({ colleges = [], loading = false, darkMode = false, refreshColleges }) {
  const navigate = useNavigate();

  return (
    <div
      className={`overflow-x-auto rounded-2xl border shadow-sm ${
        darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-200"
      }`}
    >
      <table className="w-full text-left">
        <thead>
          <tr
            className={`border-b ${
              darkMode
                ? "bg-[#1c1c1c] border-[#383838] text-gray-400"
                : "bg-gray-50 border-gray-200 text-gray-500"
            }`}
          >
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">College</th>
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Location</th>
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Departments</th>
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Students</th>
            <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">Status</th>
            <th className="px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wider">Actions</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
          {loading ? (
            <tr>
              <td colSpan={6} className="py-12 px-4 text-center">
                <div className="flex justify-center items-center gap-3">
                  <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                  <span className={`text-sm font-medium ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                    Loading colleges...
                  </span>
                </div>
              </td>
            </tr>
          ) : !colleges || colleges.length === 0 ? (
            <AdminTableEmptyState
              colSpan={6}
              title="No colleges found"
              description="No academic institutions match the selected criteria."
              darkMode={darkMode}
            />
          ) : (
            colleges.map((college) => (
              <tr
                key={college.collegeId || college.id}
                className={`transition-colors duration-150 ${
                  darkMode ? "hover:bg-[#2A2A2A]/60" : "hover:bg-gray-50"
                }`}
              >
                <td className="px-4 py-3.5 font-medium">
                  <button
                    onClick={() => navigate(`/admin/colleges/${college.collegeId || college.id}`)}
                    className="font-semibold text-orange-500 hover:text-orange-600 hover:underline cursor-pointer transition text-left"
                  >
                    {college.name}
                  </button>
                  <p className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                    {college.email}
                  </p>
                </td>

                <td className={`px-4 py-3.5 text-sm ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
                  {college.location || "-"}
                </td>

                <td className="px-4 py-3.5">
                  <div className="flex gap-1.5 flex-wrap">
                    {Array.isArray(college.departments) &&
                      college.departments.slice(0, 3).map((dept, index) => (
                        <span
                          key={index}
                          className={`text-xs px-2.5 py-0.5 rounded-full border ${
                            darkMode
                              ? "bg-orange-500/10 border-orange-500/20 text-orange-400"
                              : "bg-orange-50 border-orange-200 text-orange-700"
                          }`}
                        >
                          {dept}
                        </span>
                      ))}
                    {college.departments && college.departments.length > 3 && (
                      <span className={`text-xs px-2 py-0.5 rounded ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                        +{college.departments.length - 3} more
                      </span>
                    )}
                  </div>
                </td>

                <td className={`px-4 py-3.5 text-sm font-medium ${darkMode ? "text-gray-200" : "text-gray-800"}`}>
                  {college.studentStrength ? Number(college.studentStrength).toLocaleString() : 0}
                </td>

                <td className="px-4 py-3.5">
                  <CollegeStatusBadge status={college.status} />
                </td>

                <td className="px-4 py-3.5 text-right whitespace-nowrap">
                  <div className="flex items-center justify-end gap-2">
                    <CollegeActionButtons
                      status={college.status}
                      collegeName={college.name}
                      collegeId={college.collegeId || college.id}
                      refreshColleges={refreshColleges}
                      darkMode={darkMode}
                    />
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
