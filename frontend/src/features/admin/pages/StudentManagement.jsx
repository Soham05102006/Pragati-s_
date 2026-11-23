import React from "react";
import { useOutletContext } from "react-router-dom";
import useStudentManagement from "../hooks/useStudentManagement";
import StudentTable from "../components/StudentTable";
import StudentExportButton from "../components/StudentExportButton";
import { Search, UserCheck, Award, Star, Users } from "lucide-react";
import CountUp from "../../../components/common/CountUpNumber";

export default function StudentManagement() {
  const { darkMode } = useOutletContext();
  const {
    loading,
    error,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    currentPage,
    setCurrentPage,
    totalPages,
    filteredStudents,
    handleStatusChange,
  } = useStudentManagement();

  // Contextual Analytics calculations
  const totalStudents = filteredStudents.length;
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

      {/* Main Table */}
      <StudentTable
        students={filteredStudents}
        loading={loading}
        onStatusChange={handleStatusChange}
      />
    </div>
  );
}
