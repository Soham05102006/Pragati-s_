
import React, { useState } from "react";
import toast from "react-hot-toast";
import { KeyRound, Sparkles, X } from "lucide-react";
import {
  assignCollegeCode,
  generateCollegeCode,
} from "../services/adminService";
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

  const [editingCollege, setEditingCollege] = useState(null);
  const [codeInput, setCodeInput] = useState("");
  const [savingCode, setSavingCode] = useState(false);

  // Open College ID modal
  const openCodeModal = (college) => {
    setEditingCollege(college);
    setCodeInput(
      college.profileCode ||
      college.profile_code ||
      college.collegeCode ||
      ""
    );
  };

  // Generate College ID
  const handleAutoGenerateCode = async () => {
    try {
      const res = await generateCollegeCode();

      if (res?.profileCode) {
        setCodeInput(res.profileCode);
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
        "Failed to generate College ID"
      );
    }
  };

  // Save College ID
  const handleSaveCode = async (e) => {
    e.preventDefault();

    if (!editingCollege) return;

    const clean = codeInput.trim().toUpperCase();

    if (!clean) {
      toast.error("Please enter or generate a College ID");
      return;
    }

    try {
      setSavingCode(true);

      await assignCollegeCode(
        editingCollege.collegeId || editingCollege.id,
        { profileCode: clean }
      );

      toast.success(`College ID updated to ${clean}`);

      setEditingCollege(null);

      await refreshColleges?.();
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Failed to assign College ID"
      );
    } finally {
      setSavingCode(false);
    }
  };

  // Open college details
  const openCollege = (college) => {
    navigate(`/admin/colleges/${college.collegeId || college.id}`);
  };

  // Get departments
  const getDepartments = (college) =>
    Array.isArray(college.departments)
      ? college.departments
      : [];

  // Get actual student count from backend
  const getStudentCount = (college) => {
    const count =
      college.studentCount ??
      college.studentStrength ??
      college.student_strength ??
      0;

    const numericCount = Number(count);

    return Number.isFinite(numericCount)
      ? numericCount.toLocaleString("en-IN")
      : "0";
  };

  // Render departments
  const renderDepartments = (college) => {
    const departments = getDepartments(college);

    if (departments.length === 0) {
      return (
        <span className="text-xs text-gray-400">
          No departments
        </span>
      );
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

  // Render action buttons
  const renderActions = (college) => (
    <CollegeActionButtons
      status={college.status}
      collegeName={college.name}
      collegeId={college.collegeId || college.id}
      refreshColleges={refreshColleges}
      darkMode={darkMode}
    />
  );

  // Loading UI
  const loadingContent = (
    <div className="flex justify-center items-center gap-3 py-12">
      <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />

      <span
        className={`text-sm font-medium ${
          darkMode ? "text-gray-400" : "text-gray-500"
        }`}
      >
        Loading colleges...
      </span>
    </div>
  );

  // Empty UI
  const emptyContent = (
    <div
      className={`py-10 px-4 text-center ${
        darkMode ? "text-gray-400" : "text-gray-500"
      }`}
    >
      <p className="font-semibold text-sm">
        No colleges found
      </p>

      <p className="text-xs mt-1">
        No academic institutions match the selected criteria.
      </p>
    </div>
  );

  return (
    <>
      {/* ================= MOBILE VIEW ================= */}

      <div className="md:hidden space-y-3">
        {loading ? (
          <div
            className={`rounded-2xl border shadow-sm ${
              darkMode
                ? "bg-[#242424] border-[#383838]"
                : "bg-white border-gray-200"
            }`}
          >
            {loadingContent}
          </div>
        ) : colleges.length === 0 ? (
          <div
            className={`rounded-2xl border shadow-sm ${
              darkMode
                ? "bg-[#242424] border-[#383838]"
                : "bg-white border-gray-200"
            }`}
          >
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
                    className="text-left font-bold text-sm text-orange-500 hover:underline wrap-break-words"
                  >
                    {college.name || "Unnamed College"}
                  </button>

                  <p
                    className={`text-xs mt-1 break-all ${
                      darkMode ? "text-gray-400" : "text-gray-500"
                    }`}
                  >
                    {college.email || "No email available"}
                  </p>
                </div>

                <div className="shrink-0">
                  <CollegeStatusBadge status={college.status} />
                </div>
              </div>

              <div
                className={`border-t ${
                  darkMode ? "border-[#383838]" : "border-gray-100"
                }`}
              />

              {/* Location */}
              <div>
                <p
                  className={`text-[11px] uppercase tracking-wider font-semibold mb-1 ${
                    darkMode ? "text-gray-500" : "text-gray-400"
                  }`}
                >
                  Location
                </p>

                <p
                  className={`text-sm wrap-break-words ${
                    darkMode ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {college.location || "-"}
                </p>
              </div>

              {/* Departments */}
              <div>
                <p
                  className={`text-[11px] uppercase tracking-wider font-semibold mb-2 ${
                    darkMode ? "text-gray-500" : "text-gray-400"
                  }`}
                >
                  Departments
                </p>

                {renderDepartments(college)}
              </div>

              {/* Dynamic Student Count */}
              <div
                className={`flex items-center justify-between rounded-xl p-3 ${
                  darkMode ? "bg-[#1E1E1E]" : "bg-gray-50"
                }`}
              >
                <span
                  className={`text-xs font-medium ${
                    darkMode ? "text-gray-400" : "text-gray-500"
                  }`}
                >
                  Total Students
                </span>

                <span
                  className={`text-sm font-bold ${
                    darkMode ? "text-white" : "text-gray-900"
                  }`}
                >
                  {getStudentCount(college)}
                </span>
              </div>

              {/* Actions */}
              <div
                className={`border-t pt-3 ${
                  darkMode ? "border-[#383838]" : "border-gray-100"
                }`}
              >
                <p
                  className={`text-[11px] uppercase tracking-wider font-semibold mb-3 ${
                    darkMode ? "text-gray-500" : "text-gray-400"
                  }`}
                >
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

      {/* ================= DESKTOP VIEW ================= */}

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
                College ID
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
                <td colSpan={7}>{loadingContent}</td>
              </tr>
            ) : colleges.length === 0 ? (
              <AdminTableEmptyState
                colSpan={7}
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
                  {/* College */}
                  <td className="px-4 py-3.5 font-medium">
                    <button
                      type="button"
                      onClick={() => openCollege(college)}
                      className="font-semibold text-orange-500 hover:text-orange-600 hover:underline cursor-pointer transition text-left"
                    >
                      {college.name}
                    </button>

                    <p
                      className={`text-xs ${
                        darkMode ? "text-gray-400" : "text-gray-500"
                      }`}
                    >
                      {college.email}
                    </p>
                  </td>

                  {/* College ID */}
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-orange-500/10 text-orange-500 border border-orange-500/20">
                        {college.profileCode ||
                          college.profile_code ||
                          "Unassigned"}
                      </span>

                      <button
                        type="button"
                        onClick={() => openCodeModal(college)}
                        title="Assign or edit College ID"
                        className={`text-xs px-2 py-1 rounded-md border transition cursor-pointer ${
                          darkMode
                            ? "border-[#383838] text-gray-300 hover:border-orange-500 hover:text-orange-400"
                            : "border-gray-200 text-gray-600 hover:border-orange-500 hover:text-orange-600"
                        }`}
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>

                  {/* Location */}
                  <td
                    className={`px-4 py-3.5 text-sm ${
                      darkMode ? "text-gray-300" : "text-gray-700"
                    }`}
                  >
                    {college.location || "-"}
                  </td>

                  {/* Departments */}
                  <td className="px-4 py-3.5">
                    {renderDepartments(college)}
                  </td>

                  {/* Dynamic Student Count */}
                  <td
                    className={`px-4 py-3.5 text-sm font-medium ${
                      darkMode ? "text-gray-200" : "text-gray-800"
                    }`}
                  >
                    {getStudentCount(college)}
                  </td>

                  {/* Status */}
                  <td className="px-4 py-3.5">
                    <CollegeStatusBadge status={college.status} />
                  </td>

                  {/* Actions */}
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

      {/* ================= COLLEGE ID MODAL ================= */}

      {editingCollege && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div
            className={`w-full max-w-md rounded-2xl border p-6 shadow-xl ${
              darkMode
                ? "bg-[#242424] border-[#383838] text-white"
                : "bg-white border-gray-200 text-gray-900"
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold">
                  Assign College ID
                </h3>

                <p className="text-xs text-gray-400">
                  {editingCollege.name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setEditingCollege(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-orange-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCode} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                  Unique Alphanumeric College ID
                </label>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) =>
                      setCodeInput(e.target.value.toUpperCase())
                    }
                    placeholder="e.g. UPTO-COL-1001"
                    className={`flex-1 px-3 py-2.5 rounded-xl border text-sm font-mono outline-none ${
                      darkMode
                        ? "bg-[#1E1E1E] border-[#383838] text-white focus:border-orange-500"
                        : "bg-gray-50 border-gray-200 text-gray-900 focus:border-orange-500"
                    }`}
                  />

                  <button
                    type="button"
                    onClick={handleAutoGenerateCode}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-orange-500/30 bg-orange-500/10 text-orange-500 hover:bg-orange-500 hover:text-white transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCollege(null)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    darkMode
                      ? "border-[#383838] text-gray-300"
                      : "border-gray-200 text-gray-600"
                  }`}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={savingCode}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-50 cursor-pointer"
                >
                  {savingCode ? "Saving..." : "Save College ID"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
