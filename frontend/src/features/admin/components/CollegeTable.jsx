
import React from "react";
import CollegeStatusBadge from "./CollegeStatusBadge";
import CollegeActionButtons from "./CollegeActionButtons";
import AdminTableEmptyState from "./AdminTableEmptyState";
import { useNavigate } from "react-router-dom";

export default function CollegeTable({
  colleges = [],
  loading = false,
  darkMode = false,
  refreshColleges,
}) {
  const navigate = useNavigate();

  const openCollege = (college) => {
    navigate(`/admin/colleges/${college.collegeId || college.id}`);
  };

  const getDepartments = (college) =>
    Array.isArray(college.departments) ? college.departments : [];

  const renderDepartments = (college) => {
    const departments = getDepartments(college);

    if (departments.length === 0) {
      return <span className="text-xs text-gray-400">No departments</span>;
    }

    return (
      <div className="flex flex-wrap gap-1.5">
        {departments.slice(0, 3).map((dept, index) => (
          <span
            key={index}
            className={`text-xs px-2.5 py-1 rounded-full border ${
              darkMode
                ? "bg-orange-500/10 border-orange-500/20 text-orange-400"
                : "bg-orange-50 border-orange-200 text-orange-700"
            }`}
          >
            {dept}
          </span>
        ))}

        {departments.length > 3 && (
          <span className="text-xs text-gray-500 px-1 py-1">
            +{departments.length - 3} more
          </span>
        )}
      </div>
    );
  };

  const renderActions = (college) => (
    <CollegeActionButtons
      status={college.status}
      collegeName={college.name}
      collegeId={college.collegeId || college.id}
      refreshColleges={refreshColleges}
      darkMode={darkMode}
    />
  );

  const loadingContent = (
    <div className="flex justify-center items-center gap-3 py-12">
      <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
      <span className={`text-sm font-medium ${
        darkMode ? "text-gray-400" : "text-gray-500"
      }`}>
        Loading colleges...
      </span>
    </div>
  );

  const emptyContent = (
    <div className={`py-10 px-4 text-center ${
      darkMode ? "text-gray-400" : "text-gray-500"
    }`}>
      <p className="font-semibold text-sm">No colleges found</p>
      <p className="text-xs mt-1">
        No academic institutions match the selected criteria.
      </p>
    </div>
  );

  return (
    <>
      {/* MOBILE VIEW - College Cards */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className={`rounded-2xl border shadow-sm ${
            darkMode
              ? "bg-[#242424] border-[#383838]"
              : "bg-white border-gray-200"
          }`}>
            {loadingContent}
          </div>
        ) : colleges.length === 0 ? (
          <div className={`rounded-2xl border shadow-sm ${
            darkMode
              ? "bg-[#242424] border-[#383838]"
              : "bg-white border-gray-200"
          }`}>
            {emptyContent}
          </div>
        ) : (
          colleges.map((college) => (
            <div
              key={college.collegeId || college.id}
              className={`rounded-2xl border shadow-sm p-4 space-y-4 ${
                darkMode
                  ? "bg-[#242424] border-[#383838]"
                  : "bg-white border-gray-200"
              }`}
            >
              {/* College Name and Status */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => openCollege(college)}
                    className="text-left font-bold text-sm text-orange-500 hover:underline break-words"
                  >
                    {college.name || "Unnamed College"}
                  </button>

                  <p className={`text-xs mt-1 break-all ${
                    darkMode ? "text-gray-400" : "text-gray-500"
                  }`}>
                    {college.email || "No email available"}
                  </p>
                </div>

                <div className="shrink-0">
                  <CollegeStatusBadge status={college.status} />
                </div>
              </div>

              <div className={`border-t ${
                darkMode ? "border-[#383838]" : "border-gray-100"
              }`} />

              {/* Location */}
              <div>
                <p className={`text-[11px] uppercase tracking-wider font-semibold mb-1 ${
                  darkMode ? "text-gray-500" : "text-gray-400"
                }`}>
                  Location
                </p>

                <p className={`text-sm break-words ${
                  darkMode ? "text-gray-300" : "text-gray-700"
                }`}>
                  {college.location || "-"}
                </p>
              </div>

              {/* Departments */}
              <div>
                <p className={`text-[11px] uppercase tracking-wider font-semibold mb-2 ${
                  darkMode ? "text-gray-500" : "text-gray-400"
                }`}>
                  Departments
                </p>

                {renderDepartments(college)}
              </div>

              {/* Student Strength */}
              <div className={`flex items-center justify-between rounded-xl p-3 ${
                darkMode ? "bg-[#1E1E1E]" : "bg-gray-50"
              }`}>
                <span className={`text-xs font-medium ${
                  darkMode ? "text-gray-400" : "text-gray-500"
                }`}>
                  Total Students
                </span>

                <span className={`text-sm font-bold ${
                  darkMode ? "text-white" : "text-gray-900"
                }`}>
                  {Number(college.studentStrength || 0).toLocaleString()}
                </span>
              </div>

              {/* Actions */}
              <div className={`border-t pt-3 ${
                darkMode ? "border-[#383838]" : "border-gray-100"
              }`}>
                <p className={`text-[11px] uppercase tracking-wider font-semibold mb-3 ${
                  darkMode ? "text-gray-500" : "text-gray-400"
                }`}>
                  Actions
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  {renderActions(college)}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* DESKTOP VIEW - Original Table */}
      <div
        className={`hidden md:block overflow-x-auto rounded-2xl border shadow-sm ${
          darkMode
            ? "bg-[#242424] border-[#383838]"
            : "bg-white border-gray-200"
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
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                College
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Location
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Departments
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Students
              </th>
              <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider">
                Status
              </th>
              <th className="px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {loading ? (
              <tr>
                <td colSpan={6}>{loadingContent}</td>
              </tr>
            ) : colleges.length === 0 ? (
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
                    darkMode
                      ? "hover:bg-[#2A2A2A]/60"
                      : "hover:bg-gray-50"
                  }`}
                >
                  <td className="px-4 py-3.5 font-medium">
                    <button
                      type="button"
                      onClick={() => openCollege(college)}
                      className="font-semibold text-orange-500 hover:text-orange-600 hover:underline cursor-pointer transition text-left"
                    >
                      {college.name}
                    </button>

                    <p className={`text-xs ${
                      darkMode ? "text-gray-400" : "text-gray-500"
                    }`}>
                      {college.email}
                    </p>
                  </td>

                  <td className={`px-4 py-3.5 text-sm ${
                    darkMode ? "text-gray-300" : "text-gray-700"
                  }`}>
                    {college.location || "-"}
                  </td>

                  <td className="px-4 py-3.5">
                    {renderDepartments(college)}
                  </td>

                  <td className={`px-4 py-3.5 text-sm font-medium ${
                    darkMode ? "text-gray-200" : "text-gray-800"
                  }`}>
                    {Number(college.studentStrength || 0).toLocaleString()}
                  </td>

                  <td className="px-4 py-3.5">
                    <CollegeStatusBadge status={college.status} />
                  </td>

                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      {renderActions(college)}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
