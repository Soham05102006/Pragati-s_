import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import useStudentManagement from "../hooks/useStudentManagement";
import StudentTable from "../components/StudentTable";
import StudentExportButton from "../components/StudentExportButton";
import { Search, UserCheck, Award, Users } from "lucide-react";
import CountUp from "../../../components/common/CountUpNumber";
import { getPreferredItemsPerPage } from "../hooks/useItemsPerPagePreference";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

export default function StudentManagement() {
  const { darkMode } = useOutletContext();
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(() => getPreferredItemsPerPage());

  const {
    loading,
    error,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    collegeFilter,
    setCollegeFilter,
    colleges,
    filteredStudents,
    handleStatusChange,
  } = useStudentManagement();

  // Filter ya per-page limit change hone par page 1 par reset karo
  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, collegeFilter, itemsPerPage]);

  const totalStudents = filteredStudents.length;
  const totalPages = Math.max(1, Math.ceil(totalStudents / itemsPerPage));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedStudents = filteredStudents.slice(startIndex, startIndex + itemsPerPage);
  const showingFrom = totalStudents === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + itemsPerPage, totalStudents);

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
    const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
    const result = [];
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
        result.push("...");
      }
      result.push(sorted[i]);
    }
    return result;
  };

  // Contextual Analytics calculations
  const verifiedCount = filteredStudents.filter((s) => s.profileVerified || (s.status || "").toLowerCase() === "verified").length;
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
          value={collegeFilter}
          onChange={(e) => setCollegeFilter(e.target.value)}
          className={`text-xs px-3 py-2.5 rounded-xl border outline-none cursor-pointer w-full md:w-auto ${
            darkMode
              ? "bg-[#1E1E1E] border-[#383838] text-white"
              : "bg-gray-50 border-gray-200 text-gray-800"
          }`}
        >
          <option value="all">All Colleges</option>
          {colleges.map((col) => (
            <option key={col} value={col}>
              {col}
            </option>
          ))}
        </select>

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

      {/* Main Table */}
      <StudentTable
        students={paginatedStudents}
        loading={loading}
        onStatusChange={handleStatusChange}
      />

      {/* Pagination Controls: Show [5 v] per page • Showing X-Y of Z  |  < Prev 1 2 Next > */}
      {totalStudents > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap text-gray-400">
            <span>Show</span>
            <select
              value={itemsPerPage}
              onChange={(e) => setItemsPerPage(Number(e.target.value))}
              aria-label="Records per page"
              className={`px-2.5 py-1 rounded-lg border font-semibold outline-none cursor-pointer transition ${
                darkMode
                  ? "bg-[#242424] border-[#383838] text-white focus:border-orange-500"
                  : "bg-white border-gray-200 text-gray-800 focus:border-orange-500"
              }`}
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option
                  key={size}
                  value={size}
                  className={darkMode ? "bg-[#242424] text-white" : "bg-white text-gray-900"}
                >
                  {size}
                </option>
              ))}
            </select>
            <span>per page</span>
            <span>•</span>
            <span className={darkMode ? "text-gray-300" : "text-gray-600"}>
              Showing {showingFrom}–{showingTo} of {totalStudents}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition ${
                currentPage === 1
                  ? "opacity-40 cursor-not-allowed text-gray-500"
                  : darkMode
                  ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
              }`}
            >
              &lt; Prev
            </button>

            {getPageNumbers().map((pageNum, idx) =>
              pageNum === "..." ? (
                <span key={`dots-${idx}`} className="px-2 py-1 text-gray-500">
                  ...
                </span>
              ) : (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`min-w-[28px] h-7 px-2 rounded-lg font-semibold transition ${
                    currentPage === pageNum
                      ? "bg-orange-500 text-white shadow-sm"
                      : darkMode
                      ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                      : "text-gray-700 hover:bg-gray-100 cursor-pointer"
                  }`}
                >
                  {pageNum}
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition ${
                currentPage === totalPages
                  ? "opacity-40 cursor-not-allowed text-gray-500"
                  : darkMode
                  ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
              }`}
            >
              Next &gt;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}