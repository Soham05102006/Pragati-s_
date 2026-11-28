import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import useStudentManagement from "../hooks/useStudentManagement";
import StudentTable from "../components/StudentTable";
import StudentExportButton from "../components/StudentExportButton";
import { Search, UserCheck, Award, Users } from "lucide-react";
import CountUp from "../../../components/common/CountUpNumber";

const ITEMS_PER_PAGE = 5;

export default function StudentManagement() {
  const { darkMode } = useOutletContext();
  const [currentPage, setCurrentPage] = useState(1);

  const {
    loading,
    error,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    filteredStudents,
    handleStatusChange,
  } = useStudentManagement();

  // Filter change hone par page 1 par reset karo
  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter]);

  const totalStudents = filteredStudents.length;
  const totalPages = Math.max(1, Math.ceil(totalStudents / ITEMS_PER_PAGE));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedStudents = filteredStudents.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  const showingFrom = totalStudents === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + ITEMS_PER_PAGE, totalStudents);

  // Contextual Analytics calculations
  const verifiedCount = filteredStudents.filter((s) => s.profileVerified || s.status === "verified").length;
  const highGpaCount = filteredStudents.filter((s) => parseFloat(s.gpa || 0) >= 8.0).length;
  const verifiedPercent = totalStudents > 0 ? Math.round((verifiedCount / totalStudents) * 100) : 0;

  return (
    <div className={`min-h-screen p-4 sm:p-6 space-y-6 ${darkMode ? "bg-[#1E1E1E] text-white" : "bg-slate-50 text-gray-900"}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
            darkMode ? "text-white" : "text-[#2D3436]"
          }`}>
            Student Talent Directory
          </h1>
          <p className="mt-1 text-xs text-gray-400">
            Verify academic credentials, manage platform access, and audit student placement status.
          </p>
        </div>

        <StudentExportButton
          students={filteredStudents}
          totalDirectoryCount={totalStudents}
          search={search}
          statusFilter={statusFilter}
          darkMode={darkMode}
        />
      </div>

      {/* Contextual Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Total Registered Candidates</p>
            <h3 className={`text-2xl font-extrabold mt-1 ${darkMode ? "text-white" : "text-gray-900"}`}>
              <CountUp end={totalStudents} duration={1.2} /> Candidates
            </h3>
            <span className="text-[11px] font-semibold text-orange-400 mt-1 inline-block">
              Registered candidate profiles across institutions
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-orange-500/10 text-orange-500 border border-orange-500/20">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">Profile Verification</p>
            <h3 className="text-2xl font-extrabold mt-1 text-emerald-400">
              <CountUp end={verifiedCount} duration={1.2} /> / {totalStudents}
            </h3>
            <span className="text-[11px] font-semibold text-emerald-400 mt-1 inline-block">
              {verifiedPercent}% verification rate
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between ${
          darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"
        }`}>
          <div>
            <p className="text-xs uppercase font-bold text-gray-400">High GPA Candidates</p>
            <h3 className="text-2xl font-extrabold mt-1 text-amber-400">
              <CountUp end={highGpaCount} duration={1.2} /> High Performers
            </h3>
            <span className="text-[11px] font-semibold text-amber-400 mt-1 inline-block">
              CGPA &gt;= 8.0 benchmark
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Award className="w-5 h-5" />
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border bg-rose-500/10 border-rose-500/20 text-rose-400 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Filters */}
      <div
        className={`p-4 rounded-2xl border shadow-sm flex flex-col md:flex-row gap-3 items-center ${
          darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100"
        }`}
      >
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-orange-500" />
          <input
            type="text"
            placeholder="Search students by name, email, or college..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border outline-none transition ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white placeholder:text-gray-500 focus:border-orange-500"
                : "bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-orange-500"
            }`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`text-xs px-3 py-2.5 rounded-xl border outline-none cursor-pointer w-full md:w-auto ${
            darkMode
              ? "bg-[#1E1E1E] border-[#383838] text-white"
              : "bg-gray-50 border-gray-200 text-gray-800"
          }`}
        >
          <option value="all">All Statuses</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending</option>
          <option value="blocked">Blocked</option>
        </select>
      </div>

      {/* Count Summary */}
      {totalStudents > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Showing {showingFrom}–{showingTo} of {totalStudents} Students
          </p>
          <p className="text-xs text-gray-400">
            Page {currentPage} of {totalPages}
          </p>
        </div>
      )}

      {/* Main Table */}
      <StudentTable
        students={paginatedStudents}
        loading={loading}
        onStatusChange={handleStatusChange}
      />

      {/* Pagination Controls (5 records per page) */}
      {totalStudents > 0 && (
        <div
          className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 rounded-2xl border ${
            darkMode
              ? "bg-[#242424] border-[#383838]"
              : "bg-white border-gray-100"
          }`}
        >
          <p className="text-xs text-gray-400">
            Showing {paginatedStudents.length} of {totalStudents} students (Page {currentPage} of {totalPages})
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                currentPage === 1
                  ? "opacity-40 cursor-not-allowed border-gray-700 text-gray-400"
                  : darkMode
                  ? "bg-[#2C2C2C] border-[#404040] text-white hover:bg-[#383838] cursor-pointer"
                  : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50 cursor-pointer"
              }`}
            >
              Previous
            </button>

            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                currentPage === totalPages
                  ? "opacity-40 cursor-not-allowed border-gray-700 text-gray-400"
                  : "bg-orange-500 hover:bg-orange-600 border-orange-500 text-white cursor-pointer"
              }`}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}